import { spawn } from 'node:child_process';
import fs from 'node:fs';
import type { Server } from 'node:http';
import net from 'node:net';
import os from 'node:os';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EncoderEngine } from './server/encoderEngine.ts';
import { AppUpdateManager } from './server/updateManager.ts';
import {
  countInstalledToolsFast,
  ensurePortableDirs,
  inspectAllTools,
  installOrUpdateTool,
  IS_WIN,
  LOG_FILE,
  TEMP_DIR,
  TOOLS_DIR,
  WORKSPACE_ROOT,
} from './server/toolManager.ts';
import type {
  DeinterlaceMode,
  EncoderConfig,
  FilterConfig,
  HdrConfig,
  OversizedAction,
  PostQueueAction,
  ToolId,
  UpdatePolicy,
  VideoConfig,
} from './src/types/encoder.ts';

const IS_TAURI_SIDECAR = process.env.TAURI_APP === '1';
const BIND_HOST = IS_TAURI_SIDECAR ? '127.0.0.1' : '0.0.0.0';
const REQUESTED_PORT = process.env.PORT ? Number(process.env.PORT) : 3000;
let activeServer: Server | null = null;
let shuttingDown = false;

const app = express();
app.use(express.json({ limit: '5mb' }));

ensurePortableDirs();

// Active Server-Sent Events clients
const sseClients = new Set<Response>();

function broadcastSse(event: string, payload: unknown): void {
  const frame = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(frame);
    } catch {
      sseClients.delete(res);
    }
  }
}

const engine = new EncoderEngine(broadcastSse);
const updateManager = new AppUpdateManager(
  broadcastSse,
  (level, source, message) => engine.appendLog(level, source, message),
  () => engine.isRunning
);

