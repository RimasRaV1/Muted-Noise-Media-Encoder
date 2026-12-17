use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, RunEvent, State, Url, WindowEvent};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

struct SidecarState {
    child: Mutex<Option<Child>>,
    port: u16,
}

fn allocate_free_port() -> u16 {
    let listener = TcpListener::bind("127.0.0.1:0").expect("Failed to allocate free localhost port");
    listener
        .local_addr()
        .expect("Failed to inspect allocated port")
        .port()
}

fn resolve_runtime_paths(exe_dir: &PathBuf) -> (PathBuf, PathBuf, PathBuf) {
    // 1) Portable layout next to Muted Noise Media Encoder.exe:
    //    ./runtime/node.exe, ./runtime/server.cjs, ./runtime/dist
    let runtime_dir = exe_dir.join("runtime");
    let portable_node = if cfg!(target_os = "windows") {
        runtime_dir.join("node.exe")
    } else {
        runtime_dir.join("node")
    };
    let portable_server = runtime_dir.join("server.cjs");
    let portable_dist = runtime_dir.join("dist");

    if portable_node.exists() && portable_server.exists() {
        return (portable_node, portable_server, portable_dist);
    }

    // 2) Fallback: system node + local dist-server/server.cjs + dist
    let node_bin = PathBuf::from(if cfg!(target_os = "windows") {
        "node.exe"
    } else {
        "node"
    });
    let fallback_server = if exe_dir.join("server.cjs").exists() {
        exe_dir.join("server.cjs")
    } else {
        PathBuf::from("dist-server").join("server.cjs")
    };
    let fallback_dist = if exe_dir.join("dist").exists() {
        exe_dir.join("dist")
    } else {
        PathBuf::from("dist")
    };

    (node_bin, fallback_server, fallback_dist)
}

fn is_dir_writable(dir: &PathBuf) -> bool {
    let probe = dir.join(".mn_write_probe.tmp");
    match std::fs::write(&probe, b"ok") {
        Ok(_) => {
            let _ = std::fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

fn resolve_workspace_dir(exe_dir: &PathBuf) -> PathBuf {
    // 1) Explicit portable mode (ZIP archive ships portable.txt next to .exe) when folder is writable
    if exe_dir.join("portable.txt").exists() && is_dir_writable(exe_dir) {
        return exe_dir.clone();
    }

    // 2) Safe per-user AppData\Local folder — always writable without Admin rights and NOT blocked
    //    by Windows Program Files ACLs or Windows Defender Controlled Folder Access
    #[cfg(target_os = "windows")]
    if let Ok(local_app_data) = std::env::var("LOCALAPPDATA") {
        if !local_app_data.trim().is_empty() {
            let app_dir = PathBuf::from(local_app_data).join("Muted Noise Media Encoder");
            let _ = std::fs::create_dir_all(&app_dir);
            if is_dir_writable(&app_dir) {
                return app_dir;
            }
        }
    }

    // 3) Fallback to exe_dir if writable, otherwise OS temp directory
    if is_dir_writable(exe_dir) {
        return exe_dir.clone();
    }
    let fallback = std::env::temp_dir().join("MutedNoiseMediaEncoder");
    let _ = std::fs::create_dir_all(&fallback);
    fallback
}

fn spawn_backend_sidecar(port: u16) -> Option<Child> {
    let exe_dir = std::env::current_exe()
        .ok()
        .and_then(|p| p.parent().map(|d| d.to_path_buf()))
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));

    let workspace_dir = resolve_workspace_dir(&exe_dir);
    let (node_bin, server_script, dist_dir) = resolve_runtime_paths(&exe_dir);
    if !server_script.exists() {
        eprintln!("Backend script not found at {:?}", server_script);
        return None;
    }

    let mut cmd = Command::new(&node_bin);
    cmd.arg(&server_script)
        .current_dir(&workspace_dir)
        .env("PORT", port.to_string())
        .env("NODE_ENV", "production")
        .env("TAURI_APP", "1")
        .env("APP_WORKSPACE_DIR", &workspace_dir)
        .env("APP_DIST_DIR", &dist_dir)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null());

    #[cfg(target_os = "windows")]
    {
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    match cmd.spawn() {
        Ok(child) => Some(child),
        Err(err) => {
            eprintln!("Failed to spawn backend sidecar ({:?}): {}", node_bin, err);
            None
        }
    }
}

fn wait_for_port(port: u16, timeout: Duration) -> bool {
    let deadline = Instant::now() + timeout;
    while Instant::now() < deadline {
        if TcpStream::connect(("127.0.0.1", port)).is_ok() {
            return true;
        }
        thread::sleep(Duration::from_millis(120));
    }
    false
}

fn kill_sidecar(state: &SidecarState) {
    if let Ok(mut guard) = state.child.lock() {
        if let Some(mut child) = guard.take() {
            let pid = child.id();
            #[cfg(target_os = "windows")]
            {
                let mut tk = Command::new("taskkill");
                tk.args(["/F", "/T", "/PID", &pid.to_string()])
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .creation_flags(CREATE_NO_WINDOW);
                let _ = tk.status();
            }
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

fn restore_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
    }
}

#[tauri::command]
fn minimize_to_tray(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.hide();
    }
}

#[tauri::command]
fn minimize_to_taskbar(app: AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.minimize();
    }
}

