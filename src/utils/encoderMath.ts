import type {
  AudioTrackConfig,
  CalibrationAnalysisMode,
  CropValues,
  EncoderConfig,
  FilterConfig,
  FlipMode,
  MediaProbeInfo,
  RateControlMode,
  RotateMode,
  TargetSizeConfig,
  TritiumTargetStrategy,
  VideoCodec,
} from '../types/encoder.ts';

export const DEFAULT_TARGET_SIZE_CONFIG: TargetSizeConfig = {
  mode: 'fixed',
  value: 4,
  unit: 'GB',
  percent: 50,
  tritiumStrategy: 'global_crf',
  calibrationMode: 'fast_sample',
};

export interface TargetBitrateBudget {
  durationSec: number;
  targetBytes: number;
  audioBytes: number;
  audioBitrateKbps: number;
  subtitleBytes: number;
  overheadBytes: number;
  videoBytes: number;
  videoBitrateKbps: number;
  clampedToMin: boolean;
  exceedsAudioBudget: boolean;
  percentOfSource: number | null;
}

export function codecSupportsTargetSize(codec: VideoCodec): boolean {
  return (
    codec === 'svt_av1_tritium' ||
    codec === 'libx265' ||
    codec === 'libx264' ||
    codec === 'libvpx_vp9' ||
    codec === 'libsvtav1'
  );
}

export function getEffectiveRateControlMode(config: EncoderConfig): RateControlMode {
  if (!codecSupportsTargetSize(config.video.codec)) return 'crf';
  return config.video.rateControlMode === 'target_size' ? 'target_size' : 'crf';
}

export function getVideoPasses(config: EncoderConfig): 1 | 2 {
  const v = config.video;
  switch (v.codec) {
    case 'svt_av1_tritium':
      return v.tritium.passes === 2 ? 2 : 1;
    case 'libx265':
      return v.x265.passes === 2 ? 2 : 1;
    case 'libx264':
      return v.x264.passes === 2 ? 2 : 1;
    case 'libvpx_vp9':
      return v.vp9.passes === 2 ? 2 : 1;
    case 'libsvtav1':
      return v.libsvtav1.passes === 2 ? 2 : 1;
    default:
      return 1;
  }
}

export function getTritiumTargetStrategy(config: EncoderConfig): TritiumTargetStrategy {
  const s = config.video.targetSize?.tritiumStrategy;
  if (s === 'full_2pass_vbr' || s === 'vbr_1pass' || s === 'global_crf') {
    return s;
  }
  return 'global_crf';
}

export function getCalibrationAnalysisMode(config: EncoderConfig): CalibrationAnalysisMode {
  return config.video.targetSize?.calibrationMode === 'full_scan' ? 'full_scan' : 'fast_sample';
}

export function getTargetSizeConfig(config: EncoderConfig): TargetSizeConfig {
  const ts = config.video.targetSize;
  return {
    mode: ts?.mode === 'percent' ? 'percent' : 'fixed',
    value: typeof ts?.value === 'number' && Number.isFinite(ts.value) && ts.value > 0 ? ts.value : 4,
    unit: ts?.unit === 'MB' ? 'MB' : 'GB',
    percent:
      typeof ts?.percent === 'number' && Number.isFinite(ts.percent)
        ? Math.min(95, Math.max(5, Math.round(ts.percent)))
        : 50,
    tritiumStrategy:
      ts?.tritiumStrategy === 'full_2pass_vbr' ||
      ts?.tritiumStrategy === 'vbr_1pass' ||
      ts?.tritiumStrategy === 'global_crf'
        ? ts.tritiumStrategy
        : 'global_crf',
    calibrationMode: ts?.calibrationMode === 'full_scan' ? 'full_scan' : 'fast_sample',
  };
}

export function estimateAudioTrackBitrateKbps(
  track: AudioTrackConfig,
  probe?: MediaProbeInfo | null
): number {
  const channels =
    track.channelMode === '7.1'
      ? 8
      : track.channelMode === '5.1'
        ? 6
        : track.channelMode === '2.0'
          ? 2
          : track.channelMode === '1.0'
            ? 1
            : track.sourceChannels || 2;

  if (track.codec === 'copy') {
    const probed = probe?.audioTracks.find((a) => a.streamIndex === track.streamIndex);
    if (probed?.bitrateKbps && probed.bitrateKbps > 0) {
      return probed.bitrateKbps;
    }
    const src = (track.sourceCodec || '').toLowerCase();
    if (src.includes('truehd') || src.includes('mlp')) return 3200;
    if (src.includes('dts')) return channels >= 6 ? 1509 : 768;
    if (src.includes('flac')) return channels >= 6 ? 1800 : 850;
    if (src.startsWith('pcm')) return channels * 48 * 16;
    if (src.includes('eac3')) return channels >= 6 ? 640 : 256;
    if (src.includes('ac3')) return channels >= 6 ? 448 : 192;
    return channels >= 6 ? 384 : 192;
  }

  if (track.codec === 'flac') {
    return channels >= 6 ? 1800 : 850;
  }
  if (track.codec === 'pcm_s16le') {
    return channels * 48 * 16;
  }
  return Math.max(32, track.bitrateKbps || 128);
}

