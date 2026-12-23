use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use std::thread;
use std::time::{Duration, Instant};

use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, DragDropEvent, Emitter, Listener, Manager, RunEvent, State, Url, WindowEvent};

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
    let node_filename = if cfg!(target_os = "windows") {
        "node.exe"
    } else {
        "node"
    };

    // Candidate bundled runtime directories:
    // 1) Next to executable (Windows Installer, Windows Portable, Linux Portable)
    // 2) macOS .app bundle: Contents/MacOS/<bin> -> Contents/Resources/runtime/
    // 3) Linux system package (.deb): /usr/lib/muted-noise-media-encoder/runtime/
    let mut candidate_dirs: Vec<PathBuf> = vec![exe_dir.join("runtime")];

    if let Some(parent) = exe_dir.parent() {
        candidate_dirs.push(parent.join("Resources").join("runtime"));
    }

    #[cfg(target_os = "linux")]
    {
        candidate_dirs.push(PathBuf::from("/usr/lib/muted-noise-media-encoder/runtime"));
    }

    for runtime_dir in candidate_dirs {
        let bundled_node = runtime_dir.join(node_filename);
        let bundled_server = runtime_dir.join("server.cjs");
        let bundled_dist = runtime_dir.join("dist");
        if bundled_node.exists() && bundled_server.exists() {
            return (bundled_node, bundled_server, bundled_dist);
        }
    }

    // Fallback: system node + local dist-server/server.cjs + dist
    let node_bin = PathBuf::from(node_filename);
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
    // 1) Explicit portable mode (Windows/Linux portable archive ships portable.txt next to binary)
    if exe_dir.join("portable.txt").exists() && is_dir_writable(exe_dir) {
        return exe_dir.clone();
    }

    // 2) Safe per-user application data folder per OS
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

    #[cfg(target_os = "macos")]
    if let Ok(home) = std::env::var("HOME") {
        if !home.trim().is_empty() {
            let app_dir = PathBuf::from(home)
                .join("Library")
                .join("Application Support")
                .join("Muted Noise Media Encoder");
            let _ = std::fs::create_dir_all(&app_dir);
            if is_dir_writable(&app_dir) {
                return app_dir;
            }
        }
    }

    #[cfg(target_os = "linux")]
    {
        let base_dir = std::env::var("XDG_DATA_HOME")
            .ok()
            .filter(|v| !v.trim().is_empty())
            .map(PathBuf::from)
            .or_else(|| {
                std::env::var("HOME")
                    .ok()
                    .filter(|v| !v.trim().is_empty())
                    .map(|h| PathBuf::from(h).join(".local").join("share"))
            });
        if let Some(base) = base_dir {
            let app_dir = base.join("muted-noise-media-encoder");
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

fn try_apply_pending_update(exe_path: &PathBuf, exe_dir: &PathBuf, workspace_dir: &PathBuf) -> bool {
    let updates_dir = workspace_dir.join("updates");
    let staged_dir = updates_dir.join("staged");
    let pending_path = updates_dir.join("pending-update.json");
    if !pending_path.exists() {
        return false;
    }

    let raw = match std::fs::read_to_string(&pending_path) {
        Ok(text) => text,
        Err(_) => return false,
    };
    let parsed: serde_json::Value = match serde_json::from_str(&raw) {
        Ok(val) => val,
        Err(_) => {
            let _ = std::fs::remove_file(&pending_path);
            return false;
        }
    };

    let target_version = parsed.get("version").and_then(|v| v.as_str()).unwrap_or("");
    let platform_key = parsed.get("platformKey").and_then(|v| v.as_str()).unwrap_or("");
    let staged_file_str = parsed
        .get("stagedFilePath")
        .and_then(|v| v.as_str())
        .unwrap_or("");

    // Skip if already running target version
    if target_version.is_empty() || target_version == env!("CARGO_PKG_VERSION") {
        let _ = std::fs::remove_file(&pending_path);
        return false;
    }

    // Enforce strict path confinement inside <workspace_dir>/updates/staged/
    let staged_canon = match std::fs::canonicalize(staged_file_str) {
        Ok(p) => p,
        Err(_) => {
            let _ = std::fs::remove_file(&pending_path);
            return false;
        }
    };
    let staged_dir_canon = match std::fs::canonicalize(&staged_dir) {
        Ok(p) => p,
        Err(_) => {
            let _ = std::fs::remove_file(&pending_path);
            return false;
        }
    };
    if !staged_canon.starts_with(&staged_dir_canon) || !staged_canon.is_file() {
        let _ = std::fs::remove_file(&pending_path);
        return false;
    }

    // Remove pending marker before spawning installer so a failed attempt cannot cause a startup loop
    let _ = std::fs::remove_file(&pending_path);
    let current_pid = std::process::id().to_string();

    #[cfg(target_os = "windows")]
    {
        if platform_key == "windows-setup" {
            let ps_script = r#"
$waitPid = 0
[int]::TryParse($env:MN_WAIT_PID, [ref]$waitPid) | Out-Null
if ($waitPid -gt 0) {
  for ($i = 0; $i -lt 80; $i++) {
    if (-not (Get-Process -Id $waitPid -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 250
  }
}
if (Test-Path -LiteralPath $env:MN_UPDATER_EXE) {
  $p = Start-Process -FilePath $env:MN_UPDATER_EXE -ArgumentList '/S' -PassThru -Wait
  if ($p.ExitCode -eq 0 -and $env:MN_APP_EXE -and (Test-Path -LiteralPath $env:MN_APP_EXE)) {
    Start-Process -FilePath $env:MN_APP_EXE
  }
}
"#;
            let mut cmd = Command::new("powershell.exe");
            cmd.args([
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy",
                "Bypass",
                "-Command",
                ps_script,
            ])
            .env("MN_UPDATER_EXE", &staged_canon)
            .env("MN_APP_EXE", exe_path)
            .env("MN_WAIT_PID", &current_pid)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NO_WINDOW);
            return cmd.spawn().is_ok();
        }

        if platform_key == "windows-portable" {
            let ps_script = r#"
$waitPid = 0
[int]::TryParse($env:MN_WAIT_PID, [ref]$waitPid) | Out-Null
if ($waitPid -gt 0) {
  for ($i = 0; $i -lt 80; $i++) {
    if (-not (Get-Process -Id $waitPid -ErrorAction SilentlyContinue)) { break }
    Start-Sleep -Milliseconds 250
  }
}
$zipPath = $env:MN_ZIP_PATH
$installDir = $env:MN_INSTALL_DIR
$appExe = $env:MN_APP_EXE
if ((Test-Path -LiteralPath $zipPath) -and (Test-Path -LiteralPath $installDir)) {
  $tmpExtract = Join-Path $env:TEMP ("mn_update_" + [guid]::NewGuid().ToString('N'))
  try {
    Expand-Archive -LiteralPath $zipPath -DestinationPath $tmpExtract -Force
    $srcRoot = $tmpExtract
    $topEntries = Get-ChildItem -LiteralPath $tmpExtract
    if ($topEntries.Count -eq 1 -and $topEntries[0].PSIsContainer) {
      $srcRoot = $topEntries[0].FullName
    }
    $preserve = @('tools','temp','logs','updates','session.json','portable.txt')
    foreach ($item in Get-ChildItem -LiteralPath $srcRoot) {
      if ($preserve -contains $item.Name.ToLowerInvariant()) { continue }
      $dest = Join-Path $installDir $item.Name
      if ($item.PSIsContainer) {
        if (Test-Path -LiteralPath $dest) { Remove-Item -LiteralPath $dest -Recurse -Force -ErrorAction SilentlyContinue }
        Copy-Item -LiteralPath $item.FullName -Destination $dest -Recurse -Force
      } else {
        Copy-Item -LiteralPath $item.FullName -Destination $dest -Force
      }
    }
  } finally {
    if (Test-Path -LiteralPath $tmpExtract) { Remove-Item -LiteralPath $tmpExtract -Recurse -Force -ErrorAction SilentlyContinue }
  }
  if ($appExe -and (Test-Path -LiteralPath $appExe)) {
    Start-Process -FilePath $appExe
  }
}
"#;
            let mut cmd = Command::new("powershell.exe");
            cmd.args([
                "-NoProfile",
                "-NonInteractive",
                "-ExecutionPolicy",
                "Bypass",
                "-Command",
                ps_script,
            ])
            .env("MN_ZIP_PATH", &staged_canon)
            .env("MN_INSTALL_DIR", exe_dir)
            .env("MN_APP_EXE", exe_path)
            .env("MN_WAIT_PID", &current_pid)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .stderr(Stdio::null())
            .creation_flags(CREATE_NO_WINDOW);
            return cmd.spawn().is_ok();
        }
    }

    #[cfg(target_os = "linux")]
    {
        if platform_key == "linux-portable" {
            let sh_script = r#"
TAR_PATH="$1"
INSTALL_DIR="$2"
APP_EXE="$3"
WAIT_PID="$4"
i=0
while [ "$i" -lt 80 ]; do
  if ! kill -0 "$WAIT_PID" 2>/dev/null; then break; fi
  sleep 0.25
  i=$((i + 1))
done
TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT
tar -xzf "$TAR_PATH" -C "$TMP_DIR"
SRC_DIR="$TMP_DIR"
SUBCOUNT=$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 | wc -l)
FIRST_SUB=$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)
if [ "$SUBCOUNT" -eq 1 ] && [ -n "$FIRST_SUB" ]; then
  SRC_DIR="$FIRST_SUB"
fi
for ITEM in "$SRC_DIR"/*; do
  [ -e "$ITEM" ] || continue
  NAME=$(basename "$ITEM")
  case "$NAME" in
    tools|temp|logs|updates|session.json|portable.txt) continue ;;
  esac
  rm -rf "$INSTALL_DIR/$NAME"
  cp -a "$ITEM" "$INSTALL_DIR/$NAME"
done
if [ -n "$APP_EXE" ] && [ -x "$APP_EXE" ]; then
  nohup "$APP_EXE" >/dev/null 2>&1 &
fi
"#;
            let mut cmd = Command::new("/bin/sh");
            cmd.arg("-c")
                .arg(sh_script)
                .arg("--")
                .arg(&staged_canon)
                .arg(exe_dir)
                .arg(exe_path)
                .arg(&current_pid)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null());
            return cmd.spawn().is_ok();
        }
    }

    let _ = (exe_path, exe_dir, platform_key, current_pid);
    false
}

fn spawn_backend_sidecar(port: u16, exe_path: &PathBuf, exe_dir: &PathBuf, workspace_dir: &PathBuf) -> Option<Child> {
    let (node_bin, server_script, dist_dir) = resolve_runtime_paths(exe_dir);
    if !server_script.exists() {
        eprintln!("Backend script not found at {:?}", server_script);
        return None;
    }

    let mut cmd = Command::new(&node_bin);
    cmd.arg(&server_script)
        .current_dir(workspace_dir)
        .env("PORT", port.to_string())
        .env("NODE_ENV", "production")
        .env("TAURI_APP", "1")
        .env("APP_WORKSPACE_DIR", workspace_dir)
        .env("APP_INSTALL_DIR", exe_dir)
        .env("APP_EXE_PATH", exe_path)
        .env("APP_TAURI_PID", std::process::id().to_string())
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
            #[cfg(target_os = "windows")]
            {
                let pid = child.id();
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
    let exe_path = std::env::current_exe()
        .unwrap_or_else(|_| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));
    let exe_dir = exe_path
        .parent()
        .map(|d| d.to_path_buf())
        .unwrap_or_else(|| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));
    let workspace_dir = resolve_workspace_dir(&exe_dir);

    // If a verified update was staged for next-launch installation (auto_on_restart), apply it cleanly now
    if try_apply_pending_update(&exe_path, &exe_dir, &workspace_dir) {
        return;
    }

    let free_port = allocate_free_port();
    let sidecar_child = spawn_backend_sidecar(free_port, &exe_path, &exe_dir, &workspace_dir);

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
            // Build native System Tray icon & menu (gracefully optional on headless/minimal Linux WMs)
            if let (Ok(open_item), Ok(pause_item), Ok(quit_item)) = (
                MenuItem::with_id(app, "tray_open", "Atidaryti / Open", true, None::<&str>),
                MenuItem::with_id(app, "tray_pause", "Pristabdyti / Tęsti (Pause / Resume)", true, None::<&str>),
                MenuItem::with_id(app, "tray_quit", "Baigti ir uždaryti / Exit", true, None::<&str>),
            ) {
                if let Ok(menu) = Menu::with_items(app, &[&open_item, &pause_item, &quit_item]) {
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
                    if let Err(err) = tray_builder.build(app) {
                        eprintln!("System tray unavailable on this desktop session: {}", err);
                    }
                }
            }

            // Register event-based action listeners (works reliably from http://127.0.0.1:<port> via core:event:allow-emit)
            {
                let h_tray = app.handle().clone();
                app.listen("app://action-minimize-tray", move |_| {
                    if let Some(window) = h_tray.get_webview_window("main") {
                        let _ = window.hide();
                    }
                });

                let h_min = app.handle().clone();
                app.listen("app://action-minimize-taskbar", move |_| {
                    if let Some(window) = h_min.get_webview_window("main") {
                        let _ = window.minimize();
                    }
                });

                let h_exit = app.handle().clone();
                app.listen("app://action-shutdown-exit", move |_| {
                    let state = h_exit.state::<SidecarState>();
                    kill_sidecar(&state);
                    h_exit.exit(0);
                });

                let h_status = app.handle().clone();
                app.listen("app://action-tray-status", move |event| {
                    if let Ok(val) = serde_json::from_str::<serde_json::Value>(event.payload()) {
                        if let Some(tooltip) = val.get("tooltip").and_then(|v| v.as_str()) {
                            if let Some(tray) = h_status.tray_by_id("main-tray") {
                                let _ = tray.set_tooltip(Some(tooltip));
                            }
                        }
                    }
                });
            }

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
        .on_window_event(|window, event| match event {
            WindowEvent::CloseRequested { api, .. } => {
                // Intercept [X] and ask the React UI to show the 3-option close dialog
                api.prevent_close();
                let _ = window.show();
                let _ = window.set_focus();
                let _ = window.emit("app://close-requested", ());
            }
            WindowEvent::DragDrop(drag_event) => match drag_event {
                DragDropEvent::Enter { paths, .. } => {
                    let str_paths: Vec<String> = paths
                        .iter()
                        .map(|p| p.to_string_lossy().to_string())
                        .collect();
                    let _ = window.emit("app://file-drag-enter", str_paths);
                }
                DragDropEvent::Over { .. } => {
                    let _ = window.emit("app://file-drag-over", ());
                }
                DragDropEvent::Drop { paths, .. } => {
                    let str_paths: Vec<String> = paths
                        .iter()
                        .map(|p| p.to_string_lossy().to_string())
                        .collect();
                    let _ = window.emit("app://file-drag-drop", str_paths);
                }
                DragDropEvent::Leave => {
                    let _ = window.emit("app://file-drag-leave", ());
                }
                _ => {}
            },
            _ => {}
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