function normalizeInputPath(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let cleaned = raw.trim().replace(/^["']+|["']+$/g, '').trim();
  if (/^file:\/\//i.test(cleaned)) {
    try {
      cleaned = fileURLToPath(cleaned);
    } catch {
      cleaned = decodeURIComponent(cleaned.replace(/^file:\/\/\/?/i, ''));
    }
  }
  return cleaned;
}

function openNativeFileDialog(kind: 'video' | 'subtitle'): Promise<string | null> {
  return new Promise((resolve, reject) => {
    if (IS_WIN) {
      const filter =
        kind === 'subtitle'
          ? 'Subtitle Files (*.srt;*.ass;*.ssa;*.vtt;*.sup)|*.srt;*.ass;*.ssa;*.vtt;*.sup|All Files (*.*)|*.*'
          : 'Media Files (Video & Audio)|*.mkv;*.mp4;*.mov;*.avi;*.ts;*.m2ts;*.webm;*.wmv;*.flv;*.m4v;*.mp3;*.flac;*.wav;*.opus;*.ogg;*.m4a;*.aac;*.mka;*.wma;*.ac3;*.dts;*.aiff;*.alac|Video Files|*.mkv;*.mp4;*.mov;*.avi;*.ts;*.m2ts;*.webm;*.wmv;*.flv;*.m4v|Audio Files|*.mp3;*.flac;*.wav;*.opus;*.ogg;*.m4a;*.aac;*.mka;*.wma;*.ac3;*.dts;*.aiff;*.alac|All Files (*.*)|*.*';

      const psScript = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
$owner = New-Object System.Windows.Forms.Form
$owner.TopMost = $true
$owner.StartPosition = 'CenterScreen'
$owner.Width = 1
$owner.Height = 1
$owner.ShowInTaskbar = $false
$owner.Opacity = 0
$owner.Show()
$dlg = New-Object System.Windows.Forms.OpenFileDialog
$dlg.Title = 'Muted Noise Media Encoder'
$dlg.Filter = '${filter}'
$dlg.RestoreDirectory = $true
$result = $dlg.ShowDialog($owner)
$owner.Close()
$owner.Dispose()
if ($result -eq [System.Windows.Forms.DialogResult]::OK) {
  [Console]::Out.Write($dlg.FileName)
}
`;
      const child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-STA', '-Command', psScript],
        { shell: false, windowsHide: true }
      );
      let out = '';
      let err = '';
      child.stdout.on('data', (d) => (out += d.toString('utf8')));
      child.stderr.on('data', (d) => (err += d.toString('utf8')));
      child.on('error', reject);
      child.on('close', (code) => {
        const cleaned = out.trim();
        if (cleaned) resolve(cleaned);
        else if (code === 0) resolve(null);
        else reject(new Error(err.trim() || `File dialog exited with code ${code}`));
      });
      return;
    }

    if (process.platform === 'darwin') {
      const prompt =
        kind === 'subtitle'
          ? 'Muted Noise Media Encoder — Select Subtitle'
          : 'Muted Noise Media Encoder — Select Media';
      const child = spawn(
        'osascript',
        ['-e', `POSIX path of (choose file with prompt "${prompt}")`],
        { shell: false }
      );
      let out = '';
      child.stdout.on('data', (d) => (out += d.toString('utf8')));
      child.on('error', () => resolve(null));
      child.on('close', () => resolve(out.trim() || null));
      return;
    }

    // Linux: try zenity (GNOME/GTK), then fall back to kdialog (KDE Plasma)
    const zenityArgs = [
      '--file-selection',
      `--title=${kind === 'subtitle' ? 'Muted Noise Media Encoder — Select Subtitle' : 'Muted Noise Media Encoder'}`,
    ];
    const child = spawn('zenity', zenityArgs, { shell: false });
    let out = '';
    child.stdout.on('data', (d) => (out += d.toString('utf8')));
    child.on('error', () => {
      const kd = spawn(
        'kdialog',
        [
          '--getopenfilename',
          os.homedir(),
          '--title',
          kind === 'subtitle' ? 'Muted Noise Media Encoder — Select Subtitle' : 'Muted Noise Media Encoder',
        ],
        { shell: false }
      );
      let kdOut = '';
      kd.stdout.on('data', (d) => (kdOut += d.toString('utf8')));
      kd.on('error', () => resolve(null));
      kd.on('close', () => resolve(kdOut.trim() || null));
    });
    child.on('close', () => resolve(out.trim() || null));
  });
}

// Health & portable folder diagnostics (fast non-blocking check)
app.get('/api/health', (_req: Request, res: Response) => {
  try {
    const { readyCount, totalCount } = countInstalledToolsFast();
    res.json({
      ok: true,
      platform: process.platform,
      toolsReadyCount: readyCount,
      toolsTotalCount: totalCount,
      toolsDir: TOOLS_DIR,
      tempDir: TEMP_DIR,
      logsFile: LOG_FILE,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});

const SKIP_SEARCH_DIRS = new Set([
  'node_modules',
  '.git',
  '$recycle.bin',
  'system volume information',
  'windows',
  'program files',
  'program files (x86)',
  'programdata',
  'appdata',
  'recovery',
  'perflogs',
]);

function matchesFileExact(
  fullPath: string,
  expectedSize: number,
  expectedMtimeMs?: number
): boolean {
  try {
    const st = fs.statSync(fullPath);
    if (!st.isFile()) return false;
    if (expectedSize > 0 && st.size !== expectedSize) return false;
    if (expectedMtimeMs && expectedMtimeMs > 0) {
      // Allow up to 2s tolerance for FAT/NTFS/browser rounding
      if (Math.abs(st.mtimeMs - expectedMtimeMs) > 2500 && expectedSize === 0) {
        return false;
      }
    }
    return true;
  } catch {
    return false;
  }
}

function scanDirForFile(
  rootDir: string,
  targetName: string,
  expectedSize: number,
  maxDepth: number,
  deadlineMs: number,
  visited: Set<string>
): string | null {
  const targetLower = targetName.toLowerCase();
  const queue: Array<{ dir: string; depth: number }> = [{ dir: rootDir, depth: 0 }];

  while (queue.length > 0) {
    if (Date.now() > deadlineMs) return null;
    const { dir, depth } = queue.shift()!;
    const key = IS_WIN ? dir.toLowerCase() : dir;
    if (visited.has(key)) continue;
    visited.add(key);

    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      const nameLower = entry.name.toLowerCase();
      if (entry.isFile()) {
        if (IS_WIN ? nameLower === targetLower : entry.name === targetName) {
          const full = path.join(dir, entry.name);
          if (matchesFileExact(full, expectedSize)) {
            return full;
          }
        }
      } else if (entry.isDirectory() && depth < maxDepth) {
        if (SKIP_SEARCH_DIRS.has(nameLower) || entry.name.startsWith('.')) continue;
        queue.push({ dir: path.join(dir, entry.name), depth: depth + 1 });
      }
    }
  }
  return null;
}

function queryWindowsIndexAndRecent(
  targetName: string,
  expectedSize: number
): Promise<string | null> {
  if (!IS_WIN) return Promise.resolve(null);
  return new Promise((resolve) => {
    const psScript = `
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$target = $env:MN_FILENAME
$expectedSize = [int64]$env:MN_FILESIZE
$found = $null

# 1. Check Windows Recent shortcuts (.lnk) first (instant for recently opened/viewed files)
try {
  $recentDir = Join-Path $env:APPDATA 'Microsoft\\Windows\\Recent'
  if (Test-Path $recentDir) {
    $shell = New-Object -ComObject WScript.Shell
    $links = Get-ChildItem -LiteralPath $recentDir -Filter '*.lnk' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 80
    foreach ($lnk in $links) {
      try {
        $tp = $shell.CreateShortcut($lnk.FullName).TargetPath
        if ($tp -and ([System.IO.Path]::GetFileName($tp) -ieq $target) -and (Test-Path -LiteralPath $tp -PathType Leaf)) {
          $fi = Get-Item -LiteralPath $tp -ErrorAction SilentlyContinue
          if ($fi -and ($expectedSize -le 0 -or $fi.Length -eq $expectedSize)) {
            $found = $tp
            break
          }
        }
      } catch {}
    }
  }
} catch {}

# 2. Query Windows Search Index (SystemIndex) across indexed drives
if (-not $found) {
  try {
    $escaped = $target.Replace("'", "''")
    $conn = New-Object -ComObject ADODB.Connection
    $conn.Open("Provider=Search.CollatorDSO;Extended Properties='Application=Windows';")
    $rs = New-Object -ComObject ADODB.Recordset
    $sql = "SELECT TOP 10 System.ItemPathDisplay, System.Size FROM SystemIndex WHERE System.FileName = '$escaped'"
    $rs.Open($sql, $conn)
    while (-not $rs.EOF) {
      $p = $rs.Fields.Item("System.ItemPathDisplay").Value
      if ($p -and (Test-Path -LiteralPath $p -PathType Leaf)) {
        $fi = Get-Item -LiteralPath $p -ErrorAction SilentlyContinue
        if ($fi -and ($expectedSize -le 0 -or $fi.Length -eq $expectedSize)) {
          $found = $p
          break
        }
      }
      $rs.MoveNext()
    }
    $rs.Close()
    $conn.Close()
  } catch {}
}

if ($found) { [Console]::Out.Write($found) }
`;
    const child = spawn(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', psScript],
      {
        shell: false,
        windowsHide: true,
        env: {
          ...process.env,
          MN_FILENAME: targetName,
          MN_FILESIZE: String(Math.max(0, Math.floor(expectedSize || 0))),
        },
      }
    );
    let out = '';
    const timer = setTimeout(() => {
      try {
        child.kill();
      } catch {
        // ignore
      }
      resolve(null);
    }, 2500);

    child.stdout.on('data', (d) => (out += d.toString('utf8')));
    child.on('error', () => {
      clearTimeout(timer);
      resolve(null);
    });
    child.on('close', () => {
      clearTimeout(timer);
      const cleaned = out.trim();
      resolve(cleaned && matchesFileExact(cleaned, expectedSize) ? cleaned : null);
    });
  });
}

async function locateLocalFileOnDisk(
  rawFileName: string,
  expectedSize: number,
  hintDir?: string
): Promise<string | null> {
  const safeName = path.basename(rawFileName || '').trim();
  if (!safeName || safeName.includes('\0')) return null;

  const visited = new Set<string>();
  const quickDeadline = Date.now() + 900;

  // Tier 1: Hint directory (last opened file's folder & its parent), common user folders, workspace
  const priorityRoots: Array<{ dir: string; depth: number }> = [];
  if (hintDir && fs.existsSync(hintDir)) {
    priorityRoots.push({ dir: hintDir, depth: 3 });
    const parent = path.dirname(hintDir);
    if (parent && parent !== hintDir) {
      priorityRoots.push({ dir: parent, depth: 3 });
    }
  }
  const home = os.homedir();
  for (const sub of ['Downloads', 'Videos', 'Desktop', 'Documents', 'Movies']) {
    const p = path.join(home, sub);
    if (fs.existsSync(p)) priorityRoots.push({ dir: p, depth: 3 });
  }
  priorityRoots.push({ dir: WORKSPACE_ROOT, depth: 2 });

  for (const root of priorityRoots) {
    const hit = scanDirForFile(root.dir, safeName, expectedSize, root.depth, quickDeadline, visited);
    if (hit) return hit;
  }

  // Tier 2: Windows Recent shortcuts & Windows Search Index
  if (IS_WIN) {
    const indexedHit = await queryWindowsIndexAndRecent(safeName, expectedSize);
    if (indexedHit) return indexedHit;
  }

  // Tier 3: Fast scan of common media/torrent folders across drives (e.g., D:\Torrents, E:\Videos, etc.)
  const driveDeadline = Date.now() + 2000;
  if (IS_WIN) {
    const commonFolders = [
      'Torrents',
      'Downloads',
      'Videos',
      'Video',
      'Movies',
      'Films',
      'Media',
      'Series',
      'TV',
      'Anime',
      'Encode',
      'Incoming',
      'Downloads\\Torrents',
    ];
    for (const letter of ['D', 'E', 'F', 'C', 'G', 'H', 'I', 'J']) {
      if (Date.now() > driveDeadline) break;
      const driveRoot = `${letter}:\\`;
      if (!fs.existsSync(driveRoot)) continue;
      for (const folder of commonFolders) {
        const candidateDir = path.join(driveRoot, folder);
        if (!fs.existsSync(candidateDir)) continue;
        const hit = scanDirForFile(candidateDir, safeName, expectedSize, 4, driveDeadline, visited);
        if (hit) return hit;
      }
      // Also check direct files and 1-level subfolders on non-C data drives
      if (letter !== 'C') {
        const hit = scanDirForFile(driveRoot, safeName, expectedSize, 2, driveDeadline, visited);
        if (hit) return hit;
      }
    }
  }

  return null;
}

// Native OS file dialog (returns real full disk path with UTF-8 support)
app.post('/api/browse-file', async (req: Request, res: Response) => {
  try {
    const kind = req.body?.kind === 'subtitle' ? 'subtitle' : 'video';
    const filePath = await openNativeFileDialog(kind);
    res.json({ filePath, cancelled: !filePath });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    engine.appendLog('error', 'Browse', msg);
    res.status(500).json({ error: msg });
  }
});

// Resolve dropped File (name + byte size) to its real local disk path
app.post('/api/locate-file', async (req: Request, res: Response) => {
  try {
    const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName : '';
    const fileSize = Number(req.body?.fileSize || 0);
    const hintDir =
      typeof req.body?.hintDir === 'string' ? normalizeInputPath(req.body.hintDir) : undefined;
    if (!fileName) {
      res.status(400).json({ error: 'fileName is required' });
      return;
    }
    const filePath = await locateLocalFileOnDisk(fileName, fileSize, hintDir);
    res.json({ filePath });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    engine.appendLog('error', 'Drop', msg);
    res.status(500).json({ error: msg, filePath: null });
  }
});

// SSE real-time stream for ~1% progress, logs, tool download progress, power countdown
app.get('/api/events', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  sseClients.add(res);
  res.write(
    `event: init\ndata: ${JSON.stringify({
      queue: engine.queue,
      isRunning: engine.isRunning,
      isPaused: engine.isPaused,
      oversizedAction: engine.oversizedAction,
      logs: engine.logs.slice(-150),
      updateState: updateManager.getState(),
    })}\n\n`
  );

  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

// Media probe via ./tools/ffprobe
app.post('/api/probe', async (req: Request, res: Response) => {
  try {
    const filePath = normalizeInputPath(req.body?.filePath);
    const container = typeof req.body?.container === 'string' ? req.body.container : 'mkv';
    if (!filePath) {
      res.status(400).json({ error: 'filePath is required' });
      return;
    }
    const probe = await engine.probeFile(filePath);
    const effectiveContainer =
      probe.hasVideo === false && ['mkv', 'mp4', 'mov', 'avi'].includes(container.toLowerCase())
        ? 'opus'
        : container;
    const suggestedOutputPath = engine.resolveNonOverwritingOutputPath(filePath, effectiveContainer);
    res.json({ probe, suggestedOutputPath });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    engine.appendLog('error', 'Probe', msg);
    res.status(400).json({ error: msg });
  }
});

// Read a local .json batch preset file dropped via native desktop drag-and-drop
app.post('/api/read-preset-file', (req: Request, res: Response) => {
  try {
    const filePath = normalizeInputPath(req.body?.filePath);
    if (!filePath) {
      res.status(400).json({ error: 'filePath is required' });
      return;
    }
    if (!/\.json$/i.test(filePath)) {
      res.status(400).json({ error: 'Only .json preset files are supported' });
      return;
    }
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      res.status(400).json({ error: 'Preset path is not a regular file' });
      return;
    }
    if (stat.size > 2 * 1024 * 1024) {
      res.status(400).json({ error: 'Preset file exceeds 2 MB limit' });
      return;
    }
    const content = fs.readFileSync(filePath, 'utf8');
    res.json({ ok: true, fileName: path.basename(filePath), content });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  }
});

// Live full-resolution lossless PNG frame extraction with optional FFmpeg deinterlace & HDR -> SDR tone-mapping
app.get('/api/frame', async (req: Request, res: Response) => {
  const abortController = new AbortController();
  const handleClose = () => {
    if (!res.writableEnded) {
      abortController.abort();
    }
  };
  res.on('close', handleClose);

  try {
    const filePath = normalizeInputPath(req.query.filePath);
    const timeSec = Number(req.query.time || 0);
    const deinterlace = (
      typeof req.query.deinterlace === 'string' ? req.query.deinterlace : 'none'
    ) as DeinterlaceMode;
    const rawHdr = typeof req.query.hdr === 'string' ? req.query.hdr : 'none';
    const hdrMode =
      rawHdr === 'pq' || rawHdr === 'hlg' || rawHdr === 'dovi5' ? rawHdr : 'none';
    const rawToneMap = typeof req.query.tonemap === 'string' ? req.query.tonemap : 'hable';
    const toneMapAlgorithm =
      rawToneMap === 'mobius' || rawToneMap === 'reinhard' ? rawToneMap : 'hable';
    const targetPeakNits = Number(req.query.npl || 100);

    const png = await engine.extractPreviewFrame(filePath, timeSec, {
      deinterlace,
      hdrMode,
      toneMapAlgorithm,
      targetPeakNits: Number.isFinite(targetPeakNits) ? targetPeakNits : 100,
      signal: abortController.signal,
    });

    if (res.writableEnded || abortController.signal.aborted) return;
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(png);
  } catch (err) {
    if (res.writableEnded || abortController.signal.aborted) return;
    res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
  } finally {
    res.off('close', handleClose);
  }
});

// Multi-point FastFlix-style Autocrop
app.post('/api/autocrop', async (req: Request, res: Response) => {
  try {
    const { durationSec, width, height } = req.body as {
      filePath?: string;
      durationSec?: number;
      width?: number;
      height?: number;
    };
    const filePath = normalizeInputPath(req.body?.filePath);
    if (!filePath || !width || !height) {
      res.status(400).json({ error: 'filePath, width, and height are required' });
      return;
    }
    const crop = await engine.detectAutocrop(filePath, durationSec || 60, width, height);
    res.json({ crop });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    engine.appendLog('error', 'Autocrop', msg);
    res.status(400).json({ error: msg });
  }
});

// Queue endpoints
app.get('/api/queue', (_req: Request, res: Response) => {
  res.json({
    queue: engine.queue,
    isRunning: engine.isRunning,
    isPaused: engine.isPaused,
    oversizedAction: engine.oversizedAction,
  });
});

app.post('/api/queue', (req: Request, res: Response) => {
  const config = req.body?.config as EncoderConfig | undefined;
  if (!config) {
    res.status(400).json({ error: 'config is required' });
    return;
  }
  const normalizedConfig: EncoderConfig = {
    ...config,
    inputPath: normalizeInputPath(config.inputPath),
  };
  const job = engine.addJob(normalizedConfig);
  res.json({ job, queue: engine.queue });
});

app.patch('/api/queue/:id/toggle', (req: Request, res: Response) => {
  engine.toggleJobEnabled(String(req.params.id));
  res.json({ queue: engine.queue });
});

app.patch('/api/queue/:id/move', (req: Request, res: Response) => {
  const direction = req.body?.direction === 'up' ? 'up' : 'down';
  engine.moveJob(String(req.params.id), direction);
  res.json({ queue: engine.queue });
});

app.delete('/api/queue/:id', (req: Request, res: Response) => {
  engine.removeJob(String(req.params.id));
  res.json({ queue: engine.queue });
});

app.post('/api/queue/:id/retry', (req: Request, res: Response) => {
  const ok = engine.retryJob(String(req.params.id));
  const autoStart = req.body?.autoStart !== false;
  if (ok && autoStart && !engine.isRunning) {
    void engine.startQueue();
  }
  res.json({ ok, queue: engine.queue });
});

app.post('/api/queue/:id/redo-video', async (req: Request, res: Response) => {
  const { video, hdr, filters, autoStart } = req.body as {
    video?: VideoConfig;
    hdr?: HdrConfig;
    filters?: FilterConfig;
    autoStart?: boolean;
  };
  const updated = await engine.redoVideoOnly(String(req.params.id), { video, hdr, filters });
  if (!updated) {
    res.status(404).json({ ok: false, error: 'Video job not found' });
    return;
  }
  if (autoStart !== false && !engine.isRunning) {
    void engine.startQueue();
  }
  res.json({ ok: true, job: updated, queue: engine.queue });
});

app.post('/api/queue/retry-failed', (req: Request, res: Response) => {
  const count = engine.retryFailedJobs(Boolean(req.body?.includeDisabled ?? true));
  const autoStart = req.body?.autoStart !== false;
  if (count > 0 && autoStart && !engine.isRunning) {
    void engine.startQueue();
  }
  res.json({ ok: count > 0, count, queue: engine.queue });
});

app.post('/api/queue/clear-completed', (_req: Request, res: Response) => {
  engine.clearCompleted();
  res.json({ queue: engine.queue });
});

app.post('/api/queue/clear', (_req: Request, res: Response) => {
  engine.clearAll();
  res.json({ queue: engine.queue });
});

app.post('/api/queue/start', (_req: Request, res: Response) => {
  void engine.startQueue();
  res.json({ ok: true });
});

app.post('/api/queue/pause', async (_req: Request, res: Response) => {
  await engine.pauseQueue();
  res.json({ ok: true, queue: engine.queue });
});

app.post('/api/queue/pause-hibernate', async (_req: Request, res: Response) => {
  await engine.pauseAndHibernate();
  res.json({ ok: true, queue: engine.queue });
});

const VALID_OVERSIZED_ACTIONS = new Set<OversizedAction>(['warn', 'pause', 'pause_hibernate']);

app.post('/api/queue/settings', (req: Request, res: Response) => {
  const raw = req.body?.oversizedAction as OversizedAction;
  const oversizedAction: OversizedAction = VALID_OVERSIZED_ACTIONS.has(raw) ? raw : 'warn';
  engine.setOversizedAction(oversizedAction);
  res.json({ ok: true, oversizedAction: engine.oversizedAction });
});

app.post('/api/queue/stop', async (_req: Request, res: Response) => {
  await engine.stopQueue();
  res.json({ ok: true, queue: engine.queue });
});

// Power management
const VALID_POWER_ACTIONS = new Set<PostQueueAction>(['none', 'sleep', 'hibernate', 'shutdown']);

app.post('/api/power/config', (req: Request, res: Response) => {
  const preventSleep = Boolean(req.body?.preventSleep);
  const rawAction = req.body?.postQueueAction as PostQueueAction;
  const postQueueAction: PostQueueAction = VALID_POWER_ACTIONS.has(rawAction) ? rawAction : 'none';
  engine.setPowerConfig(preventSleep, postQueueAction);
  res.json({ ok: true });
});

app.post('/api/power/execute', (req: Request, res: Response) => {
  const rawAction = req.body?.action as PostQueueAction;
  if (!VALID_POWER_ACTIONS.has(rawAction)) {
    res.status(400).json({ error: 'Invalid power action' });
    return;
  }
  engine.executePowerAction(rawAction);
  res.json({ ok: true });
});

// Portable Tools Manager & Updater
app.get('/api/tools', async (_req: Request, res: Response) => {
  try {
    const tools = await inspectAllTools();
    res.json({ tools });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    engine.appendLog('error', 'Tools', msg);
    res.status(500).json({ error: msg, tools: [] });
  }
});

app.post('/api/tools/install', async (req: Request, res: Response) => {
  const toolId = req.body?.toolId as ToolId | undefined;
  if (!toolId) {
    res.status(400).json({ error: 'toolId is required' });
    return;
  }
  try {
    const updated = await installOrUpdateTool(
      toolId,
      (stage, percent, message, logToFile = true) => {
        broadcastSse('tool_progress', { toolId, stage, percent, message });
        if (logToFile) {
          engine.appendLog('info', 'Tools', `[${toolId}] ${message}`);
        }
      }
    );
    const tools = await inspectAllTools();
    res.json({ tool: updated, tools });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    engine.appendLog('error', 'Tools', `[${toolId}] ${msg}`);
    res.status(400).json({ error: msg });
  }
});

// Application Auto-Updater (Zero GitHub API rate limits via static latest.json + SHA-256 verification)
app.get('/api/update/status', (_req: Request, res: Response) => {
  res.json({ update: updateManager.getState() });
});

app.post('/api/update/check', async (_req: Request, res: Response) => {
  const update = await updateManager.checkForUpdates({ silent: false });
  res.json({ update });
});

app.post('/api/update/policy', (req: Request, res: Response) => {
  try {
    const policy = req.body?.policy as UpdatePolicy;
    const update = updateManager.setPolicy(policy);
    res.json({ update });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: msg });
  }
});

app.post('/api/update/download', async (_req: Request, res: Response) => {
  try {
    const update = await updateManager.downloadUpdate();
    res.json({ update });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    res.status(400).json({ error: msg, update: updateManager.getState() });
  }
});

app.post('/api/update/apply', async (_req: Request, res: Response) => {
  try {
    const result = await updateManager.applyStagedUpdate();
    res.json({ ok: true, ...result, update: updateManager.getState() });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const statusCode = /encoding job is actively running/i.test(msg) ? 409 : 400;
    res.status(statusCode).json({ ok: false, error: msg, update: updateManager.getState() });
  }
});

// Logs
app.get('/api/logs', (_req: Request, res: Response) => {
  res.json({ logs: engine.logs });
});

app.post('/api/logs/clear', (_req: Request, res: Response) => {
  engine.clearLogs();
  res.json({ ok: true });
});

function triggerCleanShutdown(): void {
  if (shuttingDown) return;
  shuttingDown = true;
  void engine.shutdownCleanly().finally(() => {
    if (activeServer) {
      activeServer.close(() => process.exit(0));
    } else {
      process.exit(0);
    }
    setTimeout(() => process.exit(0), 2000).unref();
  });
}

// Graceful shutdown endpoint invoked by Tauri desktop shell on user-confirmed exit
app.post('/api/shutdown', async (_req: Request, res: Response) => {
  if (!shuttingDown) {
    shuttingDown = true;
    try {
      await engine.shutdownCleanly();
    } catch {
      // Proceed with shutdown even if cleanup threw
    }
  }
  res.json({ ok: true });
  setTimeout(() => {
    if (activeServer) {
      activeServer.close(() => process.exit(0));
    } else {
      process.exit(0);
    }
    setTimeout(() => process.exit(0), 1000).unref();
  }, 80).unref();
});

function isPortAvailable(port: number, host: string): Promise<boolean> {
  return new Promise((resolve) => {
    const tester = net
      .createServer()
      .once('error', () => resolve(false))
      .once('listening', () => {
        tester.close(() => resolve(true));
      })
      .listen(port, host);
  });
}

async function resolveBindPort(): Promise<number> {
  // Respect explicit PORT env (Tauri passes OS-allocated ephemeral port; AI Studio uses 3000)
  if (process.env.PORT && Number.isFinite(REQUESTED_PORT) && REQUESTED_PORT > 0) {
    return REQUESTED_PORT;
  }
  const basePort = Number.isFinite(REQUESTED_PORT) && REQUESTED_PORT > 0 ? REQUESTED_PORT : 3000;
  for (let candidate = basePort; candidate < basePort + 100; candidate++) {
    if (await isPortAvailable(candidate, BIND_HOST)) {
      if (candidate !== basePort) {
        console.log(
          `Port ${basePort} is occupied by another app — automatically switched to free port ${candidate}.`
        );
      }
      return candidate;
    }
  }
  return 0; // Let OS assign any free ephemeral port
}

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        watch:
          process.env.DISABLE_HMR === 'true'
            ? null
            : {
                ignored: ['**/temp/**', '**/logs/**', '**/tools/**', '**/session.json*', '**/src-tauri/**'],
              },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = process.env.APP_DIST_DIR
      ? path.resolve(process.env.APP_DIST_DIR)
      : path.resolve(WORKSPACE_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const bindPort = await resolveBindPort();
  activeServer = app.listen(bindPort, BIND_HOST, () => {
    const addr = activeServer?.address();
    const actualPort = typeof addr === 'object' && addr ? addr.port : bindPort;
    console.log(`Muted Noise Media Encoder running at http://localhost:${actualPort}`);
    console.log(`SERVER_READY_PORT=${actualPort}`);
  });

  process.once('SIGINT', triggerCleanShutdown);
  process.once('SIGTERM', triggerCleanShutdown);
}

void startServer();