export function estimateNonVideoOverhead(
  config: EncoderConfig,
  actualPreEncodedAudioBytes?: Map<number, number>
): {
  audioBytes: number;
  audioBitrateKbps: number;
  subtitleBytes: number;
  overheadRatio: number;
} {
  const durationSec = Math.max(0, config.probe?.durationSec ?? 0);
  const enabledAudio = config.audioTracks.filter((a) => a.enabled);
  let audioBytes = 0;
  let audioBitrateKbps = 0;

  enabledAudio.forEach((track, outIdx) => {
    const actualBytes = actualPreEncodedAudioBytes?.get(outIdx);
    if (typeof actualBytes === 'number' && actualBytes > 0) {
      audioBytes += actualBytes;
      if (durationSec > 0) {
        audioBitrateKbps += Math.round((actualBytes * 8) / (durationSec * 1000));
      }
    } else {
      const kbps = estimateAudioTrackBitrateKbps(track, config.probe);
      audioBitrateKbps += kbps;
      audioBytes += Math.round((kbps * 1000 * durationSec) / 8);
    }
  });

  const enabledSubs = config.subtitleTracks.filter((s) => s.enabled);
  let subtitleBytes = 0;
  for (const sub of enabledSubs) {
    const c = (sub.codec || '').toLowerCase();
    const isBitmap = c.includes('pgs') || c.includes('dvd') || c.includes('vobsub') || c.includes('dvb');
    const subKbps = isBitmap ? 55 : 2;
    subtitleBytes += Math.round((subKbps * 1000 * durationSec) / 8);
  }

  const overheadRatio =
    config.container === 'avi' || config.container === 'mov' ? 0.012 : 0.008;

  return { audioBytes, audioBitrateKbps, subtitleBytes, overheadRatio };
}

export function computeTargetBitrateBudget(config: EncoderConfig): TargetBitrateBudget | null {
  const probe = config.probe;
  if (!probe || probe.durationSec <= 0) return null;

  const ts = getTargetSizeConfig(config);
  const targetBytes =
    ts.mode === 'percent'
      ? Math.round(Math.max(0, probe.fileSizeBytes) * (ts.percent / 100))
      : Math.round(ts.value * (ts.unit === 'GB' ? 1024 ** 3 : 1024 ** 2));

  if (targetBytes <= 0) return null;

  const { audioBytes, audioBitrateKbps, subtitleBytes, overheadRatio } =
    estimateNonVideoOverhead(config);
  const overheadBytes = Math.round(targetBytes * overheadRatio);
  const rawVideoBytes = targetBytes - overheadBytes - audioBytes - subtitleBytes;
  const rawVideoKbps = Math.floor((rawVideoBytes * 8) / (probe.durationSec * 1000));
  const exceedsAudioBudget = rawVideoBytes <= 0 || rawVideoKbps < 100;
  const videoBitrateKbps = Math.max(100, rawVideoKbps);
  const videoBytes = Math.round((videoBitrateKbps * 1000 * probe.durationSec) / 8);
  const percentOfSource =
    probe.fileSizeBytes > 0 ? Math.round((targetBytes / probe.fileSizeBytes) * 1000) / 10 : null;

  return {
    durationSec: probe.durationSec,
    targetBytes,
    audioBytes,
    audioBitrateKbps,
    subtitleBytes,
    overheadBytes,
    videoBytes,
    videoBitrateKbps,
    clampedToMin: rawVideoKbps < 100,
    exceedsAudioBudget,
    percentOfSource,
  };
}

export interface PlannedDimensions {
  rotatedWidth: number;
  rotatedHeight: number;
  croppedWidth: number;
  croppedHeight: number;
  outputWidth: number;
  outputHeight: number;
  isVertical: boolean;
}

function makeEven(n: number): number {
  const rounded = Math.max(2, Math.round(n));
  return rounded % 2 === 0 ? rounded : rounded - 1;
}

