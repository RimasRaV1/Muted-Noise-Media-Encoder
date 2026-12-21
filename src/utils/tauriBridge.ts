// Safe runtime bridge for Tauri v2 desktop wrapper.
// In standard browser / AI Studio preview mode, every helper degrades cleanly to no-op / web fallback.

type TauriInvoke = <T = unknown>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
type UnlistenFn = () => void;

interface TauriInternals {
  invoke?: TauriInvoke;
  transformCallback?: (callback: (payload: unknown) => void, once?: boolean) => number;
}

declare global {
  interface Window {
    __TAURI_INTERNALS__?: TauriInternals;
    __TAURI__?: {
      core?: { invoke?: TauriInvoke };
      event?: {
        emit?: (event: string, payload?: unknown) => Promise<void>;
        listen?: <T = unknown>(
          event: string,
          handler: (event: { payload: T }) => void
        ) => Promise<UnlistenFn>;
      };
      window?: {
        getCurrentWindow?: () => {
          hide?: () => Promise<void>;
          minimize?: () => Promise<void>;
          close?: () => Promise<void>;
          destroy?: () => Promise<void>;
          setFullscreen?: (fullscreen: boolean) => Promise<void>;
          isFullscreen?: () => Promise<boolean>;
        };
      };
    };
  }
}

export function isTauriRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.__TAURI_INTERNALS__ || window.__TAURI__);
}

async function invokeTauri<T = unknown>(
  cmd: string,
  args?: Record<string, unknown>
): Promise<{ ok: boolean; value: T | null }> {
  if (typeof window === 'undefined') return { ok: false, value: null };
  const invoker = window.__TAURI__?.core?.invoke ?? window.__TAURI_INTERNALS__?.invoke;
  if (!invoker) return { ok: false, value: null };
  try {
    const value = await invoker<T>(cmd, args);
    return { ok: true, value };
  } catch {
    return { ok: false, value: null };
  }
}

async function emitTauriEvent(eventName: string, payload?: unknown): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const emitFn = window.__TAURI__?.event?.emit;
  if (!emitFn) return false;
  try {
    await emitFn(eventName, payload);
    return true;
  } catch {
    return false;
  }
}

export async function tauriMinimizeToTray(): Promise<void> {
  // 1) Primary: core event bridge (authorized via core:event:allow-emit on remote localhost URL)
  const emitted = await emitTauriEvent('app://action-minimize-tray');
  if (emitted) return;

  // 2) Fallback: core window API (authorized via core:window:allow-hide)
  try {
    const win = window.__TAURI__?.window?.getCurrentWindow?.();
    if (win?.hide) {
      await win.hide();
      return;
    }
  } catch {
    // fall through
  }

  // 3) Fallback: direct custom command invoke
  await invokeTauri('minimize_to_tray');
}

export async function tauriMinimizeToTaskbar(): Promise<void> {
  // 1) Primary: core event bridge
  const emitted = await emitTauriEvent('app://action-minimize-taskbar');
  if (emitted) return;

  // 2) Fallback: core window API (authorized via core:window:allow-minimize)
  try {
    const win = window.__TAURI__?.window?.getCurrentWindow?.();
    if (win?.minimize) {
      await win.minimize();
      return;
    }
  } catch {
    // fall through
  }

  // 3) Fallback: direct custom command invoke
  await invokeTauri('minimize_to_taskbar');
}

export async function tauriShutdownAndExit(): Promise<void> {
  // 1) Ask backend to safely pause active workers & flush checkpoint.json + session.json (bounded timeout)
  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3000);
    try {
      await fetch('/api/shutdown', { method: 'POST', signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  } catch {
    // ignore if backend already exited or timed out
  }

  // 2) Primary: core event bridge -> Rust kill_sidecar() + app.exit(0)
  const emitted = await emitTauriEvent('app://action-shutdown-exit');
  if (emitted) return;

  // 3) Fallback: direct custom command invoke
  const invoked = await invokeTauri('shutdown_and_exit');
  if (invoked.ok) return;

  // 4) Last resort: destroy the WebView window directly (authorized via core:window:allow-destroy)
  try {
    const win = window.__TAURI__?.window?.getCurrentWindow?.();
    if (win?.destroy) {
      await win.destroy();
    }
  } catch {
    // ignore
  }
}

export async function tauriUpdateTrayStatus(tooltip: string, isEncoding: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  const emitted = await emitTauriEvent('app://action-tray-status', { tooltip, isEncoding });
  if (emitted) return;
  await invokeTauri('update_tray_status', { tooltip, isEncoding });
}

export async function tauriIsFullscreen(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const win = window.__TAURI__?.window?.getCurrentWindow?.();
    if (win?.isFullscreen) {
      return Boolean(await win.isFullscreen());
    }
  } catch {
    // Fall back to standard Web Fullscreen API
  }
  return Boolean(typeof document !== 'undefined' && document.fullscreenElement);
}

export async function tauriSetFullscreen(fullscreen: boolean): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const win = window.__TAURI__?.window?.getCurrentWindow?.();
    if (win?.setFullscreen) {
      await win.setFullscreen(fullscreen);
      return fullscreen;
    }
  } catch {
    // Fall back to Web Fullscreen API
  }
  if (typeof document === 'undefined') return false;
  try {
    if (fullscreen) {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      return Boolean(document.fullscreenElement);
    } else {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
      return false;
    }
  } catch {
    return Boolean(document.fullscreenElement);
  }
}

export function listenTauriEvent<T = unknown>(
  eventName: string,
  handler: (payload: T) => void
): UnlistenFn {
  if (typeof window === 'undefined') return () => {};

  // Prefer official window.__TAURI__.event.listen (enabled via withGlobalTauri: true)
  const listenFn = window.__TAURI__?.event?.listen;
  if (listenFn) {
    let active = true;
    let unlisten: UnlistenFn | null = null;
    void listenFn<T>(eventName, (evt) => {
      if (active) handler(evt.payload);
    })
      .then((fn) => {
        if (active) unlisten = fn;
        else fn();
      })
      .catch(() => {
        // Ignore if event bridge rejects in restricted contexts
      });
    return () => {
      active = false;
      if (unlisten) unlisten();
    };
  }

  // Fallback custom DOM event dispatched by Rust eval if global event bridge isn't ready
  const domHandler = (e: Event) => {
    handler((e as CustomEvent<T>).detail);
  };
  window.addEventListener(eventName, domHandler);
  return () => window.removeEventListener(eventName, domHandler);
}
