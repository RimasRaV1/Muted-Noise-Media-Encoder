import { execFile, spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  buildTritiumParamsArgs,
  buildVideoFilterChain,
  computePlannedDimensions,
  computeTargetBitrateBudget,
  estimateNonVideoOverhead,
  formatFileSize,
  getCalibrationAnalysisMode,
  getEffectiveRateControlMode,
  getTritiumTargetStrategy,
  getVideoPasses,
  isSdrToHdrActive,
} from '../src/utils/encoderMath.ts';
import { generateSdrToHdrCubeLut } from '../src/utils/sdrToHdr.ts';
import type {
  ActiveTaskKind,
  ActiveTaskProgress,
  AudioTrackConfig,
  CalibrationAnalysisMode,
  CropValues,
  DeinterlaceMode,
  EncoderConfig,
  FilterConfig,
  HdrConfig,
  HdrFormat,
  LogEntry,
  LogLevel,
  MediaProbeInfo,
  OversizedAction,
  PostQueueAction,
  QueueJob,
  TritiumTemplate,
  VideoConfig,
} from '../src/types/encoder.ts';
import {
  ensurePortableDirs,
  getToolBinaryPath,
  IS_WIN,
  isPathInsideDir,
  LOG_FILE,
  SESSION_FILE,
  TEMP_DIR,
} from './toolManager.ts';

const execFileAsync = promisify(execFile);

const OOM_ERROR_RE =
  /SvtMalloc\[fatal\]|allocate memory failed|out of memory|Cannot allocate memory|ENOMEM/i;

const CORRUPT_MUX_ERROR_RE =
  /corrupt input packet|Error when reformatting data of a packet|Invalid data found when processing input|Error submitting a packet to the muxer|Error muxing a packet/i;

interface IvfChunkValidationResult {
  valid: boolean;
  frameCount: number;
  bytes: number;
  reason?: string;
}

/**
 * Fast streaming binary validator for SVT-AV1 IVF chunks.
 * Verifies the 32-byte DKIF/AV01 header, every 12-byte IVF frame record up to exact EOF,
 * and every AV1 OBU header + LEB128 size inside each frame (matching FFmpeg ivfdec + matroskaenc).
 */
function validateIvfAv1Chunk(
  filePath: string,
  expectedMinFrames?: number
): IvfChunkValidationResult {
  let fd: number | null = null;
  try {
    const stat = fs.statSync(filePath);
    const fileSize = stat.size;
    if (fileSize <= 512) {
      return { valid: false, frameCount: 0, bytes: fileSize, reason: `file too small (${fileSize} B)` };
    }

    fd = fs.openSync(filePath, 'r');
    const hdr = Buffer.allocUnsafe(32);
    if (fs.readSync(fd, hdr, 0, 32, 0) < 32) {
      return { valid: false, frameCount: 0, bytes: fileSize, reason: 'truncated IVF file header' };
    }
    if (hdr.toString('ascii', 0, 4) !== 'DKIF') {
      return { valid: false, frameCount: 0, bytes: fileSize, reason: 'invalid IVF magic (missing DKIF)' };
    }
    const headerSize = hdr.readUInt16LE(6);
    if (headerSize < 32 || headerSize > fileSize) {
      return { valid: false, frameCount: 0, bytes: fileSize, reason: `invalid IVF header size (${headerSize})` };
    }
    const fourcc = hdr.toString('ascii', 8, 12);
    if (fourcc !== 'AV01') {
      return { valid: false, frameCount: 0, bytes: fileSize, reason: `unexpected IVF FourCC "${fourcc}"` };
    }
    const width = hdr.readUInt16LE(12);
    const height = hdr.readUInt16LE(14);
    if (width === 0 || height === 0) {
      return { valid: false, frameCount: 0, bytes: fileSize, reason: `invalid dimensions (${width}x${height})` };
    }

    const frameHdr = Buffer.allocUnsafe(12);
    let frameBuf = Buffer.allocUnsafe(256 * 1024);
    let pos = headerSize;
    let frameCount = 0;

    while (pos < fileSize) {
      if (pos + 12 > fileSize) {
        return {
          valid: false,
          frameCount,
          bytes: fileSize,
          reason: `truncated IVF frame header at frame #${frameCount}`,
        };
      }
      if (fs.readSync(fd, frameHdr, 0, 12, pos) < 12) {
        return {
          valid: false,
          frameCount,
          bytes: fileSize,
          reason: `short read on IVF frame header at frame #${frameCount}`,
        };
      }
      const frameSize = frameHdr.readUInt32LE(0);
      if (frameSize === 0) {
        return {
          valid: false,
          frameCount,
          bytes: fileSize,
          reason: `zero-length IVF frame at frame #${frameCount}`,
        };
      }
      const payloadStart = pos + 12;
      if (payloadStart + frameSize > fileSize) {
        return {
          valid: false,
          frameCount,
          bytes: fileSize,
          reason: `truncated IVF frame #${frameCount} (declares ${frameSize} B, only ${fileSize - payloadStart} B remain)`,
        };
      }
      if (frameSize > frameBuf.length) {
        frameBuf = Buffer.allocUnsafe(frameSize);
      }
      const bytesRead = fs.readSync(fd, frameBuf, 0, frameSize, payloadStart);
      if (bytesRead < frameSize) {
        return {
          valid: false,
          frameCount,
          bytes: fileSize,
          reason: `short read on IVF frame #${frameCount} payload`,
        };
      }

      // Walk every AV1 OBU inside the frame payload (AV1 Spec 5.3.1 / FFmpeg ff_av1_filter_obus_buf)
      let p = 0;
      while (p < frameSize) {
        const obuHeader = frameBuf[p++];
        if ((obuHeader & 0x80) !== 0) {
          return {
            valid: false,
            frameCount,
            bytes: fileSize,
            reason: `corrupt AV1 OBU forbidden bit at frame #${frameCount} (byte ${p - 1})`,
          };
        }
        const obuExtensionFlag = (obuHeader & 0x04) !== 0;
        const obuHasSizeField = (obuHeader & 0x02) !== 0;
        if (obuExtensionFlag) {
          if (p >= frameSize) {
            return {
              valid: false,
              frameCount,
              bytes: fileSize,
              reason: `truncated AV1 OBU extension header at frame #${frameCount}`,
            };
          }
          p++;
        }
        if (!obuHasSizeField) {
          p = frameSize;
          break;
        }
        let obuSize = 0;
        let lebBytes = 0;
        let more = true;
        while (more) {
          if (p >= frameSize || lebBytes >= 8) {
            return {
              valid: false,
              frameCount,
              bytes: fileSize,
              reason: `invalid LEB128 AV1 OBU size at frame #${frameCount}`,
            };
          }
          const b = frameBuf[p++];
          obuSize += (b & 0x7f) * 2 ** (lebBytes * 7);
          more = (b & 0x80) !== 0;
          lebBytes++;
        }
        if (p + obuSize > frameSize) {
          return {
            valid: false,
            frameCount,
            bytes: fileSize,
            reason: `AV1 OBU payload overrun at frame #${frameCount} (${obuSize} B exceeds frame boundary)`,
          };
        }
        p += obuSize;
      }

      pos = payloadStart + frameSize;
      frameCount++;
    }

    if (frameCount === 0) {
      return { valid: false, frameCount: 0, bytes: fileSize, reason: 'IVF contains 0 video frames' };
    }
    if (expectedMinFrames && expectedMinFrames >= 10 && frameCount < Math.floor(expectedMinFrames * 0.5)) {
      return {
        valid: false,
        frameCount,
        bytes: fileSize,
        reason: `truncated chunk frame count (${frameCount} frames vs expected ~${expectedMinFrames})`,
      };
    }

    return { valid: true, frameCount, bytes: fileSize };
  } catch (err) {
    return {
      valid: false,
      frameCount: 0,
      bytes: 0,
      reason: err instanceof Error ? err.message : String(err),
    };
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
  }
}

interface SvtOomTier {
  lp: number;
  lookahead: number;
  ffmpegThreads: number;
}

const SVT_OOM_SAFE_TIERS: readonly SvtOomTier[] = [
  { lp: 3, lookahead: 33, ffmpegThreads: 2 }, // Tier 1: ~2.2–2.8 GB @ 4K 10-bit
  { lp: 2, lookahead: 24, ffmpegThreads: 2 }, // Tier 2: ~1.5–2.0 GB @ 4K 10-bit
  { lp: 1, lookahead: 16, ffmpegThreads: 2 }, // Tier 3: ~1.0–1.4 GB @ 4K 10-bit
  { lp: 1, lookahead: 8, ffmpegThreads: 1 },  // Tier 4: ~0.7–1.0 GB emergency rescue
];

interface TritiumMemoryBudget {
  effectiveWorkers: number;
  svtLp: number | null;
  svtLookaheadCap: number | null;
  ffmpegDecodeThreads: number;
  freeRamGb: number;
  totalRamGb: number;
  isUhd4k: boolean;
}

function hasCliFlag(args: string[], flag: string): boolean {
  return args.some((a) => a === flag || a.startsWith(`${flag}=`));
}

function setOrReplaceCliFlag(args: string[], flag: string, value: string): string[] {
  const out: string[] = [];
  let replaced = false;
  for (let i = 0; i < args.length; i++) {
    const cur = args[i];
    if (cur === flag) {
      out.push(flag, value);
      if (i + 1 < args.length) i++;
      replaced = true;
    } else if (cur.startsWith(`${flag}=`)) {
      out.push(flag, value);
      replaced = true;
    } else {
      out.push(cur);
    }
  }
  if (!replaced) {
    out.push(flag, value);
  }
  return out;
}

function getSvtTierConfig(
  budget: TritiumMemoryBudget,
  oomTier: number,
  maxClipLookahead?: number | null
): { lp: number | null; lookahead: number | null; ffmpegThreads: number } {
  const clampLa = (la: number | null): number | null => {
    if (maxClipLookahead && maxClipLookahead > 0) {
      return la !== null ? Math.min(la, maxClipLookahead) : maxClipLookahead;
    }
    return la;
  };

  if (oomTier <= 0) {
    return {
      lp: budget.svtLp,
      lookahead: clampLa(budget.svtLookaheadCap),
      ffmpegThreads: budget.ffmpegDecodeThreads,
    };
  }

  const tier = SVT_OOM_SAFE_TIERS[Math.min(oomTier - 1, SVT_OOM_SAFE_TIERS.length - 1)];
  const lp = budget.svtLp !== null ? Math.min(budget.svtLp, tier.lp) : tier.lp;
  const laBase =
    budget.svtLookaheadCap !== null
      ? Math.min(budget.svtLookaheadCap, tier.lookahead)
      : tier.lookahead;
  return {
    lp,
    lookahead: clampLa(laBase),
    ffmpegThreads: Math.min(budget.ffmpegDecodeThreads, tier.ffmpegThreads),
  };
}

function nextSafeOomTier(
  currentTier: number,
  budget: TritiumMemoryBudget,
  maxClipLookahead?: number | null
): number {
  const cur = getSvtTierConfig(budget, currentTier, maxClipLookahead);
  for (let t = Math.max(1, currentTier + 1); t <= SVT_OOM_SAFE_TIERS.length; t++) {
    const cand = getSvtTierConfig(budget, t, maxClipLookahead);
    const lpLower =
      cand.lp !== null && (cur.lp === null || cand.lp < cur.lp);
    const laLower =
      cand.lookahead !== null && (cur.lookahead === null || cand.lookahead < cur.lookahead);
    if (lpLower || laLower || t === SVT_OOM_SAFE_TIERS.length) {
      return t;
    }
  }
  return SVT_OOM_SAFE_TIERS.length;
}

function applySvtMemoryTier(
  params: string[],
  budget: TritiumMemoryBudget,
  oomTier: number,
  maxClipLookahead?: number | null
): { args: string[]; lp: number | null; lookahead: number | null; ffmpegThreads: number } {
  const cfg = getSvtTierConfig(budget, oomTier, maxClipLookahead);
  let next = params;
  if (cfg.lp !== null) {
    next = setOrReplaceCliFlag(next, '--lp', String(cfg.lp));
  }
  if (cfg.lookahead !== null) {
    next = setOrReplaceCliFlag(next, '--lookahead', String(cfg.lookahead));
  }
  return { args: next, ...cfg };
}

function computeTritiumMemoryBudget(
  requestedWorkers: number,
  outputPixels: number,
  baseSvtArgs: string[]
): TritiumMemoryBudget {
  const totalCpus = Math.max(2, os.cpus().length || 4);
  const totalRamGb = os.totalmem() / 1024 ** 3;
  const freeRamGb = os.freemem() / 1024 ** 3;
  // Windows needs extra headroom for OS page/heap fragmentation + WebView2 + FFmpeg decoder
  const usableRamGb = IS_WIN
    ? Math.max(1.5, freeRamGb - 1.8)
    : Math.max(1.5, Math.max(freeRamGb - 1.5, totalRamGb * 0.5));

  const isUhd4k = outputPixels >= 3_500_000;
  const isQhd1440 = outputPixels >= 2_000_000;
  // 4K 10-bit SVT-AV1-Tritium (with variance-boost + grain + sharp-tx) needs ~4.5 GB per worker to stay OOM-safe
  const estRamPerWorkerGb = isUhd4k ? 4.5 : isQhd1440 ? 2.2 : 1.1;

  const maxWorkersByRam = Math.max(1, Math.floor(usableRamGb / estRamPerWorkerGb));
  const effectiveWorkers = Math.max(1, Math.min(requestedWorkers, maxWorkersByRam));

  const userSetLp = hasCliFlag(baseSvtArgs, '--lp');
  const userSetLookahead = hasCliFlag(baseSvtArgs, '--lookahead');

  let svtLp: number | null = null;
  let svtLookaheadCap: number | null = null;
  const ramPerWorkerGb = usableRamGb / effectiveWorkers;

  if (!userSetLp) {
    const rawPerWorkerCpus = Math.max(2, Math.floor(totalCpus / effectiveWorkers));
    if (isUhd4k) {
      const lpCap =
        ramPerWorkerGb < 3.0
          ? 2
          : ramPerWorkerGb < 6.5
            ? 3
            : ramPerWorkerGb < 9.5
              ? 4
              : ramPerWorkerGb < 13.5
                ? 6
                : effectiveWorkers > 1
                  ? 6
                  : 8;
      svtLp = Math.min(rawPerWorkerCpus, lpCap);
    } else if (isQhd1440) {
      const lpCap = ramPerWorkerGb < 3.5 ? 4 : ramPerWorkerGb < 6.5 ? 6 : 8;
      svtLp = Math.min(rawPerWorkerCpus, lpCap);
    } else if (effectiveWorkers > 1) {
      svtLp = Math.min(rawPerWorkerCpus, 8);
    } else {
      svtLp = Math.min(rawPerWorkerCpus, 12);
    }
  }

  if (!userSetLookahead) {
    if (isUhd4k) {
      // SVT-AV1-Tritium defaults to 120-frame lookahead which consumes >6-8 GB at 4K 10-bit;
      // cap lookahead progressively unless abundant RAM per worker is available.
      if (ramPerWorkerGb < 3.0) {
        svtLookaheadCap = 24;
      } else if (ramPerWorkerGb < 6.5) {
        svtLookaheadCap = 33;
      } else if (ramPerWorkerGb < 10.5) {
        svtLookaheadCap = 40;
      } else if (ramPerWorkerGb < 14.5) {
        svtLookaheadCap = 60;
      }
    } else if (isQhd1440 && ramPerWorkerGb < 3.5) {
      svtLookaheadCap = 40;
    }
  }

  const ffmpegDecodeThreads = Math.max(
    2,
    Math.min(isUhd4k && ramPerWorkerGb < 6.5 ? 2 : 4, Math.floor(totalCpus / effectiveWorkers))
  );

  return {
    effectiveWorkers,
    svtLp,
    svtLookaheadCap,
    ffmpegDecodeThreads,
    freeRamGb,
    totalRamGb,
    isUhd4k,
  };
}

type EventBroadcast = (event: string, payload: unknown) => void;

interface SegmentPlanItem {
  index: number;
  startFrame: number;
  endFrame: number;
  frameCount: number;
  startPts: number;
  midpointPts: number;
  seekOffsetSec: number;
}

interface JobCheckpoint {
  jobId: string;
  configSignature: string;
  extractedRpuPath: string | null;
  rpuFrameCount: number | null;
  extractedHdr10pPath: string | null;
  encodedAudioPaths?: Record<number, string>;
  totalSourceFrames: number | null;
  segments: SegmentPlanItem[] | null;
  completedChunks: number[];
  encodedVideoPath: string | null;
  calibratedGlobalCrf?: number | null;
  calibrationMode?: CalibrationAnalysisMode | null;
  chunkComplexityWeights?: number[] | null;
  lastError?: string | null;
  updatedAt: string;
}

interface PersistedSession {
  version: 1;
  updatedAt: string;
  preventSleep: boolean;
  postQueueAction: PostQueueAction;
  oversizedAction?: OversizedAction;
  queue: QueueJob[];
}

const ANSI_ESCAPE_RE = new RegExp(`${String.fromCharCode(27)}\\[[0-9;?]*[a-zA-Z]`, 'g');

function stripAnsi(str: string): string {
  return str.replace(ANSI_ESCAPE_RE, '');
}