/** Maps crop edges from raw unrotated/unflipped source space into post-rotation & flip display space (matching FFmpeg: rotate -> flip -> crop). */
export function transformCropFromSource(
  crop: CropValues,
  rotate: RotateMode,
  flip: FlipMode
): CropValues {
  let { top, bottom, left, right } = crop;

  if (rotate === '90cw') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = l;
    right = t;
    bottom = r;
    left = b;
  } else if (rotate === '90ccw') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = r;
    left = t;
    bottom = l;
    right = b;
  } else if (rotate === '180') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = b;
    bottom = t;
    left = r;
    right = l;
  }

  if (flip === 'horizontal' || flip === 'both') {
    const l = left;
    left = right;
    right = l;
  }
  if (flip === 'vertical' || flip === 'both') {
    const t = top;
    top = bottom;
    bottom = t;
  }

  return { top, bottom, left, right };
}

/** Inverse of transformCropFromSource: maps post-rotation/flip display crop back into raw source coordinates. */
export function untransformCropToSource(
  crop: CropValues,
  rotate: RotateMode,
  flip: FlipMode
): CropValues {
  let { top, bottom, left, right } = crop;

  if (flip === 'horizontal' || flip === 'both') {
    const l = left;
    left = right;
    right = l;
  }
  if (flip === 'vertical' || flip === 'both') {
    const t = top;
    top = bottom;
    bottom = t;
  }

  if (rotate === '90cw') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = r;
    left = t;
    bottom = l;
    right = b;
  } else if (rotate === '90ccw') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = l;
    right = t;
    bottom = r;
    left = b;
  } else if (rotate === '180') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = b;
    bottom = t;
    left = r;
    right = l;
  }

  return { top, bottom, left, right };
}

/** Remaps an existing display-space crop when Rotate or Flip changes so crop stays locked to the exact same video pixels. */
export function remapCropForOrientationChange(
  crop: CropValues,
  prevRotate: RotateMode,
  prevFlip: FlipMode,
  nextRotate: RotateMode,
  nextFlip: FlipMode
): CropValues {
  if (prevRotate === nextRotate && prevFlip === nextFlip) return crop;
  const sourceCrop = untransformCropToSource(crop, prevRotate, prevFlip);
  return transformCropFromSource(sourceCrop, nextRotate, nextFlip);
}

/**
 * Deterministic geometry calculation matching the exact filter chain order:
 * 1. Deinterlace -> 2. Rotate & Flip -> 3. Crop (in rotated coordinates) -> 4. Resize
 */
export function computePlannedDimensions(
  sourceWidth: number,
  sourceHeight: number,
  filters: FilterConfig
): PlannedDimensions {
  if (!sourceWidth || !sourceHeight) {
    return {
      rotatedWidth: 0,
      rotatedHeight: 0,
      croppedWidth: 0,
      croppedHeight: 0,
      outputWidth: 0,
      outputHeight: 0,
      isVertical: false,
    };
  }

  const swapAxes = filters.rotate === '90cw' || filters.rotate === '90ccw';
  const rotatedWidth = swapAxes ? sourceHeight : sourceWidth;
  const rotatedHeight = swapAxes ? sourceWidth : sourceHeight;

  const maxCropX = Math.max(0, rotatedWidth - 16);
  const maxCropY = Math.max(0, rotatedHeight - 16);
  const clampedLeft = Math.min(Math.max(0, filters.crop.left), maxCropX);
  const clampedRight = Math.min(Math.max(0, filters.crop.right), maxCropX - clampedLeft);
  const clampedTop = Math.min(Math.max(0, filters.crop.top), maxCropY);
  const clampedBottom = Math.min(Math.max(0, filters.crop.bottom), maxCropY - clampedTop);

  const croppedWidth = makeEven(rotatedWidth - clampedLeft - clampedRight);
  const croppedHeight = makeEven(rotatedHeight - clampedTop - clampedBottom);
  const isVertical = croppedHeight > croppedWidth;

  let outputWidth = croppedWidth;
  let outputHeight = croppedHeight;

  const presetLongEdge: Record<string, number> = {
    '4k': 3840,
    '1440p': 2560,
    '1080p': 1920,
    '720p': 1280,
    '480p': 854,
  };

  if (filters.resizePreset === 'custom') {
    if (filters.customWidth > 0 && filters.customHeight > 0) {
      outputWidth = makeEven(filters.customWidth);
      outputHeight = makeEven(filters.customHeight);
    }
  } else if (filters.resizePreset !== 'original') {
    const targetLong = presetLongEdge[filters.resizePreset];
    if (targetLong) {
      if (isVertical) {
        // Smart 9:16 portrait orientation: targetLong applies to vertical height (e.g., 1080x1920)
        const targetShort =
          filters.resizePreset === '4k'
            ? 2160
            : filters.resizePreset === '1440p'
              ? 1440
              : filters.resizePreset === '1080p'
                ? 1080
                : filters.resizePreset === '720p'
                  ? 720
                  : 480;
        const scale = Math.min(targetShort / croppedWidth, targetLong / croppedHeight);
        outputWidth = makeEven(croppedWidth * scale);
        outputHeight = makeEven(croppedHeight * scale);
      } else {
        const scale = targetLong / croppedWidth;
        outputWidth = makeEven(targetLong);
        outputHeight = makeEven(croppedHeight * scale);
      }
    }
  }

  return {
    rotatedWidth,
    rotatedHeight,
    croppedWidth,
    croppedHeight,
    outputWidth,
    outputHeight,
    isVertical,
  };
}

