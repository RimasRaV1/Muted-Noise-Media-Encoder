import type {
  AppUpdateState,
  CropValues,
  DeinterlaceMode,
  EncoderConfig,
  FilterConfig,
  HdrConfig,
  MediaProbeInfo,
  OversizedAction,
  PostQueueAction,
  QueueJob,
  ServerHealth,
  ToolId,
  ToolInfo,
  UpdatePolicy,
  VideoConfig,
} from '../types/encoder.ts';

export async function checkBackendHealth(): Promise<ServerHealth | null> {
  try {
    const resp = await fetch('/api/health', { cache: 'no-store' });
    if (!resp.ok) return null;
    return (await resp.json()) as ServerHealth;
  } catch {
    return null;
  }
}

export async function browseLocalFile(
  kind: 'video' | 'subtitle' = 'video'
): Promise<{ filePath: string | null; cancelled: boolean }> {
  const resp = await fetch('/api/browse-file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ kind }),
  });
  const data = (await resp.json()) as {
    filePath?: string | null;
    cancelled?: boolean;
    error?: string;
  };
  if (!resp.ok) {
    throw new Error(data.error || 'Failed to open file dialog');
  }
  return {
    filePath: data.filePath ?? null,
    cancelled: Boolean(data.cancelled || !data.filePath),
  };
}

export async function locateLocalFile(
  fileName: string,
  fileSize: number,
  hintDir?: string
): Promise<string | null> {
  const resp = await fetch('/api/locate-file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fileName, fileSize, hintDir }),
  });
  if (!resp.ok) return null;
  const data = (await resp.json()) as { filePath?: string | null };
  return data.filePath ?? null;
}

export async function clearLocalLogs(): Promise<void> {
  try {
    await fetch('/api/logs/clear', { method: 'POST' });
  } catch {
    // ignore if offline
  }
}

export async function probeLocalFile(
  filePath: string,
  container: string
): Promise<{ probe: MediaProbeInfo; suggestedOutputPath: string }> {
  const resp = await fetch('/api/probe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filePath, container }),
  });
  const data = (await resp.json()) as {
    probe?: MediaProbeInfo;
    suggestedOutputPath?: string;
    error?: string;
  };
  if (!resp.ok || !data.probe) {
    throw new Error(data.error || 'Failed to probe file');
  }
  return {
    probe: data.probe,
    suggestedOutputPath: data.suggestedOutputPath || '',
  };
}

export interface PreviewFrameHdrOptions {
  hdrMode: 'none' | 'pq' | 'hlg' | 'dovi5';
  toneMapAlgorithm?: 'hable' | 'mobius' | 'reinhard';
  targetPeakNits?: number;
}

export function getLocalFrameUrl(
  filePath: string,
  timeSec: number,
  deinterlace: DeinterlaceMode,
  hdrOptions?: PreviewFrameHdrOptions
): string {
  const params = new URLSearchParams({
    filePath,
    time: String(Math.max(0, Math.round(timeSec))),
    deinterlace,
  });
  if (hdrOptions && hdrOptions.hdrMode !== 'none') {
    params.set('hdr', hdrOptions.hdrMode);
    if (hdrOptions.toneMapAlgorithm) {
      params.set('tonemap', hdrOptions.toneMapAlgorithm);
    }
    if (hdrOptions.targetPeakNits) {
      params.set('npl', String(Math.round(hdrOptions.targetPeakNits)));
    }
  }
  return `/api/frame?${params.toString()}`;
}

export async function runAutocropRequest(probe: MediaProbeInfo): Promise<CropValues> {
  const resp = await fetch('/api/autocrop', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      filePath: probe.filePath,
      durationSec: probe.durationSec,
      width: probe.width,
      height: probe.height,
    }),
  });
  const data = (await resp.json()) as { crop?: CropValues; error?: string };
  if (!resp.ok || !data.crop) {
    throw new Error(data.error || 'Autocrop failed');
  }
  return data.crop;
}

export async function fetchLocalTools(): Promise<ToolInfo[]> {
  const resp = await fetch('/api/tools', { cache: 'no-store' });
  const data = (await resp.json()) as { tools?: ToolInfo[] };
  return data.tools ?? [];
}

export async function installLocalTool(toolId: ToolId): Promise<ToolInfo[]> {
  const resp = await fetch('/api/tools/install', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ toolId }),
  });
  const data = (await resp.json()) as { tools?: ToolInfo[]; error?: string };
  if (!resp.ok) {
    throw new Error(data.error || `Failed to install ${toolId}`);
  }
  return data.tools ?? [];
}

export async function addLocalQueueJob(config: EncoderConfig): Promise<QueueJob[]> {
  const resp = await fetch('/api/queue', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ config }),
  });
  const data = (await resp.json()) as { queue?: QueueJob[] };
  return data.queue ?? [];
}

export async function toggleLocalQueueJob(id: string): Promise<QueueJob[]> {
  const resp = await fetch(`/api/queue/${encodeURIComponent(id)}/toggle`, { method: 'PATCH' });
  const data = (await resp.json()) as { queue?: QueueJob[] };
  return data.queue ?? [];
}

export async function moveLocalQueueJob(
  id: string,
  direction: 'up' | 'down'
): Promise<QueueJob[]> {
  const resp = await fetch(`/api/queue/${encodeURIComponent(id)}/move`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ direction }),
  });
  const data = (await resp.json()) as { queue?: QueueJob[] };
  return data.queue ?? [];
}