function formatEta(totalSeconds: number): string {
  const sec = Math.max(0, Math.round(totalSeconds));
  const hrs = Math.floor(sec / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  const secs = sec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function writeJsonAtomic(filePath: string, payload: unknown): void {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function buildTempOutputPath(finalOutputPath: string): string {
  const parsed = path.parse(finalOutputPath);
  const ext = parsed.ext || '.mkv';
  return path.join(parsed.dir, `${parsed.name}.tmp${ext}`);
}

function getJobTempDir(jobId: string): string {
  return path.resolve(TEMP_DIR, `job_${jobId.replace(/[^a-zA-Z0-9]/g, '')}`);
}

function computeJobSignature(cfg: EncoderConfig): string {
  const sigObj = {
    inputPath: cfg.inputPath,
    container: cfg.container,
    video: cfg.video,
    hdr: cfg.hdr,
    filters: {
      deinterlace: cfg.filters.deinterlace,
      flip: cfg.filters.flip,
      rotate: cfg.filters.rotate,
      crop: cfg.filters.crop,
      resizePreset: cfg.filters.resizePreset,
      customWidth: cfg.filters.customWidth,
      customHeight: cfg.filters.customHeight,
      maintainAspect: cfg.filters.maintainAspect,
    },
  };
  return crypto.createHash('sha256').update(JSON.stringify(sigObj)).digest('hex').slice(0, 24);
}

async function safeRemovePath(targetPath: string, retries = 3): Promise<void> {
  for (let i = 0; i < retries; i++) {
    try {
      if (fs.existsSync(targetPath)) {
        fs.rmSync(targetPath, { recursive: true, force: true });
      }
      return;
    } catch {
      if (i < retries - 1) {
        await new Promise((r) => setTimeout(r, 250 * (i + 1)));
      }
    }
  }
}

async function killProcessTree(proc: ChildProcess | undefined | null): Promise<void> {
  if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;
  const waitForClose = new Promise<void>((resolve) => {
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve();
      }
    };
    proc.once('close', finish);
    proc.once('exit', finish);
    setTimeout(finish, 2500);
  });

  if (IS_WIN && proc.pid) {
    const taskkill = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
    await execFileAsync(taskkill, ['/PID', String(proc.pid), '/T', '/F'], {
      timeout: 4000,
      windowsHide: true,
    }).catch(() => {});
    if (proc.exitCode === null) {
      try {
        proc.kill('SIGKILL');
      } catch {
        // ignore
      }
    }
  } else {
    try {
      proc.kill('SIGTERM');
    } catch {
      // ignore
    }
    setTimeout(() => {
      if (proc.exitCode === null) {
        try {
          proc.kill('SIGKILL');
        } catch {
          // ignore
        }
      }
    }, 800);
  }
  await waitForClose;
}

function getChunkFileName(index: number): string {
  return `chunk_${String(index).padStart(4, '0')}.ivf`;
}

function inspectSegmentProgressOnDisk(
  jobTempDir: string,
  cp: JobCheckpoint | null
): { doneChunks: number; totalChunks: number; progressPct: number } | null {
  try {
    const chunksDir = path.join(jobTempDir, 'chunks');
    if (!fs.existsSync(chunksDir)) return null;

    const totalChunks = Array.isArray(cp?.segments) ? cp.segments.length : 0;
    const files = fs.readdirSync(chunksDir);
    let doneChunks = 0;
    for (const f of files) {
      if (!/^chunk_\d{4}\.ivf$/i.test(f)) continue;
      try {
        const stat = fs.statSync(path.join(chunksDir, f));
        if (stat.size > 512) doneChunks++;
      } catch {
        // ignore stat errors
      }
    }
    if (doneChunks <= 0) return null;

    const progressPct =
      totalChunks > 0
        ? Math.min(94, Math.round((doneChunks / totalChunks) * 94 * 10) / 10)
        : 0;
    return { doneChunks, totalChunks, progressPct };
  } catch {
    return null;
  }
}

function migrateLegacyJobConfig(job: QueueJob): QueueJob {
  const nextJob: QueueJob = { ...job };
  const rawVideo = nextJob.config?.video as unknown as Record<string, unknown> | undefined;
  if (!rawVideo) return nextJob;

  const videoCopy = { ...rawVideo };
  if (!videoCopy.segmentation) {
    videoCopy.segmentation = {
      enabled: true,
      workers: 2,
      chunkDurationSec: 60,
      autoResume: true,
    };
  }

  const rawTritium = videoCopy.tritium as Record<string, unknown> | undefined;
  if (rawTritium) {
    const tplRaw = String(rawTritium.template || 'good_quality');
    const migratedTpl: TritiumTemplate =
      tplRaw === 'live_action'
        ? 'good_quality'
        : tplRaw === 'fast'
          ? 'small_file'
          : (tplRaw as TritiumTemplate);
    videoCopy.tritium = {
      ...rawTritium,
      template: migratedTpl,
      lookahead: typeof rawTritium.lookahead === 'number' ? rawTritium.lookahead : -1,
      fastDecode: typeof rawTritium.fastDecode === 'number' ? rawTritium.fastDecode : 0,
      keyint: typeof rawTritium.keyint === 'number' ? rawTritium.keyint : -1,
    };
  }

  nextJob.config = {
    ...nextJob.config,
    video: videoCopy as unknown as EncoderConfig['video'],
  };
  return nextJob;
}

function buildKeyframeSegments(
  packetPts: number[],
  keyframeIndices: number[],
  fps: number,
  targetChunkSec: number
): SegmentPlanItem[] {
  const totalFrames = packetPts.length;
  if (totalFrames <= 0) return [];

  const safeFps = Number.isFinite(fps) && fps > 0 ? fps : 24;
  const clampedTargetSec = Math.max(10, Math.min(600, targetChunkSec || 60));
  const targetFrames = Math.max(Math.round(safeFps * 10), Math.round(safeFps * clampedTargetSec));
  const minTailFrames = Math.max(Math.round(safeFps * 5), Math.round(targetFrames * 0.35));

  const sortedKeyframes = Array.from(
    new Set([0, ...keyframeIndices.filter((k) => k > 0 && k < totalFrames)])
  ).sort((a, b) => a - b);

  const boundaries: number[] = [0];
  let currentStart = 0;

  for (let i = 1; i < sortedKeyframes.length; i++) {
    const kf = sortedKeyframes[i];
    if (kf - currentStart >= targetFrames && totalFrames - kf >= minTailFrames) {
      boundaries.push(kf);
      currentStart = kf;
    }
  }

  const firstPts = packetPts[0];
  const segments: SegmentPlanItem[] = [];

  for (let i = 0; i < boundaries.length; i++) {
    const startFrame = boundaries[i];
    const endFrame = i + 1 < boundaries.length ? boundaries[i + 1] - 1 : totalFrames - 1;
    const frameCount = endFrame - startFrame + 1;
    const startPts = packetPts[startFrame];

    let midpointPts = 0;
    let seekOffsetSec = 0;

    if (startFrame > 0) {
      const prevPts = packetPts[startFrame - 1];
      midpointPts = (prevPts + startPts) / 2;

      // Pick a keyframe strictly before startFrame (at least ~1.5s earlier if available)
      // so fast input seek (-ss) always lands cleanly before startFrame even on open-GOP HEVC.
      let seekKfIdx = 0;
      for (let k = sortedKeyframes.length - 1; k >= 0; k--) {
        const candidate = sortedKeyframes[k];
        if (candidate < startFrame) {
          seekKfIdx = candidate;
          if (startPts - packetPts[candidate] >= 1.5) {
            break;
          }
        }
      }
      const seekKfPts = packetPts[seekKfIdx];
      seekOffsetSec = Math.max(0, seekKfPts - firstPts - 0.25);
    }

    segments.push({
      index: i,
      startFrame,
      endFrame,
      frameCount,
      startPts,
      midpointPts,
      seekOffsetSec,
    });
  }

  return segments;
}

export class EncoderEngine {
  public queue: QueueJob[] = [];
  public logs: LogEntry[] = [];
  public isRunning = false;
  public isPaused = false;
  public preventSleep = true;
  public postQueueAction: PostQueueAction = 'none';
  public oversizedAction: OversizedAction = 'warn';

  private activeChildren = new Set<ChildProcess>();
  private activeJobId: string | null = null;
  private keepAwakeProc: ChildProcess | null = null;
  private queueLoopPromise: Promise<void> | null = null;
  private broadcast: EventBroadcast;
  private lastSessionSaveMs = 0;
  private previewFrameCache = new Map<string, { buffer: Buffer; size: number }>();
  private previewFrameCacheBytes = 0;
  private static readonly MAX_PREVIEW_CACHE_BYTES = 64 * 1024 * 1024;
  private static readonly MAX_PREVIEW_CACHE_ENTRIES = 12;

  constructor(broadcast: EventBroadcast) {
    this.broadcast = broadcast;
    ensurePortableDirs();
    try {
      if (fs.existsSync(LOG_FILE) && fs.statSync(LOG_FILE).size > 1024 * 1024) {
        fs.writeFileSync(LOG_FILE, '', 'utf8');
      }
    } catch {
      // Ignore disk rotation issues
    }
    this.appendLog('info', 'System', 'Muted Noise Media Encoder local bridge initialized.');
    this.loadAndReconcileSessionFromDisk();
  }

  private saveSessionToDisk(force = false): void {
    const now = Date.now();
    if (!force && now - this.lastSessionSaveMs < 3000) return;
    this.lastSessionSaveMs = now;
    try {
      const payload: PersistedSession = {
        version: 1,
        updatedAt: new Date().toISOString(),
        preventSleep: this.preventSleep,
        postQueueAction: this.postQueueAction,
        oversizedAction: this.oversizedAction,
        queue: this.queue,
      };
      writeJsonAtomic(SESSION_FILE, payload);
    } catch {
      // Ignore disk write issues if workspace is read-only
    }
  }

  private loadAndReconcileSessionFromDisk(): void {
    try {
      if (!fs.existsSync(SESSION_FILE)) return;
      const raw = fs.readFileSync(SESSION_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedSession>;
      if (!Array.isArray(parsed.queue)) return;

      if (typeof parsed.preventSleep === 'boolean') this.preventSleep = parsed.preventSleep;
      if (
        parsed.postQueueAction === 'none' ||
        parsed.postQueueAction === 'sleep' ||
        parsed.postQueueAction === 'hibernate' ||
        parsed.postQueueAction === 'shutdown'
      ) {
        this.postQueueAction = parsed.postQueueAction;
      }
      if (
        parsed.oversizedAction === 'warn' ||
        parsed.oversizedAction === 'pause' ||
        parsed.oversizedAction === 'pause_hibernate'
      ) {
        this.oversizedAction = parsed.oversizedAction;
      }

      let recoveredCount = 0;
      let autoCompletedCount = 0;

      this.queue = parsed.queue.map((rawJob) => {
        const nextJob = migrateLegacyJobConfig(rawJob);
        const tmpOut = buildTempOutputPath(nextJob.outputPath);
        try {
          if (fs.existsSync(tmpOut)) fs.rmSync(tmpOut, { force: true });
        } catch {
          // ignore
        }

        if (nextJob.status === 'running' || nextJob.status === 'paused') {
          const jobTempDir = getJobTempDir(nextJob.id);
          const tempExists = fs.existsSync(jobTempDir);
          const finalExists =
            fs.existsSync(nextJob.outputPath) && fs.statSync(nextJob.outputPath).size > 4096;

          if (finalExists && !tempExists) {
            nextJob.status = 'completed';
            nextJob.progress = 100;
            nextJob.fps = 0;
            nextJob.speed = '0.0x';
            nextJob.eta = '00:00';
            nextJob.currentStage = 'Completed (recovered)';
            autoCompletedCount++;
            return nextJob;
          }

          nextJob.status = 'paused';
          nextJob.fps = 0;
          nextJob.speed = '0.0x';
          nextJob.eta = '--:--';
          nextJob.currentStage = 'Paused (Resume ready)';

          if (tempExists) {
            const cpPath = path.join(jobTempDir, 'checkpoint.json');
            let cp: JobCheckpoint | null = null;
            if (fs.existsSync(cpPath)) {
              try {
                cp = JSON.parse(fs.readFileSync(cpPath, 'utf8')) as JobCheckpoint;
              } catch {
                cp = null;
              }
            }

            if (
              cp?.encodedVideoPath &&
              fs.existsSync(cp.encodedVideoPath) &&
              fs.statSync(cp.encodedVideoPath).size > 4096
            ) {
              nextJob.progress = Math.max(nextJob.progress, 95);
              nextJob.currentStage = 'Recovered · Video ready to mux';
            } else {
              const segProgress = inspectSegmentProgressOnDisk(jobTempDir, cp);
              if (segProgress) {
                nextJob.chunksDone = segProgress.doneChunks;
                if (segProgress.totalChunks > 0) {
                  nextJob.chunksTotal = segProgress.totalChunks;
                }
                nextJob.progress = Math.max(nextJob.progress, segProgress.progressPct);
                nextJob.currentStage =
                  segProgress.totalChunks > 0
                    ? `Recovered · ${segProgress.doneChunks}/${segProgress.totalChunks} segments`
                    : `Recovered · ${segProgress.doneChunks} segments`;
              } else if (
                (cp?.extractedRpuPath && fs.existsSync(cp.extractedRpuPath)) ||
                (cp?.extractedHdr10pPath && fs.existsSync(cp.extractedHdr10pPath))
              ) {
                nextJob.currentStage = 'Recovered · HDR metadata ready';
              }
            }
            if (cp) {
              const verifiedAudio = cp.encodedAudioPaths
                ? Object.values(cp.encodedAudioPaths).filter(
                    (p) => typeof p === 'string' && fs.existsSync(p) && fs.statSync(p).size > 512
                  ).length
                : 0;
              if (verifiedAudio > 0) nextJob.cachedAudioCount = verifiedAudio;
              if (cp.extractedRpuPath && fs.existsSync(cp.extractedRpuPath)) {
                nextJob.hasCachedRpu = true;
              }
              if (cp.extractedHdr10pPath && fs.existsSync(cp.extractedHdr10pPath)) {
                nextJob.hasCachedHdr10p = true;
              }
            }
          }
          recoveredCount++;
        }
        return nextJob;
      });

      if (this.queue.some((j) => j.enabled && j.status === 'paused')) {
        this.isPaused = true;
      }

      if (this.queue.length > 0) {
        this.saveSessionToDisk(true);
        const parts: string[] = [`Restored ${this.queue.length} queued job(s) from session.json`];
        if (recoveredCount > 0) parts.push(`${recoveredCount} ready to resume`);
        if (autoCompletedCount > 0) parts.push(`${autoCompletedCount} auto-completed`);
        this.appendLog('info', 'Recovery', `${parts.join(' · ')}.`);
      }
    } catch (err) {
      this.appendLog(
        'warn',
        'Recovery',
        `Could not restore previous session.json: ${err instanceof Error ? err.message : String(err)}`
      );
    }
  }

  public clearLogs(): void {
    this.logs = [];
    try {
      fs.writeFileSync(LOG_FILE, '', 'utf8');
    } catch {
      // Ignore disk write issues when read-only
    }
  }

  public appendLog(level: LogLevel, source: string, message: string): void {
    const entry: LogEntry = {
      id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toLocaleTimeString('lt-LT', { hour12: false }),
      level,
      source,
      message,
    };
    this.logs.push(entry);
    if (this.logs.length > 600) {
      this.logs = this.logs.slice(-600);
    }
    try {
      fs.appendFileSync(
        LOG_FILE,
        `[${entry.timestamp}] [${level.toUpperCase()}] [${source}] ${message}\n`,
        'utf8'
      );
    } catch {
      // Ignore disk write issues when read-only
    }
    this.broadcast('log', entry);
  }

  public resolveNonOverwritingOutputPath(inputPath: string, container: string): string {
    const dir = path.dirname(inputPath);
    const parsed = path.parse(inputPath);
    const cleanStem = parsed.name.replace(/_MNC\d{3}$/, '');
    for (let i = 1; i <= 999; i++) {
      const seq = String(i).padStart(3, '0');
      const candidate = path.join(dir, `${cleanStem}_MNC${seq}.${container}`);
      if (!fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return path.join(dir, `${cleanStem}_MNC999.${container}`);
  }

  private assertReadableMediaFile(filePath: string): void {
    if (!filePath || filePath.includes('\0')) {
      throw new Error('Invalid file path');
    }
    if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
      throw new Error(`Input file not found: ${filePath}`);
    }
  }

  private normalizeIsoLang(raw?: string): string {
    const code = (raw || '').trim().toLowerCase();
    if (!code) return 'und';
    const map: Record<string, string> = {
      en: 'eng',
      lt: 'lit',
      ru: 'rus',
      pl: 'pol',
      de: 'deu',
      ger: 'deu',
      fr: 'fra',
      fre: 'fra',
      es: 'spa',
      it: 'ita',
      ja: 'jpn',
      ko: 'kor',
      zh: 'zho',
      chi: 'zho',
      uk: 'ukr',
      lv: 'lav',
      et: 'est',
      no: 'nor',
      nb: 'nob',
      sv: 'swe',
      pt: 'por',
      ar: 'ara',
      ca: 'cat',
      cs: 'ces',
      cze: 'ces',
      da: 'dan',
      el: 'ell',
      gre: 'ell',
      eu: 'eus',
      baq: 'eus',
      fi: 'fin',
      gl: 'glg',
      hi: 'hin',
      hu: 'hun',
      id: 'ind',
      kn: 'kan',
      ml: 'mal',
      ms: 'msa',
      may: 'msa',
      nl: 'nld',
      dut: 'nld',
      ro: 'ron',
      rum: 'ron',
      ta: 'tam',
      te: 'tel',
      th: 'tha',
      tr: 'tur',
    };
    return map[code] || code;
  }

  private parseRationalNumber(raw: unknown): number | null {
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;
    if (trimmed.includes('/')) {
      const [n, d] = trimmed.split('/').map(Number);
      if (Number.isFinite(n) && Number.isFinite(d) && d !== 0) return n / d;
      return null;
    }
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }

  private formatMasteringDisplay(mdm: Record<string, unknown>): string {
    const minLum = this.parseRationalNumber(mdm.min_luminance);
    const maxLum = this.parseRationalNumber(mdm.max_luminance);
    const parts: string[] = [];
    if (minLum !== null && maxLum !== null) {
      parts.push(`L(min ${minLum} .. max ${Math.round(maxLum)} cd/m²)`);
    }
    if (mdm.red_x && mdm.red_y && mdm.green_x && mdm.green_y && mdm.blue_x && mdm.blue_y) {
      parts.push(`R(${mdm.red_x},${mdm.red_y}) G(${mdm.green_x},${mdm.green_y}) B(${mdm.blue_x},${mdm.blue_y})`);
    }
    return parts.join(' · ') || `${mdm.red_x ?? ''}/${mdm.max_luminance ?? ''}`;
  }

  private runFfprobeJson(ffprobeBin: string, args: string[]): Promise<string> {
    return new Promise<string>((resolve, reject) => {
      const child = spawn(ffprobeBin, args, { shell: false, windowsHide: true });
      let out = '';
      let err = '';
      child.stdout.on('data', (d) => (out += d.toString('utf8')));
      child.stderr.on('data', (d) => (err += d.toString('utf8')));
      child.on('error', (e) => reject(e));
      child.on('close', (code) => {
        if (code === 0) resolve(out);
        else reject(new Error(`ffprobe exited (${code}): ${err}`));
      });
    });
  }

  public async probeFile(filePath: string): Promise<MediaProbeInfo> {
    this.assertReadableMediaFile(filePath);
    const ffprobeBin = getToolBinaryPath('ffprobe');
    if (!fs.existsSync(ffprobeBin)) {
      throw new Error('ffprobe binary is missing in ./tools/. Please install it via Tools tab.');
    }

    const args = [
      '-v',
      'quiet',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      '-show_chapters',
      filePath,
    ];
    this.appendLog('cmd', 'ffprobe', `${ffprobeBin} ${args.join(' ')}`);

    const rawJson = await this.runFfprobeJson(ffprobeBin, args);

    const parsed = JSON.parse(rawJson) as {
      format?: { duration?: string; size?: string };
      streams?: Array<Record<string, unknown>>;
      chapters?: Array<{ id?: number; start_time?: string; end_time?: string; tags?: { title?: string } }>;
    };

    const streams = parsed.streams ?? [];
    // Skip cover art / embedded thumbnail images (attached_pic: 1) when choosing the main video stream
    const vStream = streams.find(
      (s) =>
        s.codec_type === 'video' &&
        (s.disposition as Record<string, number> | undefined)?.attached_pic !== 1
    );

    const audioTracks = streams
      .filter((s) => s.codec_type === 'audio')
      .map((s) => {
        const tags = (s.tags || {}) as Record<string, string>;
        const disp = (s.disposition || {}) as Record<string, number>;
        const channels = Number(s.channels || 2);
        const rawLayout = String(s.channel_layout || '');
        const fallbackLayout =
          channels >= 8
            ? '7.1'
            : channels >= 6
              ? '5.1'
              : channels === 2
                ? '2.0'
                : channels === 1
                  ? '1.0'
                  : `${channels}ch`;
        const baseCodec = String(s.codec_name || 'unknown');
        const audioProfile = String(s.profile || '');
        const isAtmos = /atmos|joc/i.test(audioProfile);
        return {
          streamIndex: Number(s.index),
          codec: isAtmos ? `${baseCodec} (Atmos)` : baseCodec,
          channels,
          channelLayout: rawLayout || fallbackLayout,
          sampleRate: Number(s.sample_rate || 48000),
          bitrateKbps: s.bit_rate ? Math.round(Number(s.bit_rate) / 1000) : undefined,
          language: this.normalizeIsoLang(tags.language),
          title: tags.title || '',
          isDefault: disp.default === 1,
        };
      });

    const subtitleTracks = streams
      .filter((s) => {
        if (s.codec_type !== 'subtitle') return false;
        const codec = String(s.codec_name || '').toLowerCase();
        const tags = (s.tags || {}) as Record<string, string>;
        const handler = String(tags.handler_name || '').toLowerCase();
        if (codec === 'bin_data' || codec === 'tmcd') return false;
        if (codec === 'text' && handler.includes('chapter')) return false;
        return true;
      })
      .map((s) => {
        const tags = (s.tags || {}) as Record<string, string>;
        const disp = (s.disposition || {}) as Record<string, number>;
        return {
          streamIndex: Number(s.index),
          codec: String(s.codec_name || 'subrip'),
          language: this.normalizeIsoLang(tags.language),
          title: tags.title || '',
          isDefault: disp.default === 1,
          isForced: disp.forced === 1,
        };
      });

    const chapters = (parsed.chapters ?? []).map((ch, idx) => ({
      id: ch.id ?? idx + 1,
      startTime: Number(ch.start_time || 0),
      endTime: Number(ch.end_time || 0),
      title: ch.tags?.title || `Chapter ${idx + 1}`,
    }));

    if (!vStream) {
      if (audioTracks.length === 0) {
        throw new Error('No video or audio stream found in file.');
      }
      return {
        filePath,
        fileName: path.basename(filePath),
        fileSizeBytes: Number(parsed.format?.size || fs.statSync(filePath).size),
        durationSec: Number(parsed.format?.duration || 0),
        hasVideo: false,
        width: 0,
        height: 0,
        fps: 0,
        fpsDisplay: '—',
        videoCodec: 'none',
        pixelFormat: '—',
        isInterlaced: false,
        fieldOrder: 'progressive',
        hdr: {
          format: 'SDR',
          bitDepth: 8,
          colorSpace: 'bt709',
          colorTransfer: 'bt709',
          colorPrimaries: 'bt709',
          hasHdr10Plus: false,
          hasDolbyVision: false,
        },
        audioTracks,
        subtitleTracks,
        chapters,
      };
    }

    // Fast single-frame probe to read SEI-level HDR10+ (SMPTE 2094-40), Dolby Vision RPU, Mastering Display & MaxCLL
    let frameSideData: Array<Record<string, unknown>> = [];
    let firstFrame: Record<string, unknown> | null = null;
    try {
      const frameArgs = [
        '-v',
        'quiet',
        '-select_streams',
        'v:0',
        '-read_intervals',
        '%+#1',
        '-show_frames',
        '-show_entries',
        'frame=side_data_list,color_space,color_transfer,color_primaries,pix_fmt,interlaced_frame',
        '-print_format',
        'json',
        filePath,
      ];
      const frameJson = await this.runFfprobeJson(ffprobeBin, frameArgs);
      const frameParsed = JSON.parse(frameJson) as { frames?: Array<Record<string, unknown>> };
      if (frameParsed.frames && frameParsed.frames.length > 0) {
        firstFrame = frameParsed.frames[0];
        if (Array.isArray(firstFrame.side_data_list)) {
          frameSideData = firstFrame.side_data_list as Array<Record<string, unknown>>;
        }
      }
    } catch {
      // Frame-level probe is optional enhancement; fall back cleanly to stream metadata
    }

    const fpsRaw = String(vStream.avg_frame_rate || vStream.r_frame_rate || '24/1');
    const [num, den] = fpsRaw.split('/').map(Number);
    const fps = den && den > 0 ? num / den : 24;

    const pixFmt = String(vStream.pix_fmt || firstFrame?.pix_fmt || 'yuv420p');
    const bitsPerRaw = Number(vStream.bits_per_raw_sample || 0);
    const profileStr = String(vStream.profile || '');
    const bitDepth: 8 | 10 | 12 =
      bitsPerRaw >= 12 || pixFmt.includes('12')
        ? 12
        : bitsPerRaw >= 10 || pixFmt.includes('10') || /main\s*10/i.test(profileStr)
          ? 10
          : 8;

    const colorSpace = String(
      (vStream.color_space && vStream.color_space !== 'unknown' ? vStream.color_space : null) ||
        (firstFrame?.color_space && firstFrame.color_space !== 'unknown' ? firstFrame.color_space : null) ||
        'bt709'
    );
    const colorTransfer = String(
      (vStream.color_transfer && vStream.color_transfer !== 'unknown' ? vStream.color_transfer : null) ||
        (firstFrame?.color_transfer && firstFrame.color_transfer !== 'unknown'
          ? firstFrame.color_transfer
          : null) ||
        'bt709'
    );
    const colorPrimaries = String(
      (vStream.color_primaries && vStream.color_primaries !== 'unknown' ? vStream.color_primaries : null) ||
        (firstFrame?.color_primaries && firstFrame.color_primaries !== 'unknown'
          ? firstFrame.color_primaries
          : null) ||
        'bt709'
    );

    const streamSideData = Array.isArray(vStream.side_data_list)
      ? (vStream.side_data_list as Array<Record<string, unknown>>)
      : [];
    const sideDataList = [...streamSideData, ...frameSideData];

    const codecTag = String(vStream.codec_tag_string || '');
    const doviData = sideDataList.find((sd) => {
      const t = String(sd.side_data_type || '').toLowerCase();
      return t.includes('dovi') || t.includes('dolby vision');
    });
    const hasDovi =
      Boolean(doviData) || /^(dvhe|dvh1|dvav|dva1|dav1)$/i.test(codecTag);

    const hasHdr10Plus = sideDataList.some((sd) => {
      const t = String(sd.side_data_type || '').toLowerCase();
      return t.includes('hdr dynamic metadata') || t.includes('2094') || t.includes('hdr10+');
    });
    const mdm = sideDataList.find((sd) =>
      String(sd.side_data_type || '').toLowerCase().includes('mastering display')
    );
    const cll = sideDataList.find((sd) =>
      String(sd.side_data_type || '').toLowerCase().includes('content light level')
    );

    const dvProfile = doviData?.dv_profile !== undefined ? String(doviData.dv_profile) : undefined;
    const dvCompat =
      doviData?.dv_bl_signal_compatibility_id !== undefined
        ? Number(doviData.dv_bl_signal_compatibility_id)
        : undefined;
    const dolbyVisionProfile = dvProfile
      ? dvCompat !== undefined && dvCompat > 0
        ? `${dvProfile}.${dvCompat}`
        : dvProfile
      : undefined;

    let hdrFormat: HdrFormat = 'SDR';
    if (hasDovi && hasHdr10Plus) hdrFormat = 'Dolby Vision + HDR10+';
    else if (hasDovi && (colorTransfer === 'smpte2084' || dvCompat === 1))
      hdrFormat = 'Dolby Vision + HDR10';
    else if (hasDovi) hdrFormat = 'Dolby Vision';
    else if (hasHdr10Plus) hdrFormat = 'HDR10+';
    else if (colorTransfer === 'smpte2084') hdrFormat = 'HDR10';
    else if (colorTransfer === 'arib-std-b67') hdrFormat = 'HLG';

    const fieldOrder = String(vStream.field_order || 'progressive');
    const isInterlaced =
      (fieldOrder !== 'progressive' && fieldOrder !== 'unknown' && fieldOrder !== '') ||
      firstFrame?.interlaced_frame === 1;

    return {
      filePath,
      fileName: path.basename(filePath),
      fileSizeBytes: Number(parsed.format?.size || fs.statSync(filePath).size),
      durationSec: Number(parsed.format?.duration || 0),
      hasVideo: true,
      width: Number(vStream.width || 0),
      height: Number(vStream.height || 0),
      fps,
      fpsDisplay: fps.toFixed(3),
      videoCodec: profileStr
        ? `${String(vStream.codec_name || 'unknown')} (${profileStr})`
        : String(vStream.codec_name || 'unknown'),
      videoBitrateKbps: vStream.bit_rate ? Math.round(Number(vStream.bit_rate) / 1000) : undefined,
      pixelFormat: pixFmt,
      isInterlaced,
      fieldOrder,
      hdr: {
        format: hdrFormat,
        bitDepth,
        colorSpace,
        colorTransfer,
        colorPrimaries,
        dolbyVisionProfile,
        hasHdr10Plus,
        hasDolbyVision: hasDovi,
        masteringDisplay: mdm ? this.formatMasteringDisplay(mdm) : undefined,
        maxCll: cll?.max_content ? Number(cll.max_content) : undefined,
        maxFall: cll?.max_average ? Number(cll.max_average) : undefined,
      },
      audioTracks,
      subtitleTracks,
      chapters,
    };
  }

  private getCachedPreviewFrame(key: string): Buffer | null {
    const hit = this.previewFrameCache.get(key);
    if (!hit) return null;
    // Refresh LRU recency
    this.previewFrameCache.delete(key);
    this.previewFrameCache.set(key, hit);
    return hit.buffer;
  }

  private setCachedPreviewFrame(key: string, buffer: Buffer): void {
    const size = buffer.byteLength;
    if (size <= 0 || size > EncoderEngine.MAX_PREVIEW_CACHE_BYTES) return;

    const existing = this.previewFrameCache.get(key);
    if (existing) {
      this.previewFrameCacheBytes -= existing.size;
      this.previewFrameCache.delete(key);
    }

    this.previewFrameCache.set(key, { buffer, size });
    this.previewFrameCacheBytes += size;

    while (
      this.previewFrameCache.size > EncoderEngine.MAX_PREVIEW_CACHE_ENTRIES ||
      this.previewFrameCacheBytes > EncoderEngine.MAX_PREVIEW_CACHE_BYTES
    ) {
      const oldestKey = this.previewFrameCache.keys().next().value;
      if (!oldestKey) break;
      const oldest = this.previewFrameCache.get(oldestKey);
      if (oldest) {
        this.previewFrameCacheBytes -= oldest.size;
      }
      this.previewFrameCache.delete(oldestKey);
    }
  }

  public async extractPreviewFrame(
    filePath: string,
    timeSec: number,
    options: {
      deinterlace: DeinterlaceMode;
      hdrMode?: 'none' | 'pq' | 'hlg' | 'dovi5';
      toneMapAlgorithm?: 'hable' | 'mobius' | 'reinhard';
      targetPeakNits?: number;
      signal?: AbortSignal;
    }
  ): Promise<Buffer> {
    this.assertReadableMediaFile(filePath);
    const ffmpegBin = getToolBinaryPath('ffmpeg');
    if (!fs.existsSync(ffmpegBin)) {
      throw new Error('ffmpeg binary missing in ./tools/');
    }

    const safeTime = Math.max(0, Math.round(timeSec));
    const deinterlace = options.deinterlace || 'none';
    const hdrMode = options.hdrMode || 'none';
    const toneMapAlgorithm = options.toneMapAlgorithm || 'hable';
    const targetPeakNits = Math.max(50, Math.min(400, Math.round(options.targetPeakNits || 100)));

    let fileStamp = '0';
    try {
      const st = fs.statSync(filePath);
      fileStamp = `${st.size}:${Math.trunc(st.mtimeMs)}`;
    } catch {
      // ignore stat fallback
    }

    const cacheKey = `${filePath}|${fileStamp}|${safeTime}|${deinterlace}|${hdrMode}|${toneMapAlgorithm}|${targetPeakNits}`;
    const cached = this.getCachedPreviewFrame(cacheKey);
    if (cached) {
      return cached;
    }

    const deintFilters: string[] = [];
    if (deinterlace === 'yadif_normal') deintFilters.push('yadif=mode=0');
    else if (deinterlace === 'yadif_bob') deintFilters.push('yadif=mode=1');
    else if (deinterlace === 'bwdif') deintFilters.push('bwdif=mode=0');
    else if (deinterlace === 'w3fdif') deintFilters.push('w3fdif=filter=complex:deint=all');

    const runFfmpegPng = (vfChain: string[]): Promise<Buffer> =>
      new Promise((resolve, reject) => {
        if (options.signal?.aborted) {
          reject(new Error('Preview frame request aborted'));
          return;
        }

        const args = [
          '-hide_banner',
          '-loglevel',
          'error',
          '-ss',
          String(safeTime),
          '-i',
          filePath,
          '-map',
          '0:v:0',
          '-an',
          '-sn',
          '-dn',
          '-vf',
          vfChain.join(','),
          '-frames:v',
          '1',
          '-compression_level',
          '1',
          '-f',
          'image2pipe',
          '-vcodec',
          'png',
          'pipe:1',
        ];

        const child = spawn(ffmpegBin, args, { shell: false, windowsHide: true });
        const chunks: Buffer[] = [];
        let err = '';
        let aborted = false;

        const onAbort = () => {
          aborted = true;
          try {
            child.kill('SIGKILL');
          } catch {
            // ignore
          }
        };

        if (options.signal) {
          options.signal.addEventListener('abort', onAbort, { once: true });
        }

        child.stdout.on('data', (d: Buffer) => chunks.push(d));
        child.stderr.on('data', (d: Buffer) => {
          err += d.toString();
        });
        child.on('error', (spawnErr) => {
          if (options.signal) options.signal.removeEventListener('abort', onAbort);
          reject(spawnErr);
        });
        child.on('close', (code) => {
          if (options.signal) options.signal.removeEventListener('abort', onAbort);
          if (aborted) {
            reject(new Error('Preview frame request aborted'));
          } else if (code === 0 && chunks.length > 0) {
            resolve(Buffer.concat(chunks));
          } else {
            reject(new Error(`Frame extraction failed (${code}): ${err.slice(-300)}`));
          }
        });
      });

    // Build primary full-resolution lossless PNG filtergraph with HDR -> sRGB tone-mapping when needed
    const primaryVf = [...deintFilters];
    if (hdrMode === 'dovi5') {
      primaryVf.push(
        `libplacebo=tonemapping=${toneMapAlgorithm}:peak_detect=true:apply_dolbyvision=true:colorspace=bt709:color_primaries=bt709:color_trc=iec61966-2-1:range=pc:format=rgb24`
      );
    } else if (hdrMode === 'pq' || hdrMode === 'hlg') {
      const trc = hdrMode === 'hlg' ? 'arib-std-b67' : 'smpte2084';
      primaryVf.push(
        `setparams=color_primaries=bt2020:color_trc=${trc}:colorspace=bt2020nc`,
        `zscale=t=linear:npl=${targetPeakNits}`,
        'format=gbrpf32le',
        'zscale=p=bt709',
        `tonemap=tonemap=${toneMapAlgorithm}:desat=0`,
        'zscale=t=iec61966-2-1',
        'format=rgb24'
      );
    } else {
      primaryVf.push('format=rgb24');
    }

    let pngBuffer: Buffer;
    try {
      pngBuffer = await runFfmpegPng(primaryVf);
    } catch (primaryErr) {
      if (options.signal?.aborted || hdrMode === 'none') {
        throw primaryErr;
      }
      // Graceful fallback if zscale/libplacebo is unavailable on a minimal FFmpeg build: still return full-res lossless PNG
      pngBuffer = await runFfmpegPng([...deintFilters, 'format=rgb24']);
    }

    this.setCachedPreviewFrame(cacheKey, pngBuffer);
    return pngBuffer;
  }

  public async detectAutocrop(
    filePath: string,
    durationSec: number,
    sourceWidth: number,
    sourceHeight: number
  ): Promise<CropValues> {
    this.assertReadableMediaFile(filePath);
    const ffmpegBin = getToolBinaryPath('ffmpeg');
    if (!fs.existsSync(ffmpegBin)) {
      throw new Error('ffmpeg binary missing in ./tools/');
    }

    const dur = Math.max(5, durationSec || 60);
    const points = [0.1, 0.22, 0.36, 0.5, 0.64, 0.78, 0.88].map((p) =>
      Math.max(1, Math.min(Math.floor(dur - 1), Math.floor(dur * p)))
    );
    const uniquePoints = [...new Set(points)];

    const probePoint = async (ts: number): Promise<CropValues | null> => {
      // Normalized limit=0.094 works consistently on 8-bit SDR, 10-bit PQ HDR, and 12-bit sources.
      // -map 0:v:0 -an -sn -dn skips decoding audio & dozens of subtitle streams for fast reliable probing.
      const args = [
        '-hide_banner',
        '-ss',
        String(ts),
        '-i',
        filePath,
        '-map',
        '0:v:0',
        '-an',
        '-sn',
        '-dn',
        '-frames:v',
        '14',
        '-vf',
        'cropdetect=limit=0.094:round=2:reset=0',
        '-f',
        'null',
        '-',
      ];
      const stderr = await new Promise<string>((resolve) => {
        const child = spawn(ffmpegBin, args, { shell: false, windowsHide: true });
        let err = '';
        const timer = setTimeout(() => {
          child.kill();
          resolve(err);
        }, 12000);
        child.stderr.on('data', (d) => (err += d.toString('utf8')));
        child.on('error', () => {
          clearTimeout(timer);
          resolve('');
        });
        child.on('close', () => {
          clearTimeout(timer);
          resolve(err);
        });
      });

      const matches = [...stderr.matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)];
      // Scan from last frame backward for a valid non-black frame
      for (let i = matches.length - 1; i >= 0; i--) {
        const m = matches[i];
        const w = Number(m[1]);
        const h = Number(m[2]);
        const x = Number(m[3]);
        const y = Number(m[4]);
        // Skip completely black / degenerate fade frames
        if (w < sourceWidth * 0.25 || h < sourceHeight * 0.25) continue;
        if (w > sourceWidth || h > sourceHeight) continue;
        return {
          left: Math.max(0, x),
          top: Math.max(0, y),
          right: Math.max(0, sourceWidth - w - x),
          bottom: Math.max(0, sourceHeight - h - y),
        };
      }
      return null;
    };

    // Run in bounded batches of 3 for speed on 4K HEVC files
    const detected: CropValues[] = [];
    for (let i = 0; i < uniquePoints.length; i += 3) {
      const batch = uniquePoints.slice(i, i + 3);
      const batchResults = await Promise.all(batch.map((ts) => probePoint(ts)));
      for (const r of batchResults) {
        if (r) detected.push(r);
      }
    }

    if (detected.length === 0) {
      this.appendLog(
        'warn',
        'Autocrop',
        'No valid non-black cropdetect samples returned from FFmpeg; keeping 0 crop.'
      );
      return { top: 0, bottom: 0, left: 0, right: 0 };
    }

    const toEven = (v: number) => Math.max(0, v - (v % 2));
    const snapNoise = (v: number) => (v <= 4 ? 0 : toEven(v));

    // Use minimum crop across valid non-black sampled points so active picture is never clipped
    const rawTop = snapNoise(Math.min(...detected.map((d) => d.top)));
    const rawBottom = snapNoise(Math.min(...detected.map((d) => d.bottom)));
    const rawLeft = snapNoise(Math.min(...detected.map((d) => d.left)));
    const rawRight = snapNoise(Math.min(...detected.map((d) => d.right)));

    const result: CropValues = {
      top: rawTop + rawBottom < sourceHeight - 16 ? rawTop : 0,
      bottom: rawTop + rawBottom < sourceHeight - 16 ? rawBottom : 0,
      left: rawLeft + rawRight < sourceWidth - 16 ? rawLeft : 0,
      right: rawLeft + rawRight < sourceWidth - 16 ? rawRight : 0,
    };
    this.appendLog(
      'info',
      'Autocrop',
      `Detected crop across ${detected.length}/${uniquePoints.length} valid points: T=${result.top} B=${result.bottom} L=${result.left} R=${result.right}`
    );
    return result;
  }

  private buildJobSummaryAndTarget(config: EncoderConfig): {
    summary: string;
    targetSizeBytes?: number;
  } {
    const isAudioOnly = config.video.codec === 'none' || config.probe?.hasVideo === false;
    const firstAudio = config.audioTracks.find((a) => a.enabled);
    const audioCodecText = firstAudio
      ? `${firstAudio.codec === 'libopus' ? 'Opus' : firstAudio.codec === 'libmp3lame' ? 'MP3' : firstAudio.codec === 'pcm_s16le' ? 'WAV' : firstAudio.codec.toUpperCase()}${firstAudio.codec === 'copy' || firstAudio.codec === 'flac' || firstAudio.codec === 'pcm_s16le' ? '' : ` ${firstAudio.bitrateKbps}k`}`
      : 'Audio';
    const isTargetSize = !isAudioOnly && getEffectiveRateControlMode(config) === 'target_size';
    const targetBudget = isTargetSize ? computeTargetBitrateBudget(config) : null;
    const passTag = isTargetSize && getVideoPasses(config) === 2 ? ' 2-Pass' : '';
    const vbrTag = targetBudget ? `${targetBudget.videoBitrateKbps}k${passTag}` : `VBR${passTag}`;
    const tritiumStrat =
      config.video.codec === 'svt_av1_tritium' && isTargetSize
        ? getTritiumTargetStrategy(config)
        : null;
    const tritiumTargetTag =
      tritiumStrat === 'global_crf'
        ? targetBudget
          ? `Global CRF ~${targetBudget.videoBitrateKbps}k`
          : 'Global CRF'
        : tritiumStrat === 'full_2pass_vbr'
          ? targetBudget
            ? `${targetBudget.videoBitrateKbps}k Full 2-Pass`
            : 'Full 2-Pass VBR'
          : targetBudget
            ? `${targetBudget.videoBitrateKbps}k 1-Pass`
            : '1-Pass VBR';
    const tritiumUsesChunks =
      Boolean(config.video.segmentation?.enabled) && tritiumStrat !== 'full_2pass_vbr';
    const codecSummary = isAudioOnly
      ? `Audio Only (${audioCodecText})`
      : config.video.codec === 'svt_av1_tritium'
        ? tritiumUsesChunks
          ? `SVT-AV1-Tritium (P${config.video.tritium.preset} ${isTargetSize ? tritiumTargetTag : `CRF ${config.video.tritium.crf}`} · ${config.video.segmentation.workers}w)`
          : `SVT-AV1-Tritium (P${config.video.tritium.preset} ${isTargetSize ? tritiumTargetTag : `CRF ${config.video.tritium.crf}`})`
        : isTargetSize
          ? `${config.video.codec} (${vbrTag})`
          : config.video.codec;
    return {
      summary: `${codecSummary} · ${config.container.toUpperCase()}`,
      targetSizeBytes: targetBudget?.targetBytes,
    };
  }

  public addJob(config: EncoderConfig): QueueJob {
    const outputPath = config.inputPath
      ? this.resolveNonOverwritingOutputPath(config.inputPath, config.container)
      : config.outputPath;
    const { summary, targetSizeBytes } = this.buildJobSummaryAndTarget(config);
    const job: QueueJob = {
      id: `job_${crypto.randomBytes(4).toString('hex')}`,
      enabled: true,
      createdAt: new Date().toISOString(),
      inputName: config.probe?.fileName || path.basename(config.inputPath || 'Untitled'),
      outputPath,
      summary,
      config: { ...config, outputPath },
      status: 'pending',
      progress: 0,
      fps: 0,
      speed: '0.0x',
      eta: '--:--',
      currentStage: 'Queued',
      targetSizeBytes,
    };
    this.queue.push(job);
    this.saveSessionToDisk(true);
    this.broadcastQueue();
    return job;
  }

  public async redoVideoOnly(
    id: string,
    patch?: {
      video?: VideoConfig;
      hdr?: HdrConfig;
      filters?: FilterConfig;
    }
  ): Promise<QueueJob | null> {
    const job = this.queue.find((j) => j.id === id);
    if (!job) return null;
    if (job.config.video.codec === 'none' || job.config.probe?.hasVideo === false) {
      return null;
    }

    // If this job is currently running, safely stop active video workers without deleting temp/audio
    if (job.status === 'running' || this.activeJobId === job.id) {
      this.isRunning = false;
      this.isPaused = true;
      job.status = 'paused';
      await this.killAllActiveChildren();
      if (this.queueLoopPromise) {
        await Promise.race([
          this.queueLoopPromise.catch(() => {}),
          new Promise<void>((r) => setTimeout(r, 4000)),
        ]);
      }
      this.disableKeepAwake();
    }

    const prevCrop = job.config.filters.crop;
    const prevChunkDuration = job.config.video.segmentation?.chunkDurationSec;
    const prevDeinterlace = job.config.filters.deinterlace;

    const nextConfig: EncoderConfig = {
      ...job.config,
      video: patch?.video ? { ...patch.video } : job.config.video,
      hdr: patch?.hdr ? { ...patch.hdr } : job.config.hdr,
      filters: patch?.filters ? { ...patch.filters } : job.config.filters,
    };

    const cropChanged =
      nextConfig.filters.crop.top !== prevCrop.top ||
      nextConfig.filters.crop.bottom !== prevCrop.bottom ||
      nextConfig.filters.crop.left !== prevCrop.left ||
      nextConfig.filters.crop.right !== prevCrop.right;
    const segmentationChanged =
      nextConfig.video.segmentation?.chunkDurationSec !== prevChunkDuration ||
      nextConfig.filters.deinterlace !== prevDeinterlace;

    job.config = nextConfig;
    const { summary, targetSizeBytes } = this.buildJobSummaryAndTarget(nextConfig);
    job.summary = summary;
    job.targetSizeBytes = targetSizeBytes;

    // Clean ONLY video artifacts inside ./temp/<jobId>/ while preserving audio/, rpu.bin, hdr10plus.json & segment plan
    const jobTempDir = getJobTempDir(job.id);
    await safeRemovePath(buildTempOutputPath(job.outputPath), 2);

    let verifiedAudioPaths: Record<number, string> = {};
    let keptRpuPath: string | null = null;
    let keptRpuFrames: number | null = null;
    let keptHdr10pPath: string | null = null;
    let keptSegments: SegmentPlanItem[] | null = null;
    let keptTotalFrames: number | null = null;

    if (isPathInsideDir(jobTempDir, TEMP_DIR) && fs.existsSync(jobTempDir)) {
      const cpPath = path.join(jobTempDir, 'checkpoint.json');
      let savedCp: Partial<JobCheckpoint> | null = null;
      if (fs.existsSync(cpPath)) {
        try {
          savedCp = JSON.parse(fs.readFileSync(cpPath, 'utf8')) as Partial<JobCheckpoint>;
        } catch {
          savedCp = null;
        }
      }

      // Preserve verified pre-encoded audio tracks
      if (savedCp?.encodedAudioPaths) {
        for (const [k, filePath] of Object.entries(savedCp.encodedAudioPaths)) {
          const idx = Number(k);
          if (
            Number.isFinite(idx) &&
            typeof filePath === 'string' &&
            isPathInsideDir(filePath, jobTempDir) &&
            fs.existsSync(filePath) &&
            fs.statSync(filePath).size > 512
          ) {
            verifiedAudioPaths[idx] = filePath;
          }
        }
      }
      // Also scan audio/ dir in case tracks finished right before an abrupt stop
      const audioDir = path.join(jobTempDir, 'audio');
      if (fs.existsSync(audioDir)) {
        try {
          for (const f of fs.readdirSync(audioDir)) {
            const m = f.match(/^audio_(\d+)\.mka$/);
            if (!m) continue;
            const idx = Number(m[1]);
            const full = path.join(audioDir, f);
            if (fs.statSync(full).size > 512) {
              verifiedAudioPaths[idx] = full;
            }
          }
        } catch {
          // ignore
        }
      }

      // Preserve Dolby Vision RPU (unless crop changed) and HDR10+ JSON
      const candidateRpu = savedCp?.extractedRpuPath || path.join(jobTempDir, 'rpu.bin');
      if (
        !cropChanged &&
        nextConfig.hdr.strategy === 'keep' &&
        isPathInsideDir(candidateRpu, jobTempDir) &&
        fs.existsSync(candidateRpu) &&
        fs.statSync(candidateRpu).size > 0
      ) {
        keptRpuPath = candidateRpu;
        keptRpuFrames = savedCp?.rpuFrameCount ?? null;
      } else if (cropChanged) {
        await safeRemovePath(path.join(jobTempDir, 'rpu.bin'), 2);
      }

      const candidateHdr10p = savedCp?.extractedHdr10pPath || path.join(jobTempDir, 'hdr10plus.json');
      if (
        nextConfig.hdr.strategy === 'keep' &&
        isPathInsideDir(candidateHdr10p, jobTempDir) &&
        fs.existsSync(candidateHdr10p) &&
        fs.statSync(candidateHdr10p).size > 0
      ) {
        keptHdr10pPath = candidateHdr10p;
      }

      // Preserve ffprobe keyframe segment plan if chunkDurationSec & deinterlace didn't change
      if (
        !segmentationChanged &&
        Array.isArray(savedCp?.segments) &&
        savedCp.segments.length > 0 &&
        savedCp.totalSourceFrames &&
        savedCp.totalSourceFrames > 0
      ) {
        keptSegments = savedCp.segments;
        keptTotalFrames = savedCp.totalSourceFrames;
      }

      // Delete ONLY video chunks, single-stream video outputs, 2-pass stats, concat lists, and LUTs
      await safeRemovePath(path.join(jobTempDir, 'chunks'), 3);
      try {
        for (const entry of fs.readdirSync(jobTempDir)) {
          if (
            entry === 'audio' ||
            entry === 'checkpoint.json' ||
            (keptRpuPath && entry === path.basename(keptRpuPath)) ||
            (keptHdr10pPath && entry === path.basename(keptHdr10pPath))
          ) {
            continue;
          }
          await safeRemovePath(path.join(jobTempDir, entry), 2);
        }
      } catch {
        // ignore
      }

      // Write updated checkpoint with new configSignature so executeJob keeps audio & HDR metadata
      const updatedCp: JobCheckpoint = {
        jobId: job.id,
        configSignature: computeJobSignature(nextConfig),
        extractedRpuPath: keptRpuPath,
        rpuFrameCount: keptRpuFrames,
        extractedHdr10pPath: keptHdr10pPath,
        encodedAudioPaths: verifiedAudioPaths,
        totalSourceFrames: keptTotalFrames,
        segments: keptSegments,
        completedChunks: [],
        encodedVideoPath: null,
        calibratedGlobalCrf: null,
        calibrationMode: null,
        chunkComplexityWeights: null,
        lastError: null,
        updatedAt: new Date().toISOString(),
      };
      writeJsonAtomic(cpPath, updatedCp);
    }

    const keptAudioCount = Object.keys(verifiedAudioPaths).length;
    job.cachedAudioCount = keptAudioCount > 0 ? keptAudioCount : undefined;
    job.hasCachedRpu = Boolean(keptRpuPath) || undefined;
    job.hasCachedHdr10p = Boolean(keptHdr10pPath) || undefined;

    job.enabled = true;
    job.status = 'paused';
    job.progress = keptAudioCount > 0 ? 15 : 0;
    job.fps = 0;
    job.speed = '0.0x';
    job.eta = '--:--';
    job.chunksDone = 0;
    job.chunksTotal = keptSegments ? keptSegments.length : undefined;
    job.estimatedSizeBytes = undefined;
    job.currentEncodedBytes = undefined;
    job.avgBitrateKbps = undefined;
    job.oversizedState = undefined;
    job.oversizedReason = undefined;
    job.oversizedActionTriggered = undefined;
    job.errorMessage = undefined;
    job.activeTasks = [];
    job.currentStage =
      keptAudioCount > 0
        ? `Redo Video · keeping ${keptAudioCount} audio track${keptAudioCount > 1 ? 's' : ''}`
        : 'Redo Video · ready';
    job.overallStage = job.currentStage;
    this.isPaused = true;

    const keptDetails: string[] = [];
    if (keptAudioCount > 0) keptDetails.push(`${keptAudioCount} encoded audio track(s)`);
    if (keptRpuPath) keptDetails.push('Dolby Vision RPU');
    if (keptHdr10pPath) keptDetails.push('HDR10+ JSON');
    if (keptSegments) keptDetails.push(`${keptSegments.length}-chunk keyframe index`);
    this.appendLog(
      'success',
      'Redo Video',
      `Reset video encode for "${job.inputName}" (${job.summary})${
        keptDetails.length > 0 ? ` — keeping ${keptDetails.join(', ')}` : ''
      }.`
    );

    this.saveSessionToDisk(true);
    this.broadcastQueue();
    return job;
  }

  public toggleJobEnabled(id: string): void {
    const job = this.queue.find((j) => j.id === id);
    if (!job || job.status === 'running') return;
    job.enabled = !job.enabled;
    if (!job.enabled && job.status === 'pending') job.status = 'skipped';
    if (job.enabled && job.status === 'skipped') job.status = 'pending';
    this.saveSessionToDisk(true);
    this.broadcastQueue();
  }

  public moveJob(id: string, direction: 'up' | 'down'): void {
    const idx = this.queue.findIndex((j) => j.id === id);
    if (idx < 0) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= this.queue.length) return;
    const temp = this.queue[idx];
    this.queue[idx] = this.queue[swapIdx];
    this.queue[swapIdx] = temp;
    this.saveSessionToDisk(true);
    this.broadcastQueue();
  }

  public removeJob(id: string): void {
    if (this.activeJobId === id) return;
    this.queue = this.queue.filter((j) => j.id !== id);
    const jobTempDir = getJobTempDir(id);
    if (isPathInsideDir(jobTempDir, TEMP_DIR)) {
      void safeRemovePath(jobTempDir, 2);
    }
    if (!this.queue.some((j) => j.enabled && j.status === 'paused')) {
      this.isPaused = false;
    }
    this.saveSessionToDisk(true);
    this.broadcastQueue();
  }

  public retryJob(id: string): boolean {
    const job = this.queue.find((j) => j.id === id);
    if (!job || job.status === 'running') return false;

    const jobTempDir = getJobTempDir(job.id);
    const hasCheckpoint =
      isPathInsideDir(jobTempDir, TEMP_DIR) &&
      fs.existsSync(path.join(jobTempDir, 'checkpoint.json'));
    const canResumeCheckpoint =
      (job.status === 'paused' || job.status === 'error') && hasCheckpoint;

    job.enabled = true;
    job.errorMessage = undefined;
    job.activeTasks = [];

    if (canResumeCheckpoint) {
      job.status = 'paused';
      job.currentStage = 'Ready to resume from checkpoint';
      job.overallStage = 'Ready to resume from checkpoint';
      this.appendLog(
        'info',
        'Recovery',
        `Re-queued "${job.inputName}" to resume from saved checkpoint.`
      );
    } else {
      job.status = 'pending';
      job.progress = 0;
      job.fps = 0;
      job.speed = '0.0x';
      job.eta = '--:--';
      job.chunksDone = undefined;
      job.chunksTotal = undefined;
      job.estimatedSizeBytes = undefined;
      job.currentEncodedBytes = undefined;
      job.avgBitrateKbps = undefined;
      job.oversizedState = undefined;
      job.oversizedReason = undefined;
      job.oversizedActionTriggered = undefined;
      job.currentStage = 'Queued';
      job.overallStage = undefined;
      this.appendLog('info', 'Queue', `Re-queued "${job.inputName}".`);
    }

    this.saveSessionToDisk(true);
    this.broadcastQueue();
    return true;
  }

  public retryFailedJobs(includeDisabled = false): number {
    let count = 0;
    for (const job of this.queue) {
      if (job.status !== 'error') continue;
      if (!includeDisabled && !job.enabled) continue;
      if (this.retryJob(job.id)) {
        count++;
      }
    }
    return count;
  }

  public clearCompleted(): void {
    const removed = this.queue.filter((j) => j.status === 'completed' || j.status === 'cancelled');
    this.queue = this.queue.filter((j) => j.status !== 'completed' && j.status !== 'cancelled');
    for (const j of removed) {
      const dir = getJobTempDir(j.id);
      if (isPathInsideDir(dir, TEMP_DIR)) void safeRemovePath(dir, 2);
    }
    this.saveSessionToDisk(true);
    this.broadcastQueue();
  }

  public clearAll(): void {
    if (this.isRunning) return;
    for (const j of this.queue) {
      const dir = getJobTempDir(j.id);
      if (isPathInsideDir(dir, TEMP_DIR)) void safeRemovePath(dir, 2);
    }
    this.queue = [];
    this.isPaused = false;
    this.saveSessionToDisk(true);
    this.broadcastQueue();
  }

  public setPowerConfig(preventSleep: boolean, postQueueAction: PostQueueAction): void {
    this.preventSleep = preventSleep;
    this.postQueueAction = postQueueAction;
    if (this.isRunning) {
      if (preventSleep) this.enableKeepAwake();
      else this.disableKeepAwake();
    }
    this.saveSessionToDisk(true);
  }

  public setOversizedAction(action: OversizedAction): void {
    this.oversizedAction = action;
    this.saveSessionToDisk(true);
    this.broadcastQueue();
  }

  public executePowerAction(action: PostQueueAction): void {
    if (action === 'none') return;
    this.appendLog('warn', 'Power', `Executing power action: ${action}`);
    if (IS_WIN) {
      if (action === 'shutdown') {
        const proc = spawn('shutdown', ['/s', '/t', '0'], { shell: false, windowsHide: true });
        proc.on('error', () => {});
      } else if (action === 'hibernate') {
        const proc = spawn('shutdown', ['/h'], { shell: false, windowsHide: true });
        proc.on('error', () => {});
      } else if (action === 'sleep') {
        const proc = spawn('rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0'], {
          shell: false,
          windowsHide: true,
        });
        proc.on('error', () => {});
      }
    } else if (process.platform === 'darwin') {
      if (action === 'shutdown') {
        const proc = spawn(
          'osascript',
          ['-e', 'tell application "System Events" to shut down'],
          { shell: false }
        );
        proc.on('error', () => {});
      } else if (action === 'sleep' || action === 'hibernate') {
        const proc = spawn('pmset', ['sleepnow'], { shell: false });
        proc.on('error', () => {});
      }
    } else if (process.platform === 'linux') {
      if (action === 'shutdown') {
        const proc = spawn('systemctl', ['poweroff'], { shell: false });
        proc.on('error', () => {});
      } else if (action === 'hibernate') {
        const proc = spawn('systemctl', ['hibernate'], { shell: false });
        proc.on('error', () => {
          const fallback = spawn('systemctl', ['suspend'], { shell: false });
          fallback.on('error', () => {});
        });
        proc.on('close', (code) => {
          if (code && code !== 0) {
            this.appendLog(
              'warn',
              'Power',
              `systemctl hibernate exited (${code}) — falling back to systemctl suspend.`
            );
            const fallback = spawn('systemctl', ['suspend'], { shell: false });
            fallback.on('error', () => {});
          }
        });
      } else if (action === 'sleep') {
        const proc = spawn('systemctl', ['suspend'], { shell: false });
        proc.on('error', () => {});
      }
    }
  }

  private enableKeepAwake(): void {
    if (this.keepAwakeProc) return;
    if (IS_WIN) {
      const psScript = `
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class SleepGuard {
  [DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
  public static extern uint SetThreadExecutionState(uint esFlags);
}
"@
[SleepGuard]::SetThreadExecutionState(0x80000001) | Out-Null
while ($true) { Start-Sleep -Seconds 30 }
`;
      this.keepAwakeProc = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-Command', psScript],
        { shell: false, windowsHide: true }
      );
      this.keepAwakeProc.on('error', () => {});
      this.appendLog('info', 'Power', 'Windows keep-awake (SetThreadExecutionState) activated.');
    } else if (process.platform === 'darwin') {
      this.keepAwakeProc = spawn('caffeinate', ['-i', '-s'], { shell: false });
      this.keepAwakeProc.on('error', () => {
        this.keepAwakeProc = null;
      });
      this.appendLog('info', 'Power', 'macOS keep-awake (caffeinate) activated.');
    } else if (process.platform === 'linux') {
      this.keepAwakeProc = spawn(
        'systemd-inhibit',
        [
          '--what=sleep:idle',
          '--who=Muted Noise Media Encoder',
          '--why=Media encoding in progress',
          'sleep',
          'infinity',
        ],
        { shell: false }
      );
      this.keepAwakeProc.on('error', () => {
        this.keepAwakeProc = null;
      });
      this.appendLog('info', 'Power', 'Linux keep-awake (systemd-inhibit) activated.');
    }
  }

  private disableKeepAwake(): void {
    if (this.keepAwakeProc) {
      const proc = this.keepAwakeProc;
      this.keepAwakeProc = null;
      void killProcessTree(proc);
      this.appendLog('info', 'Power', 'System keep-awake released.');
    }
  }

  public startQueue(): Promise<void> {
    if (this.isRunning || this.queueLoopPromise) return this.queueLoopPromise ?? Promise.resolve();
    const runLoop = async (): Promise<void> => {
      this.isRunning = true;
      this.isPaused = false;
      if (this.preventSleep) this.enableKeepAwake();
      this.saveSessionToDisk(true);
      this.broadcastQueue();

      // If there are no pending/paused jobs ready, automatically resume enabled failed jobs from their checkpoints
      const hasPendingOrPaused = this.queue.some(
        (j) => j.enabled && (j.status === 'pending' || j.status === 'paused')
      );
      if (!hasPendingOrPaused) {
        this.retryFailedJobs(false);
      }

      let completedNaturally = true;
      let anyJobSucceeded = false;
      let anyJobFailed = false;
      try {
        while (this.isRunning) {
          let skippedChanged = false;
          for (const j of this.queue) {
            if (!j.enabled && j.status === 'pending') {
              j.status = 'skipped';
              skippedChanged = true;
            }
          }
          if (skippedChanged) {
            this.saveSessionToDisk(true);
            this.broadcastQueue();
          }

          const job = this.queue.find(
            (j) => j.enabled && (j.status === 'pending' || j.status === 'paused')
          );
          if (!job) break;

          await this.executeJob(job);
          const finalStatus = job.status as QueueJob['status'];
          if (finalStatus === 'completed') anyJobSucceeded = true;
          else if (finalStatus === 'error') anyJobFailed = true;
          if (!this.isRunning) {
            completedNaturally = false;
            break;
          }
        }
      } finally {
        this.isRunning = false;
        this.activeJobId = null;
        this.activeChildren.clear();
        this.queueLoopPromise = null;
        this.disableKeepAwake();
        if (!this.isPaused && this.queue.some((j) => j.enabled && j.status === 'paused')) {
          this.isPaused = true;
        }
        this.saveSessionToDisk(true);
        this.broadcastQueue();
        if (completedNaturally && !this.isPaused && this.postQueueAction !== 'none') {
          if (anyJobFailed || !anyJobSucceeded) {
            this.appendLog(
              'warn',
              'Power',
              `Skipping post-queue "${this.postQueueAction}" because ${anyJobFailed ? 'a job failed' : 'no jobs completed'}.`
            );
          } else {
            this.broadcast('power_countdown', { action: this.postQueueAction, seconds: 60 });
          }
        }
      }
    };

    const p = runLoop();
    this.queueLoopPromise = p;
    return p;
  }

  private registerChild(proc: ChildProcess): void {
    this.activeChildren.add(proc);
  }

  private unregisterChild(proc: ChildProcess): void {
    this.activeChildren.delete(proc);
  }

  private async killAllActiveChildren(): Promise<void> {
    const children = [...this.activeChildren];
    this.activeChildren.clear();
    await Promise.all(children.map((c) => killProcessTree(c)));
  }

  public async pauseQueue(customStage?: string): Promise<void> {
    this.isRunning = false;
    this.isPaused = true;
    const active = this.queue.find((j) => j.id === this.activeJobId);
    if (active && active.status === 'running') {
      active.status = 'paused';
      active.fps = 0;
      active.speed = '0.0x';
      active.eta = '--:--';
      active.currentStage =
        customStage ||
        (active.chunksTotal && active.chunksDone !== undefined
          ? `Paused (${active.chunksDone}/${active.chunksTotal} segments saved)`
          : 'Paused (Resume ready)');
    }
    await this.killAllActiveChildren();
    if (active) {
      await safeRemovePath(buildTempOutputPath(active.outputPath), 2);
    }
    this.disableKeepAwake();
    this.appendLog(
      'warn',
      'Queue',
      customStage
        ? `${customStage} — worker processes stopped cleanly; checkpoints preserved for Resume.`
        : 'Encoding paused. All worker process trees terminated cleanly; completed segments preserved for Resume.'
    );
    this.saveSessionToDisk(true);
    this.broadcastQueue();
  }

  public async pauseAndHibernate(reason?: string): Promise<void> {
    await this.pauseQueue(reason || 'Paused — Hibernating PC');
    this.appendLog(
      'warn',
      'Power',
      'Queue safely paused with checkpoints saved. Starting 60s Hibernate countdown...'
    );
    this.broadcast('power_countdown', { action: 'hibernate', seconds: 60 });
  }

  private updateJobSizeEstimate(
    job: QueueJob,
    encodedBytes: number,
    encodedDurationSec: number,
    totalDurationSec: number,
    nonVideo: { audioBytes: number; subtitleBytes: number; overheadRatio: number },
    options?: {
      completedChunks?: number;
      includeNonVideoInBytes?: boolean;
      weightedFraction?: number;
    }
  ): void {
    if (encodedBytes <= 0 || encodedDurationSec <= 0.5 || totalDurationSec <= 0) return;

    const progressFrac = Math.min(1, encodedDurationSec / totalDurationSec);
    let projectedTotalBytes: number;
    let avgVideoBitrateKbps: number;

    if (options?.includeNonVideoInBytes) {
      projectedTotalBytes = Math.round((encodedBytes / encodedDurationSec) * totalDurationSec);
      const nonVideoSoFar = (nonVideo.audioBytes + nonVideo.subtitleBytes) * progressFrac;
      const videoBytesSoFar = Math.max(0, encodedBytes - nonVideoSoFar);
      avgVideoBitrateKbps = Math.max(
        0,
        Math.round((videoBytesSoFar * 8) / (encodedDurationSec * 1000))
      );
    } else {
      avgVideoBitrateKbps = Math.round((encodedBytes * 8) / (encodedDurationSec * 1000));
      const useWeighted =
        typeof options?.weightedFraction === 'number' &&
        Number.isFinite(options.weightedFraction) &&
        options.weightedFraction > 0.01 &&
        options.weightedFraction <= 1.001;
      const projectedVideoBytes = useWeighted
        ? encodedBytes / options!.weightedFraction!
        : (encodedBytes / encodedDurationSec) * totalDurationSec;
      projectedTotalBytes = Math.round(
        (projectedVideoBytes + nonVideo.audioBytes + nonVideo.subtitleBytes) *
          (1 + nonVideo.overheadRatio)
      );
    }

    job.currentEncodedBytes = encodedBytes;
    job.avgBitrateKbps = avgVideoBitrateKbps;

    const hasEarlySample = encodedDurationSec >= 3 || (options?.completedChunks ?? 0) >= 1;
    if (hasEarlySample) {
      job.estimatedSizeBytes = projectedTotalBytes;
    }

    const stabilized =
      progressFrac >= 0.05 || encodedDurationSec >= 30 || (options?.completedChunks ?? 0) >= 2;
    if (!stabilized) return;

    const isTargetSizeMode =
      getEffectiveRateControlMode(job.config) === 'target_size' &&
      typeof job.targetSizeBytes === 'number' &&
      job.targetSizeBytes > 0;
    const referenceBytes = isTargetSizeMode
      ? job.targetSizeBytes!
      : job.config.probe?.fileSizeBytes ?? 0;

    if (referenceBytes <= 0) {
      job.oversizedState = 'normal';
      job.oversizedReason = undefined;
      return;
    }

    const ratio = projectedTotalBytes / referenceBytes;
    const pctDisplay = Math.round(ratio * 100);
    const warnThreshold = isTargetSizeMode ? 1.05 : 0.9;
    const overThreshold = isTargetSizeMode ? 1.1 : 1.0;

    let nextState: 'normal' | 'warning' | 'oversized' = 'normal';
    let nextReason: string | undefined;

    if (ratio > overThreshold) {
      nextState = 'oversized';
      nextReason = isTargetSizeMode
        ? `Est. ${formatFileSize(projectedTotalBytes)} exceeds target ${formatFileSize(referenceBytes)} (${pctDisplay}%)`
        : `Est. ${formatFileSize(projectedTotalBytes)} exceeds source ${formatFileSize(referenceBytes)} (${pctDisplay}%)`;
    } else if (ratio >= warnThreshold) {
      nextState = 'warning';
      nextReason = isTargetSizeMode
        ? `Est. ${formatFileSize(projectedTotalBytes)} is ${pctDisplay}% of target ${formatFileSize(referenceBytes)}`
        : `Est. ${formatFileSize(projectedTotalBytes)} is ${pctDisplay}% of source ${formatFileSize(referenceBytes)}`;
    }

    job.oversizedState = nextState;
    job.oversizedReason = nextReason;

    if (nextState === 'oversized' && !job.oversizedActionTriggered && job.status === 'running') {
      if (this.oversizedAction === 'pause') {
        job.oversizedActionTriggered = true;
        this.appendLog('warn', 'Size Guard', `Auto-pausing "${job.inputName}": ${nextReason}`);
        void this.pauseQueue(`Paused (Oversized · Est. ${formatFileSize(projectedTotalBytes)})`);
      } else if (this.oversizedAction === 'pause_hibernate') {
        job.oversizedActionTriggered = true;
        this.appendLog(
          'warn',
          'Size Guard',
          `Auto-pausing & hibernating "${job.inputName}": ${nextReason}`
        );
        void this.pauseAndHibernate(
          `Paused (Oversized · Est. ${formatFileSize(projectedTotalBytes)}) — Hibernating`
        );
      }
    }
  }

  public async stopQueue(): Promise<void> {
    this.isRunning = false;
    this.isPaused = false;
    const active = this.queue.find((j) => j.id === this.activeJobId);
    if (active && (active.status === 'running' || active.status === 'paused')) {
      active.status = 'cancelled';
      active.fps = 0;
      active.speed = '0.0x';
      active.eta = '--:--';
      active.currentStage = 'Cancelled';
    }
    await this.killAllActiveChildren();
    if (active) {
      await safeRemovePath(buildTempOutputPath(active.outputPath), 2);
      const jobTempDir = getJobTempDir(active.id);
      if (isPathInsideDir(jobTempDir, TEMP_DIR)) {
        await safeRemovePath(jobTempDir, 3);
      }
    }
    this.disableKeepAwake();
    this.appendLog('warn', 'Queue', 'Encoding stopped by user. Process trees terminated & temp cleaned.');
    this.saveSessionToDisk(true);
    this.broadcastQueue();
  }

  public async shutdownCleanly(): Promise<void> {
    const active = this.queue.find((j) => j.id === this.activeJobId);
    if (active && active.status === 'running') {
      active.status = 'paused';
      active.fps = 0;
      active.speed = '0.0x';
      active.eta = '--:--';
      active.currentStage = 'Paused (Server shutdown)';
      this.isPaused = true;
    }
    this.isRunning = false;
    await this.killAllActiveChildren();
    this.disableKeepAwake();
    this.saveSessionToDisk(true);
  }

  private buildAudioCodecArgs(a: AudioTrackConfig, outIdx: number): string[] {
    const args: string[] = [`-c:a:${outIdx}`, a.codec];
    if (a.codec === 'copy') return args;

    if (a.channelMode === '7.1') args.push(`-ac:a:${outIdx}`, '8');
    else if (a.channelMode === '5.1') args.push(`-ac:a:${outIdx}`, '6');
    else if (a.channelMode === '2.0') args.push(`-ac:a:${outIdx}`, '2');
    else if (a.channelMode === '1.0') args.push(`-ac:a:${outIdx}`, '1');

    if (a.codec === 'libopus') {
      // libopus with mapping_family=1 rejects non-standard layouts like 5.1(side), 5.0(side), 7.1(wide)
      // (FFmpeg EINVAL / "Invalid channel layout 5.1(side)"). Normalize to standard Opus layouts.
      const opusLayoutFilter =
        a.channelMode === '7.1'
          ? 'aformat=channel_layouts=7.1'
          : a.channelMode === '5.1'
            ? 'aformat=channel_layouts=5.1'
            : a.channelMode === '2.0'
              ? 'aformat=channel_layouts=stereo'
              : a.channelMode === '1.0'
                ? 'aformat=channel_layouts=mono'
                : 'aformat=channel_layouts=7.1|6.1|5.1|5.0|quad|3.0|stereo|mono';

      args.push(
        `-filter:a:${outIdx}`,
        opusLayoutFilter,
        `-b:a:${outIdx}`,
        `${a.bitrateKbps}k`,
        `-vbr:a:${outIdx}`,
        'on',
        `-compression_level:a:${outIdx}`,
        '10'
      );
      const isMultichannel =
        a.channelMode === '5.1' ||
        a.channelMode === '7.1' ||
        (a.channelMode === 'auto' && a.sourceChannels >= 3);
      if (isMultichannel) {
        args.push(`-mapping_family:a:${outIdx}`, '1');
      }
    } else if (a.codec === 'flac') {
      args.push(`-compression_level:a:${outIdx}`, '8');
    } else if (a.codec !== 'pcm_s16le') {
      args.push(`-b:a:${outIdx}`, `${a.bitrateKbps}k`);
    }

    return args;
  }

  private buildSingleAudioEncodeArgs(a: AudioTrackConfig): string[] {
    return this.buildAudioCodecArgs(a, 0);
  }

  private buildAudioSubtitleChapterArgs(
    cfg: EncoderConfig,
    sourceInputIndex: number,
    preEncodedAudioInputMap?: Map<number, number>
  ): string[] {
    const args: string[] = [];

    // Audio tracks in exact top-to-bottom order (topmost enabled = Default)
    const enabledAudio = cfg.audioTracks.filter((a) => a.enabled);
    enabledAudio.forEach((a, outIdx) => {
      const preInputIdx = preEncodedAudioInputMap?.get(outIdx);
      if (preInputIdx !== undefined) {
        args.push('-map', `${preInputIdx}:a:0`);
        args.push(`-c:a:${outIdx}`, 'copy');
      } else {
        args.push('-map', `${sourceInputIndex}:${a.streamIndex}`);
        args.push(...this.buildAudioCodecArgs(a, outIdx));
      }
      args.push(`-metadata:s:a:${outIdx}`, `language=${a.language}`);
      if (a.title) args.push(`-metadata:s:a:${outIdx}`, `title=${a.title}`);
      args.push(`-disposition:a:${outIdx}`, outIdx === 0 ? 'default' : '0');
    });

    // Subtitles in exact top-to-bottom order (topmost enabled = Default)
    // Convert mov_text -> srt for MKV and srt/ass/webvtt -> mov_text for MP4 to prevent mux errors
    const enabledSubs = cfg.subtitleTracks.filter((s) => s.enabled && s.streamIndex >= 0);
    enabledSubs.forEach((s, outIdx) => {
      args.push('-map', `${sourceInputIndex}:${s.streamIndex}`);
      const srcCodec = s.codec.toLowerCase();
      let subEncoder = 'copy';
      if (cfg.container === 'mkv' && (srcCodec === 'mov_text' || srcCodec === 'tx3g')) {
        subEncoder = 'srt';
      } else if (
        cfg.container === 'mp4' &&
        (srcCodec === 'subrip' ||
          srcCodec === 'srt' ||
          srcCodec === 'ass' ||
          srcCodec === 'ssa' ||
          srcCodec === 'webvtt')
      ) {
        subEncoder = 'mov_text';
      }
      args.push(`-c:s:${outIdx}`, subEncoder);
      args.push(`-metadata:s:s:${outIdx}`, `language=${s.language}`);
      if (s.title) args.push(`-metadata:s:s:${outIdx}`, `title=${s.title}`);
      const disp =
        outIdx === 0 ? (s.forced ? 'default+forced' : 'default') : s.forced ? 'forced' : '0';
      args.push(`-disposition:s:${outIdx}`, disp);
    });

    args.push('-map_chapters', cfg.copyChapters ? String(sourceInputIndex) : '-1');
    return args;
  }

  private async encodeAudioTracksParallel(
    job: QueueJob,
    ffmpegBin: string,
    cfg: EncoderConfig,
    asciiTempDir: string,
    checkpoint: JobCheckpoint,
    writeCheckpoint: () => void,
    progressRange: [number, number]
  ): Promise<Map<number, string>> {
    const result = new Map<number, string>();
    const enabledAudio = cfg.audioTracks.filter((a) => a.enabled);
    const transcodeItems = enabledAudio
      .map((track, outIdx) => ({ track, outIdx }))
      .filter(({ track }) => track.codec !== 'copy');

    if (transcodeItems.length === 0) return result;

    const audioDir = path.join(asciiTempDir, 'audio');
    fs.mkdirSync(audioDir, { recursive: true });
    if (!checkpoint.encodedAudioPaths) checkpoint.encodedAudioPaths = {};

    const pending: Array<{ track: AudioTrackConfig; outIdx: number; outPath: string; tmpPath: string }> = [];
    for (const item of transcodeItems) {
      const outPath = path.join(audioDir, `audio_${String(item.outIdx).padStart(2, '0')}.mka`);
      const tmpPath = path.join(audioDir, `audio_${String(item.outIdx).padStart(2, '0')}.tmp.mka`);
      await safeRemovePath(tmpPath, 2);
      if (
        checkpoint.encodedAudioPaths[item.outIdx] === outPath &&
        fs.existsSync(outPath) &&
        fs.statSync(outPath).size > 512
      ) {
        result.set(item.outIdx, outPath);
        job.cachedAudioCount = result.size;
        this.appendLog(
          'info',
          'Recovery',
          `Reusing cached Audio #${item.outIdx + 1} (${item.track.codec}, ${item.track.language}).`
        );
      } else {
        pending.push({ ...item, outPath, tmpPath });
      }
    }

    if (pending.length === 0) {
      if (result.size > 0) {
        job.cachedAudioCount = result.size;
        this.broadcastQueue();
      }
      return result;
    }

    const durationSec = cfg.probe?.durationSec ?? 0;
    const [minPct, maxPct] = progressRange;
    const totalTracks = transcodeItems.length;
    const completedCountStart = totalTracks - pending.length;
    let completedCount = completedCountStart;

    const workerCount = Math.min(4, Math.max(1, Math.min(pending.length, Math.max(2, cfg.video.segmentation.workers || 2))));
    const activeMap = new Map<number, { label: string; pct: number; speed: string }>();
    let lastBroadcastMs = 0;
    let cursor = 0;
    let poolError: Error | null = null;

    this.appendLog(
      'info',
      'Audio',
      `Encoding ${pending.length} audio track(s) in parallel (${workerCount} worker${workerCount > 1 ? 's' : ''})...`
    );

    const updateAudioProgress = (force = false) => {
      const now = Date.now();
      if (!force && now - lastBroadcastMs < 500) return;
      lastBroadcastMs = now;

      let inFlightFrac = 0;
      const tasks: ActiveTaskProgress[] = [];
      const sortedEntries = Array.from(activeMap.entries()).sort((a, b) => a[0] - b[0]);
      for (const [outIdx, st] of sortedEntries) {
        inFlightFrac += st.pct / 100;
        tasks.push({
          id: `audio-${outIdx}`,
          kind: 'audio',
          label: st.label,
          progress: Math.round(st.pct * 10) / 10,
          detail: st.speed || undefined,
        });
      }

      const overallFrac = Math.min(1, (completedCount + inFlightFrac) / Math.max(1, totalTracks));
      job.progress = Math.max(
        job.progress,
        Math.round((minPct + overallFrac * (maxPct - minPct)) * 10) / 10
      );
      job.overallStage = `Audio (${completedCount}/${totalTracks})`;
      job.currentStage =
        tasks.length > 1
          ? `Audio · ${tasks.length} parallel (${completedCount}/${totalTracks})`
          : tasks[0]
            ? `${tasks[0].label} · ${tasks[0].progress}%`
            : `Audio (${completedCount}/${totalTracks})`;
      job.activeTasks = tasks;
      this.broadcastQueue();
    };

    const runOneTrack = (item: {
      track: AudioTrackConfig;
      outIdx: number;
      outPath: string;
      tmpPath: string;
    }): Promise<void> => {
      const codecShort =
        item.track.codec === 'libopus'
          ? 'Opus'
          : item.track.codec === 'libmp3lame'
            ? 'MP3'
            : item.track.codec.toUpperCase();
      const chShort =
        item.track.channelMode === 'auto'
          ? item.track.sourceLayout || `${item.track.sourceChannels}ch`
          : item.track.channelMode;
      const label = `Audio #${item.outIdx + 1} · ${codecShort} ${chShort} (${item.track.language})`;

      const args = [
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-stats',
        '-i',
        cfg.inputPath,
        '-map',
        `0:${item.track.streamIndex}`,
        '-vn',
        '-sn',
        '-dn',
        ...this.buildSingleAudioEncodeArgs(item.track),
        '-f',
        'matroska',
        item.tmpPath,
      ];

      this.appendLog('cmd', `Audio #${item.outIdx + 1}`, `${path.basename(ffmpegBin)} ${args.join(' ')}`);
      activeMap.set(item.outIdx, { label, pct: 0, speed: '' });
      updateAudioProgress(true);

      return new Promise((resolve, reject) => {
        const child = spawn(ffmpegBin, args, {
          shell: false,
          windowsHide: true,
          stdio: ['ignore', 'ignore', 'pipe'],
        });
        this.registerChild(child);
        let errTail = '';

        child.stderr?.on('data', (chunk: Buffer) => {
          const text = stripAnsi(chunk.toString('utf8'));
          errTail = (errTail + text).slice(-1800);
          const timeMatches = [...text.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
          const speedMatch = text.match(/speed=\s*(\d+(?:\.\d+)?x)/);
          if (timeMatches.length > 0 && durationSec > 0) {
            const tm = timeMatches[timeMatches.length - 1];
            const curSec = Number(tm[1]) * 3600 + Number(tm[2]) * 60 + Number(tm[3]);
            const pct = Math.min(99.9, Math.max(0, (curSec / durationSec) * 100));
            const speed = speedMatch ? speedMatch[1] : activeMap.get(item.outIdx)?.speed || '';
            activeMap.set(item.outIdx, { label, pct, speed });
            if (speed) job.speed = speed;
            updateAudioProgress(false);
          }
        });

        child.on('error', (err) => {
          this.unregisterChild(child);
          reject(err);
        });

        child.on('close', (code) => {
          this.unregisterChild(child);
          if (job.status === 'cancelled' || job.status === 'paused') {
            resolve();
            return;
          }
          if (code === 0 && fs.existsSync(item.tmpPath) && fs.statSync(item.tmpPath).size > 512) {
            fs.renameSync(item.tmpPath, item.outPath);
            result.set(item.outIdx, item.outPath);
            job.cachedAudioCount = result.size;
            checkpoint.encodedAudioPaths = {
              ...(checkpoint.encodedAudioPaths || {}),
              [item.outIdx]: item.outPath,
            };
            completedCount++;
            writeCheckpoint();
            this.broadcastQueue();
            this.appendLog(
              'success',
              'Audio',
              `Completed ${label} (100%) — ${completedCount}/${totalTracks} audio track(s) done.`
            );
            resolve();
          } else {
            reject(
              new Error(
                `Audio #${item.outIdx + 1} encode failed (code ${code}): ${errTail.slice(-350)}`
              )
            );
          }
        });
      });
    };

    const workerLoop = async () => {
      while (job.status === 'running' && !poolError) {
        const idx = cursor++;
        if (idx >= pending.length) break;
        const item = pending[idx];
        try {
          await runOneTrack(item);
        } catch (err) {
          await safeRemovePath(item.tmpPath, 2);
          if (job.status === 'running' && !poolError) {
            poolError = err instanceof Error ? err : new Error(String(err));
            await this.killAllActiveChildren();
          }
        } finally {
          activeMap.delete(item.outIdx);
          if (job.status === 'running') updateAudioProgress(true);
        }
      }
    };

    await Promise.all(Array.from({ length: workerCount }, () => workerLoop()));
    if (poolError) throw poolError;
    return result;
  }

  private runSimplePipe(
    job: QueueJob,
    srcBin: string,
    srcArgs: string[],
    dstBin: string,
    dstArgs: string[],
    stageLabel: string,
    options?: {
      taskId?: string;
      taskLabel?: string;
      durationSec?: number;
      progressRange?: [number, number];
    }
  ): Promise<void> {
    const taskId = options?.taskId || 'prepare-pipe';
    const taskLabel = options?.taskLabel || stageLabel;
    const durationSec = options?.durationSec ?? job.config.probe?.durationSec ?? 0;
    const [minPct, maxPct] = options?.progressRange ?? [job.progress, Math.min(5, job.progress + 2)];

    job.overallStage = stageLabel;
    job.currentStage = stageLabel;
    job.activeTasks = [{ id: taskId, kind: 'prepare', label: taskLabel, progress: 0 }];
    this.broadcastQueue();
    this.appendLog(
      'cmd',
      path.basename(dstBin),
      `${path.basename(srcBin)} ${srcArgs.join(' ')} | ${path.basename(dstBin)} ${dstArgs.join(' ')}`
    );

    return new Promise((resolve, reject) => {
      const src = spawn(srcBin, srcArgs, {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const dst = spawn(dstBin, dstArgs, {
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'ignore', 'pipe'],
      });
      this.registerChild(src);
      this.registerChild(dst);

      let srcErr = '';
      let dstErr = '';
      let settled = false;
      let srcDone = false;
      let dstDone = false;
      let srcCode: number | null = null;
      let dstCode: number | null = null;
      let lastBroadcastMs = 0;

      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        try {
          src.kill();
        } catch {
          // ignore
        }
        try {
          dst.kill();
        } catch {
          // ignore
        }
        this.unregisterChild(src);
        this.unregisterChild(dst);
        reject(err);
      };

      const checkDone = () => {
        if (settled || !srcDone || !dstDone) return;
        settled = true;
        this.unregisterChild(src);
        this.unregisterChild(dst);
        if (job.status === 'cancelled' || job.status === 'paused') {
          resolve();
          return;
        }
        if (dstCode === 0 && (srcCode === 0 || srcCode === null)) {
          job.progress = Math.max(job.progress, maxPct);
          job.activeTasks = [{ id: taskId, kind: 'prepare', label: taskLabel, progress: 100 }];
          this.broadcastQueue();
          resolve();
        } else {
          reject(
            new Error(
              `${path.basename(dstBin)} exited (${dstCode}), ${path.basename(srcBin)} exited (${srcCode}): ${(dstErr || srcErr).slice(-350)}`
            )
          );
        }
      };

      src.stdout?.pipe(dst.stdin!);
      dst.stdin?.on('error', () => {
        // Ignore EPIPE if consumer exits early
      });
      src.stderr?.on('data', (d: Buffer) => {
        const text = stripAnsi(d.toString('utf8'));
        srcErr = (srcErr + text).slice(-1500);
        if (durationSec > 0) {
          const timeMatches = [...text.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
          if (timeMatches.length > 0) {
            const now = Date.now();
            if (now - lastBroadcastMs >= 450) {
              lastBroadcastMs = now;
              const tm = timeMatches[timeMatches.length - 1];
              const curSec = Number(tm[1]) * 3600 + Number(tm[2]) * 60 + Number(tm[3]);
              const frac = Math.min(1, Math.max(0, curSec / durationSec));
              const taskPct = Math.round(frac * 1000) / 10;
              const speedMatch = text.match(/speed=\s*(\d+(?:\.\d+)?x)/);
              const fpsMatch = text.match(/fps=\s*(\d+(?:\.\d+)?)/);
              const detail = speedMatch ? speedMatch[1] : fpsMatch ? `${fpsMatch[1]} fps` : undefined;
              if (fpsMatch) job.fps = Number(fpsMatch[1]);
              if (speedMatch) job.speed = speedMatch[1];
              job.progress = Math.max(
                job.progress,
                Math.round((minPct + frac * (maxPct - minPct)) * 10) / 10
              );
              job.activeTasks = [
                { id: taskId, kind: 'prepare', label: taskLabel, progress: taskPct, detail },
              ];
              job.currentStage = `${taskLabel} · ${taskPct}%`;
              this.broadcastQueue();
            }
          }
        }
      });
      dst.stderr?.on('data', (d) => {
        dstErr = (dstErr + d.toString()).slice(-1500);
      });
      src.on('error', fail);
      dst.on('error', fail);
      src.on('close', (code) => {
        srcDone = true;
        srcCode = code;
        checkDone();
      });
      dst.on('close', (code) => {
        dstDone = true;
        dstCode = code;
        if (code !== 0 && !srcDone) {
          try {
            src.kill();
          } catch {
            // ignore
          }
        }
        checkDone();
      });
    });
  }

  private runTritiumPipedEncode(
    job: QueueJob,
    ffmpegBin: string,
    ffmpegArgs: string[],
    svtBin: string,
    svtArgs: string[],
    totalFrames: number,
    sourceFps: number,
    progressRange: [number, number] = [0, 95],
    options?: {
      stagePrefix?: string;
      onFrameProgress?: (encodedFrames: number) => void;
    }
  ): Promise<void> {
    const [minPct, maxPct] = progressRange;
    const stagePrefix = options?.stagePrefix || 'SVT-AV1-Tritium';
    job.overallStage = stagePrefix;
    job.currentStage = `Encoding video (${stagePrefix})...`;
    job.activeTasks = [{ id: 'tritium', kind: 'video', label: stagePrefix, progress: 0 }];
    this.broadcastQueue();
    this.appendLog(
      'cmd',
      'SvtAv1EncApp',
      `${path.basename(ffmpegBin)} ${ffmpegArgs.join(' ')} | ${path.basename(svtBin)} ${svtArgs.join(' ')}`
    );

    return new Promise((resolve, reject) => {
      const ff = spawn(ffmpegBin, ffmpegArgs, {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const svt = spawn(svtBin, svtArgs, {
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      this.registerChild(ff);
      this.registerChild(svt);

      let ffErr = '';
      let svtErr = '';
      let lineBuf = '';
      let lastPct = -1;
      let lastFrames = -1;
      let lastBroadcastMs = 0;
      let settled = false;
      let ffDone = false;
      let svtDone = false;
      let ffCode: number | null = null;
      let svtCode: number | null = null;
      const startTimeMs = Date.now();

      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        try {
          ff.kill();
        } catch {
          // ignore
        }
        try {
          svt.kill();
        } catch {
          // ignore
        }
        this.unregisterChild(ff);
        this.unregisterChild(svt);
        reject(err);
      };

      const checkDone = () => {
        if (settled || !ffDone || !svtDone) return;
        settled = true;
        this.unregisterChild(ff);
        this.unregisterChild(svt);
        if (job.status === 'cancelled' || job.status === 'paused') {
          resolve();
          return;
        }
        if (svtCode === 0 && (ffCode === 0 || ffCode === null)) {
          resolve();
        } else {
          reject(
            new Error(
              `SVT-AV1-Tritium exited (${svtCode}), ffmpeg exited (${ffCode}): ${stripAnsi(svtErr || ffErr).slice(-500)}`
            )
          );
        }
      };

      const handleSvtChunk = (chunk: Buffer) => {
        const clean = stripAnsi(chunk.toString('utf8'));
        svtErr = (svtErr + clean).slice(-2500);
        lineBuf = (lineBuf + clean).slice(-450);

        const matches = [
          ...lineBuf.matchAll(
            /Encoding(?::|\s+frame)\s+(\d+)(?:\s*\/\s*\d+)?(?:\s*Frames)?(?:\s*@\s*(\d+(?:\.\d+)?)\s*(fps|fpm|f\/s))?/gi
          ),
        ];
        if (matches.length > 0) {
          const last = matches[matches.length - 1];
          const encodedFrames = Number(last[1]);
          const elapsedSec = Math.max(0.5, (Date.now() - startTimeMs) / 1000);
          let curFps = encodedFrames / elapsedSec;
          if (last[2]) {
            const rawRate = Number(last[2]);
            const unit = (last[3] || 'fps').toLowerCase();
            curFps = unit === 'fpm' ? rawRate / 60 : rawRate;
          }

          const frac = totalFrames > 0 ? Math.min(1, Math.max(0, encodedFrames / totalFrames)) : 0;
          const taskPct = Math.round(frac * 1000) / 10;
          const pct =
            totalFrames > 0
              ? Math.min(maxPct, Math.max(minPct, Math.round((minPct + frac * (maxPct - minPct)) * 10) / 10))
              : job.progress;
          job.fps = Math.round(curFps * 100) / 100;
          if (sourceFps > 0 && curFps > 0) {
            job.speed = `${(curFps / sourceFps).toFixed(2)}x`;
          }
          if (totalFrames > 0 && curFps > 0) {
            const remSec = Math.max(0, Math.round((totalFrames - encodedFrames) / curFps));
            job.eta = formatEta(remSec);
          }
          job.overallStage = stagePrefix;
          job.currentStage =
            totalFrames > 0
              ? `${stagePrefix} · ${encodedFrames.toLocaleString('en-US')} / ${totalFrames.toLocaleString('en-US')} f`
              : `${stagePrefix} · ${encodedFrames.toLocaleString('en-US')} f`;
          job.activeTasks = [
            {
              id: 'tritium',
              kind: 'video',
              label: stagePrefix,
              progress: taskPct,
              detail: `${curFps.toFixed(1)} fps`,
            },
          ];

          const now = Date.now();
          if (pct !== lastPct || (encodedFrames !== lastFrames && now - lastBroadcastMs >= 1000)) {
            lastPct = pct;
            lastFrames = encodedFrames;
            lastBroadcastMs = now;
            job.progress = pct;
            if (options?.onFrameProgress) {
              options.onFrameProgress(encodedFrames);
            }
            this.broadcastQueue();
          }
        }
      };

      ff.stdout?.pipe(svt.stdin!);
      svt.stdin?.on('error', () => {
        // Ignore EPIPE when SvtAv1EncApp terminates early
      });
      ff.stderr?.on('data', (d) => {
        ffErr = (ffErr + d.toString()).slice(-1500);
      });
      svt.stdout?.on('data', handleSvtChunk);
      svt.stderr?.on('data', handleSvtChunk);

      ff.on('error', fail);
      svt.on('error', fail);
      ff.on('close', (code) => {
        ffDone = true;
        ffCode = code;
        checkDone();
      });
      svt.on('close', (code) => {
        svtDone = true;
        svtCode = code;
        if (code !== 0 && !ffDone) {
          try {
            ff.kill();
          } catch {
            // ignore
          }
        }
        checkDone();
      });
    });
  }

  private probeVideoPacketIndex(
    job: QueueJob,
    ffprobeBin: string,
    inputPath: string
  ): Promise<{ packetPts: number[]; keyframeIndices: number[] }> {
    const durationSec = job.config.probe?.durationSec ?? 0;
    job.overallStage = 'Keyframe Index (ffprobe)';
    job.currentStage = 'Indexing video keyframes (ffprobe)...';
    job.activeTasks = [{ id: 'index', kind: 'prepare', label: 'Keyframe Index (ffprobe)', progress: 0 }];
    this.broadcastQueue();
    const args = [
      '-v',
      'error',
      '-select_streams',
      'v:0',
      '-show_entries',
      'packet=pts_time,dts_time,flags',
      '-of',
      'compact=p=0',
      inputPath,
    ];
    this.appendLog('cmd', 'ffprobe', `${path.basename(ffprobeBin)} ${args.join(' ')}`);

    return new Promise((resolve, reject) => {
      const child = spawn(ffprobeBin, args, {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      this.registerChild(child);

      const packets: Array<{ pts: number; isKey: boolean; order: number }> = [];
      let lineBuf = '';
      let stderrTail = '';
      let order = 0;
      let lastBroadcastMs = 0;
      let maxSeenPts = 0;

      const parseLine = (line: string) => {
        const trimmed = line.trim();
        if (!trimmed) return;
        const ptsMatch = trimmed.match(/pts_time=([0-9eE.+-]+)/);
        const dtsMatch = trimmed.match(/dts_time=([0-9eE.+-]+)/);
        const flagsMatch = trimmed.match(/flags=([^|]+)/);
        const rawTime = ptsMatch ? Number(ptsMatch[1]) : dtsMatch ? Number(dtsMatch[1]) : NaN;
        if (!Number.isFinite(rawTime)) return;
        if (rawTime > maxSeenPts) maxSeenPts = rawTime;
        const isKey = Boolean(flagsMatch && flagsMatch[1].includes('K'));
        packets.push({ pts: rawTime, isKey, order: order++ });
      };

      child.stdout?.on('data', (chunk: Buffer) => {
        lineBuf += chunk.toString('utf8');
        const lines = lineBuf.split(/\r?\n/);
        lineBuf = lines.pop() ?? '';
        for (const l of lines) parseLine(l);

        const now = Date.now();
        if (durationSec > 0 && now - lastBroadcastMs >= 450) {
          lastBroadcastMs = now;
          const frac = Math.min(0.99, Math.max(0, maxSeenPts / durationSec));
          const pct = Math.round(frac * 1000) / 10;
          job.activeTasks = [
            {
              id: 'index',
              kind: 'prepare',
              label: 'Keyframe Index (ffprobe)',
              progress: pct,
              detail: `${packets.length.toLocaleString('en-US')} f`,
            },
          ];
          job.currentStage = `Indexing keyframes · ${pct}%`;
          this.broadcastQueue();
        }
      });
      child.stderr?.on('data', (chunk: Buffer) => {
        stderrTail = (stderrTail + chunk.toString('utf8')).slice(-1000);
      });
      child.on('error', (err) => {
        this.unregisterChild(child);
        reject(err);
      });
      child.on('close', (code) => {
        this.unregisterChild(child);
        if (lineBuf) parseLine(lineBuf);
        if (job.status === 'cancelled' || job.status === 'paused') {
          resolve({ packetPts: [], keyframeIndices: [] });
          return;
        }
        if (code !== 0) {
          reject(new Error(`ffprobe packet index failed (${code}): ${stderrTail.slice(-300)}`));
          return;
        }
        packets.sort((a, b) => (a.pts !== b.pts ? a.pts - b.pts : a.order - b.order));
        const packetPts: number[] = new Array(packets.length);
        const keyframeIndices: number[] = [];
        for (let i = 0; i < packets.length; i++) {
          packetPts[i] = packets[i].pts;
          if (packets[i].isKey) keyframeIndices.push(i);
        }
        job.activeTasks = [
          {
            id: 'index',
            kind: 'prepare',
            label: 'Keyframe Index (ffprobe)',
            progress: 100,
            detail: `${packets.length.toLocaleString('en-US')} f`,
          },
        ];
        this.broadcastQueue();
        resolve({ packetPts, keyframeIndices });
      });
    });
  }

  private async probeRpuFrameCount(doviBin: string, rpuPath: string): Promise<number | null> {
    try {
      const { stdout, stderr } = await execFileAsync(doviBin, ['info', '-i', rpuPath, '-s'], {
        timeout: 20_000,
        windowsHide: true,
        maxBuffer: 2 * 1024 * 1024,
      });
      const combined = `${stdout}\n${stderr}`;
      const m = combined.match(/Frames:\s*(\d+)/i);
      return m ? Number(m[1]) : null;
    } catch {
      return null;
    }
  }

  private async sliceDolbyVisionRpu(
    job: QueueJob,
    doviBin: string,
    masterRpuPath: string,
    startFrame: number,
    endFrame: number,
    totalRpuFrames: number,
    outRpuPath: string
  ): Promise<string | null> {
    if (totalRpuFrames <= 0 || startFrame >= totalRpuFrames) return null;
    const clampedEnd = Math.min(endFrame, totalRpuFrames - 1);
    if (startFrame === 0 && clampedEnd >= totalRpuFrames - 1) {
      return masterRpuPath;
    }

    const removeRanges: string[] = [];
    if (startFrame > 0) {
      removeRanges.push(startFrame - 1 === 0 ? '0' : `0-${startFrame - 1}`);
    }
    if (clampedEnd + 1 <= totalRpuFrames - 1) {
      removeRanges.push(
        clampedEnd + 1 === totalRpuFrames - 1
          ? `${clampedEnd + 1}`
          : `${clampedEnd + 1}-${totalRpuFrames - 1}`
      );
    }

    const editJsonPath = `${outRpuPath}.edit.json`;
    const tmpRpuPath = `${outRpuPath}.tmp.bin`;
    writeJsonAtomic(editJsonPath, { remove: removeRanges });

    try {
      await new Promise<void>((resolve, reject) => {
        const child = spawn(
          doviBin,
          ['editor', '-i', masterRpuPath, '-j', editJsonPath, '-o', tmpRpuPath],
          { shell: false, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }
        );
        this.registerChild(child);
        let errBuf = '';
        child.stderr?.on('data', (d: Buffer) => {
          errBuf = (errBuf + d.toString('utf8')).slice(-600);
        });
        child.on('error', (err) => {
          this.unregisterChild(child);
          reject(err);
        });
        child.on('close', (code) => {
          this.unregisterChild(child);
          if (job.status === 'cancelled' || job.status === 'paused') {
            resolve();
            return;
          }
          if (code === 0) resolve();
          else reject(new Error(`dovi_tool editor exited (${code}): ${errBuf}`));
        });
      });

      if (job.status !== 'running') {
        await safeRemovePath(tmpRpuPath, 2);
        return null;
      }
      if (!fs.existsSync(tmpRpuPath) || fs.statSync(tmpRpuPath).size === 0) {
        throw new Error(`dovi_tool editor produced empty RPU for frames ${startFrame}-${clampedEnd}`);
      }
      fs.renameSync(tmpRpuPath, outRpuPath);
      return outRpuPath;
    } finally {
      await safeRemovePath(editJsonPath, 2);
    }
  }

  private sliceHdr10PlusJson(
    masterHdr10pObj: Record<string, unknown>,
    startFrame: number,
    endFrame: number,
    outJsonPath: string
  ): string | null {
    const scenes = masterHdr10pObj.SceneInfo;
    if (!Array.isArray(scenes) || startFrame >= scenes.length) return null;
    const sliced = scenes.slice(startFrame, endFrame + 1);
    if (sliced.length === 0) return null;
    const reindexed = sliced.map((entry, idx) =>
      entry && typeof entry === 'object'
        ? { ...(entry as Record<string, unknown>), SequenceFrameIndex: idx }
        : entry
    );
    writeJsonAtomic(outJsonPath, {
      ...masterHdr10pObj,
      SceneInfo: reindexed,
    });
    return outJsonPath;
  }

  /**
   * Calibrates an optimal global CRF (--rc 0) for SVT-AV1-Tritium to hit targetVideoKbps
   * with uniform movie-wide visual quality (no per-chunk VBR pumping/starvation).
   * Supports:
   *  - 'fast_sample': 4–8 evenly distributed timeline windows × 2–3 log-linear secant CRF probes
   *  - 'full_scan': parallel fast complexity pass across all segments + real-preset ratio solve
   */
  private async calibrateGlobalCrfForTritium(params: {
    job: QueueJob;
    cfg: EncoderConfig;
    ffmpegBin: string;
    svtBin: string;
    vfChain: string[];
    asciiTempDir: string;
    targetVideoKbps: number;
    totalVideoDurationSec: number;
    effectiveFps: number;
    fpsMultiplier: number;
    outputPixels: number;
    workerCount: number;
    segments: SegmentPlanItem[];
    calibrationMode: CalibrationAnalysisMode;
    progressRange: [number, number];
  }): Promise<{ globalCrf: number; chunkComplexityWeights: number[] | null; oomTier: number }> {
    const {
      job,
      cfg,
      ffmpegBin,
      svtBin,
      vfChain,
      asciiTempDir,
      targetVideoKbps,
      totalVideoDurationSec,
      effectiveFps,
      fpsMultiplier,
      outputPixels,
      workerCount,
      segments,
      calibrationMode,
      progressRange,
    } = params;

    const [minPct, maxPct] = progressRange;
    const calDir = path.join(asciiTempDir, 'calibration');
    await safeRemovePath(calDir, 2);
    fs.mkdirSync(calDir, { recursive: true });

    const clampCrf = (v: number) => Math.min(58, Math.max(8, Math.round(v)));
    const userPreset = cfg.video.tritium.preset;
    // Run probes at the user's real preset for zero preset bias; only bump ultra-slow P0–P2 slightly for speed
    const probePreset = userPreset <= 2 ? Math.min(4, userPreset + 2) : userPreset;
    const probePresetRateFactor = userPreset <= 2 ? 0.96 : 1.0;

    // Initial CRF estimate from target bits-per-pixel-per-frame
    const bpp = (targetVideoKbps * 1000) / Math.max(1, outputPixels * effectiveFps);
    const initialCrf = clampCrf(32 - 6 * Math.log2(Math.max(0.004, bpp) / 0.04));
    const probeWorkers = Math.max(1, Math.min(workerCount, 4));
    const memBudget = computeTritiumMemoryBudget(probeWorkers, outputPixels, [
      '--preset',
      String(probePreset),
    ]);
    let calOomTier = 0;

    const encodeWindowToSize = async (
      windowId: number,
      seekSec: number,
      windowFrames: number,
      crf: number,
      preset: number,
      outName: string,
      segPlan?: SegmentPlanItem
    ): Promise<number> => {
      const outPath = path.join(calDir, outName);
      // Short calibration probes never benefit from huge lookahead pools (e.g. 120 frames for a 120-frame clip)
      const clipLookaheadCap = Math.max(16, Math.min(33, Math.floor(windowFrames / 3)));

      const maxAttempts = SVT_OOM_SAFE_TIERS.length + 1;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        await safeRemovePath(outPath, 2);

        const baseSvtParams = buildTritiumParamsArgs(cfg, {
          includePlaceholderPaths: false,
          crfOverride: crf,
          presetOverride: preset,
          forceCrfMode: true,
        });
        const applied = applySvtMemoryTier(baseSvtParams, memBudget, calOomTier, clipLookaheadCap);

        const ffArgs: string[] = [
          '-hide_banner',
          '-loglevel',
          'error',
          '-threads',
          String(applied.ffmpegThreads),
        ];
        if (segPlan && segPlan.startFrame > 0) {
          if (segPlan.seekOffsetSec > 0) {
            ffArgs.push('-ss', segPlan.seekOffsetSec.toFixed(3));
          }
          ffArgs.push('-copyts');
        } else if (seekSec > 0.25) {
          ffArgs.push('-ss', seekSec.toFixed(3));
        }

        ffArgs.push('-i', cfg.inputPath, '-map', '0:v:0', '-an', '-sn', '-dn');

        const clipVf: string[] = [];
        if (segPlan && segPlan.startFrame > 0) {
          clipVf.push(`select='gte(t,${segPlan.midpointPts.toFixed(6)})'`, 'setpts=PTS-STARTPTS');
        }
        clipVf.push(...vfChain);
        if (clipVf.length > 0) {
          ffArgs.push('-vf', clipVf.join(','));
        }
        ffArgs.push(
          '-fps_mode',
          'passthrough',
          '-frames:v',
          String(windowFrames),
          '-pix_fmt',
          'yuv420p10le',
          '-strict',
          '-1',
          '-f',
          'yuv4mpegpipe',
          '-'
        );

        const svtArgs = ['-i', 'stdin', ...applied.args, '--progress', '2', '-b', outPath];

        try {
          await this.runTritiumChunkPipe(
            job,
            ffmpegBin,
            ffArgs,
            svtBin,
            svtArgs,
            windowId,
            windowFrames,
            () => {
              // probe-level progress is reported cleanly per completed window
            }
          );
          break;
        } catch (err) {
          await safeRemovePath(outPath, 2);
          const errMsg = err instanceof Error ? err.message : String(err);
          if (job.status === 'running' && OOM_ERROR_RE.test(errMsg) && attempt < maxAttempts) {
            const nextTier = nextSafeOomTier(calOomTier, memBudget, clipLookaheadCap);
            calOomTier = nextTier;
            const nextCfg = getSvtTierConfig(memBudget, calOomTier, clipLookaheadCap);
            this.appendLog(
              'warn',
              'Calibration',
              `Calibration probe #${windowId} hit memory allocation limit — stepping down to low-RAM Tier ${calOomTier} (--lp ${nextCfg.lp ?? 1}, --lookahead ${nextCfg.lookahead ?? 16}) and retrying (${attempt}/${maxAttempts - 1})...`
            );
            // Give OS time to release virtual memory from the exited encoder process
            await new Promise((r) => setTimeout(r, 1500));
            continue;
          }
          throw err;
        }
      }

      if (job.status !== 'running') {
        await safeRemovePath(outPath, 2);
        return 0;
      }
      const bytes = fs.existsSync(outPath) ? fs.statSync(outPath).size : 0;
      await safeRemovePath(outPath, 2);
      return bytes;
    };

    try {
      // ============================================================
      // MODE B: FULL-FILE FAST COMPLEXITY SCAN + REAL-PRESET SOLVE
      // ============================================================
      if (calibrationMode === 'full_scan' && segments.length >= 2) {
        const scanPreset = Math.min(10, Math.max(8, userPreset + 4));
        this.appendLog(
          'info',
          'Calibration',
          `Starting Full-File Fast Complexity Scan across ${segments.length} segments (Preset ${scanPreset}, CRF ${initialCrf}, ${probeWorkers}w) → target ~${targetVideoKbps} kb/s...`
        );

        const chunkFastBytes = new Array<number>(segments.length).fill(0);
        const queue = [...segments];
        let scannedCount = 0;

        const scanSplitEndPct = minPct + (maxPct - minPct) * 0.72;
        const updateScanUi = () => {
          const frac = scannedCount / Math.max(1, segments.length);
          job.progress = Math.max(
            job.progress,
            Math.round((minPct + frac * (scanSplitEndPct - minPct)) * 10) / 10
          );
          job.overallStage = `Global CRF · Full Scan (${scannedCount}/${segments.length})`;
          job.currentStage = `Full Scan · ${scannedCount}/${segments.length} seg (P${scanPreset} CRF ${initialCrf})`;
          job.activeTasks = [
            {
              id: 'cal-fullscan',
              kind: 'prepare',
              label: `Full-File Scan (${scannedCount}/${segments.length} seg)`,
              progress: Math.round(frac * 1000) / 10,
              detail: `P${scanPreset} CRF ${initialCrf}`,
            },
          ];
          this.broadcastQueue();
        };
        updateScanUi();

        const runScanWorker = async () => {
          while (job.status === 'running') {
            const seg = queue.shift();
            if (!seg) break;
            const segFrames = Math.max(24, seg.frameCount * fpsMultiplier);
            const bytes = await encodeWindowToSize(
              seg.index,
              0,
              segFrames,
              initialCrf,
              scanPreset,
              `scan_${String(seg.index).padStart(4, '0')}.ivf`,
              seg
            );
            if (job.status !== 'running') break;
            chunkFastBytes[seg.index] = Math.max(512, bytes);
            scannedCount++;
            updateScanUi();
          }
        };

        await Promise.all(Array.from({ length: probeWorkers }, () => runScanWorker()));
        if (job.status !== 'running') {
          return { globalCrf: initialCrf, chunkComplexityWeights: null, oomTier: calOomTier };
        }

        const totalFastBytes = chunkFastBytes.reduce((acc, b) => acc + b, 0);
        const totalFastKbps = (totalFastBytes * 8) / (Math.max(1, totalVideoDurationSec) * 1000);
        const rawWeights = segments.map((seg, idx) => {
          const segDur = Math.max(0.5, (seg.frameCount * fpsMultiplier) / effectiveFps);
          return chunkFastBytes[idx] / segDur;
        });
        const avgBytesPerSec =
          totalFastBytes / Math.max(1, totalVideoDurationSec);
        const chunkComplexityWeights = rawWeights.map((bps) =>
          Math.max(0.15, Math.min(6.0, bps / Math.max(1, avgBytesPerSec)))
        );

        // Pick 3 representative segments at 25th, 50th, 75th complexity percentiles
        const ranked = segments
          .map((seg, idx) => ({ seg, idx, weight: chunkComplexityWeights[idx] }))
          .sort((a, b) => a.weight - b.weight);
        const pickIndices = Array.from(
          new Set([
            ranked[Math.floor(ranked.length * 0.25)]?.idx ?? 0,
            ranked[Math.floor(ranked.length * 0.5)]?.idx ?? 0,
            ranked[Math.floor(ranked.length * 0.75)]?.idx ?? ranked.length - 1,
          ])
        );

        const repWindows = pickIndices.map((segIdx) => {
          const seg = segments[segIdx];
          const maxRepFrames = Math.round(effectiveFps * 8);
          const frames = Math.min(Math.max(24, seg.frameCount * fpsMultiplier), maxRepFrames);
          const durSec = frames / effectiveFps;
          const fastExpectedBytes =
            chunkFastBytes[segIdx] * (frames / Math.max(1, seg.frameCount * fpsMultiplier));
          return { seg, frames, durSec, fastExpectedBytes };
        });

        const totalRepFastBytes = repWindows.reduce((acc, w) => acc + w.fastExpectedBytes, 0);
        const totalRepDurSec = repWindows.reduce((acc, w) => acc + w.durSec, 0);

        const measureRepKbps = async (probeNum: number, testCrf: number): Promise<number> => {
          const subPct =
            scanSplitEndPct + ((probeNum - 1) / 2) * (maxPct - scanSplitEndPct);
          job.progress = Math.max(job.progress, Math.round(subPct * 10) / 10);
          job.overallStage = `Global CRF · Calibrating (${probeNum}/2)`;
          job.currentStage = `Calibrating P${probePreset} CRF ${testCrf} on ${repWindows.length} key scenes...`;
          job.activeTasks = [
            {
              id: 'cal-probe',
              kind: 'prepare',
              label: `Calibrating Global CRF (${probeNum}/2)`,
              progress: Math.round((probeNum / 2) * 80),
              detail: `CRF ${testCrf}`,
            },
          ];
          this.broadcastQueue();

          let sumBytes = 0;
          const repQueue = repWindows.map((w, i) => ({ w, i }));
          const repConcurrency = calOomTier > 0 ? 1 : Math.max(1, Math.min(probeWorkers, repQueue.length));
          const runRepWorker = async () => {
            while (job.status === 'running') {
              const item = repQueue.shift();
              if (!item) break;
              const b = await encodeWindowToSize(
                10000 + probeNum * 100 + item.i,
                0,
                item.w.frames,
                testCrf,
                probePreset,
                `rep_p${probeNum}_${item.i}.ivf`,
                item.w.seg
              );
              sumBytes += b;
            }
          };
          await Promise.all(Array.from({ length: repConcurrency }, () => runRepWorker()));
          if (job.status !== 'running' || sumBytes <= 0) return 0;
          const repKbps = ((sumBytes * 8) / (Math.max(0.5, totalRepDurSec) * 1000)) * probePresetRateFactor;
          return repKbps;
        };

        const repKbps1 = await measureRepKbps(1, initialCrf);
        if (job.status !== 'running' || repKbps1 <= 0) {
          return { globalCrf: initialCrf, chunkComplexityWeights, oomTier: calOomTier };
        }
        const repFastKbps = (totalRepFastBytes * 8) / (Math.max(0.5, totalRepDurSec) * 1000);
        const presetScaleRatio = Math.max(0.4, Math.min(2.2, repKbps1 / Math.max(1, repFastKbps)));
        const fullMovieKbps1 = totalFastKbps * presetScaleRatio;

        this.appendLog(
          'info',
          'Calibration',
          `Full Scan done: fast pass ${Math.round(totalFastKbps)} kb/s → real P${probePreset} CRF ${initialCrf} projected ${Math.round(fullMovieKbps1)} kb/s (target ${targetVideoKbps} kb/s).`
        );

        let finalCrf = initialCrf;
        if (Math.abs(fullMovieKbps1 - targetVideoKbps) / targetVideoKbps > 0.04) {
          const estDelta = Math.round(Math.log(fullMovieKbps1 / targetVideoKbps) / Math.log(1.115));
          const crf2 = clampCrf(
            estDelta === 0
              ? fullMovieKbps1 > targetVideoKbps
                ? initialCrf + 1
                : initialCrf - 1
              : initialCrf + estDelta
          );
          if (crf2 !== initialCrf) {
            const repKbps2 = await measureRepKbps(2, crf2);
            if (job.status !== 'running' || repKbps2 <= 0) {
              return { globalCrf: crf2, chunkComplexityWeights, oomTier: calOomTier };
            }
            const fullMovieKbps2 = fullMovieKbps1 * (repKbps2 / Math.max(1, repKbps1));
            const slope =
              (Math.log(Math.max(1, fullMovieKbps2)) - Math.log(Math.max(1, fullMovieKbps1))) /
              (crf2 - initialCrf);
            if (Number.isFinite(slope) && slope < -0.02 && slope > -0.4) {
              finalCrf = clampCrf(
                crf2 + (Math.log(targetVideoKbps) - Math.log(Math.max(1, fullMovieKbps2))) / slope
              );
            } else {
              finalCrf =
                Math.abs(fullMovieKbps2 - targetVideoKbps) <
                Math.abs(fullMovieKbps1 - targetVideoKbps)
                  ? crf2
                  : initialCrf;
            }
            this.appendLog(
              'success',
              'Calibration',
              `Full-Scan Probe #2 (CRF ${crf2} → ~${Math.round(fullMovieKbps2)} kb/s) converged on Global CRF ${finalCrf} for target ${targetVideoKbps} kb/s.`
            );
          }
        } else {
          this.appendLog(
            'success',
            'Calibration',
            `Full-Scan converged on Global CRF ${finalCrf} (~${Math.round(fullMovieKbps1)} kb/s vs target ${targetVideoKbps} kb/s).`
          );
        }

        job.progress = Math.max(job.progress, maxPct);
        return { globalCrf: finalCrf, chunkComplexityWeights, oomTier: calOomTier };
      }

      // ============================================================
      // MODE A: FAST SAMPLED TIMELINE ANALYSIS (4–8 WINDOWS × 2–3 PROBES)
      // ============================================================
      const windowCount =
        totalVideoDurationSec < 90
          ? Math.max(2, Math.min(4, Math.floor(totalVideoDurationSec / 12) || 2))
          : Math.min(8, Math.max(5, Math.round(totalVideoDurationSec / 650)));
      const windowDurSec =
        totalVideoDurationSec < 90
          ? Math.max(2.5, Math.min(4, totalVideoDurationSec / (windowCount + 1)))
          : 5;
      const windowFrames = Math.max(24, Math.round(windowDurSec * effectiveFps));

      const samplePositions: number[] = [];
      const startFrac = 0.06;
      const endFrac = 0.92;
      for (let i = 0; i < windowCount; i++) {
        const frac =
          windowCount === 1
            ? 0.45
            : startFrac + (i / (windowCount - 1)) * (endFrac - startFrac);
        const pos = Math.max(0, Math.min(totalVideoDurationSec - windowDurSec - 0.5, totalVideoDurationSec * frac));
        samplePositions.push(pos);
      }

      const totalSampleSec = (samplePositions.length * windowFrames) / effectiveFps;
      this.appendLog(
        'info',
        'Calibration',
        `Starting Fast Sampled Global CRF analysis (${samplePositions.length} × ${windowDurSec.toFixed(0)}s scenes across timeline, P${probePreset}, ${probeWorkers}w) → target ~${targetVideoKbps} kb/s...`
      );

      const runFastProbe = async (probeIdx: number, totalProbesEst: number, testCrf: number): Promise<number> => {
        let doneWin = 0;
        let sumBytes = 0;
        const winQueue = samplePositions.map((pos, idx) => ({ pos, idx }));

        const updateProbeUi = () => {
          const probeFrac = (probeIdx - 1 + doneWin / Math.max(1, samplePositions.length)) / totalProbesEst;
          const pct = Math.min(
            maxPct,
            Math.round((minPct + probeFrac * (maxPct - minPct)) * 10) / 10
          );
          job.progress = Math.max(job.progress, pct);
          job.overallStage = `Global CRF · Probe ${probeIdx}/${totalProbesEst}`;
          job.currentStage = `Calibrating Global CRF · Probe ${probeIdx}/${totalProbesEst} (CRF ${testCrf} · ${doneWin}/${samplePositions.length})`;
          job.activeTasks = [
            {
              id: 'cal-fast',
              kind: 'prepare',
              label: `Calibrating Global CRF (${probeIdx}/${totalProbesEst})`,
              progress: Math.round((doneWin / Math.max(1, samplePositions.length)) * 1000) / 10,
              detail: `CRF ${testCrf}`,
            },
          ];
          this.broadcastQueue();
        };
        updateProbeUi();

        const runWorker = async () => {
          while (job.status === 'running') {
            const item = winQueue.shift();
            if (!item) break;
            const bytes = await encodeWindowToSize(
              20000 + probeIdx * 100 + item.idx,
              item.pos,
              windowFrames,
              testCrf,
              probePreset,
              `sample_p${probeIdx}_${item.idx}.ivf`
            );
            if (job.status !== 'running') break;
            sumBytes += bytes;
            doneWin++;
            updateProbeUi();
          }
        };

        const activeProbeWorkers = calOomTier > 0 ? 1 : probeWorkers;
        await Promise.all(Array.from({ length: activeProbeWorkers }, () => runWorker()));
        if (job.status !== 'running' || sumBytes <= 0) return 0;
        return ((sumBytes * 8) / (Math.max(1, totalSampleSec) * 1000)) * probePresetRateFactor;
      };

      const history: Array<{ crf: number; kbps: number }> = [];

      // Probe 1
      const kbps1 = await runFastProbe(1, 3, initialCrf);
      if (job.status !== 'running' || kbps1 <= 0) {
        return { globalCrf: initialCrf, chunkComplexityWeights: null, oomTier: calOomTier };
      }
      history.push({ crf: initialCrf, kbps: kbps1 });
      this.appendLog(
        'info',
        'Calibration',
        `Probe 1/3: CRF ${initialCrf} → ${Math.round(kbps1)} kb/s (target ${targetVideoKbps} kb/s).`
      );

      let chosenCrf = initialCrf;
      if (Math.abs(kbps1 - targetVideoKbps) / targetVideoKbps <= 0.04) {
        chosenCrf = initialCrf;
      } else {
        // Probe 2 using SVT-AV1 log-linear bitrate slope (~11.5% per CRF step)
        const rawDelta = Math.round(Math.log(kbps1 / targetVideoKbps) / Math.log(1.115));
        const crf2 = clampCrf(
          rawDelta === 0 ? (kbps1 > targetVideoKbps ? initialCrf + 1 : initialCrf - 1) : initialCrf + rawDelta
        );
        if (crf2 !== initialCrf) {
          const kbps2 = await runFastProbe(2, 3, crf2);
          if (job.status !== 'running' || kbps2 <= 0) {
            return { globalCrf: crf2, chunkComplexityWeights: null, oomTier: calOomTier };
          }
          history.push({ crf: crf2, kbps: kbps2 });
          this.appendLog(
            'info',
            'Calibration',
            `Probe 2/3: CRF ${crf2} → ${Math.round(kbps2)} kb/s (target ${targetVideoKbps} kb/s).`
          );

          const slope =
            (Math.log(Math.max(1, kbps2)) - Math.log(Math.max(1, kbps1))) / (crf2 - initialCrf);
          const crf3 =
            Number.isFinite(slope) && slope < -0.02 && slope > -0.45
              ? clampCrf(crf2 + (Math.log(targetVideoKbps) - Math.log(Math.max(1, kbps2))) / slope)
              : crf2;

          if (
            Math.abs(kbps2 - targetVideoKbps) / targetVideoKbps > 0.045 &&
            !history.some((h) => h.crf === crf3)
          ) {
            const kbps3 = await runFastProbe(3, 3, crf3);
            if (job.status === 'running' && kbps3 > 0) {
              history.push({ crf: crf3, kbps: kbps3 });
              this.appendLog(
                'info',
                'Calibration',
                `Probe 3/3: CRF ${crf3} → ${Math.round(kbps3)} kb/s (target ${targetVideoKbps} kb/s).`
              );
            }
          }

          // Pick the closest CRF across all probes (or interpolated best integer between bracketing probes)
          history.sort((a, b) => Math.abs(Math.log(a.kbps / targetVideoKbps)) - Math.abs(Math.log(b.kbps / targetVideoKbps)));
          chosenCrf = history[0].crf;
        }
      }

      const bestMatch = history.find((h) => h.crf === chosenCrf);
      this.appendLog(
        'success',
        'Calibration',
        `Calibrated Global CRF ${chosenCrf}${bestMatch ? ` (~${Math.round(bestMatch.kbps)} kb/s vs target ${targetVideoKbps} kb/s)` : ''}.`
      );
      job.progress = Math.max(job.progress, maxPct);
      return { globalCrf: chosenCrf, chunkComplexityWeights: null, oomTier: calOomTier };
    } finally {
      await safeRemovePath(calDir, 2);
    }
  }

  private runTritiumChunkPipe(
    job: QueueJob,
    ffmpegBin: string,
    ffmpegArgs: string[],
    svtBin: string,
    svtArgs: string[],
    chunkIndex: number,
    expectedFrames: number,
    onProgress: (chunkIndex: number, framesDone: number, fps: number) => void
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const ff = spawn(ffmpegBin, ffmpegArgs, {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const svt = spawn(svtBin, svtArgs, {
        shell: false,
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      this.registerChild(ff);
      this.registerChild(svt);

      let ffErr = '';
      let svtErr = '';
      let lineBuf = '';
      let settled = false;
      let ffDone = false;
      let svtDone = false;
      let ffCode: number | null = null;
      let svtCode: number | null = null;
      const startTimeMs = Date.now();

      const fail = (err: Error) => {
        if (settled) return;
        settled = true;
        try {
          ff.kill();
        } catch {
          // ignore
        }
        try {
          svt.kill();
        } catch {
          // ignore
        }
        this.unregisterChild(ff);
        this.unregisterChild(svt);
        reject(err);
      };

      const checkDone = () => {
        if (settled || !ffDone || !svtDone) return;
        settled = true;
        this.unregisterChild(ff);
        this.unregisterChild(svt);
        if (job.status === 'cancelled' || job.status === 'paused') {
          resolve();
          return;
        }
        if (svtCode === 0 && (ffCode === 0 || ffCode === null)) {
          resolve();
        } else {
          reject(
            new Error(
              `Chunk #${chunkIndex} failed: SvtAv1EncApp (${svtCode}), ffmpeg (${ffCode}): ${stripAnsi(svtErr || ffErr).slice(-400)}`
            )
          );
        }
      };

      const handleSvtChunk = (chunk: Buffer) => {
        const clean = stripAnsi(chunk.toString('utf8'));
        svtErr = (svtErr + clean).slice(-2000);
        lineBuf = (lineBuf + clean).slice(-450);

        const matches = [
          ...lineBuf.matchAll(
            /Encoding(?::|\s+frame)\s+(\d+)(?:\s*\/\s*\d+)?(?:\s*Frames)?(?:\s*@\s*(\d+(?:\.\d+)?)\s*(fps|fpm|f\/s))?/gi
          ),
        ];
        if (matches.length > 0) {
          const last = matches[matches.length - 1];
          const encodedFrames = Math.min(expectedFrames, Number(last[1]));
          const elapsedSec = Math.max(0.5, (Date.now() - startTimeMs) / 1000);
          let curFps = encodedFrames / elapsedSec;
          if (last[2]) {
            const rawRate = Number(last[2]);
            const unit = (last[3] || 'fps').toLowerCase();
            curFps = unit === 'fpm' ? rawRate / 60 : rawRate;
          }
          onProgress(chunkIndex, encodedFrames, curFps);
        }
      };

      ff.stdout?.pipe(svt.stdin!);
      svt.stdin?.on('error', () => {
        // Ignore EPIPE on early termination
      });
      ff.stderr?.on('data', (d: Buffer) => {
        ffErr = (ffErr + d.toString('utf8')).slice(-1200);
      });
      svt.stdout?.on('data', handleSvtChunk);
      svt.stderr?.on('data', handleSvtChunk);

      ff.on('error', fail);
      svt.on('error', fail);
      ff.on('close', (code) => {
        ffDone = true;
        ffCode = code;
        checkDone();
      });
      svt.on('close', (code) => {
        svtDone = true;
        svtCode = code;
        if (code !== 0 && !ffDone) {
          try {
            ff.kill();
          } catch {
            // ignore
          }
        }
        checkDone();
      });
    });
  }

  private async executeJob(job: QueueJob): Promise<void> {
    this.activeJobId = job.id;
    const isResuming = job.status === 'paused';
    job.status = 'running';
    job.errorMessage = undefined;
    if (!isResuming) {
      job.progress = 0;
      job.estimatedSizeBytes = undefined;
      job.currentEncodedBytes = undefined;
      job.avgBitrateKbps = undefined;
      job.oversizedState = undefined;
      job.oversizedReason = undefined;
      job.oversizedActionTriggered = undefined;
    }
    job.currentStage = isResuming
      ? 'Resuming from checkpoint...'
      : 'Initializing ASCII temp workspace...';
    this.saveSessionToDisk(true);
    this.broadcastQueue();

    const asciiTempDir = getJobTempDir(job.id);
    if (!isPathInsideDir(asciiTempDir, TEMP_DIR)) {
      throw new Error('Unsafe temp path rejected');
    }
    fs.mkdirSync(asciiTempDir, { recursive: true });

    const cfg = job.config;
    const configSignature = computeJobSignature(cfg);
    const checkpointPath = path.join(asciiTempDir, 'checkpoint.json');
    const finalTmpOut = buildTempOutputPath(job.outputPath);

    let checkpoint: JobCheckpoint = {
      jobId: job.id,
      configSignature,
      extractedRpuPath: null,
      rpuFrameCount: null,
      extractedHdr10pPath: null,
      totalSourceFrames: null,
      segments: null,
      completedChunks: [],
      encodedVideoPath: null,
      lastError: null,
      updatedAt: new Date().toISOString(),
    };

    const writeCheckpoint = () => {
      try {
        checkpoint.updatedAt = new Date().toISOString();
        writeJsonAtomic(checkpointPath, checkpoint);
      } catch {
        // Ignore checkpoint write failures
      }
    };

    // Signature-validated checkpoint load: reuse valid temp state on resume, or wipe if config changed
    if (fs.existsSync(checkpointPath)) {
      try {
        const saved = JSON.parse(fs.readFileSync(checkpointPath, 'utf8')) as Partial<JobCheckpoint>;
        if (saved.configSignature === configSignature) {
          checkpoint = { ...checkpoint, ...saved, lastError: null };
        } else {
          this.appendLog(
            'info',
            'Recovery',
            'Settings changed since previous checkpoint — resetting temp workspace cleanly.'
          );
          await safeRemovePath(asciiTempDir, 3);
          fs.mkdirSync(asciiTempDir, { recursive: true });
        }
      } catch {
        // Ignore corrupt checkpoint JSON
      }
    }
    writeCheckpoint();

    const commitFinalOutput = async (): Promise<void> => {
      if (!fs.existsSync(finalTmpOut) || fs.statSync(finalTmpOut).size === 0) {
        throw new Error('Muxed temporary output file missing or empty.');
      }
      try {
        fs.renameSync(finalTmpOut, job.outputPath);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code || '';
        if (code === 'EACCES' || code === 'EPERM') {
          throw new Error(
            `Windows Defender Controlled Folder Access blocked saving "${job.outputPath}" (${code}). Allow this app in Windows Security → Ransomware protection, or save to another folder.`
          );
        }
        throw err;
      }
    };

    let preEncodedAudioFiles = new Map<number, string>();

    const buildPreEncodedAudioInputs = (
      baseInputCount: number
    ): { extraInputArgs: string[]; inputIdxMap: Map<number, number> } => {
      const extraInputArgs: string[] = [];
      const inputIdxMap = new Map<number, number>();
      let nextIdx = baseInputCount;
      const sorted = Array.from(preEncodedAudioFiles.entries()).sort((a, b) => a[0] - b[0]);
      for (const [outIdx, filePath] of sorted) {
        if (fs.existsSync(filePath)) {
          extraInputArgs.push('-i', filePath);
          inputIdxMap.set(outIdx, nextIdx++);
        }
      }
      return { extraInputArgs, inputIdxMap };
    };

    const hasTranscodedAudio = cfg.audioTracks.some((a) => a.enabled && a.codec !== 'copy');
    const videoProgressStart = hasTranscodedAudio ? 15 : 5;
    const rateControlMode = getEffectiveRateControlMode(cfg);
    const targetBudget =
      rateControlMode === 'target_size' ? computeTargetBitrateBudget(cfg) : null;
    const isTwoPassVbr = rateControlMode === 'target_size' && getVideoPasses(cfg) === 2;
    const targetVideoKbps = targetBudget?.videoBitrateKbps ?? null;
    if (targetBudget) {
      job.targetSizeBytes = targetBudget.targetBytes;
    }
    const nullSink = IS_WIN ? 'NUL' : '/dev/null';

    const getNonVideoOverhead = () => {
      const actualAudioBytes = new Map<number, number>();
      for (const [outIdx, filePath] of preEncodedAudioFiles.entries()) {
        try {
          if (fs.existsSync(filePath)) {
            actualAudioBytes.set(outIdx, fs.statSync(filePath).size);
          }
        } catch {
          // ignore
        }
      }
      return estimateNonVideoOverhead(cfg, actualAudioBytes);
    };

    const sdrToHdrActive = isSdrToHdrActive(cfg);
    const hdrContainerArgs: string[] = sdrToHdrActive
      ? [
          '-color_primaries',
          'bt2020',
          '-color_trc',
          cfg.hdr.sdrToHdr.transfer === 'hlg' ? 'arib-std-b67' : 'smpte2084',
          '-colorspace',
          'bt2020nc',
          '-color_range',
          'tv',
        ]
      : [];

    const muxVideoToFinalAtomically = async (encodedVideoPath: string): Promise<void> => {
      if (job.status !== 'running') return;
      await safeRemovePath(finalTmpOut, 2);
      const { extraInputArgs, inputIdxMap } = buildPreEncodedAudioInputs(2);
      const muxArgs = [
        '-y',
        '-i',
        encodedVideoPath,
        '-i',
        cfg.inputPath,
        ...extraInputArgs,
        '-map',
        '0:v:0',
        '-c:v',
        'copy',
        ...hdrContainerArgs,
        ...this.buildAudioSubtitleChapterArgs(cfg, 1, inputIdxMap),
        finalTmpOut,
      ];
      await this.spawnTrackedProcess(job, ffmpegBin, muxArgs, cfg.probe?.durationSec ?? 0, {
        stageLabel: 'Muxing video, audio, subtitles & chapters...',
        progressRange: [95, 99],
        taskId: 'mux',
        taskKind: 'mux',
        taskLabel: `${cfg.container.toUpperCase()} Muxing`,
      });
      if (job.status === 'running') {
        await commitFinalOutput();
      }
    };

    const ffmpegBin = getToolBinaryPath('ffmpeg');

    try {
      if (!fs.existsSync(ffmpegBin)) {
        throw new Error('ffmpeg binary missing in ./tools/. Install tools first.');
      }

      const outDir = path.dirname(job.outputPath);
      try {
        fs.mkdirSync(outDir, { recursive: true });
        const writeProbe = path.join(outDir, `.mn_write_test_${Date.now()}.tmp`);
        fs.writeFileSync(writeProbe, 'ok');
        fs.unlinkSync(writeProbe);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException)?.code || '';
        if (code === 'EACCES' || code === 'EPERM' || code === 'EROFS') {
          throw new Error(
            `Windows blocked writing to "${outDir}" (${code}). Usually caused by Windows Defender Controlled Folder Access (Ransomware protection). Choose an unprotected output folder (e.g. D:\\Encoded) or allow ffmpeg.exe & Muted Noise Media Encoder.exe in Windows Security → Ransomware protection.`
          );
        }
        throw err;
      }

      // Dedicated Audio-Only pipeline (Video Codec: None or audio-only source file)
      if (cfg.video.codec === 'none' || cfg.probe?.hasVideo === false) {
        const enabledAudio = cfg.audioTracks.filter((a) => a.enabled);
        if (enabledAudio.length === 0) {
          throw new Error('No audio tracks enabled for audio-only export.');
        }

        await safeRemovePath(finalTmpOut, 2);

        if (enabledAudio.length === 1) {
          const track = enabledAudio[0];
          const codecShort =
            track.codec === 'libopus'
              ? 'Opus'
              : track.codec === 'libmp3lame'
                ? 'MP3'
                : track.codec === 'pcm_s16le'
                  ? 'WAV'
                  : track.codec.toUpperCase();
          const chShort =
            track.channelMode === 'auto'
              ? track.sourceLayout || `${track.sourceChannels}ch`
              : track.channelMode;
          const args: string[] = [
            '-y',
            '-i',
            cfg.inputPath,
            '-vn',
            '-sn',
            '-dn',
            '-map',
            `0:${track.streamIndex}`,
            ...this.buildSingleAudioEncodeArgs(track),
            '-map_metadata',
            '0',
          ];
          if (track.language && track.language !== 'und') {
            args.push('-metadata:s:a:0', `language=${track.language}`);
          }
          if (track.title) {
            args.push('-metadata:s:a:0', `title=${track.title}`);
          }
          if (cfg.container === 'mka') {
            args.push('-disposition:a:0', 'default');
            args.push('-map_chapters', cfg.copyChapters ? '0' : '-1');
          }
          args.push(finalTmpOut);

          await this.spawnTrackedProcess(job, ffmpegBin, args, cfg.probe?.durationSec ?? 0, {
            stageLabel: `Audio · ${codecShort} ${chShort} → .${cfg.container}`,
            progressRange: [0, 99],
            taskId: 'audio-0',
            taskKind: 'audio',
            taskLabel: `Audio · ${codecShort} ${chShort} (${cfg.container.toUpperCase()})`,
          });
          if (job.status === 'running') {
            await commitFinalOutput();
          }
        } else {
          // Multiple audio tracks (e.g., MKA): encode in parallel, then mux cleanly with metadata & chapters
          if (hasTranscodedAudio) {
            preEncodedAudioFiles = await this.encodeAudioTracksParallel(
              job,
              ffmpegBin,
              cfg,
              asciiTempDir,
              checkpoint,
              writeCheckpoint,
              [0, 92]
            );
            if (job.status !== 'running') return;
          }
          const { extraInputArgs, inputIdxMap } = buildPreEncodedAudioInputs(1);
          const audioOnlyCfg: EncoderConfig = { ...cfg, subtitleTracks: [] };
          const muxArgs = [
            '-y',
            '-i',
            cfg.inputPath,
            ...extraInputArgs,
            '-vn',
            '-sn',
            '-dn',
            '-map_metadata',
            '0',
            ...this.buildAudioSubtitleChapterArgs(audioOnlyCfg, 0, inputIdxMap),
            finalTmpOut,
          ];
          await this.spawnTrackedProcess(job, ffmpegBin, muxArgs, cfg.probe?.durationSec ?? 0, {
            stageLabel: `Muxing ${enabledAudio.length} audio tracks (${cfg.container.toUpperCase()})...`,
            progressRange: [92, 99],
            taskId: 'mux',
            taskKind: 'mux',
            taskLabel: `${cfg.container.toUpperCase()} Audio Mux`,
          });
          if (job.status === 'running') {
            await commitFinalOutput();
          }
        }

        if (job.status === 'running') {
          job.status = 'completed';
          job.progress = 100;
          job.eta = '00:00';
          job.currentStage = 'Completed';
          job.overallStage = 'Completed';
          job.activeTasks = [];
          this.appendLog('success', 'Encoder', `Completed: ${job.outputPath}`);
        }
        return;
      }

      // Fast-path resume: if encoded video already finished cleanly before a pause/crash during muxing
      if (
        checkpoint.encodedVideoPath &&
        fs.existsSync(checkpoint.encodedVideoPath) &&
        fs.statSync(checkpoint.encodedVideoPath).size > 4096
      ) {
        this.appendLog(
          'info',
          'Recovery',
          `Reusing completed video bitstream (${path.basename(checkpoint.encodedVideoPath)}) — jumping straight to audio/muxing.`
        );
        if (hasTranscodedAudio) {
          preEncodedAudioFiles = await this.encodeAudioTracksParallel(
            job,
            ffmpegBin,
            cfg,
            asciiTempDir,
            checkpoint,
            writeCheckpoint,
            [90, 95]
          );
          if (job.status !== 'running') return;
        }
        await muxVideoToFinalAtomically(checkpoint.encodedVideoPath);
        if (job.status === 'running') {
          job.status = 'completed';
          job.progress = 100;
          job.eta = '00:00';
          job.currentStage = 'Completed';
          job.overallStage = 'Completed';
          job.activeTasks = [];
          this.appendLog('success', 'Encoder', `Completed: ${job.outputPath}`);
        }
        return;
      }

      let sdrToHdrLutPath: string | null = null;
      if (sdrToHdrActive) {
        sdrToHdrLutPath = path.join(asciiTempDir, 'sdr2hdr.cube');
        const lutText = generateSdrToHdrCubeLut(cfg.hdr.sdrToHdr, 33);
        fs.writeFileSync(sdrToHdrLutPath, lutText, 'utf8');
        this.appendLog(
          'success',
          'HDR',
          `Generated 33×33×33 10-bit SDR → HDR 3D LUT (${cfg.hdr.sdrToHdr.curve.toUpperCase()}, ${cfg.hdr.sdrToHdr.transfer === 'hlg' ? 'HLG BT.2100' : `ST 2084 PQ ${cfg.hdr.sdrToHdr.peakNits} nits`}, skin protection ${Math.round(cfg.hdr.sdrToHdr.skinProtection * 100)}%).`
        );
      }

      const vfChain = buildVideoFilterChain(cfg, { sdrToHdrLutPath });

      // Real HDR dynamic metadata extraction (dovi_tool / hdr10plus_tool) with checkpoint reuse + atomic .tmp write
      let extractedRpuPath: string | null = null;
      let extractedHdr10pPath: string | null = null;
      const isHevcSource = Boolean(
        cfg.probe && /(hevc|h265|265)/i.test(cfg.probe.videoCodec)
      );

      if (cfg.probe && cfg.hdr.strategy === 'keep' && cfg.video.codec === 'svt_av1_tritium') {
        if (cfg.probe.hdr.hasDolbyVision && cfg.hdr.preserveDolbyVisionRpu) {
          const candidateRpu = path.join(asciiTempDir, 'rpu.bin');
          if (
            checkpoint.extractedRpuPath === candidateRpu &&
            fs.existsSync(candidateRpu) &&
            fs.statSync(candidateRpu).size > 0
          ) {
            extractedRpuPath = candidateRpu;
            job.hasCachedRpu = true;
            this.appendLog(
              'info',
              'Recovery',
              `Reusing cached Dolby Vision RPU (${Math.round(fs.statSync(candidateRpu).size / 1024)} KB).`
            );
          } else {
            const doviBin = getToolBinaryPath('dovi_tool');
            if (fs.existsSync(doviBin) && isHevcSource) {
              const tmpRpu = path.join(asciiTempDir, 'rpu.tmp.bin');
              const hasCrop =
                cfg.filters.crop.top > 0 ||
                cfg.filters.crop.bottom > 0 ||
                cfg.filters.crop.left > 0 ||
                cfg.filters.crop.right > 0;
              const doviArgs = [
                ...(hasCrop ? ['-c'] : []),
                '-m',
                '2',
                'extract-rpu',
                '-',
                '-o',
                tmpRpu,
              ];
              try {
                await this.runSimplePipe(
                  job,
                  ffmpegBin,
                  [
                    '-hide_banner',
                    '-loglevel',
                    'error',
                    '-stats',
                    '-i',
                    cfg.inputPath,
                    '-map',
                    '0:v:0',
                    '-c:v',
                    'copy',
                    '-bsf:v',
                    'hevc_mp4toannexb',
                    '-f',
                    'hevc',
                    '-',
                  ],
                  doviBin,
                  doviArgs,
                  'Extracting Dolby Vision RPU...',
                  {
                    taskId: 'dv-rpu',
                    taskLabel: 'Dolby Vision RPU',
                    durationSec: cfg.probe?.durationSec ?? 0,
                    progressRange: [0, 3],
                  }
                );
                if (job.status === 'running' && fs.existsSync(tmpRpu) && fs.statSync(tmpRpu).size > 0) {
                  fs.renameSync(tmpRpu, candidateRpu);
                  extractedRpuPath = candidateRpu;
                  job.hasCachedRpu = true;
                  checkpoint.extractedRpuPath = candidateRpu;
                  writeCheckpoint();
                  this.appendLog(
                    'success',
                    'HDR',
                    `Extracted Dolby Vision RPU (${Math.round(fs.statSync(candidateRpu).size / 1024)} KB${hasCrop ? ', cropped' : ''}).`
                  );
                } else {
                  await safeRemovePath(tmpRpu, 2);
                }
              } catch (err) {
                await safeRemovePath(tmpRpu, 2);
                if (job.status !== 'running') return;
                this.appendLog(
                  'warn',
                  'HDR',
                  `Dolby Vision RPU extraction skipped: ${err instanceof Error ? err.message : String(err)}`
                );
              }
            }
          }
        }

        if (cfg.probe.hdr.hasHdr10Plus && cfg.hdr.preserveHdr10PlusJson && job.status === 'running') {
          const candidateHdr10p = path.join(asciiTempDir, 'hdr10plus.json');
          if (
            checkpoint.extractedHdr10pPath === candidateHdr10p &&
            fs.existsSync(candidateHdr10p) &&
            fs.statSync(candidateHdr10p).size > 0
          ) {
            extractedHdr10pPath = candidateHdr10p;
            job.hasCachedHdr10p = true;
            this.appendLog(
              'info',
              'Recovery',
              `Reusing cached HDR10+ JSON (${Math.round(fs.statSync(candidateHdr10p).size / 1024)} KB).`
            );
          } else {
            const hdr10pBin = getToolBinaryPath('hdr10plus_tool');
            if (fs.existsSync(hdr10pBin) && isHevcSource) {
              const tmpHdr10p = path.join(asciiTempDir, 'hdr10plus.tmp.json');
              try {
                await this.runSimplePipe(
                  job,
                  ffmpegBin,
                  [
                    '-hide_banner',
                    '-loglevel',
                    'error',
                    '-stats',
                    '-i',
                    cfg.inputPath,
                    '-map',
                    '0:v:0',
                    '-c:v',
                    'copy',
                    '-bsf:v',
                    'hevc_mp4toannexb',
                    '-f',
                    'hevc',
                    '-',
                  ],
                  hdr10pBin,
                  ['extract', '-', '-o', tmpHdr10p],
                  'Extracting HDR10+ JSON metadata...',
                  {
                    taskId: 'hdr10p',
                    taskLabel: 'HDR10+ JSON',
                    durationSec: cfg.probe?.durationSec ?? 0,
                    progressRange: [3, 5],
                  }
                );
                if (
                  job.status === 'running' &&
                  fs.existsSync(tmpHdr10p) &&
                  fs.statSync(tmpHdr10p).size > 0
                ) {
                  fs.renameSync(tmpHdr10p, candidateHdr10p);
                  extractedHdr10pPath = candidateHdr10p;
                  job.hasCachedHdr10p = true;
                  checkpoint.extractedHdr10pPath = candidateHdr10p;
                  writeCheckpoint();
                  this.appendLog(
                    'success',
                    'HDR',
                    `Extracted HDR10+ dynamic metadata (${Math.round(fs.statSync(candidateHdr10p).size / 1024)} KB).`
                  );
                } else {
                  await safeRemovePath(tmpHdr10p, 2);
                }
              } catch (err) {
                await safeRemovePath(tmpHdr10p, 2);
                if (job.status !== 'running') return;
                this.appendLog(
                  'warn',
                  'HDR',
                  `HDR10+ JSON extraction skipped: ${err instanceof Error ? err.message : String(err)}`
                );
              }
            }
          }
        }
      }

      if (job.status !== 'running') {
        return;
      }

      // Parallel checkpointed audio encoding before video encoding (live per-track progress + instant stream-copy final mux)
      if (job.status === 'running' && hasTranscodedAudio) {
        preEncodedAudioFiles = await this.encodeAudioTracksParallel(
          job,
          ffmpegBin,
          cfg,
          asciiTempDir,
          checkpoint,
          writeCheckpoint,
          [5, 15]
        );
        if (job.status !== 'running') return;
      }

      if (job.status === 'running' && cfg.video.codec === 'svt_av1_tritium') {
        const svtBin = getToolBinaryPath('SvtAv1EncApp');
        const ffprobeBin = getToolBinaryPath('ffprobe');
        const doviBin = getToolBinaryPath('dovi_tool');
        const segCfg = cfg.video.segmentation ?? {
          enabled: true,
          workers: 2,
          chunkDurationSec: 60,
          autoResume: true,
        };

        const tritiumStrategy =
          rateControlMode === 'target_size' ? getTritiumTargetStrategy(cfg) : null;
        const tritiumCalMode = getCalibrationAnalysisMode(cfg);
        const isTritiumGlobalCrf = tritiumStrategy === 'global_crf' && Boolean(targetVideoKbps);
        const isTritiumFull2PassVbr =
          tritiumStrategy === 'full_2pass_vbr' && Boolean(targetVideoKbps);

        if (fs.existsSync(svtBin)) {
          const fps = cfg.probe?.fps || 24;
          const fpsMultiplier = cfg.filters.deinterlace === 'yadif_bob' ? 2 : 1;
          let segmentedCompleted = false;

          if (isTritiumFull2PassVbr && segCfg.enabled) {
            this.appendLog(
              'info',
              'Encoder',
              'Full-File 2-Pass VBR selected — bypassing chunk segmentation so SVT-AV1-Tritium analyzes the entire video in one continuous 2-pass stream.'
            );
          }

          if (segCfg.enabled && !isTritiumFull2PassVbr && fs.existsSync(ffprobeBin)) {
            const chunksDir = path.join(asciiTempDir, 'chunks');
            fs.mkdirSync(chunksDir, { recursive: true });

            // Stage 1: Load cached segment plan from checkpoint or build from ffprobe packet index
            let segments: SegmentPlanItem[] = [];
            let totalSourceFrames = checkpoint.totalSourceFrames ?? 0;

            if (
              segCfg.autoResume &&
              Array.isArray(checkpoint.segments) &&
              checkpoint.segments.length > 0 &&
              totalSourceFrames > 0
            ) {
              segments = checkpoint.segments;
              this.appendLog(
                'info',
                'Recovery',
                `Reusing saved segment plan (${segments.length} keyframe-aligned chunks, ${totalSourceFrames.toLocaleString('en-US')} frames).`
              );
            } else {
              if (!segCfg.autoResume) {
                await safeRemovePath(chunksDir, 2);
                fs.mkdirSync(chunksDir, { recursive: true });
                checkpoint.completedChunks = [];
              }
              const idx = await this.probeVideoPacketIndex(job, ffprobeBin, cfg.inputPath);
              if (job.status !== 'running') return;
              totalSourceFrames = idx.packetPts.length;
              if (totalSourceFrames > 0) {
                segments = buildKeyframeSegments(
                  idx.packetPts,
                  idx.keyframeIndices,
                  fps,
                  segCfg.chunkDurationSec
                );
                checkpoint.totalSourceFrames = totalSourceFrames;
                checkpoint.segments = segments;
                writeCheckpoint();
                this.appendLog(
                  'info',
                  'Segments',
                  `Planned ${segments.length} keyframe-aligned segment(s) (~${segCfg.chunkDurationSec}s each, ${totalSourceFrames.toLocaleString('en-US')} source frames).`
                );
              } else {
                this.appendLog(
                  'warn',
                  'Segments',
                  'Could not index video packets with ffprobe — falling back to single continuous SVT-AV1-Tritium stream.'
                );
              }
            }

            if (job.status !== 'running') return;

            if (segments.length > 0) {
              // Prepare dynamic HDR metadata for per-chunk frame-exact slicing
              let rpuTotalFrames: number | null = checkpoint.rpuFrameCount ?? null;
              if (extractedRpuPath && fs.existsSync(doviBin) && !rpuTotalFrames) {
                rpuTotalFrames =
                  (await this.probeRpuFrameCount(doviBin, extractedRpuPath)) ?? totalSourceFrames;
                checkpoint.rpuFrameCount = rpuTotalFrames;
                writeCheckpoint();
              }

              let masterHdr10pObj: Record<string, unknown> | null = null;
              if (extractedHdr10pPath && fs.existsSync(extractedHdr10pPath)) {
                try {
                  masterHdr10pObj = JSON.parse(
                    fs.readFileSync(extractedHdr10pPath, 'utf8')
                  ) as Record<string, unknown>;
                } catch {
                  masterHdr10pObj = null;
                }
              }

              // Scan disk to verify which chunks are already safely completed & bitstream-intact
              const completedSet = new Set<number>();
              let completedFrames = 0;
              let completedChunkBytes = 0;
              const corruptCachedChunks: Array<{ segNum: number; reason: string }> = [];
              for (const seg of segments) {
                const chunkPath = path.join(chunksDir, getChunkFileName(seg.index));
                const chunkTmp = path.join(
                  chunksDir,
                  `chunk_${String(seg.index).padStart(4, '0')}.tmp.ivf`
                );
                await safeRemovePath(chunkTmp, 2);
                if (segCfg.autoResume && fs.existsSync(chunkPath)) {
                  const ivfCheck = validateIvfAv1Chunk(chunkPath, seg.frameCount * fpsMultiplier);
                  if (ivfCheck.valid) {
                    completedSet.add(seg.index);
                    completedFrames += seg.frameCount * fpsMultiplier;
                    completedChunkBytes += ivfCheck.bytes;
                  } else {
                    corruptCachedChunks.push({
                      segNum: seg.index + 1,
                      reason: ivfCheck.reason || 'corrupt IVF bitstream',
                    });
                    await safeRemovePath(chunkPath, 2);
                  }
                }
              }

              if (corruptCachedChunks.length > 0) {
                const summary = corruptCachedChunks
                  .slice(0, 6)
                  .map((c) => `#${c.segNum} (${c.reason})`)
                  .join(', ');
                this.appendLog(
                  'warn',
                  'Recovery',
                  `Integrity audit removed ${corruptCachedChunks.length} damaged cached segment(s): ${summary} — preserving ${completedSet.size} valid segment(s) and re-encoding only the damaged one(s).`
                );
              }

              checkpoint.completedChunks = Array.from(completedSet).sort((a, b) => a - b);
              writeCheckpoint();

              const pendingSegments = segments.filter((s) => !completedSet.has(s.index));
              const totalOutputFrames = totalSourceFrames * fpsMultiplier;
              const requestedWorkers = Math.min(
                8,
                Math.max(1, Math.min(segCfg.workers || 2, Math.max(1, pendingSegments.length)))
              );
              const plannedDims = cfg.probe
                ? computePlannedDimensions(cfg.probe.width, cfg.probe.height, cfg.filters)
                : null;
              const outputPixels = plannedDims
                ? plannedDims.outputWidth * plannedDims.outputHeight
                : (cfg.probe?.width || 1920) * (cfg.probe?.height || 1080);
              const baseSvtArgsPreview = buildTritiumParamsArgs(cfg, {
                includePlaceholderPaths: false,
              });
              const memBudget = computeTritiumMemoryBudget(
                requestedWorkers,
                outputPixels,
                baseSvtArgsPreview
              );
              const workerCount = memBudget.effectiveWorkers;
              let activeWorkersCap = workerCount;
              let oomSafeTier = 0;

              if (workerCount < requestedWorkers) {
                this.appendLog(
                  'warn',
                  'Segments',
                  `RAM guard: reduced parallel workers from ${requestedWorkers} to ${workerCount} (${memBudget.freeRamGb.toFixed(1)} GB free / ${memBudget.totalRamGb.toFixed(0)} GB total${memBudget.svtLp ? `, --lp ${memBudget.svtLp}` : ''}${memBudget.svtLookaheadCap ? `, --lookahead ${memBudget.svtLookaheadCap}` : ''}).`
                );
              } else if (memBudget.svtLp || memBudget.svtLookaheadCap) {
                this.appendLog(
                  'info',
                  'Segments',
                  `Memory-bounded Tritium config: ${workerCount} worker(s)${memBudget.svtLp ? `, --lp ${memBudget.svtLp}` : ''}${memBudget.svtLookaheadCap ? `, --lookahead ${memBudget.svtLookaheadCap}` : ''}, FFmpeg -threads ${memBudget.ffmpegDecodeThreads} (${memBudget.freeRamGb.toFixed(1)} GB RAM free).`
                );
              }

              const nonVideoOverhead = getNonVideoOverhead();
              const effectiveFps = Math.max(1, fps * fpsMultiplier);
              const totalVideoDurationSec =
                cfg.probe?.durationSec && cfg.probe.durationSec > 0
                  ? cfg.probe.durationSec
                  : totalOutputFrames / effectiveFps;

              // Global CRF Calibration for SVT-AV1-Tritium Target Size mode (reused cleanly from checkpoint on resume)
              let calibratedGlobalCrf: number | null =
                isTritiumGlobalCrf &&
                segCfg.autoResume &&
                typeof checkpoint.calibratedGlobalCrf === 'number' &&
                checkpoint.calibratedGlobalCrf > 0
                  ? checkpoint.calibratedGlobalCrf
                  : null;
              let chunkComplexityWeights: number[] | null =
                isTritiumGlobalCrf &&
                segCfg.autoResume &&
                Array.isArray(checkpoint.chunkComplexityWeights) &&
                checkpoint.chunkComplexityWeights.length === segments.length
                  ? checkpoint.chunkComplexityWeights
                  : null;
              let effectiveTargetVideoBytes = 0;

              let chunkProgressStart = videoProgressStart;
              if (isTritiumGlobalCrf && targetBudget) {
                effectiveTargetVideoBytes = Math.max(
                  1024 * 1024,
                  Math.round(targetBudget.targetBytes * (1 - nonVideoOverhead.overheadRatio)) -
                    nonVideoOverhead.audioBytes -
                    nonVideoOverhead.subtitleBytes
                );
                const actualTargetVideoKbps = Math.max(
                  100,
                  Math.round(
                    (effectiveTargetVideoBytes * 8) / (Math.max(1, totalVideoDurationSec) * 1000)
                  )
                );

                if (calibratedGlobalCrf !== null) {
                  this.appendLog(
                    'info',
                    'Recovery',
                    `Reusing calibrated Global CRF ${calibratedGlobalCrf}${chunkComplexityWeights ? ' + full-file complexity weights' : ''} from checkpoint.`
                  );
                } else {
                  const calEndPct = Math.min(
                    videoProgressStart + (tritiumCalMode === 'full_scan' ? 14 : 6),
                    35
                  );
                  const calResult = await this.calibrateGlobalCrfForTritium({
                    job,
                    cfg,
                    ffmpegBin,
                    svtBin,
                    vfChain,
                    asciiTempDir,
                    targetVideoKbps: actualTargetVideoKbps,
                    totalVideoDurationSec,
                    effectiveFps,
                    fpsMultiplier,
                    outputPixels,
                    workerCount,
                    segments,
                    calibrationMode: tritiumCalMode,
                    progressRange: [videoProgressStart, calEndPct],
                  });
                  if (job.status !== 'running') return;
                  calibratedGlobalCrf = calResult.globalCrf;
                  chunkComplexityWeights = calResult.chunkComplexityWeights;
                  if (calResult.oomTier > oomSafeTier) {
                    oomSafeTier = calResult.oomTier;
                    activeWorkersCap = 1;
                  }
                  checkpoint.calibratedGlobalCrf = calibratedGlobalCrf;
                  checkpoint.calibrationMode = tritiumCalMode;
                  checkpoint.chunkComplexityWeights = chunkComplexityWeights;
                  writeCheckpoint();
                  chunkProgressStart = calEndPct;
                }
              }

              let activeGlobalCrf: number | null = calibratedGlobalCrf;
              let lastDriftNudgeFrac = 0;
              const totalComplexityWeightSum = chunkComplexityWeights
                ? segments.reduce(
                    (acc, seg, idx) => acc + seg.frameCount * (chunkComplexityWeights![idx] ?? 1),
                    0
                  )
                : 0;

              job.chunksTotal = segments.length;
              job.chunksDone = completedSet.size;
              if (completedSet.size > 0) {
                const initialFrac = completedFrames / Math.max(1, totalOutputFrames);
                const initialPct = Math.min(
                  94.9,
                  Math.round((chunkProgressStart + initialFrac * (95 - chunkProgressStart)) * 10) / 10
                );
                job.progress = Math.max(job.progress, initialPct);
                this.appendLog(
                  'info',
                  'Recovery',
                  `Skipping ${completedSet.size}/${segments.length} completed segment(s); encoding remaining ${pendingSegments.length} with ${workerCount} worker(s)${activeGlobalCrf ? ` (Global CRF ${activeGlobalCrf})` : ''}.`
                );
              } else {
                const dynFlags = [
                  activeGlobalCrf ? `Global CRF ${activeGlobalCrf}` : null,
                  extractedRpuPath && fs.existsSync(doviBin) ? 'DV RPU per-chunk' : null,
                  masterHdr10pObj ? 'HDR10+ per-chunk' : null,
                ]
                  .filter(Boolean)
                  .join(' + ');
                this.appendLog(
                  'info',
                  'Segments',
                  `Starting ${segments.length} segment(s) with ${workerCount} parallel SVT-AV1-Tritium worker(s)${dynFlags ? ` (${dynFlags})` : ''}.`
                );
              }
              const stageCrfTag = activeGlobalCrf ? ` · Global CRF ${activeGlobalCrf}` : '';
              job.overallStage = `SVT-AV1-Tritium${stageCrfTag} (${completedSet.size}/${segments.length} seg)`;
              job.currentStage = `Tritium${stageCrfTag} · ${completedSet.size}/${segments.length} seg · ${workerCount}w`;
              this.broadcastQueue();

              // Stage 2: Bounded parallel worker pool with automatic OOM recovery retry
              const activeProgress = new Map<
                number,
                {
                  framesDone: number;
                  expectedFrames: number;
                  fps: number;
                  tmpPath: string;
                  pass: 1 | 2;
                  totalPasses: 1 | 2;
                }
              >();
              const pendingQueue: SegmentPlanItem[] = [...pendingSegments];
              const oomRetryCount = new Map<number, number>();
              const corruptRetryCount = new Map<number, number>();
              const aliveWorkerSlots = new Set<number>(
                Array.from({ length: workerCount }, (_, slot) => slot)
              );
              let lastBroadcastMs = 0;
              let poolError: Error | null = null;
              let activeWorkersRunning = 0;

              const updateAggregateProgress = (force = false) => {
                const now = Date.now();
                if (!force && now - lastBroadcastMs < 600) return;
                lastBroadcastMs = now;

                let inFlightWeightedFrames = 0;
                let inFlightOutputFrames = 0;
                let inFlightBytes = 0;
                let combinedFps = 0;
                const activeTasksList: ActiveTaskProgress[] = [];
                const sortedActive = Array.from(activeProgress.entries()).sort((a, b) => a[0] - b[0]);
                for (const [segIdx, st] of sortedActive) {
                  const passWeight =
                    st.totalPasses === 2
                      ? st.pass === 1
                        ? st.framesDone * 0.45
                        : st.expectedFrames * 0.45 + st.framesDone * 0.55
                      : st.framesDone;
                  inFlightWeightedFrames += passWeight;
                  combinedFps += st.fps;

                  if (st.totalPasses === 1 || st.pass === 2) {
                    try {
                      if (fs.existsSync(st.tmpPath)) {
                        const tmpBytes = fs.statSync(st.tmpPath).size;
                        if (tmpBytes > 512 && st.framesDone > 0) {
                          inFlightBytes += tmpBytes;
                          inFlightOutputFrames += st.framesDone;
                        }
                      }
                    } catch {
                      // ignore stat races while SvtAv1EncApp writes
                    }
                  }

                  const segPct =
                    st.expectedFrames > 0
                      ? Math.min(99.9, Math.round((passWeight / st.expectedFrames) * 1000) / 10)
                      : 0;
                  const passLabel = st.totalPasses === 2 ? ` P${st.pass}` : '';
                  activeTasksList.push({
                    id: `seg-${segIdx}`,
                    kind: 'video',
                    label: `Seg #${segIdx + 1}/${segments.length}${passLabel}`,
                    progress: segPct,
                    detail: st.fps > 0 ? `${st.fps.toFixed(1)} fps` : '...',
                  });
                }

                const encodedTotal = Math.min(
                  totalOutputFrames,
                  completedFrames + inFlightWeightedFrames
                );
                const videoFrac = totalOutputFrames > 0 ? encodedTotal / totalOutputFrames : 0;
                const pct =
                  totalOutputFrames > 0
                    ? Math.min(
                        94.9,
                        Math.round((chunkProgressStart + videoFrac * (95 - chunkProgressStart)) * 10) /
                          10
                      )
                    : job.progress;

                job.progress = Math.max(job.progress, pct);
                job.chunksDone = completedSet.size;
                job.chunksTotal = segments.length;
                job.fps = Math.round(combinedFps * 100) / 100;
                if (fps > 0 && combinedFps > 0) {
                  job.speed = `${(combinedFps / effectiveFps).toFixed(2)}x`;
                }
                if (combinedFps > 0 && totalOutputFrames > encodedTotal) {
                  job.eta = formatEta((totalOutputFrames - encodedTotal) / combinedFps);
                }

                const sizeSampleBytes = completedChunkBytes + inFlightBytes;
                const sizeSampleDurationSec =
                  (completedFrames + inFlightOutputFrames) / effectiveFps;
                let weightedFraction: number | undefined;
                if (chunkComplexityWeights && totalComplexityWeightSum > 0) {
                  let doneWeight = 0;
                  for (const idx of completedSet) {
                    const segItem = segments[idx];
                    if (segItem) {
                      doneWeight += segItem.frameCount * (chunkComplexityWeights[idx] ?? 1);
                    }
                  }
                  for (const [segIdx, st] of activeProgress.entries()) {
                    const segItem = segments[segIdx];
                    if (segItem && st.framesDone > 0 && st.expectedFrames > 0) {
                      const inFrac = Math.min(1, st.framesDone / st.expectedFrames);
                      doneWeight +=
                        segItem.frameCount * inFrac * (chunkComplexityWeights[segIdx] ?? 1);
                    }
                  }
                  weightedFraction = doneWeight / totalComplexityWeightSum;
                }
                if (sizeSampleBytes > 0 && sizeSampleDurationSec > 0) {
                  this.updateJobSizeEstimate(
                    job,
                    sizeSampleBytes,
                    sizeSampleDurationSec,
                    totalVideoDurationSec,
                    nonVideoOverhead,
                    { completedChunks: completedSet.size, weightedFraction }
                  );
                }

                const curCrfTag = activeGlobalCrf ? ` · Global CRF ${activeGlobalCrf}` : '';
                job.overallStage = `SVT-AV1-Tritium${curCrfTag} (${completedSet.size}/${segments.length} seg)`;
                job.currentStage = `Tritium${curCrfTag} · ${completedSet.size}/${segments.length} seg · ${activeProgress.size || activeWorkersCap}w`;
                job.activeTasks = activeTasksList;
                this.broadcastQueue();
              };

              const workerLoop = async (workerSlot: number) => {
                try {
                  // Stagger parallel worker startup slightly so OS memory allocations don't collide at t=0
                  if (workerSlot > 0 && workerCount > 1) {
                    await new Promise((r) => setTimeout(r, workerSlot * 1200));
                  }

                  while (job.status === 'running' && !poolError) {
                    // If OOM safe mode reduced concurrency, extra workers step aside cleanly (while keeping >=1 alive)
                    if (workerSlot >= activeWorkersCap && aliveWorkerSlots.size > 1) break;

                    // Respect activeWorkersCap (wait until sibling workers release RAM in OOM safe mode)
                    while (
                      activeWorkersRunning >= activeWorkersCap &&
                      job.status === 'running' &&
                      !poolError
                    ) {
                      if (workerSlot >= activeWorkersCap && aliveWorkerSlots.size > 1) break;
                      await new Promise((r) => setTimeout(r, 400));
                    }
                    if (
                      (workerSlot >= activeWorkersCap && aliveWorkerSlots.size > 1) ||
                      job.status !== 'running' ||
                      poolError
                    ) {
                      break;
                    }

                    const seg = pendingQueue.shift();
                    if (!seg) break;

                    activeWorkersRunning++;
                    const padIdx = String(seg.index).padStart(4, '0');
                    const chunkPath = path.join(chunksDir, getChunkFileName(seg.index));
                    const chunkTmp = path.join(chunksDir, `chunk_${padIdx}.tmp.ivf`);
                    const chunkStat = path.join(chunksDir, `chunk_${padIdx}.stat`);
                    const chunkRpuOut = path.join(chunksDir, `chunk_${padIdx}_rpu.bin`);
                    const chunkHdr10pOut = path.join(chunksDir, `chunk_${padIdx}_hdr10p.json`);
                    const expectedChunkFrames = seg.frameCount * fpsMultiplier;
                    const chunkPasses: 1 | 2 =
                      !isTritiumGlobalCrf && !isTritiumFull2PassVbr && isTwoPassVbr && targetVideoKbps
                        ? 2
                        : 1;

                    await safeRemovePath(chunkTmp, 2);
                    await safeRemovePath(chunkStat, 2);
                    activeProgress.set(seg.index, {
                      framesDone: 0,
                      expectedFrames: expectedChunkFrames,
                      fps: 0,
                      tmpPath: chunkTmp,
                      pass: 1,
                      totalPasses: chunkPasses,
                    });
                    updateAggregateProgress(true);

                    try {
                      // Per-chunk frame-exact Dolby Vision RPU slicing
                      let chunkRpuPath: string | null = null;
                      if (extractedRpuPath && fs.existsSync(doviBin) && rpuTotalFrames) {
                        chunkRpuPath = await this.sliceDolbyVisionRpu(
                          job,
                          doviBin,
                          extractedRpuPath,
                          seg.startFrame,
                          seg.endFrame,
                          rpuTotalFrames,
                          chunkRpuOut
                        );
                      }
                      if (job.status !== 'running') break;

                      // Per-chunk frame-exact HDR10+ JSON slicing
                      let chunkHdr10pPath: string | null = null;
                      if (masterHdr10pObj) {
                        chunkHdr10pPath = this.sliceHdr10PlusJson(
                          masterHdr10pObj,
                          seg.startFrame,
                          seg.endFrame,
                          chunkHdr10pOut
                        );
                      }

                      const tierCfg = getSvtTierConfig(memBudget, oomSafeTier);
                      const decodeThreads = tierCfg.ffmpegThreads;
                      const ffArgs: string[] = [
                        '-hide_banner',
                        '-loglevel',
                        'error',
                        '-threads',
                        String(decodeThreads),
                      ];
                      if (seg.startFrame > 0) {
                        if (seg.seekOffsetSec > 0) {
                          ffArgs.push('-ss', seg.seekOffsetSec.toFixed(3));
                        }
                        ffArgs.push('-copyts');
                      }
                      ffArgs.push('-i', cfg.inputPath, '-map', '0:v:0', '-an', '-sn', '-dn');

                      const chunkVf: string[] = [];
                      if (seg.startFrame > 0) {
                        chunkVf.push(
                          `select='gte(t,${seg.midpointPts.toFixed(6)})'`,
                          'setpts=PTS-STARTPTS'
                        );
                      }
                      chunkVf.push(...vfChain);
                      if (chunkVf.length > 0) {
                        ffArgs.push('-vf', chunkVf.join(','));
                      }
                      ffArgs.push(
                        '-fps_mode',
                        'passthrough',
                        '-frames:v',
                        String(expectedChunkFrames),
                        '-pix_fmt',
                        'yuv420p10le',
                        '-strict',
                        '-1',
                        '-f',
                        'yuv4mpegpipe',
                        '-'
                      );

                      const applyMemFlags = (params: string[]): string[] =>
                        applySvtMemoryTier(params, memBudget, oomSafeTier).args;

                      if (chunkPasses === 2 && targetVideoKbps) {
                        const svtPass1Params = applyMemFlags(
                          buildTritiumParamsArgs(cfg, {
                            rpuPath: chunkRpuPath,
                            hdr10pPath: chunkHdr10pPath,
                            includePlaceholderPaths: false,
                            targetBitrateKbps: targetVideoKbps,
                            pass: 1,
                            statsPath: chunkStat,
                          })
                        );
                        const svtPass1Args = [
                          '-i',
                          'stdin',
                          ...svtPass1Params,
                          '--progress',
                          '2',
                          '-b',
                          nullSink,
                        ];
                        if (
                          seg.index === 0 ||
                          seg.index === pendingSegments[0]?.index ||
                          oomRetryCount.has(seg.index)
                        ) {
                          this.appendLog(
                            'cmd',
                            `Tritium #${seg.index + 1} P1`,
                            `${path.basename(ffmpegBin)} ${ffArgs.join(' ')} | ${path.basename(svtBin)} ${svtPass1Args.join(' ')}`
                          );
                        }

                        await this.runTritiumChunkPipe(
                          job,
                          ffmpegBin,
                          ffArgs,
                          svtBin,
                          svtPass1Args,
                          seg.index,
                          expectedChunkFrames,
                          (cIdx, fDone, cFps) => {
                            activeProgress.set(cIdx, {
                              framesDone: fDone,
                              expectedFrames: expectedChunkFrames,
                              fps: cFps,
                              tmpPath: chunkTmp,
                              pass: 1,
                              totalPasses: 2,
                            });
                            updateAggregateProgress(false);
                          }
                        );
                        if (job.status !== 'running') {
                          await safeRemovePath(chunkTmp, 2);
                          break;
                        }

                        const svtPass2Params = applyMemFlags(
                          buildTritiumParamsArgs(cfg, {
                            rpuPath: chunkRpuPath,
                            hdr10pPath: chunkHdr10pPath,
                            includePlaceholderPaths: false,
                            targetBitrateKbps: targetVideoKbps,
                            pass: 2,
                            statsPath: chunkStat,
                          })
                        );
                        const svtPass2Args = [
                          '-i',
                          'stdin',
                          ...svtPass2Params,
                          '--progress',
                          '2',
                          '-b',
                          chunkTmp,
                        ];
                        if (
                          seg.index === 0 ||
                          seg.index === pendingSegments[0]?.index ||
                          oomRetryCount.has(seg.index)
                        ) {
                          this.appendLog(
                            'cmd',
                            `Tritium #${seg.index + 1} P2`,
                            `${path.basename(ffmpegBin)} ${ffArgs.join(' ')} | ${path.basename(svtBin)} ${svtPass2Args.join(' ')}`
                          );
                        }

                        await this.runTritiumChunkPipe(
                          job,
                          ffmpegBin,
                          ffArgs,
                          svtBin,
                          svtPass2Args,
                          seg.index,
                          expectedChunkFrames,
                          (cIdx, fDone, cFps) => {
                            activeProgress.set(cIdx, {
                              framesDone: fDone,
                              expectedFrames: expectedChunkFrames,
                              fps: cFps,
                              tmpPath: chunkTmp,
                              pass: 2,
                              totalPasses: 2,
                            });
                            updateAggregateProgress(false);
                          }
                        );
                      } else {
                        const chunkCrf = activeGlobalCrf;
                        const svtParams = applyMemFlags(
                          buildTritiumParamsArgs(cfg, {
                            rpuPath: chunkRpuPath,
                            hdr10pPath: chunkHdr10pPath,
                            includePlaceholderPaths: false,
                            targetBitrateKbps: chunkCrf !== null ? null : targetVideoKbps,
                            crfOverride: chunkCrf,
                            forceCrfMode: chunkCrf !== null,
                          })
                        );

                        const svtArgs = [
                          '-i',
                          'stdin',
                          ...svtParams,
                          '--progress',
                          '2',
                          '-b',
                          chunkTmp,
                        ];

                        if (
                          seg.index === 0 ||
                          seg.index === pendingSegments[0]?.index ||
                          oomRetryCount.has(seg.index)
                        ) {
                          this.appendLog(
                            'cmd',
                            `Tritium #${seg.index + 1}`,
                            `${path.basename(ffmpegBin)} ${ffArgs.join(' ')} | ${path.basename(svtBin)} ${svtArgs.join(' ')}`
                          );
                        }

                        await this.runTritiumChunkPipe(
                          job,
                          ffmpegBin,
                          ffArgs,
                          svtBin,
                          svtArgs,
                          seg.index,
                          expectedChunkFrames,
                          (cIdx, fDone, cFps) => {
                            activeProgress.set(cIdx, {
                              framesDone: fDone,
                              expectedFrames: expectedChunkFrames,
                              fps: cFps,
                              tmpPath: chunkTmp,
                              pass: 1,
                              totalPasses: 1,
                            });
                            updateAggregateProgress(false);
                          }
                        );
                      }

                      if (job.status !== 'running') {
                        await safeRemovePath(chunkTmp, 2);
                        break;
                      }

                      const ivfCheck = validateIvfAv1Chunk(chunkTmp, expectedChunkFrames);
                      if (!ivfCheck.valid) {
                        throw new Error(
                          `CORRUPT_IVF_CHUNK: Segment #${seg.index + 1} failed IVF/AV1 integrity check (${ivfCheck.reason || 'corrupt bitstream'}).`
                        );
                      }
                      const finalChunkSize = ivfCheck.bytes;
                      fs.renameSync(chunkTmp, chunkPath);

                      completedSet.add(seg.index);
                      completedFrames += expectedChunkFrames;
                      completedChunkBytes += finalChunkSize;
                      checkpoint.completedChunks = Array.from(completedSet).sort((a, b) => a - b);

                      // Quality-first gentle drift guard (±5% target tolerance): keep global CRF locked unless drift > ±6% after >=20% progress
                      if (
                        isTritiumGlobalCrf &&
                        calibratedGlobalCrf !== null &&
                        activeGlobalCrf !== null &&
                        effectiveTargetVideoBytes > 0 &&
                        completedSet.size >= Math.max(4, Math.ceil(segments.length * 0.2))
                      ) {
                        const completedFrac = completedFrames / Math.max(1, totalOutputFrames);
                        if (completedFrac - lastDriftNudgeFrac >= 0.15) {
                          let expectedFrac = completedFrac;
                          if (chunkComplexityWeights && totalComplexityWeightSum > 0) {
                            let doneWeight = 0;
                            for (const idx of completedSet) {
                              const sItem = segments[idx];
                              if (sItem) {
                                doneWeight += sItem.frameCount * (chunkComplexityWeights[idx] ?? 1);
                              }
                            }
                            expectedFrac = doneWeight / totalComplexityWeightSum;
                          }
                          const expectedBytesSoFar = effectiveTargetVideoBytes * expectedFrac;
                          if (expectedBytesSoFar > 0) {
                            const driftRatio = completedChunkBytes / expectedBytesSoFar;
                            if (driftRatio > 1.06 && activeGlobalCrf < Math.min(58, calibratedGlobalCrf + 2)) {
                              activeGlobalCrf += 1;
                              lastDriftNudgeFrac = completedFrac;
                              this.appendLog(
                                'info',
                                'Calibration',
                                `Gentle drift guard (${Math.round(driftRatio * 100)}% of pace): nudging Global CRF to ${activeGlobalCrf} (max ±2 from ${calibratedGlobalCrf}).`
                              );
                            } else if (
                              driftRatio < 0.94 &&
                              activeGlobalCrf > Math.max(8, calibratedGlobalCrf - 2)
                            ) {
                              activeGlobalCrf -= 1;
                              lastDriftNudgeFrac = completedFrac;
                              this.appendLog(
                                'info',
                                'Calibration',
                                `Gentle drift guard (${Math.round(driftRatio * 100)}% of pace): nudging Global CRF to ${activeGlobalCrf} (max ±2 from ${calibratedGlobalCrf}).`
                              );
                            }
                          }
                        }
                      }

                      writeCheckpoint();
                      this.saveSessionToDisk(false);
                      const overallDonePct = Math.min(
                        94.9,
                        Math.round(
                          (chunkProgressStart +
                            (completedFrames / Math.max(1, totalOutputFrames)) *
                              (95 - chunkProgressStart)) *
                            10
                        ) / 10
                      );
                      this.appendLog(
                        'info',
                        'Segments',
                        `Completed Seg #${seg.index + 1}/${segments.length} (100%) — ${completedSet.size}/${segments.length} done (overall ${overallDonePct}%).`
                      );
                    } catch (err) {
                      await safeRemovePath(chunkTmp, 2);
                      const errMsg = err instanceof Error ? err.message : String(err);
                      const prevRetries = oomRetryCount.get(seg.index) ?? 0;

                      const maxOomRetries = SVT_OOM_SAFE_TIERS.length + 1;
                      const prevCorruptRetries = corruptRetryCount.get(seg.index) ?? 0;
                      if (
                        job.status === 'running' &&
                        errMsg.includes('CORRUPT_IVF_CHUNK') &&
                        prevCorruptRetries < 2
                      ) {
                        const nextRetry = prevCorruptRetries + 1;
                        corruptRetryCount.set(seg.index, nextRetry);
                        this.appendLog(
                          'warn',
                          'Segments',
                          `Seg #${seg.index + 1} produced corrupt IVF/AV1 output (${errMsg.replace(/^CORRUPT_IVF_CHUNK:\s*/i, '')}) — discarding and re-encoding cleanly (${nextRetry}/2)...`
                        );
                        pendingQueue.unshift(seg);
                      } else if (job.status === 'running' && OOM_ERROR_RE.test(errMsg) && prevRetries < maxOomRetries) {
                        const nextRetry = prevRetries + 1;
                        oomRetryCount.set(seg.index, nextRetry);
                        oomSafeTier = nextSafeOomTier(oomSafeTier, memBudget);
                        const nextCfg = getSvtTierConfig(memBudget, oomSafeTier);
                        activeWorkersCap = 1;
                        this.appendLog(
                          'warn',
                          'Segments',
                          `Seg #${seg.index + 1} hit memory allocation limit — switching to low-RAM Tier ${oomSafeTier} (1 worker, --lp ${nextCfg.lp ?? 1}, --lookahead ${nextCfg.lookahead ?? 8}) and retrying (${nextRetry}/${maxOomRetries})...`
                        );
                        // Pause briefly so OS reclaims virtual memory from the crashed process before retrying
                        await new Promise((r) => setTimeout(r, 2000));
                        pendingQueue.unshift(seg);
                      } else if (job.status === 'running' && !poolError) {
                        poolError = err instanceof Error ? err : new Error(errMsg);
                        await this.killAllActiveChildren();
                      }
                    } finally {
                      activeWorkersRunning = Math.max(0, activeWorkersRunning - 1);
                      activeProgress.delete(seg.index);
                      await safeRemovePath(chunkRpuOut, 2);
                      await safeRemovePath(chunkHdr10pOut, 2);
                      await safeRemovePath(chunkStat, 2);
                      if (job.status === 'running') {
                        updateAggregateProgress(true);
                      }
                    }
                  }
                } finally {
                  aliveWorkerSlots.delete(workerSlot);
                }
              };

              // Stage 2 + Stage 3 with automatic corrupt-chunk isolation & selective repair
              for (let repairPass = 0; repairPass < 2; repairPass++) {
                if (pendingQueue.length > 0) {
                  poolError = null;
                  aliveWorkerSlots.clear();
                  for (let slot = 0; slot < workerCount; slot++) {
                    aliveWorkerSlots.add(slot);
                  }
                  await Promise.all(
                    Array.from({ length: workerCount }, (_, slot) => workerLoop(slot))
                  );
                  if (job.status !== 'running') return;
                  if (poolError) throw poolError;
                }

                // Stage 3a: Binary IVF/AV1 OBU verification across all chunks before stitching
                const concatLines: string[] = [];
                const binaryBadSegs: Array<{ seg: SegmentPlanItem; reason: string }> = [];
                for (const seg of segments) {
                  const fName = getChunkFileName(seg.index);
                  const fullChunk = path.join(chunksDir, fName);
                  const ivfCheck = validateIvfAv1Chunk(fullChunk, seg.frameCount * fpsMultiplier);
                  if (!ivfCheck.valid) {
                    binaryBadSegs.push({
                      seg,
                      reason: ivfCheck.reason || 'missing or corrupt IVF chunk',
                    });
                  } else {
                    concatLines.push(`file 'chunks/${fName}'`);
                  }
                }

                if (binaryBadSegs.length > 0) {
                  if (repairPass === 0) {
                    for (const { seg } of binaryBadSegs) {
                      const badPath = path.join(chunksDir, getChunkFileName(seg.index));
                      const badSize = fs.existsSync(badPath) ? fs.statSync(badPath).size : 0;
                      await safeRemovePath(badPath, 2);
                      if (completedSet.delete(seg.index)) {
                        completedFrames = Math.max(0, completedFrames - seg.frameCount * fpsMultiplier);
                        completedChunkBytes = Math.max(0, completedChunkBytes - badSize);
                      }
                      pendingQueue.push(seg);
                    }
                    checkpoint.completedChunks = Array.from(completedSet).sort((a, b) => a - b);
                    writeCheckpoint();
                    this.appendLog(
                      'warn',
                      'Recovery',
                      `Pre-stitch integrity check isolated ${binaryBadSegs.length} damaged segment(s) (${binaryBadSegs.map((b) => `#${b.seg.index + 1}: ${b.reason}`).join(', ')}) — re-encoding ONLY those segment(s) while keeping ${completedSet.size}/${segments.length} valid segment(s).`
                    );
                    continue;
                  }
                  throw new Error(
                    `Segment integrity verification failed after repair: ${binaryBadSegs.map((b) => `#${b.seg.index + 1} (${b.reason})`).join(', ')}`
                  );
                }

                // Stage 3b: Write chunks.txt & run lossless concat + atomic final mux
                const chunksTxtPath = path.join(asciiTempDir, 'chunks.txt');
                fs.writeFileSync(chunksTxtPath, `${concatLines.join('\n')}\n`, 'utf8');

                await safeRemovePath(finalTmpOut, 2);
                const { extraInputArgs, inputIdxMap } = buildPreEncodedAudioInputs(2);
                const concatMuxArgs = [
                  '-y',
                  '-f',
                  'concat',
                  '-safe',
                  '0',
                  '-i',
                  chunksTxtPath,
                  '-i',
                  cfg.inputPath,
                  ...extraInputArgs,
                  '-map',
                  '0:v:0',
                  '-c:v',
                  'copy',
                  ...hdrContainerArgs,
                  ...this.buildAudioSubtitleChapterArgs(cfg, 1, inputIdxMap),
                  finalTmpOut,
                ];

                try {
                  await this.spawnTrackedProcess(job, ffmpegBin, concatMuxArgs, cfg.probe?.durationSec ?? 0, {
                    stageLabel: `Stitching ${segments.length} segments & muxing...`,
                    progressRange: [95, 99],
                    taskId: 'mux',
                    taskKind: 'mux',
                    taskLabel: `${cfg.container.toUpperCase()} Stitch & Mux (${segments.length} seg)`,
                  });
                  if (job.status === 'running') {
                    await commitFinalOutput();
                  }
                  segmentedCompleted = true;
                  break;
                } catch (stitchErr) {
                  const stitchMsg = stitchErr instanceof Error ? stitchErr.message : String(stitchErr);
                  if (job.status !== 'running' || !CORRUPT_MUX_ERROR_RE.test(stitchMsg)) {
                    throw stitchErr;
                  }

                  // Stage 3c: Deep per-chunk FFmpeg Matroska packet audit to pinpoint exact bad chunk(s)
                  this.appendLog(
                    'warn',
                    'Recovery',
                    `Final stitch reported a corrupt video packet — auditing all ${segments.length} chunks individually to isolate any damaged segment(s) without losing completed work...`
                  );
                  await safeRemovePath(finalTmpOut, 2);

                  // Prioritize checking the chunk near any reported frame= offset first
                  const frameMatch = stitchMsg.match(/frame=\s*(\d+)/i);
                  const reportedFrame = frameMatch ? Number(frameMatch[1]) : -1;
                  const auditOrder = [...segments].sort((a, b) => {
                    if (reportedFrame < 0) return a.index - b.index;
                    const aStart = a.startFrame * fpsMultiplier;
                    const aEnd = a.endFrame * fpsMultiplier;
                    const bStart = b.startFrame * fpsMultiplier;
                    const bEnd = b.endFrame * fpsMultiplier;
                    const aDist = reportedFrame >= aStart && reportedFrame <= aEnd ? 0 : Math.abs(reportedFrame - aStart);
                    const bDist = reportedFrame >= bStart && reportedFrame <= bEnd ? 0 : Math.abs(reportedFrame - bStart);
                    return aDist - bDist;
                  });

                  const muxBadSegs: Array<{ seg: SegmentPlanItem; err: string }> = [];
                  const auditBatchSize = 4;
                  for (let i = 0; i < auditOrder.length && job.status === 'running'; i += auditBatchSize) {
                    const batch = auditOrder.slice(i, i + auditBatchSize);
                    const results = await Promise.all(
                      batch.map(async (seg) => {
                        const fullChunk = path.join(chunksDir, getChunkFileName(seg.index));
                        const probeRes = await this.probeIvfChunkMuxable(ffmpegBin, fullChunk);
                        return { seg, probeRes };
                      })
                    );
                    for (const { seg, probeRes } of results) {
                      if (!probeRes.ok) {
                        muxBadSegs.push({ seg, err: probeRes.error });
                      }
                    }
                  }
                  if (job.status !== 'running') return;

                  if (muxBadSegs.length > 0 && repairPass === 0) {
                    muxBadSegs.sort((a, b) => a.seg.index - b.seg.index);
                    for (const { seg } of muxBadSegs) {
                      const badPath = path.join(chunksDir, getChunkFileName(seg.index));
                      const badSize = fs.existsSync(badPath) ? fs.statSync(badPath).size : 0;
                      await safeRemovePath(badPath, 2);
                      if (completedSet.delete(seg.index)) {
                        completedFrames = Math.max(0, completedFrames - seg.frameCount * fpsMultiplier);
                        completedChunkBytes = Math.max(0, completedChunkBytes - badSize);
                      }
                      pendingQueue.push(seg);
                    }
                    checkpoint.completedChunks = Array.from(completedSet).sort((a, b) => a - b);
                    writeCheckpoint();
                    this.appendLog(
                      'warn',
                      'Recovery',
                      `Isolated ${muxBadSegs.length} damaged segment(s) (${muxBadSegs.map((b) => `#${b.seg.index + 1}`).join(', ')}) — automatically re-encoding ONLY those segment(s) and preserving ${completedSet.size}/${segments.length} valid segment(s).`
                    );
                    continue;
                  }

                  // If every single chunk verified valid individually, fall back to MKVToolNix (mkvmerge)
                  // lossless stitching for MKV outputs to bypass FFmpeg's IVF concat demuxer quirk.
                  const mkvmergeBin = getToolBinaryPath('mkvmerge');
                  if (
                    muxBadSegs.length === 0 &&
                    cfg.container === 'mkv' &&
                    fs.existsSync(mkvmergeBin)
                  ) {
                    this.appendLog(
                      'warn',
                      'Recovery',
                      `All ${segments.length} chunks verified valid individually — switching to MKVToolNix (mkvmerge) lossless video stitching...`
                    );
                    const stitchedVideoMkv = path.join(asciiTempDir, 'stitched_video.tmp.mkv');
                    const mkvOptPath = path.join(asciiTempDir, 'mkvmerge_stitch.json');
                    await safeRemovePath(stitchedVideoMkv, 2);
                    const mkvOptArgs: string[] = ['-o', stitchedVideoMkv];
                    for (let idx = 0; idx < segments.length; idx++) {
                      const fullChunk = path.join(chunksDir, getChunkFileName(segments[idx].index));
                      mkvOptArgs.push(idx === 0 ? fullChunk : `+${fullChunk}`);
                    }
                    fs.writeFileSync(mkvOptPath, JSON.stringify(mkvOptArgs, null, 2), 'utf8');
                    try {
                      await this.runMkvmergeStitch(job, mkvmergeBin, mkvOptPath, stitchedVideoMkv, segments.length);
                      if (job.status !== 'running') return;
                      const mkvMuxArgs = [
                        '-y',
                        '-i',
                        stitchedVideoMkv,
                        '-i',
                        cfg.inputPath,
                        ...extraInputArgs,
                        '-map',
                        '0:v:0',
                        '-c:v',
                        'copy',
                        ...hdrContainerArgs,
                        ...this.buildAudioSubtitleChapterArgs(cfg, 1, inputIdxMap),
                        finalTmpOut,
                      ];
                      await this.spawnTrackedProcess(job, ffmpegBin, mkvMuxArgs, cfg.probe?.durationSec ?? 0, {
                        stageLabel: `Muxing stitched MKV (${segments.length} segments)...`,
                        progressRange: [97, 99],
                        taskId: 'mux',
                        taskKind: 'mux',
                        taskLabel: `MKV Final Mux (${segments.length} seg)`,
                      });
                      if (job.status === 'running') {
                        await commitFinalOutput();
                      }
                      segmentedCompleted = true;
                      break;
                    } finally {
                      await safeRemovePath(stitchedVideoMkv, 2);
                      await safeRemovePath(mkvOptPath, 2);
                    }
                  }

                  throw stitchErr;
                }
              }
            }
          }

          if (!segmentedCompleted && job.status === 'running') {
            // Single continuous SVT-AV1-Tritium stream (when segmentation is OFF or packet indexing unavailable)
            const videoIvfPath = path.join(asciiTempDir, 'video.ivf');
            const videoIvfTmp = path.join(asciiTempDir, 'video.tmp.ivf');
            const svtStatPath = path.join(asciiTempDir, 'tritium_2pass.stat');
            await safeRemovePath(videoIvfTmp, 2);
            await safeRemovePath(svtStatPath, 2);

            const singlePlannedDims = cfg.probe
              ? computePlannedDimensions(cfg.probe.width, cfg.probe.height, cfg.filters)
              : null;
            const singlePixels = singlePlannedDims
              ? singlePlannedDims.outputWidth * singlePlannedDims.outputHeight
              : (cfg.probe?.width || 1920) * (cfg.probe?.height || 1080);

            const effectiveSingleFps = Math.max(1, fps * fpsMultiplier);
            const totalDurationSec = cfg.probe?.durationSec ?? 0;
            const totalFrames = Math.round(totalDurationSec * effectiveSingleFps);
            const nonVideoOverhead = getNonVideoOverhead();

            let singleGlobalCrf: number | null = null;
            let singleOomTier = 0;
            let singleStartPct = videoProgressStart;
            if (isTritiumGlobalCrf && targetBudget) {
              if (
                segCfg.autoResume &&
                typeof checkpoint.calibratedGlobalCrf === 'number' &&
                checkpoint.calibratedGlobalCrf > 0
              ) {
                singleGlobalCrf = checkpoint.calibratedGlobalCrf;
              } else {
                const actualSingleVideoBytes = Math.max(
                  1024 * 1024,
                  Math.round(targetBudget.targetBytes * (1 - nonVideoOverhead.overheadRatio)) -
                    nonVideoOverhead.audioBytes -
                    nonVideoOverhead.subtitleBytes
                );
                const actualSingleKbps = Math.max(
                  100,
                  Math.round((actualSingleVideoBytes * 8) / (Math.max(1, totalDurationSec) * 1000))
                );
                const calEnd = Math.min(videoProgressStart + 6, 30);
                const calRes = await this.calibrateGlobalCrfForTritium({
                  job,
                  cfg,
                  ffmpegBin,
                  svtBin,
                  vfChain,
                  asciiTempDir,
                  targetVideoKbps: actualSingleKbps,
                  totalVideoDurationSec: totalDurationSec,
                  effectiveFps: effectiveSingleFps,
                  fpsMultiplier,
                  outputPixels: singlePixels,
                  workerCount: Math.max(1, segCfg.workers || 2),
                  segments: [],
                  calibrationMode: 'fast_sample',
                  progressRange: [videoProgressStart, calEnd],
                });
                if (job.status !== 'running') return;
                singleGlobalCrf = calRes.globalCrf;
                if (calRes.oomTier > 0) {
                  singleOomTier = Math.max(singleOomTier, calRes.oomTier);
                }
                checkpoint.calibratedGlobalCrf = singleGlobalCrf;
                checkpoint.calibrationMode = 'fast_sample';
                writeCheckpoint();
                singleStartPct = calEnd;
              }
            }

            const singleBudget = computeTritiumMemoryBudget(
              1,
              singlePixels,
              buildTritiumParamsArgs(cfg, { includePlaceholderPaths: false })
            );

            const buildSingleFfPipeArgs = (oomTier: number): string[] => {
              const tierCfg = getSvtTierConfig(singleBudget, oomTier);
              const args: string[] = [
                '-hide_banner',
                '-loglevel',
                'error',
                '-threads',
                String(tierCfg.ffmpegThreads),
                '-i',
                cfg.inputPath,
                '-map',
                '0:v:0',
                '-an',
                '-sn',
                '-dn',
              ];
              if (vfChain.length > 0) {
                args.push('-vf', vfChain.join(','));
              }
              args.push('-pix_fmt', 'yuv420p10le', '-strict', '-1', '-f', 'yuv4mpegpipe', '-');
              return args;
            };

            const buildSingleSvtArgs = (
              pass: 1 | 2 | null,
              outTarget: string,
              oomTier: number
            ): string[] => {
              const baseParams = buildTritiumParamsArgs(cfg, {
                rpuPath: extractedRpuPath,
                hdr10pPath: extractedHdr10pPath,
                includePlaceholderPaths: false,
                targetBitrateKbps: singleGlobalCrf !== null ? null : targetVideoKbps,
                pass,
                statsPath: pass ? svtStatPath : null,
                crfOverride: singleGlobalCrf,
                forceCrfMode: singleGlobalCrf !== null,
              });
              const applied = applySvtMemoryTier(baseParams, singleBudget, oomTier);
              return ['-i', 'stdin', ...applied.args, '--progress', '2', '-b', outTarget];
            };

            const handleSingleSizePoll = (encodedFrames: number) => {
              try {
                if (encodedFrames <= 0 || !fs.existsSync(videoIvfTmp)) return;
                const bytes = fs.statSync(videoIvfTmp).size;
                this.updateJobSizeEstimate(
                  job,
                  bytes,
                  encodedFrames / effectiveSingleFps,
                  totalDurationSec,
                  nonVideoOverhead
                );
              } catch {
                // ignore stat errors
              }
            };

            const runSinglePassWithOomRetry = async (
              pass: 1 | 2 | null,
              outTarget: string,
              range: [number, number],
              stagePrefix: string,
              onFrameProgress?: (encodedFrames: number) => void
            ) => {
              const maxAttempts = SVT_OOM_SAFE_TIERS.length + 1;
              for (let attempt = 1; attempt <= maxAttempts; attempt++) {
                if (outTarget !== nullSink) {
                  await safeRemovePath(outTarget, 2);
                }
                try {
                  await this.runTritiumPipedEncode(
                    job,
                    ffmpegBin,
                    buildSingleFfPipeArgs(singleOomTier),
                    svtBin,
                    buildSingleSvtArgs(pass, outTarget, singleOomTier),
                    totalFrames,
                    effectiveSingleFps,
                    range,
                    { stagePrefix, onFrameProgress }
                  );
                  return;
                } catch (err) {
                  const errMsg = err instanceof Error ? err.message : String(err);
                  if (job.status === 'running' && OOM_ERROR_RE.test(errMsg) && attempt < maxAttempts) {
                    singleOomTier = nextSafeOomTier(singleOomTier, singleBudget);
                    const nextCfg = getSvtTierConfig(singleBudget, singleOomTier);
                    this.appendLog(
                      'warn',
                      'Tritium',
                      `${stagePrefix} hit memory allocation limit — switching to low-RAM Tier ${singleOomTier} (--lp ${nextCfg.lp ?? 1}, --lookahead ${nextCfg.lookahead ?? 8}) and retrying (${attempt}/${maxAttempts - 1})...`
                    );
                    await new Promise((r) => setTimeout(r, 2000));
                    continue;
                  }
                  throw err;
                }
              }
            };

            try {
              if (isTritiumFull2PassVbr && targetVideoKbps) {
                const midPct =
                  Math.round((singleStartPct + (95 - singleStartPct) * 0.4) * 10) / 10;
                await runSinglePassWithOomRetry(
                  1,
                  nullSink,
                  [singleStartPct, midPct],
                  'SVT-AV1-Tritium (Full Pass 1/2)'
                );
                if (job.status !== 'running') {
                  await safeRemovePath(videoIvfTmp, 2);
                  return;
                }
                await runSinglePassWithOomRetry(
                  2,
                  videoIvfTmp,
                  [midPct, 95],
                  'SVT-AV1-Tritium (Full Pass 2/2)',
                  handleSingleSizePoll
                );
              } else {
                await runSinglePassWithOomRetry(
                  null,
                  videoIvfTmp,
                  [singleStartPct, 95],
                  singleGlobalCrf !== null
                    ? `SVT-AV1-Tritium (Global CRF ${singleGlobalCrf})`
                    : 'SVT-AV1-Tritium',
                  handleSingleSizePoll
                );
              }
            } finally {
              await safeRemovePath(svtStatPath, 2);
            }

            if (job.status !== 'running') {
              await safeRemovePath(videoIvfTmp, 2);
              return;
            }

            if (fs.existsSync(videoIvfTmp) && fs.statSync(videoIvfTmp).size > 0) {
              fs.renameSync(videoIvfTmp, videoIvfPath);
              checkpoint.encodedVideoPath = videoIvfPath;
              writeCheckpoint();
            }

            await muxVideoToFinalAtomically(videoIvfPath);
          }
        } else {
          // Fallback to FFmpeg built-in libsvtav1 only if SvtAv1EncApp binary is not installed
          this.appendLog(
            'warn',
            'Encoder',
            'SvtAv1EncApp binary missing in ./tools/ — falling back to FFmpeg libsvtav1.'
          );
          await safeRemovePath(finalTmpOut, 2);
          const { extraInputArgs, inputIdxMap } = buildPreEncodedAudioInputs(1);
          const nonVideoOverhead = getNonVideoOverhead();
          const totalDurationSec = cfg.probe?.durationSec ?? 0;
          const passLogPrefix = path.join(asciiTempDir, 'ff_svtav1_2pass');

          const buildFallbackVideoArgs = (): string[] => {
            const vArgs: string[] = [];
            if (vfChain.length > 0) {
              vArgs.push('-vf', vfChain.join(','));
            }
            vArgs.push(
              '-c:v',
              'libsvtav1',
              '-pix_fmt',
              'yuv420p10le',
              '-preset',
              String(cfg.video.tritium.preset)
            );
            if (rateControlMode === 'target_size' && targetVideoKbps) {
              vArgs.push('-b:v', `${targetVideoKbps}k`);
            } else {
              vArgs.push('-crf', String(cfg.video.tritium.crf));
            }
            vArgs.push(...hdrContainerArgs, '-svtav1-params', cfg.video.libsvtav1.extraParams);
            return vArgs;
          };

          if (isTwoPassVbr && targetVideoKbps) {
            const midPct =
              Math.round((videoProgressStart + (99 - videoProgressStart) * 0.42) * 10) / 10;
            const pass1Args = [
              '-y',
              '-i',
              cfg.inputPath,
              '-map',
              '0:v:0',
              ...buildFallbackVideoArgs(),
              '-pass',
              '1',
              '-passlogfile',
              passLogPrefix,
              '-an',
              '-sn',
              '-dn',
              '-f',
              'null',
              nullSink,
            ];
            await this.spawnTrackedProcess(job, ffmpegBin, pass1Args, totalDurationSec, {
              stageLabel: 'Encoding video (FFmpeg libsvtav1 Pass 1/2)...',
              progressRange: [videoProgressStart, midPct],
              taskId: 'video-libsvtav1-p1',
              taskKind: 'video',
              taskLabel: 'Video · libsvtav1 (Pass 1/2)',
            });
            if (job.status !== 'running') return;

            const pass2Args = [
              '-y',
              '-i',
              cfg.inputPath,
              ...extraInputArgs,
              '-map',
              '0:v:0',
              ...buildFallbackVideoArgs(),
              '-pass',
              '2',
              '-passlogfile',
              passLogPrefix,
              ...this.buildAudioSubtitleChapterArgs(cfg, 0, inputIdxMap),
              finalTmpOut,
            ];
            await this.spawnTrackedProcess(job, ffmpegBin, pass2Args, totalDurationSec, {
              stageLabel: 'Encoding video (FFmpeg libsvtav1 Pass 2/2)...',
              progressRange: [midPct, 99],
              taskId: 'video-libsvtav1-p2',
              taskKind: 'video',
              taskLabel: 'Video · libsvtav1 (Pass 2/2)',
              outputPathToStat: finalTmpOut,
              onProgressBytes: (bytes, curSec) => {
                this.updateJobSizeEstimate(job, bytes, curSec, totalDurationSec, nonVideoOverhead, {
                  includeNonVideoInBytes: true,
                });
              },
            });
          } else {
            const args: string[] = [
              '-y',
              '-i',
              cfg.inputPath,
              ...extraInputArgs,
              '-map',
              '0:v:0',
              ...buildFallbackVideoArgs(),
              ...this.buildAudioSubtitleChapterArgs(cfg, 0, inputIdxMap),
              finalTmpOut,
            ];
            await this.spawnTrackedProcess(job, ffmpegBin, args, totalDurationSec, {
              stageLabel: 'Encoding video (FFmpeg libsvtav1)...',
              progressRange: [videoProgressStart, 99],
              taskId: 'video-libsvtav1',
              taskKind: 'video',
              taskLabel: 'Video · libsvtav1',
              outputPathToStat: finalTmpOut,
              onProgressBytes: (bytes, curSec) => {
                this.updateJobSizeEstimate(job, bytes, curSec, totalDurationSec, nonVideoOverhead, {
                  includeNonVideoInBytes: true,
                });
              },
            });
          }
          if (job.status === 'running') {
            await commitFinalOutput();
          }
        }
      } else if (job.status === 'running' && cfg.video.codec !== 'svt_av1_tritium') {
        await safeRemovePath(finalTmpOut, 2);
        const nonVideoOverhead = getNonVideoOverhead();
        const totalDurationSec = cfg.probe?.durationSec ?? 0;
        const passLogPrefix = path.join(asciiTempDir, `ff_${cfg.video.codec}_2pass`);
        const x265StatsPath = path.join(asciiTempDir, 'x265_2pass.log');
        const escapedX265Stats = x265StatsPath.replace(/\\/g, '/').replace(/:/g, '\\:');

        const buildFfmpegCodecArgs = (pass: 1 | 2 | null): string[] => {
          const vArgs: string[] = [];
          if (vfChain.length > 0 && cfg.video.codec !== 'copy') {
            vArgs.push('-vf', vfChain.join(','));
          }

          if (cfg.video.codec === 'copy') {
            vArgs.push('-c:v', 'copy');
          } else if (cfg.video.codec === 'libx265') {
            const c = cfg.video.x265;
            let x265Params = c.extraParams;
            if (sdrToHdrActive) {
              const s2h = cfg.hdr.sdrToHdr;
              const isHlg = s2h.transfer === 'hlg';
              const peak = Math.max(300, Math.round(s2h.peakNits || 1000));
              const maxFall = Math.max(100, Math.round(s2h.maxFallNits || 400));
              const hdrExtra = isHlg
                ? 'repeat-headers=1:colorprim=bt2020:transfer=arib-std-b67:colormatrix=bt2020nc:atc-sei=18'
                : `hdr10=1:hdr10-opt=1:repeat-headers=1:colorprim=bt2020:transfer=smpte2084:colormatrix=bt2020nc:master-display=G(13250,34500)B(7500,3000)R(34000,16000)WP(15635,16450)L(${peak * 10000},1):max-cll=${peak},${maxFall}`;
              x265Params = x265Params ? `${x265Params}:${hdrExtra}` : hdrExtra;
            }
            if (pass === 1 || pass === 2) {
              const passStr = `pass=${pass}:stats=${escapedX265Stats}`;
              x265Params = x265Params ? `${x265Params}:${passStr}` : passStr;
            }
            vArgs.push(
              '-c:v',
              'libx265',
              '-pix_fmt',
              sdrToHdrActive || c.bitDepth === 10 ? 'yuv420p10le' : 'yuv420p',
              '-preset',
              c.preset
            );
            if (rateControlMode === 'target_size' && targetVideoKbps) {
              vArgs.push('-b:v', `${targetVideoKbps}k`);
            } else {
              vArgs.push('-crf', String(c.crf));
            }
            vArgs.push(...hdrContainerArgs, '-x265-params', x265Params);
          } else if (cfg.video.codec === 'libx264') {
            const c = cfg.video.x264;
            vArgs.push(
              '-c:v',
              'libx264',
              '-pix_fmt',
              'yuv420p',
              '-profile:v',
              c.profile,
              '-preset',
              c.preset
            );
            if (rateControlMode === 'target_size' && targetVideoKbps) {
              vArgs.push('-b:v', `${targetVideoKbps}k`);
            } else {
              vArgs.push('-crf', String(c.crf));
            }
            vArgs.push('-tune', c.tune, ...hdrContainerArgs, '-x264-params', c.extraParams);
            if (pass === 1 || pass === 2) {
              vArgs.push('-pass', String(pass), '-passlogfile', passLogPrefix);
            }
          } else if (cfg.video.codec === 'libvpx_vp9') {
            const c = cfg.video.vp9;
            vArgs.push(
              '-c:v',
              'libvpx-vp9',
              '-pix_fmt',
              sdrToHdrActive || c.bitDepth === 10 ? 'yuv420p10le' : 'yuv420p'
            );
            if (rateControlMode === 'target_size' && targetVideoKbps) {
              vArgs.push('-b:v', `${targetVideoKbps}k`);
            } else {
              vArgs.push('-b:v', '0', '-crf', String(c.crf));
            }
            vArgs.push(
              '-cpu-used',
              c.preset,
              '-row-mt',
              '1',
              '-tile-columns',
              '2',
              '-auto-alt-ref',
              '1',
              '-lag-in-frames',
              '25',
              '-aq-mode',
              '2',
              ...hdrContainerArgs
            );
            if (pass === 1 || pass === 2) {
              vArgs.push('-pass', String(pass), '-passlogfile', passLogPrefix);
            }
          } else if (cfg.video.codec === 'prores_ks') {
            const c = cfg.video.prores;
            vArgs.push(
              '-c:v',
              'prores_ks',
              '-profile:v',
              c.preset,
              '-pix_fmt',
              'yuv422p10le',
              '-vendor',
              'apl0',
              ...hdrContainerArgs
            );
          } else {
            // libsvtav1
            const c = cfg.video.libsvtav1;
            vArgs.push(
              '-c:v',
              'libsvtav1',
              '-pix_fmt',
              sdrToHdrActive || c.bitDepth === 10 ? 'yuv420p10le' : 'yuv420p',
              '-preset',
              c.preset
            );
            if (rateControlMode === 'target_size' && targetVideoKbps) {
              vArgs.push('-b:v', `${targetVideoKbps}k`);
            } else {
              vArgs.push('-crf', String(c.crf));
            }
            vArgs.push(...hdrContainerArgs, '-svtav1-params', c.extraParams);
            if (pass === 1 || pass === 2) {
              vArgs.push('-pass', String(pass), '-passlogfile', passLogPrefix);
            }
          }
          return vArgs;
        };

        const { extraInputArgs, inputIdxMap } = buildPreEncodedAudioInputs(1);
        const supportsTwoPassFfmpeg =
          isTwoPassVbr &&
          Boolean(targetVideoKbps) &&
          cfg.video.codec !== 'copy' &&
          cfg.video.codec !== 'prores_ks';

        if (supportsTwoPassFfmpeg) {
          const midPct =
            Math.round((videoProgressStart + (99 - videoProgressStart) * 0.42) * 10) / 10;
          const pass1Args = [
            '-y',
            '-i',
            cfg.inputPath,
            '-map',
            '0:v:0',
            ...buildFfmpegCodecArgs(1),
            '-an',
            '-sn',
            '-dn',
            '-f',
            'null',
            nullSink,
          ];
          await this.spawnTrackedProcess(job, ffmpegBin, pass1Args, totalDurationSec, {
            stageLabel: `Encoding video (${cfg.video.codec} Pass 1/2)...`,
            progressRange: [videoProgressStart, midPct],
            taskId: 'video-ff-p1',
            taskKind: 'video',
            taskLabel: `Video · ${cfg.video.codec} (Pass 1/2)`,
          });
          if (job.status !== 'running') return;

          const pass2Args = [
            '-y',
            '-i',
            cfg.inputPath,
            ...extraInputArgs,
            '-map',
            '0:v:0',
            ...buildFfmpegCodecArgs(2),
            ...this.buildAudioSubtitleChapterArgs(cfg, 0, inputIdxMap),
            finalTmpOut,
          ];
          await this.spawnTrackedProcess(job, ffmpegBin, pass2Args, totalDurationSec, {
            stageLabel: `Encoding video (${cfg.video.codec} Pass 2/2)...`,
            progressRange: [midPct, 99],
            taskId: 'video-ff-p2',
            taskKind: 'video',
            taskLabel: `Video · ${cfg.video.codec} (Pass 2/2)`,
            outputPathToStat: finalTmpOut,
            onProgressBytes: (bytes, curSec) => {
              this.updateJobSizeEstimate(job, bytes, curSec, totalDurationSec, nonVideoOverhead, {
                includeNonVideoInBytes: true,
              });
            },
          });
        } else {
          const finalArgs = [
            '-y',
            '-i',
            cfg.inputPath,
            ...extraInputArgs,
            '-map',
            '0:v:0',
            ...buildFfmpegCodecArgs(null),
            ...this.buildAudioSubtitleChapterArgs(cfg, 0, inputIdxMap),
            finalTmpOut,
          ];
          await this.spawnTrackedProcess(job, ffmpegBin, finalArgs, totalDurationSec, {
            stageLabel: `Encoding video (${cfg.video.codec})...`,
            progressRange: [videoProgressStart, 99],
            taskId: 'video-ff',
            taskKind: 'video',
            taskLabel: `Video · ${cfg.video.codec}`,
            outputPathToStat: cfg.video.codec !== 'copy' ? finalTmpOut : undefined,
            onProgressBytes:
              cfg.video.codec !== 'copy'
                ? (bytes, curSec) => {
                    this.updateJobSizeEstimate(
                      job,
                      bytes,
                      curSec,
                      totalDurationSec,
                      nonVideoOverhead,
                      { includeNonVideoInBytes: true }
                    );
                  }
                : undefined,
          });
        }
        if (job.status === 'running') {
          await commitFinalOutput();
        }
      }

      if (job.status === 'running') {
        job.status = 'completed';
        job.progress = 100;
        job.eta = '00:00';
        job.currentStage = 'Completed';
        job.overallStage = 'Completed';
        job.activeTasks = [];
        this.appendLog('success', 'Encoder', `Completed: ${job.outputPath}`);
      }
    } catch (err) {
      await safeRemovePath(finalTmpOut, 2);
      const statusNow = job.status as QueueJob['status'];
      if (statusNow === 'paused' || statusNow === 'cancelled') {
        job.activeTasks = [];
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      job.status = 'error';
      job.errorMessage = msg;
      job.currentStage = 'Error';
      job.overallStage = 'Error';
      job.activeTasks = [];
      checkpoint.lastError = msg;
      writeCheckpoint();
      this.appendLog('error', 'Encoder', `Job failed (${job.inputName}): ${msg}`);
    } finally {
      const finalStatus = job.status as QueueJob['status'];
      if (finalStatus !== 'running') {
        job.activeTasks = [];
      }
      if (finalStatus === 'completed' || finalStatus === 'cancelled') {
        await safeRemovePath(asciiTempDir, 3);
      }
      this.saveSessionToDisk(true);
      this.broadcastQueue();
    }
  }

  private probeIvfChunkMuxable(
    ffmpegBin: string,
    chunkPath: string
  ): Promise<{ ok: boolean; error: string }> {
    return new Promise((resolve) => {
      if (!fs.existsSync(chunkPath)) {
        resolve({ ok: false, error: 'chunk file missing' });
        return;
      }
      const child = spawn(
        ffmpegBin,
        ['-v', 'error', '-hide_banner', '-i', chunkPath, '-map', '0:v:0', '-c:v', 'copy', '-f', 'matroska', '-'],
        { shell: false, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] }
      );
      this.registerChild(child);
      let stderrBuf = '';
      child.stderr.on('data', (d: Buffer) => {
        stderrBuf = (stderrBuf + d.toString('utf8')).slice(-1200);
      });
      child.on('error', (err) => {
        this.unregisterChild(child);
        resolve({ ok: false, error: err.message });
      });
      child.on('close', (code) => {
        this.unregisterChild(child);
        const cleanErr = stripAnsi(stderrBuf).trim();
        const ok = code === 0 && !CORRUPT_MUX_ERROR_RE.test(cleanErr);
        resolve({ ok, error: cleanErr || (code === 0 ? '' : `ffmpeg exited with code ${code}`) });
      });
    });
  }

  private runMkvmergeStitch(
    job: QueueJob,
    mkvmergeBin: string,
    optFilePath: string,
    outputMkvPath: string,
    segmentCount: number
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const args = [`@${optFilePath}`];
      this.appendLog('cmd', path.basename(mkvmergeBin), `${mkvmergeBin} @${path.basename(optFilePath)}`);
      job.overallStage = `Stitching ${segmentCount} segments (mkvmerge)...`;
      job.currentStage = job.overallStage;
      job.activeTasks = [
        {
          id: 'mux-mkvmerge',
          kind: 'mux',
          label: `MKVToolNix Stitch (${segmentCount} seg)`,
          progress: 0,
        },
      ];
      this.broadcastQueue();

      const child = spawn(mkvmergeBin, args, {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      this.registerChild(child);

      let outBuf = '';
      let errBuf = '';
      const handleOut = (chunk: Buffer) => {
        const text = stripAnsi(chunk.toString('utf8'));
        outBuf = (outBuf + text).slice(-2000);
        const matches = [...text.matchAll(/Progress:\s*(\d+)%/gi)];
        if (matches.length > 0) {
          const pct = Math.min(100, Number(matches[matches.length - 1][1]));
          job.progress = Math.max(job.progress, Math.round((95 + (pct / 100) * 2) * 10) / 10);
          if (job.activeTasks && job.activeTasks[0]) {
            job.activeTasks[0].progress = pct;
          }
          this.broadcastQueue();
        }
      };
      child.stdout.on('data', handleOut);
      child.stderr.on('data', (d: Buffer) => {
        errBuf = (errBuf + stripAnsi(d.toString('utf8'))).slice(-2000);
      });
      child.on('error', (err) => {
        this.unregisterChild(child);
        reject(err);
      });
      child.on('close', (code) => {
        this.unregisterChild(child);
        if (job.status === 'cancelled' || job.status === 'paused') {
          resolve();
          return;
        }
        // mkvmerge exits 0 on clean success, 1 on non-fatal warnings, 2 on fatal error
        const okOutput = fs.existsSync(outputMkvPath) && fs.statSync(outputMkvPath).size > 1024;
        if ((code === 0 || code === 1) && okOutput) {
          resolve();
        } else {
          reject(
            new Error(
              `mkvmerge stitch failed with code ${code}: ${(errBuf || outBuf).trim().slice(-400)}`
            )
          );
        }
      });
    });
  }

  private spawnTrackedProcess(
    job: QueueJob,
    binary: string,
    args: string[],
    durationSec: number,
    options?: {
      cwd?: string;
      env?: NodeJS.ProcessEnv;
      stageLabel?: string;
      progressRange?: [number, number];
      taskId?: string;
      taskKind?: ActiveTaskKind;
      taskLabel?: string;
      outputPathToStat?: string;
      onProgressBytes?: (bytes: number, curSec: number) => void;
    }
  ): Promise<void> {
    this.appendLog('cmd', path.basename(binary), `${binary} ${args.join(' ')}`);
    const stageLabel = options?.stageLabel || `Encoding (${path.basename(binary)})`;
    const taskId = options?.taskId || 'ffmpeg-main';
    const taskKind: ActiveTaskKind = options?.taskKind || 'video';
    const taskLabel = options?.taskLabel || stageLabel;
    job.overallStage = stageLabel;
    job.currentStage = stageLabel;
    job.activeTasks = [{ id: taskId, kind: taskKind, label: taskLabel, progress: 0 }];
    const [minPct, maxPct] = options?.progressRange ?? [0, 99];
    if (options?.progressRange && job.progress < minPct) {
      job.progress = minPct;
    }
    this.broadcastQueue();

    return new Promise((resolve, reject) => {
      const child = spawn(binary, args, {
        shell: false,
        windowsHide: true,
        cwd: options?.cwd,
        env: options?.env,
      });
      this.registerChild(child);
      let lastPct = -1;
      let lastBroadcastMs = 0;
      let errTail = '';

      const handleChunk = (chunk: Buffer) => {
        const text = stripAnsi(chunk.toString('utf8'));
        errTail = (errTail + text).slice(-2500);

        // Parse FFmpeg progress: time=HH:MM:SS.xx fps=XX speed=X.Xx size=XXXXkB
        const timeMatch = text.match(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/);
        const fpsMatch = text.match(/fps=\s*(\d+(?:\.\d+)?)/);
        const speedMatch = text.match(/speed=\s*(\d+(?:\.\d+)?x)/);
        const sizeMatch = text.match(/size=\s*(\d+(?:\.\d+)?)\s*(KiB|kB|MiB|MB|B)/i);

        if (timeMatch && durationSec > 0) {
          const curSec =
            Number(timeMatch[1]) * 3600 + Number(timeMatch[2]) * 60 + Number(timeMatch[3]);
          const frac = Math.min(1, Math.max(0, curSec / durationSec));
          const taskPct = Math.round(frac * 1000) / 10;
          const pct = Math.min(
            maxPct,
            Math.max(minPct, Math.round((minPct + frac * (maxPct - minPct)) * 10) / 10)
          );
          if (fpsMatch) job.fps = Number(fpsMatch[1]);
          if (speedMatch) job.speed = speedMatch[1];
          const spd = speedMatch ? parseFloat(speedMatch[1]) : 1;
          if (spd > 0) {
            const rem = Math.max(0, Math.round((durationSec - curSec) / spd));
            job.eta = formatEta(rem);
          }
          const detail =
            fpsMatch && Number(fpsMatch[1]) > 0
              ? `${Number(fpsMatch[1]).toFixed(1)} fps`
              : speedMatch
                ? speedMatch[1]
                : undefined;
          job.activeTasks = [{ id: taskId, kind: taskKind, label: taskLabel, progress: taskPct, detail }];
          const now = Date.now();
          if (pct !== lastPct || now - lastBroadcastMs >= 600) {
            lastPct = pct;
            lastBroadcastMs = now;
            job.progress = pct;

            if (options?.onProgressBytes && curSec > 0) {
              let bytes = 0;
              if (sizeMatch) {
                const rawVal = Number(sizeMatch[1]);
                const unit = sizeMatch[2].toLowerCase();
                if (unit === 'kib' || unit === 'kb') bytes = Math.round(rawVal * 1024);
                else if (unit === 'mib' || unit === 'mb') bytes = Math.round(rawVal * 1024 * 1024);
                else bytes = Math.round(rawVal);
              }
              if (bytes <= 0 && options.outputPathToStat) {
                try {
                  if (fs.existsSync(options.outputPathToStat)) {
                    bytes = fs.statSync(options.outputPathToStat).size;
                  }
                } catch {
                  // ignore stat errors
                }
              }
              if (bytes > 0) {
                options.onProgressBytes(bytes, curSec);
              }
            }

            this.broadcastQueue();
          }
        }
      };

      child.stderr.on('data', handleChunk);
      child.stdout.on('data', handleChunk);
      child.on('error', (err) => {
        this.unregisterChild(child);
        reject(err);
      });
      child.on('close', (code) => {
        this.unregisterChild(child);
        if (code === 0 || job.status === 'cancelled' || job.status === 'paused') resolve();
        else reject(new Error(`Process exited with code ${code}: ${errTail.slice(-900)}`));
      });
    });
  }

  private broadcastQueue(): void {
    this.saveSessionToDisk(false);
    this.broadcast('queue', {
      queue: this.queue,
      isRunning: this.isRunning,
      isPaused: this.isPaused,
      oversizedAction: this.oversizedAction,
    });
  }
}