export function isSdrToHdrActive(config: EncoderConfig): boolean {
  return Boolean(
    config.video.codec !== 'none' &&
      config.video.codec !== 'copy' &&
      config.probe &&
      config.probe.hasVideo !== false &&
      config.probe.hdr.format === 'SDR' &&
      config.hdr.strategy === 'sdr_to_hdr' &&
      config.hdr.sdrToHdr
  );
}

/** Escapes file paths for FFmpeg filtergraph arguments (handles Windows C:\ drive colons cleanly) */
export function escapeFfmpegFilterPath(filePath: string): string {
  return filePath
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}

export interface VideoFilterOptions {
  sdrToHdrLutPath?: string | null;
}

/** Builds exact deterministic FFmpeg -vf filter chain matching preview 1:1 */
export function buildVideoFilterChain(
  config: EncoderConfig,
  options: VideoFilterOptions = {}
): string[] {
  const vf: string[] = [];
  const { filters, probe, hdr } = config;

  // 1. Deinterlace
  if (filters.deinterlace === 'yadif_normal') vf.push('yadif=mode=0');
  else if (filters.deinterlace === 'yadif_bob') vf.push('yadif=mode=1');
  else if (filters.deinterlace === 'bwdif') vf.push('bwdif=mode=0');
  else if (filters.deinterlace === 'w3fdif') vf.push('w3fdif=filter=complex:deint=all');

  // 2. Rotate & Flip
  if (filters.rotate === '90cw') vf.push('transpose=1');
  else if (filters.rotate === '90ccw') vf.push('transpose=2');
  else if (filters.rotate === '180') vf.push('transpose=1,transpose=1');

  if (filters.flip === 'horizontal') vf.push('hflip');
  else if (filters.flip === 'vertical') vf.push('vflip');
  else if (filters.flip === 'both') vf.push('hflip,vflip');

  // 3. Crop (in post-rotation/flip coordinates, safely clamped to rotated bounds)
  const dims = probe
    ? computePlannedDimensions(probe.width, probe.height, filters)
    : null;
  const { top, bottom, left, right } = filters.crop;
  if (dims && (top > 0 || bottom > 0 || left > 0 || right > 0)) {
    const maxCropX = Math.max(0, dims.rotatedWidth - 16);
    const maxCropY = Math.max(0, dims.rotatedHeight - 16);
    const clampedLeft = Math.min(Math.max(0, left), maxCropX);
    const clampedTop = Math.min(Math.max(0, top), maxCropY);
    vf.push(`crop=${dims.croppedWidth}:${dims.croppedHeight}:${clampedLeft}:${clampedTop}`);
  }

  // 4. Resize
  if (dims && filters.resizePreset !== 'original') {
    if (dims.outputWidth !== dims.croppedWidth || dims.outputHeight !== dims.croppedHeight) {
      vf.push(`scale=${dims.outputWidth}:${dims.outputHeight}:flags=lanczos`);
    }
  }

  // 5a. HDR -> SDR Rec.709 Tone Map
  if (probe && probe.hdr.format !== 'SDR' && hdr.strategy === 'tonemap_sdr') {
    if (hdr.toneMapEngine === 'libplacebo') {
      vf.push(
        `libplacebo=tonemapping=${hdr.toneMapAlgorithm}:peak_detect=true:colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv:format=yuv420p`
      );
    } else {
      vf.push(
        `zscale=t=linear:npl=${hdr.targetPeakNits},format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=${hdr.toneMapAlgorithm}:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p`
      );
    }
  }

  // 5b. SDR -> HDR10 (PQ / HLG) 10-bit 33x33x33 Tetrahedral 3D LUT Reconstruction
  if (isSdrToHdrActive(config)) {
    const lutPath = options.sdrToHdrLutPath || './temp/job_id/sdr2hdr.cube';
    const trc = hdr.sdrToHdr.transfer === 'hlg' ? 'arib-std-b67' : 'smpte2084';
    vf.push(
      'format=rgb48le',
      `lut3d=file='${escapeFfmpegFilterPath(lutPath)}':interp=tetrahedral`,
      'scale=in_range=full:out_range=tv:out_color_matrix=bt2020',
      'format=yuv420p10le',
      `setparams=color_primaries=bt2020:color_trc=${trc}:colorspace=bt2020nc:range=tv`
    );
  }

  return vf;
}