export async function removeLocalQueueJob(id: string): Promise<QueueJob[]> {
  const resp = await fetch(`/api/queue/${encodeURIComponent(id)}`, { method: 'DELETE' });
  const data = (await resp.json()) as { queue?: QueueJob[] };
  return data.queue ?? [];
}

export async function retryLocalQueueJob(id: string, autoStart = true): Promise<QueueJob[]> {
  const resp = await fetch(`/api/queue/${encodeURIComponent(id)}/retry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ autoStart }),
  });
  const data = (await resp.json()) as { queue?: QueueJob[] };
  return data.queue ?? [];
}

export async function redoLocalQueueJobVideo(
  id: string,
  payload: {
    video?: VideoConfig;
    hdr?: HdrConfig;
    filters?: FilterConfig;
    autoStart?: boolean;
  }
): Promise<QueueJob[]> {
  const resp = await fetch(`/api/queue/${encodeURIComponent(id)}/redo-video`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await resp.json()) as { queue?: QueueJob[] };
  return data.queue ?? [];
}

export async function retryLocalFailedQueue(autoStart = true): Promise<QueueJob[]> {
  const resp = await fetch('/api/queue/retry-failed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ autoStart, includeDisabled: true }),
  });
  const data = (await resp.json()) as { queue?: QueueJob[] };
  return data.queue ?? [];
}

export async function clearLocalCompletedQueue(): Promise<QueueJob[]> {
  const resp = await fetch('/api/queue/clear-completed', { method: 'POST' });
  const data = (await resp.json()) as { queue?: QueueJob[] };
  return data.queue ?? [];
}

export async function clearLocalAllQueue(): Promise<QueueJob[]> {
  const resp = await fetch('/api/queue/clear', { method: 'POST' });
  const data = (await resp.json()) as { queue?: QueueJob[] };
  return data.queue ?? [];
}

export async function startLocalQueue(): Promise<void> {
  await fetch('/api/queue/start', { method: 'POST' });
}

export async function pauseLocalQueue(): Promise<void> {
  await fetch('/api/queue/pause', { method: 'POST' });
}

export async function pauseAndHibernateLocalQueue(): Promise<void> {
  await fetch('/api/queue/pause-hibernate', { method: 'POST' });
}

export async function updateLocalQueueSettings(oversizedAction: OversizedAction): Promise<void> {
  await fetch('/api/queue/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oversizedAction }),
  });
}

export async function stopLocalQueue(): Promise<void> {
  await fetch('/api/queue/stop', { method: 'POST' });
}

export async function updateLocalPowerConfig(
  preventSleep: boolean,
  postQueueAction: PostQueueAction
): Promise<void> {
  await fetch('/api/power/config', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ preventSleep, postQueueAction }),
  });
}

export async function triggerLocalPowerAction(action: PostQueueAction): Promise<void> {
  await fetch('/api/power/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action }),
  });
}

export async function readLocalPresetFile(
  filePath: string
): Promise<{ fileName: string; content: string }> {
  const resp = await fetch('/api/read-preset-file', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filePath }),
  });
  const data = (await resp.json()) as { fileName?: string; content?: string; error?: string };
  if (!resp.ok || typeof data.content !== 'string') {
    throw new Error(data.error || 'Failed to read preset file');
  }
  return { fileName: data.fileName || 'preset.json', content: data.content };
}

export async function fetchUpdateStatus(): Promise<AppUpdateState | null> {
  try {
    const resp = await fetch('/api/update/status', { cache: 'no-store' });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { update?: AppUpdateState };
    return data.update ?? null;
  } catch {
    return null;
  }
}

export async function checkForAppUpdates(): Promise<AppUpdateState> {
  const resp = await fetch('/api/update/check', { method: 'POST' });
  const data = (await resp.json()) as { update?: AppUpdateState; error?: string };
  if (!resp.ok || !data.update) {
    throw new Error(data.error || 'Failed to check for updates');
  }
  return data.update;
}

export async function setAppUpdatePolicy(policy: UpdatePolicy): Promise<AppUpdateState> {
  const resp = await fetch('/api/update/policy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ policy }),
  });
  const data = (await resp.json()) as { update?: AppUpdateState; error?: string };
  if (!resp.ok || !data.update) {
    throw new Error(data.error || 'Failed to save update policy');
  }
  return data.update;
}

export async function downloadAppUpdate(): Promise<AppUpdateState> {
  const resp = await fetch('/api/update/download', { method: 'POST' });
  const data = (await resp.json()) as { update?: AppUpdateState; error?: string };
  if (!resp.ok || !data.update) {
    throw new Error(data.error || 'Failed to download update');
  }
  return data.update;
}

export async function applyAppUpdate(): Promise<{
  action: 'restarting' | 'opened_installer';
  stagedFilePath: string;
  update?: AppUpdateState;
}> {
  const resp = await fetch('/api/update/apply', { method: 'POST' });
  const data = (await resp.json()) as {
    ok?: boolean;
    action?: 'restarting' | 'opened_installer';
    stagedFilePath?: string;
    update?: AppUpdateState;
    error?: string;
  };
  if (!resp.ok || !data.action) {
    throw new Error(data.error || 'Failed to apply update');
  }
  return {
    action: data.action,
    stagedFilePath: data.stagedFilePath || '',
    update: data.update,
  };
}
