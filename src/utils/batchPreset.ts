import {
  buildAutoOutputPath,
  COMMUNITY_CODEC_DEFAULTS,
  DEFAULT_SDR_TO_HDR_CONFIG,
  getRecommendedAudioBitrate,
  getRecommendedAudioContainer,
  isAudioOnlyContainer,
  TRITIUM_TEMPLATES,
} from '../data/presets.ts';
import type {
  AudioCodec,
  BatchPresetAudioPolicy,
  BatchPresetFile,
  BatchPresetSubtitlePolicy,
  ChannelLayoutMode,
  ContainerFormat,
  DeinterlaceMode,
  EncoderConfig,
  FlipMode,
  HdrStrategy,
  ResizePreset,
  RotateMode,
  VideoCodec,
} from '../types/encoder.ts';

export const BATCH_PRESET_FORMAT = 'muted-noise-batch-preset' as const;
export const BATCH_PRESET_SCHEMA_VERSION = 1 as const;
export const BATCH_PRESET_APP_VERSION = 'v2026-12.3';
const SAVED_PRESETS_STORAGE_KEY = 'mn_batch_presets_v1';
const MAX_SAVED_PRESETS = 30;

const VALID_CONTAINERS = new Set<ContainerFormat>([
  'mkv', 'mp4', 'mov', 'avi', 'opus', 'm4a', 'mp3', 'flac', 'wav', 'ogg', 'mka',
]);
const VALID_VIDEO_CODECS = new Set<VideoCodec>([
  'svt_av1_tritium', 'libx265', 'libx264', 'libvpx_vp9', 'libsvtav1', 'prores_ks', 'copy', 'none',
]);
const VALID_AUDIO_CODECS = new Set<AudioCodec>([
  'libopus', 'copy', 'aac', 'libmp3lame', 'flac', 'pcm_s16le',
]);
const VALID_CHANNEL_MODES = new Set<ChannelLayoutMode>(['auto', '7.1', '5.1', '2.0', '1.0']);
const VALID_HDR_STRATEGIES = new Set<HdrStrategy>(['keep', 'tonemap_sdr', 'sdr_to_hdr']);
const VALID_DEINTERLACE = new Set<DeinterlaceMode>([
  'none', 'yadif_normal', 'yadif_bob', 'bwdif', 'w3fdif',
]);
const VALID_FLIP = new Set<FlipMode>(['none', 'horizontal', 'vertical', 'both']);
const VALID_ROTATE = new Set<RotateMode>(['none', '90cw', '90ccw', '180']);
const VALID_RESIZE = new Set<ResizePreset>([
  'original', '4k', '1440p', '1080p', '720p', '480p', 'custom',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.max(min, Math.min(max, num));
}

export function suggestPresetName(config: EncoderConfig): string {
  const v = config.video;
  const parts: string[] = [];
  if (v.codec === 'none') {
    parts.push('AudioOnly');
    const firstAudio = config.audioTracks.find((a) => a.enabled);
    if (firstAudio) {
      parts.push(
        firstAudio.codec === 'libopus'
          ? 'Opus'
          : firstAudio.codec === 'libmp3lame'
            ? 'MP3'
            : firstAudio.codec === 'pcm_s16le'
              ? 'WAV'
              : firstAudio.codec.toUpperCase()
      );
    }
  } else if (v.codec === 'svt_av1_tritium') {
    parts.push(`SVT-AV1_P${v.tritium.preset}_CRF${v.tritium.crf}`);
  } else if (v.codec === 'libx265') {
    parts.push(`H265_${v.x265.preset}_CRF${v.x265.crf}`);
  } else if (v.codec === 'libx264') {
    parts.push(`H264_${v.x264.preset}_CRF${v.x264.crf}`);
  } else if (v.codec === 'libvpx_vp9') {
    parts.push(`VP9_CRF${v.vp9.crf}`);
  } else if (v.codec === 'libsvtav1') {
    parts.push(`AV1_P${v.libsvtav1.preset}_CRF${v.libsvtav1.crf}`);
  } else if (v.codec === 'prores_ks') {
    parts.push('ProRes_HQ');
  } else {
    parts.push('Copy');
  }

  if (v.codec !== 'none') {
    if (config.hdr.strategy === 'sdr_to_hdr') {
      parts.push(config.hdr.sdrToHdr.transfer === 'hlg' ? 'HLG' : `HDR10_${config.hdr.sdrToHdr.peakNits}nits`);
    } else if (config.hdr.strategy === 'tonemap_sdr') {
      parts.push('SDR_ToneMap');
    }
    if (config.filters.resizePreset !== 'original') {
      parts.push(
        config.filters.resizePreset === 'custom'
          ? `${config.filters.customWidth}x${config.filters.customHeight}`
          : config.filters.resizePreset
      );
    }
  }

  parts.push(config.container.toUpperCase());
  return parts.join('_');
}

export function summarizeBatchPreset(preset: BatchPresetFile): string {
  const s = preset.settings;
  const parts: string[] = [];
  if (s.video.codec === 'none') {
    parts.push('Audio Only');
  } else if (s.video.codec === 'svt_av1_tritium') {
    parts.push(
      `SVT-AV1 P${s.video.tritium.preset} CRF ${s.video.tritium.crf}${s.video.segmentation.enabled ? ` (${s.video.segmentation.workers}w)` : ''}`
    );
  } else if (s.video.codec === 'libx265') {
    parts.push(`H.265 ${s.video.x265.preset} CRF ${s.video.x265.crf}`);
  } else if (s.video.codec === 'libx264') {
    parts.push(`H.264 ${s.video.x264.preset} CRF ${s.video.x264.crf}`);
  } else if (s.video.codec === 'libvpx_vp9') {
    parts.push(`VP9 CRF ${s.video.vp9.crf}`);
  } else if (s.video.codec === 'libsvtav1') {
    parts.push(`SVT-AV1 FFmpeg P${s.video.libsvtav1.preset} CRF ${s.video.libsvtav1.crf}`);
  } else if (s.video.codec === 'prores_ks') {
    parts.push('ProRes HQ');
  } else {
    parts.push('Video Copy');
  }

  const audioCodecName =
    s.audioPolicy.defaultCodec === 'libopus'
      ? 'Opus'
      : s.audioPolicy.defaultCodec === 'libmp3lame'
        ? 'MP3'
        : s.audioPolicy.defaultCodec === 'pcm_s16le'
          ? 'WAV'
          : s.audioPolicy.defaultCodec.toUpperCase();
  parts.push(audioCodecName);

  if (s.video.codec !== 'none') {
    if (s.hdr.strategy === 'sdr_to_hdr') {
      parts.push(s.hdr.sdrToHdr.transfer === 'hlg' ? 'SDR→HLG' : `SDR→HDR10 ${s.hdr.sdrToHdr.peakNits}n`);
    } else if (s.hdr.strategy === 'tonemap_sdr') {
      parts.push('HDR→SDR');
    }
    if (s.filters.resizePreset !== 'original') {
      parts.push(
        s.filters.resizePreset === 'custom'
          ? `${s.filters.customWidth}×${s.filters.customHeight}`
          : s.filters.resizePreset
      );
    }
  }

  parts.push(s.container.toUpperCase());
  return parts.join(' · ');
}

function buildAudioPolicyFromConfig(config: EncoderConfig): BatchPresetAudioPolicy {
  const tracks = config.audioTracks;
  const enabledTracks = tracks.filter((tr) => tr.enabled);
  const primary = enabledTracks[0] ?? tracks[0];

  const defaultCodec: AudioCodec = primary?.codec ?? 'libopus';
  const defaultChannelMode: ChannelLayoutMode = primary?.channelMode ?? 'auto';
  const recommendedForPrimary = primary
    ? getRecommendedAudioBitrate(primary.codec, primary.sourceChannels, primary.channelMode)
    : 0;
  // Store 0 (auto per-channel recommendation) when user kept the standard recommended bitrate
  const defaultBitrateKbps =
    primary && primary.bitrateKbps !== recommendedForPrimary ? primary.bitrateKbps : 0;

  return {
    defaultCodec,
    defaultChannelMode,
    defaultBitrateKbps,
    keepOnlyFirstTrack: tracks.length > 1 && enabledTracks.length === 1 && tracks[0].enabled,
    trackRules: tracks.map((tr) => ({
      enabled: tr.enabled,
      codec: tr.codec,
      channelMode: tr.channelMode,
      bitrateKbps: tr.bitrateKbps,
    })),
  };
}

function buildSubtitlePolicyFromConfig(config: EncoderConfig): BatchPresetSubtitlePolicy {
  const internalSubs = config.subtitleTracks.filter((s) => s.streamIndex >= 0);
  if (internalSubs.length === 0) {
    return { mode: 'all', languages: [] };
  }
  const enabled = internalSubs.filter((s) => s.enabled);
  if (enabled.length === 0) {
    return { mode: 'none', languages: [] };
  }
  if (enabled.length === internalSubs.length) {
    return { mode: 'all', languages: [] };
  }
  const allEnabledAreForced = enabled.every((s) => s.forced);
  const anyDisabledForced = internalSubs.some((s) => !s.enabled && s.forced);
  if (allEnabledAreForced && !anyDisabledForced) {
    return { mode: 'forced_only', languages: [] };
  }
  const langs = Array.from(
    new Set(enabled.map((s) => s.language.toLowerCase()).filter((l) => l && l !== 'und'))
  );
  if (langs.length > 0) {
    return { mode: 'languages', languages: langs };
  }
  return { mode: 'all', languages: [] };
}

export function createBatchPresetFromConfig(
  config: EncoderConfig,
  name: string,
  description?: string
): BatchPresetFile {
  const cleanName = name.trim() || suggestPresetName(config);
  const cleanDesc = description?.trim() || undefined;
  return {
    format: BATCH_PRESET_FORMAT,
    schemaVersion: BATCH_PRESET_SCHEMA_VERSION,
    appVersion: BATCH_PRESET_APP_VERSION,
    id: `preset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: cleanName,
    ...(cleanDesc ? { description: cleanDesc } : {}),
    exportedAt: new Date().toISOString(),
    settings: {
      container: config.container,
      video: {
        codec: config.video.codec,
        tritium: { ...config.video.tritium },
        segmentation: { ...config.video.segmentation },
        x265: { ...config.video.x265 },
        x264: { ...config.video.x264 },
        vp9: { ...config.video.vp9 },
        libsvtav1: { ...config.video.libsvtav1 },
        prores: { ...config.video.prores },
        rateControlMode: config.video.rateControlMode === 'target_size' ? 'target_size' : 'crf',
        targetSize: config.video.targetSize
          ? { ...config.video.targetSize }
          : { mode: 'fixed', value: 4, unit: 'GB', percent: 50 },
      },
      hdr: {
        ...config.hdr,
        sdrToHdr: { ...DEFAULT_SDR_TO_HDR_CONFIG, ...config.hdr.sdrToHdr },
      },
      filters: {
        deinterlace: config.filters.deinterlace,
        flip: config.filters.flip,
        rotate: config.filters.rotate,
        crop: { ...config.filters.crop },
        resizePreset: config.filters.resizePreset,
        customWidth: config.filters.customWidth,
        customHeight: config.filters.customHeight,
        maintainAspect: config.filters.maintainAspect,
      },
      copyChapters: config.copyChapters,
      audioPolicy: buildAudioPolicyFromConfig(config),
      subtitlePolicy: buildSubtitlePolicyFromConfig(config),
    },
  };
}

export function serializeBatchPreset(preset: BatchPresetFile): string {
  return `${JSON.stringify(preset, null, 2)}\n`;
}

export function sanitizePresetFilename(name: string): string {
  const slug = name
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 80);
  return `${slug || 'encoder_preset'}.json`;
}

export function downloadBatchPresetJson(preset: BatchPresetFile): string {
  const fileName = sanitizePresetFilename(preset.name);
  const jsonText = serializeBatchPreset(preset);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}

export function parseBatchPresetJson(
  rawText: string,
  fallbackName = 'Imported Preset'
): { ok: true; preset: BatchPresetFile } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Preset file must contain a JSON object.' };
  }

  // Support both wrapped BatchPresetFile (`settings`) and raw EncoderConfig-like JSON
  const isWrapped = parsed.format === BATCH_PRESET_FORMAT || isRecord(parsed.settings);
  const src = isWrapped && isRecord(parsed.settings) ? parsed.settings : parsed;

  if (!isRecord(src.video) && !isRecord(src.hdr) && typeof src.container !== 'string') {
    return {
      ok: false,
      error: 'Unrecognized preset file. Expected Muted Noise batch preset settings.',
    };
  }

  const rawVideo = isRecord(src.video) ? src.video : {};
  const videoCodec: VideoCodec =
    typeof rawVideo.codec === 'string' && VALID_VIDEO_CODECS.has(rawVideo.codec as VideoCodec)
      ? (rawVideo.codec as VideoCodec)
      : 'svt_av1_tritium';

  const rawContainer = typeof src.container === 'string' ? src.container : 'mkv';
  let container: ContainerFormat = VALID_CONTAINERS.has(rawContainer as ContainerFormat)
    ? (rawContainer as ContainerFormat)
    : videoCodec === 'none'
      ? 'opus'
      : 'mkv';

  if (videoCodec === 'none' && !isAudioOnlyContainer(container)) {
    container = 'opus';
  } else if (videoCodec !== 'none' && isAudioOnlyContainer(container)) {
    container = 'mkv';
  }

  const rawTritium = isRecord(rawVideo.tritium) ? rawVideo.tritium : {};
  const rawSeg = isRecord(rawVideo.segmentation) ? rawVideo.segmentation : {};
  const rawHdr = isRecord(src.hdr) ? src.hdr : {};
  const rawSdrToHdr = isRecord(rawHdr.sdrToHdr) ? rawHdr.sdrToHdr : {};
  const rawFilters = isRecord(src.filters) ? src.filters : {};
  const rawCrop = isRecord(rawFilters.crop) ? rawFilters.crop : {};
  const rawAudioPolicy = isRecord(src.audioPolicy) ? src.audioPolicy : {};
  const rawSubPolicy = isRecord(src.subtitlePolicy) ? src.subtitlePolicy : {};

  const parseCodecBlock = (
    rawBlock: unknown,
    defaults: typeof COMMUNITY_CODEC_DEFAULTS.libx265
  ) => {
    const b = isRecord(rawBlock) ? rawBlock : {};
    return {
      ...defaults,
      preset: typeof b.preset === 'string' ? b.preset : defaults.preset,
      crf: clampNumber(b.crf, 0, 63, defaults.crf),
      passes: (b.passes === 2 ? 2 : 1) as 1 | 2,
      bitDepth: (b.bitDepth === 8 ? 8 : 10) as 8 | 10,
      tune: typeof b.tune === 'string' ? b.tune : defaults.tune,
      profile: typeof b.profile === 'string' ? b.profile : defaults.profile,
      extraParams: typeof b.extraParams === 'string' ? b.extraParams : defaults.extraParams,
      communityOptimalSummary: defaults.communityOptimalSummary,
    };
  };

  const defaultAudioCodec: AudioCodec =
    typeof rawAudioPolicy.defaultCodec === 'string' &&
    VALID_AUDIO_CODECS.has(rawAudioPolicy.defaultCodec as AudioCodec)
      ? (rawAudioPolicy.defaultCodec as AudioCodec)
      : 'libopus';

  const defaultChannelMode: ChannelLayoutMode =
    typeof rawAudioPolicy.defaultChannelMode === 'string' &&
    VALID_CHANNEL_MODES.has(rawAudioPolicy.defaultChannelMode as ChannelLayoutMode)
      ? (rawAudioPolicy.defaultChannelMode as ChannelLayoutMode)
      : 'auto';

  const rawTrackRules = Array.isArray(rawAudioPolicy.trackRules) ? rawAudioPolicy.trackRules : [];
  const trackRules = rawTrackRules.filter(isRecord).map((r) => ({
    enabled: typeof r.enabled === 'boolean' ? r.enabled : true,
    codec:
      typeof r.codec === 'string' && VALID_AUDIO_CODECS.has(r.codec as AudioCodec)
        ? (r.codec as AudioCodec)
        : defaultAudioCodec,
    channelMode:
      typeof r.channelMode === 'string' && VALID_CHANNEL_MODES.has(r.channelMode as ChannelLayoutMode)
        ? (r.channelMode as ChannelLayoutMode)
        : defaultChannelMode,
    bitrateKbps: clampNumber(r.bitrateKbps, 0, 1536, 0),
  }));

  const subModeRaw = rawSubPolicy.mode;
  const subMode: BatchPresetSubtitlePolicy['mode'] =
    subModeRaw === 'none' || subModeRaw === 'forced_only' || subModeRaw === 'languages'
      ? subModeRaw
      : 'all';
  const subLanguages = Array.isArray(rawSubPolicy.languages)
    ? rawSubPolicy.languages.filter((l): l is string => typeof l === 'string' && l.trim().length > 0)
    : [];

  const presetName =
    typeof parsed.name === 'string' && parsed.name.trim()
      ? parsed.name.trim().slice(0, 100)
      : fallbackName.replace(/\.json$/i, '');

  const presetDescription =
    typeof parsed.description === 'string' && parsed.description.trim()
      ? parsed.description.trim().slice(0, 240)
      : undefined;

  const preset: BatchPresetFile = {
    format: BATCH_PRESET_FORMAT,
    schemaVersion: BATCH_PRESET_SCHEMA_VERSION,
    appVersion:
      typeof parsed.appVersion === 'string' ? parsed.appVersion : BATCH_PRESET_APP_VERSION,
    id:
      typeof parsed.id === 'string' && parsed.id.trim()
        ? parsed.id.trim()
        : `preset_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: presetName,
    ...(presetDescription ? { description: presetDescription } : {}),
    exportedAt:
      typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    settings: {
      container,
      video: {
        codec: videoCodec,
        rateControlMode: rawVideo.rateControlMode === 'target_size' ? 'target_size' : 'crf',
        targetSize: (() => {
          const ts = isRecord(rawVideo.targetSize) ? rawVideo.targetSize : {};
          return {
            mode: (ts.mode === 'percent' ? 'percent' : 'fixed') as 'fixed' | 'percent',
            value: clampNumber(ts.value, 1, 100000, 4),
            unit: (ts.unit === 'MB' ? 'MB' : 'GB') as 'MB' | 'GB',
            percent: clampNumber(ts.percent, 5, 95, 50),
          };
        })(),
        tritium: {
          ...TRITIUM_TEMPLATES.good_quality,
          template:
            typeof rawTritium.template === 'string'
              ? (rawTritium.template as EncoderConfig['video']['tritium']['template'])
              : 'good_quality',
          preset: clampNumber(rawTritium.preset, 0, 13, 4),
          crf: clampNumber(rawTritium.crf, 1, 63, 30),
          passes: rawTritium.passes === 2 ? 2 : 1,
          tune: clampNumber(rawTritium.tune, 0, 6, 0),
          lookahead: clampNumber(rawTritium.lookahead, -1, 120, -1),
          fastDecode: clampNumber(rawTritium.fastDecode, 0, 3, 0),
          keyint: clampNumber(rawTritium.keyint, -1, 1000, -1),
          enableVarianceBoost:
            typeof rawTritium.enableVarianceBoost === 'boolean'
              ? rawTritium.enableVarianceBoost
              : true,
          varianceBoostStrength: clampNumber(rawTritium.varianceBoostStrength, 1, 4, 2),
          varianceOctile: clampNumber(rawTritium.varianceOctile, 1, 8, 5),
          varianceBoostCurve: clampNumber(rawTritium.varianceBoostCurve, 0, 3, 0),
          filmGrain: clampNumber(rawTritium.filmGrain, 0, 50, 4),
          adaptiveFilmGrain:
            typeof rawTritium.adaptiveFilmGrain === 'boolean'
              ? rawTritium.adaptiveFilmGrain
              : true,
          sharpness: clampNumber(rawTritium.sharpness, -7, 7, 0),
          sharpTx: typeof rawTritium.sharpTx === 'boolean' ? rawTritium.sharpTx : false,
          acBias: clampNumber(rawTritium.acBias, 0, 8, 1.0),
          enableQm: typeof rawTritium.enableQm === 'boolean' ? rawTritium.enableQm : true,
          qmMin: clampNumber(rawTritium.qmMin, 0, 15, 4),
          extraParams: typeof rawTritium.extraParams === 'string' ? rawTritium.extraParams : '',
        },
        segmentation: {
          enabled: typeof rawSeg.enabled === 'boolean' ? rawSeg.enabled : true,
          workers: clampNumber(rawSeg.workers, 1, 8, 2),
          chunkDurationSec: clampNumber(rawSeg.chunkDurationSec, 15, 600, 60),
          autoResume: typeof rawSeg.autoResume === 'boolean' ? rawSeg.autoResume : true,
        },
        x265: parseCodecBlock(rawVideo.x265, COMMUNITY_CODEC_DEFAULTS.libx265),
        x264: parseCodecBlock(rawVideo.x264, COMMUNITY_CODEC_DEFAULTS.libx264),
        vp9: parseCodecBlock(rawVideo.vp9, COMMUNITY_CODEC_DEFAULTS.libvpx_vp9),
        libsvtav1: parseCodecBlock(rawVideo.libsvtav1, COMMUNITY_CODEC_DEFAULTS.libsvtav1),
        prores: parseCodecBlock(rawVideo.prores, COMMUNITY_CODEC_DEFAULTS.prores_ks),
      },
      hdr: {
        strategy:
          typeof rawHdr.strategy === 'string' && VALID_HDR_STRATEGIES.has(rawHdr.strategy as HdrStrategy)
            ? (rawHdr.strategy as HdrStrategy)
            : 'keep',
        preserveStaticHdr10:
          typeof rawHdr.preserveStaticHdr10 === 'boolean' ? rawHdr.preserveStaticHdr10 : true,
        preserveDolbyVisionRpu:
          typeof rawHdr.preserveDolbyVisionRpu === 'boolean' ? rawHdr.preserveDolbyVisionRpu : true,
        preserveHdr10PlusJson:
          typeof rawHdr.preserveHdr10PlusJson === 'boolean' ? rawHdr.preserveHdr10PlusJson : true,
        toneMapEngine: rawHdr.toneMapEngine === 'zscale' ? 'zscale' : 'libplacebo',
        toneMapAlgorithm:
          rawHdr.toneMapAlgorithm === 'hable' ||
          rawHdr.toneMapAlgorithm === 'mobius' ||
          rawHdr.toneMapAlgorithm === 'reinhard' ||
          rawHdr.toneMapAlgorithm === 'spline'
            ? rawHdr.toneMapAlgorithm
            : 'bt.2446a',
        targetPeakNits: clampNumber(rawHdr.targetPeakNits, 50, 1000, 100),
        sdrToHdr: {
          curve:
            rawSdrToHdr.curve === 'aces' ||
            rawSdrToHdr.curve === 'reinhard' ||
            rawSdrToHdr.curve === 'pq_direct'
              ? rawSdrToHdr.curve
              : 'bt2408',
          transfer: rawSdrToHdr.transfer === 'hlg' ? 'hlg' : 'pq',
          peakNits: clampNumber(rawSdrToHdr.peakNits, 300, 4000, DEFAULT_SDR_TO_HDR_CONFIG.peakNits),
          diffuseWhiteNits: clampNumber(
            rawSdrToHdr.diffuseWhiteNits,
            100,
            300,
            DEFAULT_SDR_TO_HDR_CONFIG.diffuseWhiteNits
          ),
          maxFallNits: clampNumber(
            rawSdrToHdr.maxFallNits,
            100,
            2000,
            DEFAULT_SDR_TO_HDR_CONFIG.maxFallNits
          ),
          gamutBoost: clampNumber(
            rawSdrToHdr.gamutBoost,
            1.0,
            1.5,
            DEFAULT_SDR_TO_HDR_CONFIG.gamutBoost
          ),
          skinProtection: clampNumber(
            rawSdrToHdr.skinProtection,
            0.0,
            1.0,
            DEFAULT_SDR_TO_HDR_CONFIG.skinProtection
          ),
          bloomStrength: clampNumber(
            rawSdrToHdr.bloomStrength,
            0.0,
            0.5,
            DEFAULT_SDR_TO_HDR_CONFIG.bloomStrength
          ),
          shadowLift: clampNumber(
            rawSdrToHdr.shadowLift,
            0.0,
            0.15,
            DEFAULT_SDR_TO_HDR_CONFIG.shadowLift
          ),
          previewEnabled:
            typeof rawSdrToHdr.previewEnabled === 'boolean'
              ? rawSdrToHdr.previewEnabled
              : DEFAULT_SDR_TO_HDR_CONFIG.previewEnabled,
        },
      },
      filters: {
        deinterlace:
          typeof rawFilters.deinterlace === 'string' &&
          VALID_DEINTERLACE.has(rawFilters.deinterlace as DeinterlaceMode)
            ? (rawFilters.deinterlace as DeinterlaceMode)
            : 'none',
        flip:
          typeof rawFilters.flip === 'string' && VALID_FLIP.has(rawFilters.flip as FlipMode)
            ? (rawFilters.flip as FlipMode)
            : 'none',
        rotate:
          typeof rawFilters.rotate === 'string' && VALID_ROTATE.has(rawFilters.rotate as RotateMode)
            ? (rawFilters.rotate as RotateMode)
            : 'none',
        crop: {
          top: clampNumber(rawCrop.top, 0, 4000, 0),
          bottom: clampNumber(rawCrop.bottom, 0, 4000, 0),
          left: clampNumber(rawCrop.left, 0, 4000, 0),
          right: clampNumber(rawCrop.right, 0, 4000, 0),
        },
        resizePreset:
          typeof rawFilters.resizePreset === 'string' &&
          VALID_RESIZE.has(rawFilters.resizePreset as ResizePreset)
            ? (rawFilters.resizePreset as ResizePreset)
            : 'original',
        customWidth: clampNumber(rawFilters.customWidth, 64, 7680, 1920),
        customHeight: clampNumber(rawFilters.customHeight, 64, 4320, 1080),
        maintainAspect:
          typeof rawFilters.maintainAspect === 'boolean' ? rawFilters.maintainAspect : true,
      },
      copyChapters: typeof src.copyChapters === 'boolean' ? src.copyChapters : true,
      audioPolicy: {
        defaultCodec: defaultAudioCodec,
        defaultChannelMode,
        defaultBitrateKbps: clampNumber(rawAudioPolicy.defaultBitrateKbps, 0, 1536, 0),
        keepOnlyFirstTrack:
          typeof rawAudioPolicy.keepOnlyFirstTrack === 'boolean'
            ? rawAudioPolicy.keepOnlyFirstTrack
            : false,
        trackRules,
      },
      subtitlePolicy: {
        mode: subMode,
        languages: subLanguages,
      },
    },
  };

  return { ok: true, preset };
}

export function applyBatchPresetToConfig(
  current: EncoderConfig,
  preset: BatchPresetFile
): EncoderConfig {
  const s = preset.settings;
  const isAudioOnlyInput = Boolean(current.probe && current.probe.hasVideo === false);
  const isSourceHdr = Boolean(current.probe && !isAudioOnlyInput && current.probe.hdr.format !== 'SDR');

  // Preserve audio-only safety when an audio-only file is loaded
  const effectiveVideoCodec: VideoCodec = isAudioOnlyInput ? 'none' : s.video.codec;

  // Apply audio policy to the current file's probed audio tracks
  const nextAudioTracks = current.audioTracks.map((track, idx) => {
    const rule = s.audioPolicy.trackRules[idx];
    const codec = rule ? rule.codec : s.audioPolicy.defaultCodec;
    const channelMode = rule ? rule.channelMode : s.audioPolicy.defaultChannelMode;
    const enabled = s.audioPolicy.keepOnlyFirstTrack
      ? idx === 0
      : rule
        ? rule.enabled
        : true;
    const recommended = getRecommendedAudioBitrate(codec, track.sourceChannels, channelMode);
    const bitrateKbps =
      codec === 'copy' || codec === 'flac' || codec === 'pcm_s16le'
        ? 0
        : rule && rule.bitrateKbps > 0
          ? rule.bitrateKbps
          : s.audioPolicy.defaultBitrateKbps > 0
            ? s.audioPolicy.defaultBitrateKbps
            : recommended;

    return {
      ...track,
      enabled,
      codec,
      channelMode,
      bitrateKbps,
    };
  });

  // Apply subtitle policy to the current file's probed subtitles (keep any external subs intact)
  const langSet = new Set(s.subtitlePolicy.languages.map((l) => l.toLowerCase()));
  const nextSubtitleTracks = current.subtitleTracks.map((sub) => {
    if (sub.streamIndex < 0) return sub;
    if (s.subtitlePolicy.mode === 'none') return { ...sub, enabled: false };
    if (s.subtitlePolicy.mode === 'all') return { ...sub, enabled: true };
    if (s.subtitlePolicy.mode === 'forced_only') return { ...sub, enabled: sub.forced };
    return { ...sub, enabled: langSet.has(sub.language.toLowerCase()) };
  });

  // Reconcile container with video codec
  let nextContainer: ContainerFormat = s.container;
  if (effectiveVideoCodec === 'none') {
    nextContainer = isAudioOnlyContainer(s.container)
      ? s.container
      : getRecommendedAudioContainer(nextAudioTracks);
  } else if (isAudioOnlyContainer(nextContainer)) {
    nextContainer = 'mkv';
  }

  // Reconcile HDR strategy with the currently loaded file's SDR/HDR nature
  let nextHdrStrategy: HdrStrategy = s.hdr.strategy;
  if (current.probe && !isAudioOnlyInput) {
    if (isSourceHdr && nextHdrStrategy === 'sdr_to_hdr') {
      nextHdrStrategy = 'keep';
    } else if (!isSourceHdr && nextHdrStrategy === 'tonemap_sdr') {
      nextHdrStrategy = 'keep';
    }
  }

  const nextOutputPath = current.inputPath
    ? buildAutoOutputPath(current.inputPath, nextContainer, 1)
    : current.outputPath;

  return {
    ...current,
    container: nextContainer,
    outputPath: nextOutputPath,
    video: {
      codec: effectiveVideoCodec,
      tritium: { ...s.video.tritium },
      segmentation: { ...s.video.segmentation },
      x265: { ...s.video.x265 },
      x264: { ...s.video.x264 },
      vp9: { ...s.video.vp9 },
      libsvtav1: { ...s.video.libsvtav1 },
      prores: { ...s.video.prores },
    },
    audioTracks: nextAudioTracks,
    subtitleTracks: nextSubtitleTracks,
    copyChapters: s.copyChapters,
    hdr: {
      ...s.hdr,
      strategy: nextHdrStrategy,
      sdrToHdr: { ...DEFAULT_SDR_TO_HDR_CONFIG, ...s.hdr.sdrToHdr },
    },
    filters: {
      ...current.filters,
      deinterlace: s.filters.deinterlace,
      flip: s.filters.flip,
      rotate: s.filters.rotate,
      crop: { ...s.filters.crop },
      previousCropBeforeAutocrop: null,
      autocropApplied: false,
      resizePreset: s.filters.resizePreset,
      customWidth: s.filters.customWidth,
      customHeight: s.filters.customHeight,
      maintainAspect: s.filters.maintainAspect,
    },
  };
}

export function loadSavedBatchPresets(): BatchPresetFile[] {
  try {
    const raw = window.localStorage.getItem(SAVED_PRESETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const results: BatchPresetFile[] = [];
    for (const item of parsed) {
      const check = parseBatchPresetJson(JSON.stringify(item));
      if (check.ok) results.push(check.preset);
    }
    return results.slice(0, MAX_SAVED_PRESETS);
  } catch {
    return [];
  }
}

export function saveSavedBatchPresets(presets: BatchPresetFile[]): void {
  try {
    window.localStorage.setItem(
      SAVED_PRESETS_STORAGE_KEY,
      JSON.stringify(presets.slice(0, MAX_SAVED_PRESETS))
    );
  } catch {
    // ignore storage quota errors
  }
}