export interface TritiumParamOptions {
  rpuPath?: string | null;
  hdr10pPath?: string | null;
  includePlaceholderPaths?: boolean;
  targetBitrateKbps?: number | null;
  pass?: 1 | 2 | null;
  statsPath?: string | null;
  crfOverride?: number | null;
  presetOverride?: number | null;
  forceCrfMode?: boolean;
}

function splitCliTokens(raw: string): string[] {
  const tokens: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    tokens.push(m[1] ?? m[2] ?? m[3]);
  }
  return tokens;
}

export function buildTritiumParamsArgs(
  config: EncoderConfig,
  options: TritiumParamOptions = {}
): string[] {
  const t = config.video.tritium;
  const lookahead = typeof t.lookahead === 'number' ? t.lookahead : -1;
  const fastDecode = typeof t.fastDecode === 'number' ? t.fastDecode : 0;
  const keyint = typeof t.keyint === 'number' ? t.keyint : -1;

  const isTargetSize = getEffectiveRateControlMode(config) === 'target_size';
  const tritiumStrategy = getTritiumTargetStrategy(config);
  const useVbrMode =
    !options.forceCrfMode &&
    options.crfOverride === undefined &&
    isTargetSize &&
    tritiumStrategy !== 'global_crf';
  const computedBudget = useVbrMode ? computeTargetBitrateBudget(config) : null;
  const resolvedTbr =
    typeof options.targetBitrateKbps === 'number' && options.targetBitrateKbps > 0
      ? Math.round(options.targetBitrateKbps)
      : computedBudget?.videoBitrateKbps ?? null;

  const activePreset =
    typeof options.presetOverride === 'number' && Number.isFinite(options.presetOverride)
      ? Math.min(13, Math.max(0, Math.round(options.presetOverride)))
      : t.preset;

  const args: string[] = ['--preset', String(activePreset)];

  if (useVbrMode && resolvedTbr && resolvedTbr > 0) {
    args.push('--rc', '1', '--tbr', String(resolvedTbr));
    const extraLower = (t.extraParams || '').toLowerCase();
    if (!extraLower.includes('--overshoot-pct')) {
      args.push('--overshoot-pct', '100');
    }
    if (!extraLower.includes('--undershoot-pct')) {
      args.push('--undershoot-pct', '50');
    }
    if (options.pass === 1 || options.pass === 2) {
      args.push('--pass', String(options.pass));
      if (options.statsPath) {
        args.push('--stats', options.statsPath);
      }
    }
  } else {
    const activeCrf =
      typeof options.crfOverride === 'number' && Number.isFinite(options.crfOverride)
        ? Math.min(63, Math.max(1, Math.round(options.crfOverride)))
        : t.crf;
    args.push('--crf', String(activeCrf));
  }

  args.push('--tune', String(t.tune));

  if (lookahead >= 0) {
    args.push('--lookahead', String(lookahead));
  }
  if (fastDecode > 0) {
    args.push('--fast-decode', String(fastDecode));
  }
  if (keyint > 0) {
    args.push('--keyint', String(keyint));
  }

  args.push('--enable-variance-boost', t.enableVarianceBoost ? '1' : '0');
  if (t.enableVarianceBoost) {
    args.push(
      '--variance-boost-strength',
      String(t.varianceBoostStrength),
      '--variance-octile',
      String(t.varianceOctile),
      '--variance-boost-curve',
      String(t.varianceBoostCurve)
    );
  }

  args.push('--film-grain', String(t.filmGrain));
  if (t.filmGrain > 0) {
    args.push('--adaptive-film-grain', t.adaptiveFilmGrain ? '1' : '0');
  }

  if (t.sharpness !== 0) {
    args.push('--sharpness', String(t.sharpness));
  }
  if (t.sharpTx) {
    args.push('--sharp-tx', '1');
  }
  if (Math.abs(t.acBias - 1.0) > 0.001) {
    args.push('--ac-bias', t.acBias.toFixed(1));
  }

  args.push('--enable-qm', t.enableQm ? '1' : '0');
  if (t.enableQm) {
    args.push('--qm-min', String(t.qmMin));
  }

  if (config.probe && config.probe.hdr.format !== 'SDR' && config.hdr.strategy === 'keep') {
    const trcCode = config.probe.hdr.colorTransfer === 'arib-std-b67' ? '18' : '16';
    args.push(
      '--color-primaries',
      '9',
      '--transfer-characteristics',
      trcCode,
      '--matrix-coefficients',
      '9',
      '--color-range',
      '0'
    );
    if (config.probe.hdr.hasDolbyVision && config.hdr.preserveDolbyVisionRpu) {
      const rpu = options.rpuPath ?? (options.includePlaceholderPaths ? './temp/job_id/rpu.bin' : null);
      if (rpu) {
        args.push('--dolby-vision-rpu', rpu);
      }
    }
    if (config.probe.hdr.hasHdr10Plus && config.hdr.preserveHdr10PlusJson) {
      const hdr10p =
        options.hdr10pPath ?? (options.includePlaceholderPaths ? './temp/job_id/hdr10plus.json' : null);
      if (hdr10p) {
        args.push('--hdr10plus-json', hdr10p);
      }
    }
  } else if (isSdrToHdrActive(config)) {
    const s2h = config.hdr.sdrToHdr;
    const isHlg = s2h.transfer === 'hlg';
    args.push(
      '--color-primaries',
      '9',
      '--transfer-characteristics',
      isHlg ? '18' : '16',
      '--matrix-coefficients',
      '9',
      '--color-range',
      '0'
    );
    if (!isHlg) {
      const peakNits = Math.max(300, Math.round(s2h.peakNits || 1000));
      const maxFall = Math.max(100, Math.round(s2h.maxFallNits || 400));
      args.push(
        '--mastering-display',
        `G(0.265,0.690)B(0.150,0.060)R(0.680,0.320)WP(0.3127,0.3290)L(${peakNits}.0,0.0001)`,
        '--content-light',
        `${peakNits},${maxFall}`
      );
    }
  }

  if (t.extraParams.trim()) {
    args.push(...splitCliTokens(t.extraParams.trim()));
  }

  return args;
}