#[tauri::command]
fn shutdown_and_exit(app: AppHandle, state: State<'_, SidecarState>) {
    kill_sidecar(&state);
    app.exit(0);
}

#[tauri::command]
fn update_tray_status(app: AppHandle, tooltip: String, _is_encoding: bool) {
    if let Some(tray) = app.tray_by_id("main-tray") {
        let _ = tray.set_tooltip(Some(tooltip));
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let free_port = allocate_free_port();
    let sidecar_child = spawn_backend_sidecar(free_port);

    let app = tauri::Builder::default()
        .manage(SidecarState {
            child: Mutex::new(sidecar_child),
            port: free_port,
        })
        .invoke_handler(tauri::generate_handler![
            minimize_to_tray,
            minimize_to_taskbar,
            shutdown_and_exit,
            update_tray_status
        ])
        .setup(|app| {
            // Build native Windows System Tray icon & menu
            let open_item = MenuItem::with_id(app, "tray_open", "Atidaryti / Open", true, None::<&str>)?;
            let pause_item = MenuItem::with_id(app, "tray_pause", "Pristabdyti / Tęsti (Pause / Resume)", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "tray_quit", "Baigti ir uždaryti / Exit", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&open_item, &pause_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::with_id("main-tray")
                .menu(&menu)
                .tooltip("Muted Noise Media Encoder")
                .on_menu_event(|app_handle, event| match event.id.as_ref() {
                    "tray_open" => restore_main_window(app_handle),
                    "tray_pause" => {
                        let _ = app_handle.emit("app://tray-toggle-pause", ());
                    }
                    "tray_quit" => {
                        let state = app_handle.state::<SidecarState>();
                        kill_sidecar(&state);
                        app_handle.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        restore_main_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _tray = tray_builder.build(app)?;

            // Wait briefly for the hidden backend sidecar, then point WebView2 to http://127.0.0.1:<free_port>
            let state = app.state::<SidecarState>();
            let port = state.port;
            let app_handle = app.handle().clone();

            thread::spawn(move || {
                let _ready = wait_for_port(port, Duration::from_secs(15));
                if let Some(window) = app_handle.get_webview_window("main") {
                    if let Ok(url) = Url::parse(&format!("http://127.0.0.1:{}/", port)) {
                        let _ = window.navigate(url);
                    }
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                // Intercept [X] and ask the React UI to show the 3-option close dialog
                api.prevent_close();
                let _ = window.show();
                let _ = window.set_focus();
                let _ = window.emit("app://close-requested", ());
            }
        })
        .build(tauri::generate_context!())
        .expect("Error while building Muted Noise Media Encoder Tauri application");

    app.run(|app_handle, event| {
        if let RunEvent::Exit = event {
            let state = app_handle.state::<SidecarState>();
            kill_sidecar(&state);
        }
    });
}
