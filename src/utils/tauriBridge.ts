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
        listen?: <T = unknown>(
          event: string,
          handler: (event: { payload: T }) => void
        ) => Promise<UnlistenFn>;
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
): Promise<T | null> {
  if (typeof window === 'undefined') return null;
  const invoker = window.__TAURI__?.core?.invoke ?? window.__TAURI_INTERNALS__?.invoke;
  if (!invoker) return null;
  try {
    return await invoker<T>(cmd, args);
  } catch {
    return null;
  }
}

export async function tauriMinimizeToTray(): Promise<void> {
  await invokeTauri('minimize_to_tray');
}

export async function tauriMinimizeToTaskbar(): Promise<void> {
  await invokeTauri('minimize_to_taskbar');
}

export async function tauriShutdownAndExit(): Promise<void> {
  // Ask backend to stop active FFmpeg/Tritium workers & save checkpoints first
  try {
    await fetch('/api/shutdown', { method: 'POST' });
  } catch {
    // ignore if backend already exited
  }
  await invokeTauri('shutdown_and_exit');
}

export async function tauriUpdateTrayStatus(tooltip: string, isEncoding: boolean): Promise<void> {
  if (!isTauriRuntime()) return;
  await invokeTauri('update_tray_status', { tooltip, isEncoding });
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