export function buildTritiumParamsString(
  config: EncoderConfig,
  options: TritiumParamOptions = { includePlaceholderPaths: true }
): string {
  return buildTritiumParamsArgs(config, options).join(' ');
}

export function buildCliPreview(config: EncoderConfig): string {
  const input = config.inputPath || 'input.mkv';
  const output = config.outputPath || 'output_MNC001.mkv';
  const vfChain = buildVideoFilterChain(config);
  const vfPart = vfChain.length > 0 ? ` -vf "${vfChain.join(',')}"` : '';

  const enabledAudio = config.audioTracks.filter((a) => a.enabled);
  const audioArgs = enabledAudio
    .map((a, outIdx) => {
      const disp = outIdx === 0 ? 'default' : '0';
      if (a.codec === 'copy') {
        return `-map 0:${a.streamIndex} -c:a:${outIdx} copy -metadata:s:a:${outIdx} language=${a.language} -disposition:a:${outIdx} ${disp}`;
      }
      const chFlag =
        a.channelMode === '7.1'
          ? ' -ac 8'
          : a.channelMode === '5.1'
            ? ' -ac 6'
            : a.channelMode === '2.0'
              ? ' -ac 2'
              : a.channelMode === '1.0'
                ? ' -ac 1'
                : '';
      const isMultichannelOpus =
        a.channelMode === '5.1' ||
        a.channelMode === '7.1' ||
        (a.channelMode === 'auto' && a.sourceChannels >= 3);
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
      const opusExtra =
        a.codec === 'libopus'
          ? ` -filter:a:${outIdx} "${opusLayoutFilter}" -b:a:${outIdx} ${a.bitrateKbps}k -vbr on -compression_level 10${isMultichannelOpus ? ' -mapping_family 1' : ''}`
          : a.codec === 'flac'
            ? ' -compression_level 8'
            : a.codec === 'pcm_s16le'
              ? ''
              : ` -b:a:${outIdx} ${a.bitrateKbps}k`;
      return `-map 0:${a.streamIndex} -c:a:${outIdx} ${a.codec}${chFlag}${opusExtra} -metadata:s:a:${outIdx} language=${a.language} -disposition:a:${outIdx} ${disp}`;
    })
    .join(' ');

  const enabledSubs = config.subtitleTracks.filter((s) => s.enabled);
  const subArgs = enabledSubs
    .map((s, outIdx) => {
      const disp = outIdx === 0 ? (s.forced ? 'default+forced' : 'default') : s.forced ? 'forced' : '0';
      return `-map 0:${s.streamIndex} -c:s:${outIdx} copy -metadata:s:s:${outIdx} language=${s.language} -disposition:s:${outIdx} ${disp}`;
    })
    .join(' ');

  const chapterFlag = config.copyChapters ? '-map_chapters 0' : '-map_chapters -1';
  const sdr2hdr = isSdrToHdrActive(config);
  const hdrTagPart = sdr2hdr
    ? ` -color_primaries bt2020 -color_trc ${config.hdr.sdrToHdr.transfer === 'hlg' ? 'arib-std-b67' : 'smpte2084'} -colorspace bt2020nc -color_range tv`
    : '';

  if (config.video.codec === 'none') {
    const metaFlag = '-map_metadata 0';
    const chapPart = config.container === 'mka' ? ` ${chapterFlag}` : '';
    return `./tools/ffmpeg -i "${input}" -vn -sn -dn ${audioArgs} ${metaFlag}${chapPart} "${output}"`;
  }

  const isTargetSize = getEffectiveRateControlMode(config) === 'target_size';
  const targetBudget = isTargetSize ? computeTargetBitrateBudget(config) : null;
  const targetKbps = targetBudget?.videoBitrateKbps ?? null;

  const tritiumStrategy = getTritiumTargetStrategy(config);
  const calMode = getCalibrationAnalysisMode(config);
  const forceFullFile2Pass =
    config.video.codec === 'svt_av1_tritium' &&
    isTargetSize &&
    tritiumStrategy === 'full_2pass_vbr';

  if (
    config.video.codec === 'svt_av1_tritium' &&
    config.video.segmentation?.enabled &&
    !forceFullFile2Pass
  ) {
    const seg = config.video.segmentation;
    const perChunkRpu =
      config.probe?.hdr.hasDolbyVision && config.hdr.strategy === 'keep' && config.hdr.preserveDolbyVisionRpu
        ? './temp/job_id/chunks/chunk_XXXX_rpu.bin'
        : null;
    const perChunkHdr10p =
      config.probe?.hdr.hasHdr10Plus && config.hdr.strategy === 'keep' && config.hdr.preserveHdr10PlusJson
        ? './temp/job_id/chunks/chunk_XXXX_hdr10p.json'
        : null;
    const isGlobalCrf = isTargetSize && tritiumStrategy === 'global_crf';
    const svtParams = buildTritiumParamsString(config, {
      rpuPath: perChunkRpu,
      hdr10pPath: perChunkHdr10p,
      includePlaceholderPaths: false,
      targetBitrateKbps: isGlobalCrf ? null : targetKbps,
      forceCrfMode: isGlobalCrf,
    }).replace(
      isGlobalCrf ? `--crf ${config.video.tritium.crf}` : '\0',
      isGlobalCrf ? '--crf <calibrated>' : '\0'
    );
    const dynTag = [
      isGlobalCrf
        ? `Global CRF (${calMode === 'full_scan' ? 'Full Scan' : 'Fast Sample'}${targetKbps ? ` → ~${targetKbps}k` : ''})`
        : isTargetSize && targetKbps
          ? `1-Pass VBR ${targetKbps}k`
          : null,
      perChunkRpu ? 'DV RPU slice' : null,
      perChunkHdr10p ? 'HDR10+ slice' : null,
      sdr2hdr
        ? `SDR→${config.hdr.sdrToHdr.transfer === 'hlg' ? 'HLG' : `HDR10 ${config.hdr.sdrToHdr.peakNits}nits`} 3D LUT`
        : null,
    ]
      .filter(Boolean)
      .join(' + ');
    const header = `[Native Segments · ${seg.workers}w · ~${seg.chunkDurationSec}s${dynTag ? ` · ${dynTag}` : ''}]`;
    return `${header} ./tools/ffmpeg -ss <chunk_seek> -copyts -i "${input}"${vfPart} -frames:v <N> -pix_fmt yuv420p10le -f yuv4mpegpipe - | ./tools/SvtAv1EncApp -i stdin ${svtParams} -b ./temp/job_id/chunks/chunk_XXXX.ivf && ./tools/ffmpeg -y -f concat -safe 0 -i ./temp/job_id/chunks.txt -i "${input}" -map 0:v:0 -c:v copy${hdrTagPart} ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'svt_av1_tritium') {
    const is2Pass = isTargetSize && tritiumStrategy === 'full_2pass_vbr' && targetKbps !== null;
    const isGlobalCrf = isTargetSize && tritiumStrategy === 'global_crf';
    if (is2Pass) {
      const p1 = buildTritiumParamsString(config, {
        includePlaceholderPaths: true,
        targetBitrateKbps: targetKbps,
        pass: 1,
        statsPath: './temp/job_id/svt_2pass.stat',
      });
      const p2 = buildTritiumParamsString(config, {
        includePlaceholderPaths: true,
        targetBitrateKbps: targetKbps,
        pass: 2,
        statsPath: './temp/job_id/svt_2pass.stat',
      });
      return `[Full-File 2-Pass VBR · No Chunks] ./tools/ffmpeg -i "${input}"${vfPart} -pix_fmt yuv420p10le -f yuv4mpegpipe - | ./tools/SvtAv1EncApp -i stdin ${p1} -b <NUL> && ./tools/ffmpeg -i "${input}"${vfPart} -pix_fmt yuv420p10le -f yuv4mpegpipe - | ./tools/SvtAv1EncApp -i stdin ${p2} -b ./temp/job_id/video.ivf && ./tools/ffmpeg -y -i ./temp/job_id/video.ivf -i "${input}" -map 0:v:0 -c:v copy${hdrTagPart} ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
    }
    const singleParams = buildTritiumParamsString(config, {
      includePlaceholderPaths: true,
      targetBitrateKbps: isGlobalCrf ? null : targetKbps,
      forceCrfMode: isGlobalCrf,
    }).replace(
      isGlobalCrf ? `--crf ${config.video.tritium.crf}` : '\0',
      isGlobalCrf ? '--crf <calibrated>' : '\0'
    );
    const prefix = isGlobalCrf
      ? `[Global CRF Calibration · ${calMode === 'full_scan' ? 'Full Scan' : 'Fast Sample'}] `
      : '';
    return `${prefix}./tools/ffmpeg -i "${input}"${vfPart} -pix_fmt yuv420p10le -f yuv4mpegpipe - | ./tools/SvtAv1EncApp -i stdin ${singleParams} -b ./temp/job_id/video.ivf && ./tools/ffmpeg -y -i ./temp/job_id/video.ivf -i "${input}" -map 0:v:0 -c:v copy${hdrTagPart} ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'copy') {
    return `./tools/ffmpeg -i "${input}" -map 0:v:0 -c:v copy ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'libx265') {
    const c = config.video.x265;
    const pix = sdr2hdr || c.bitDepth === 10 ? 'yuv420p10le' : 'yuv420p';
    const rcFlag = isTargetSize && targetKbps ? `-b:v ${targetKbps}k` : `-crf ${c.crf}`;
    const passTag = isTargetSize && c.passes === 2 && targetKbps ? '[2-Pass VBR] ' : '';
    return `${passTag}./tools/ffmpeg -i "${input}"${vfPart} -map 0:v:0 -c:v libx265 -pix_fmt ${pix} -preset ${c.preset} ${rcFlag}${hdrTagPart} -x265-params "${c.extraParams}" ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'libx264') {
    const c = config.video.x264;
    const rcFlag = isTargetSize && targetKbps ? `-b:v ${targetKbps}k` : `-crf ${c.crf}`;
    const passTag = isTargetSize && c.passes === 2 && targetKbps ? '[2-Pass VBR] ' : '';
    return `${passTag}./tools/ffmpeg -i "${input}"${vfPart} -map 0:v:0 -c:v libx264 -pix_fmt yuv420p -profile:v ${c.profile} -preset ${c.preset} ${rcFlag} -tune ${c.tune}${hdrTagPart} -x264-params "${c.extraParams}" ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'libvpx_vp9') {
    const c = config.video.vp9;
    const pix = sdr2hdr || c.bitDepth === 10 ? 'yuv420p10le' : 'yuv420p';
    const rcFlag = isTargetSize && targetKbps ? `-b:v ${targetKbps}k` : `-b:v 0 -crf ${c.crf}`;
    const passTag = isTargetSize && c.passes === 2 && targetKbps ? '[2-Pass VBR] ' : '';
    return `${passTag}./tools/ffmpeg -i "${input}"${vfPart} -map 0:v:0 -c:v libvpx-vp9 -pix_fmt ${pix} ${rcFlag} -cpu-used ${c.preset} -row-mt 1 -tile-columns 2 -auto-alt-ref 1 -lag-in-frames 25 -aq-mode 2${hdrTagPart} ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'libsvtav1') {
    const c = config.video.libsvtav1;
    const pix = sdr2hdr || c.bitDepth === 10 ? 'yuv420p10le' : 'yuv420p';
    const rcFlag = isTargetSize && targetKbps ? `-b:v ${targetKbps}k` : `-crf ${c.crf}`;
    const passTag = isTargetSize && c.passes === 2 && targetKbps ? '[2-Pass VBR] ' : '';
    return `${passTag}./tools/ffmpeg -i "${input}"${vfPart} -map 0:v:0 -c:v libsvtav1 -pix_fmt ${pix} -preset ${c.preset} ${rcFlag}${hdrTagPart} -svtav1-params "${c.extraParams}" ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  // prores_ks
  const p = config.video.prores;
  return `./tools/ffmpeg -i "${input}"${vfPart} -map 0:v:0 -c:v prores_ks -profile:v ${p.preset} -pix_fmt yuv422p10le -vendor apl0${hdrTagPart} ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(val >= 10 ? 1 : 2)} ${units[idx]}`;
}

export function isCropZero(crop: CropValues): boolean {
  return crop.top === 0 && crop.bottom === 0 && crop.left === 0 && crop.right === 0;
}
