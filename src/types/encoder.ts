export type Language =
  | 'lt' | 'en' | 'lv' | 'et' | 'pl' | 'uk' | 'ru' | 'be'
  | 'de' | 'fr' | 'es' | 'it' | 'pt' | 'nl' | 'sv' | 'no' | 'da' | 'fi' | 'is' | 'ga' | 'cy' | 'eu' | 'ca'
  | 'cs' | 'sk' | 'hu' | 'ro' | 'bg' | 'hr' | 'sr' | 'sl' | 'bs' | 'sq' | 'el' | 'tr'
  | 'ka' | 'hy' | 'az' | 'kk' | 'uz'
  | 'zh' | 'ja' | 'ko' | 'vi' | 'th' | 'id' | 'ms' | 'tl' | 'hi' | 'bn' | 'ta' | 'te' | 'mr' | 'ur'
  | 'ar' | 'he' | 'fa' | 'sw' | 'am' | 'af';
export type ActiveTab =
  | 'files'
  | 'video'
  | 'audio'
  | 'subtitles'
  | 'hdr'
  | 'queue'
  | 'tools'
  | 'log';

export type ContainerFormat =
  | 'mkv'
  | 'mp4'
  | 'mov'
  | 'avi'
  | 'opus'
  | 'm4a'
  | 'mp3'
  | 'flac'
  | 'wav'
  | 'ogg'
  | 'mka';

export type VideoCodec =
  | 'svt_av1_tritium'
  | 'libx265'
  | 'libx264'
  | 'libvpx_vp9'
  | 'libsvtav1'
  | 'prores_ks'
  | 'copy'
  | 'none';

export type TritiumTemplate =
  | 'small_file'
  | 'good_quality'
  | 'balanced_hq'
  | 'grainy_film'
  | 'animation'
  | 'custom';

export type AudioCodec = 'libopus' | 'copy' | 'aac' | 'libmp3lame' | 'flac' | 'pcm_s16le';
export type ChannelLayoutMode = 'auto' | '7.1' | '5.1' | '2.0' | '1.0';

export type HdrFormat =
  | 'SDR'
  | 'HDR10'
  | 'HDR10+'
  | 'Dolby Vision'
  | 'Dolby Vision + HDR10'
  | 'Dolby Vision + HDR10+'
  | 'HLG';
export type HdrStrategy = 'keep' | 'tonemap_sdr' | 'sdr_to_hdr';
export type ToneMapEngine = 'libplacebo' | 'zscale';
export type ToneMapAlgorithm = 'bt.2446a' | 'hable' | 'mobius' | 'reinhard' | 'spline';
export type SdrToHdrCurve = 'bt2408' | 'aces' | 'reinhard' | 'pq_direct';
export type SdrToHdrTransfer = 'pq' | 'hlg';

export interface SdrToHdrConfig {
  curve: SdrToHdrCurve;
  transfer: SdrToHdrTransfer;
  peakNits: number; // 300..4000, default 1000
  diffuseWhiteNits: number; // 100..300, ITU-R BT.2408 default 203
  maxFallNits: number; // default 400
  gamutBoost: number; // 1.0..1.5, default 1.15
  skinProtection: number; // 0.0..1.0, default 0.85
  bloomStrength: number; // 0.0..0.5, default 0.12
  shadowLift: number; // 0.0..0.15, default 0.02
  previewEnabled: boolean; // live SDR-safe canvas preview
}

export type DeinterlaceMode = 'none' | 'yadif_normal' | 'yadif_bob' | 'bwdif' | 'w3fdif';
export type FlipMode = 'none' | 'horizontal' | 'vertical' | 'both';
export type RotateMode = 'none' | '90cw' | '90ccw' | '180';
export type ResizePreset = 'original' | '4k' | '1440p' | '1080p' | '720p' | '480p' | 'custom';

export type PostQueueAction = 'none' | 'sleep' | 'hibernate' | 'shutdown';
export type OversizedAction = 'warn' | 'pause' | 'pause_hibernate';
export type RateControlMode = 'crf' | 'target_size';
export type TargetSizeMode = 'fixed' | 'percent';
export type TargetSizeUnit = 'MB' | 'GB';
export type TritiumTargetStrategy = 'global_crf' | 'full_2pass_vbr' | 'vbr_1pass';
export type CalibrationAnalysisMode = 'fast_sample' | 'full_scan';
export type OversizedState = 'normal' | 'warning' | 'oversized';

export interface TargetSizeConfig {
  mode: TargetSizeMode;
  value: number;
  unit: TargetSizeUnit;
  percent: number;
  tritiumStrategy?: TritiumTargetStrategy;
  calibrationMode?: CalibrationAnalysisMode;
}

export interface AudioTrackProbe {
  streamIndex: number;
  codec: string;
  channels: number;
  channelLayout: string; // e.g., '7.1', '5.1', '2.0', '5.1(side)'
  sampleRate: number;
  bitrateKbps?: number;
  language: string; // ISO 639-2 e.g., 'lit', 'eng', 'und'
  title: string;
  isDefault: boolean;
}

export interface AudioTrackConfig {
  id: string;
  streamIndex: number;
  enabled: boolean;
  sourceCodec: string;
  sourceChannels: number;
  sourceLayout: string;
  sourceTitle: string;
  language: string;
  languageWasUndefined: boolean;
  title: string;
  codec: AudioCodec;
  channelMode: ChannelLayoutMode;
  bitrateKbps: number;
}

export interface SubtitleTrackProbe {
  streamIndex: number;
  codec: string; // 'subrip', 'ass', 'hdmv_pgs_subtitle', 'dvd_subtitle', 'webvtt'
  language: string;
  title: string;
  isDefault: boolean;
  isForced: boolean;
}

export interface SubtitleTrackConfig {
  id: string;
  streamIndex: number; // -1 for external subtitle file
  externalPath?: string;
  enabled: boolean;
  codec: string;
  language: string;
  languageWasUndefined: boolean;
  title: string;
  forced: boolean;
}

export interface ChapterInfo {
  id: number;
  startTime: number;
  endTime: number;
  title: string;
}

export interface HdrMetadata {
  format: HdrFormat;
  bitDepth: 8 | 10 | 12;
  colorSpace: string; // e.g. 'bt2020nc', 'bt709'
  colorTransfer: string; // e.g. 'smpte2084', 'arib-std-b67', 'bt709'
  colorPrimaries: string; // e.g. 'bt2020', 'bt709'
  dolbyVisionProfile?: string; // e.g. '8.1 (MEL)'
  hasHdr10Plus: boolean;
  hasDolbyVision: boolean;
  masteringDisplay?: string;
  maxCll?: number;
  maxFall?: number;
}

export interface MediaProbeInfo {
  filePath: string;
  fileName: string;
  fileSizeBytes: number;
  durationSec: number;
  hasVideo?: boolean;
  width: number;
  height: number;
  fps: number;
  fpsDisplay: string;
  videoCodec: string;
  videoBitrateKbps?: number;
  pixelFormat: string;
  isInterlaced: boolean;
  fieldOrder?: string;
  hdr: HdrMetadata;
  audioTracks: AudioTrackProbe[];
  subtitleTracks: SubtitleTrackProbe[];
  chapters: ChapterInfo[];
}

export interface CropValues {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface FilterConfig {
  deinterlace: DeinterlaceMode;
  flip: FlipMode;
  rotate: RotateMode;
  crop: CropValues;
  previousCropBeforeAutocrop: CropValues | null;
  autocropApplied: boolean;
  resizePreset: ResizePreset;
  customWidth: number;
  customHeight: number;
  maintainAspect: boolean;
}

export interface TritiumSettings {
  template: TritiumTemplate;
  preset: number; // 0..13, default 4
  crf: number; // 1..63, default 30
  passes: 1 | 2;
  tune: number; // 0=VQ, 1=PSNR, 2=SSIM, 3=Subjective, 6=Film Grain
  lookahead: number; // -1 (auto) or 0..120
  fastDecode: number; // 0..3 (0=off)
  keyint: number; // -1 (auto) or explicit keyframe interval
  enableVarianceBoost: boolean;
  varianceBoostStrength: number; // 1..4
  varianceOctile: number; // 1..8
  varianceBoostCurve: number; // 0..3 (3 = HDR PQ)
  filmGrain: number; // 0..50
  adaptiveFilmGrain: boolean;
  sharpness: number; // -7..7
  sharpTx: boolean;
  acBias: number; // 0.0..8.0
  enableQm: boolean;
  qmMin: number; // 0..15
  extraParams: string;
}

export interface SegmentationSettings {
  enabled: boolean;
  workers: number; // 1..8 parallel SvtAv1EncApp workers
  chunkDurationSec: number; // target keyframe-aligned chunk length in seconds (e.g., 30, 60, 120, 180)
  autoResume: boolean; // reuse completed chunk_XXXX.ivf checkpoints on resume/crash
}

export interface FfmpegCodecSettings {
  preset: string; // e.g. 'slow', 'medium', '2' (vp9 cpu-used), '5' (libsvtav1), '3' (prores HQ)
  crf: number;
  passes: 1 | 2;
  bitDepth: 8 | 10;
  tune: string;
  profile: string;
  extraParams: string;
  communityOptimalSummary: string;
}

export interface VideoConfig {
  codec: VideoCodec;
  rateControlMode?: RateControlMode;
  targetSize?: TargetSizeConfig;
  tritium: TritiumSettings;
  segmentation: SegmentationSettings;
  x265: FfmpegCodecSettings;
  x264: FfmpegCodecSettings;
  vp9: FfmpegCodecSettings;
  libsvtav1: FfmpegCodecSettings;
  prores: FfmpegCodecSettings;
}

export interface HdrConfig {
  strategy: HdrStrategy;
  preserveStaticHdr10: boolean;
  preserveDolbyVisionRpu: boolean;
  preserveHdr10PlusJson: boolean;
  toneMapEngine: ToneMapEngine;
  toneMapAlgorithm: ToneMapAlgorithm;
  targetPeakNits: number;
  sdrToHdr: SdrToHdrConfig;
}

export interface EncoderConfig {
  inputPath: string;
  outputPath: string;
  container: ContainerFormat;
  probe: MediaProbeInfo | null;
  video: VideoConfig;
  audioTracks: AudioTrackConfig[];
  subtitleTracks: SubtitleTrackConfig[];
  copyChapters: boolean;
  hdr: HdrConfig;
  filters: FilterConfig;
}

export interface BatchPresetAudioTrackRule {
  enabled: boolean;
  codec: AudioCodec;
  channelMode: ChannelLayoutMode;
  bitrateKbps: number;
}

export interface BatchPresetAudioPolicy {
  defaultCodec: AudioCodec;
  defaultChannelMode: ChannelLayoutMode;
  /** 0 means compute recommended bitrate automatically per track channels */
  defaultBitrateKbps: number;
  keepOnlyFirstTrack: boolean;
  trackRules: BatchPresetAudioTrackRule[];
}

export interface BatchPresetSubtitlePolicy {
  mode: 'all' | 'none' | 'forced_only' | 'languages';
  languages: string[];
}

export interface BatchPresetSettings {
  container: ContainerFormat;
  video: VideoConfig;
  hdr: HdrConfig;
  filters: {
    deinterlace: DeinterlaceMode;
    flip: FlipMode;
    rotate: RotateMode;
    crop: CropValues;
    resizePreset: ResizePreset;
    customWidth: number;
    customHeight: number;
    maintainAspect: boolean;
  };
  copyChapters: boolean;
  audioPolicy: BatchPresetAudioPolicy;
  subtitlePolicy: BatchPresetSubtitlePolicy;
}

export interface BatchPresetFile {
  format: 'muted-noise-batch-preset';
  schemaVersion: 1;
  appVersion: string;
  id: string;
  name: string;
  description?: string;
  exportedAt: string;
  settings: BatchPresetSettings;
}

export type JobStatus =
  | 'pending'
  | 'skipped'
  | 'running'
  | 'paused'
  | 'completed'
  | 'error'
  | 'cancelled';

export type ActiveTaskKind = 'prepare' | 'audio' | 'video' | 'mux';

export interface ActiveTaskProgress {
  id: string;
  kind: ActiveTaskKind;
  label: string;
  progress: number; // 0..100
  detail?: string; // e.g., '14.2 fps', '28.5x', '1420/2400'
}

export interface QueueJob {
  id: string;
  enabled: boolean;
  createdAt: string;
  inputName: string;
  outputPath: string;
  summary: string;
  config: EncoderConfig;
  status: JobStatus;
  progress: number; // 0..100 overall weighted progress
  fps: number;
  speed: string;
  eta: string;
  currentStage: string;
  overallStage?: string;
  activeTasks?: ActiveTaskProgress[];
  chunksDone?: number;
  chunksTotal?: number;
  estimatedSizeBytes?: number;
  currentEncodedBytes?: number;
  avgBitrateKbps?: number;
  targetSizeBytes?: number;
  oversizedState?: OversizedState;
  oversizedReason?: string;
  oversizedActionTriggered?: boolean;
  cachedAudioCount?: number;
  hasCachedRpu?: boolean;
  hasCachedHdr10p?: boolean;
  errorMessage?: string;
}

export type ToolId =
  | 'ffmpeg'
  | 'ffprobe'
  | 'SvtAv1EncApp'
  | 'mkvmerge'
  | 'dovi_tool'
  | 'hdr10plus_tool';

export interface ToolInfo {
  id: ToolId;
  name: string;
  role: string;
  sourceLabel: string;
  installed: boolean;
  version: string;
  pinnedVersion?: string;
  isPinnedMatch?: boolean;
  binaryPath: string;
  status: 'ready' | 'missing' | 'downloading' | 'extracting' | 'error';
  downloadProgress?: number;
  error?: string;
}

export type UpdatePolicy = 'auto_on_restart' | 'manual_confirm' | 'disabled';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'available'
  | 'downloading'
  | 'staged'
  | 'applying'
  | 'error';

export type UpdatePlatformKey =
  | 'windows-setup'
  | 'windows-portable'
  | 'macos-arm64'
  | 'macos-x64'
  | 'linux-deb'
  | 'linux-portable';

export interface AppUpdatePlatformAsset {
  platformKey: UpdatePlatformKey;
  fileName: string;
  url: string;
  size: number;
  sha256: string;
}

export interface AppUpdateReleaseInfo {
  version: string;
  displayVersion: string;
  tagName: string;
  releaseDate: string;
  releaseUrl: string;
  notes: {
    en: string;
    lt: string;
  };
  asset: AppUpdatePlatformAsset | null;
}

export interface AppUpdateState {
  currentVersion: string;
  currentDisplayVersion: string;
  platformKey: UpdatePlatformKey;
  supportsSeamlessRestart: boolean;
  policy: UpdatePolicy;
  status: UpdateStatus;
  updateAvailable: boolean;
  latest: AppUpdateReleaseInfo | null;
  downloadProgress: number;
  downloadedBytes: number;
  totalBytes: number;
  stagedFilePath: string | null;
  stagedVersion: string | null;
  lastCheckedAt: string | null;
  error: string | null;
}

export type LogLevel = 'info' | 'cmd' | 'warn' | 'error' | 'success';

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  source: string;
  message: string;
}

export interface PowerConfig {
  preventSleep: boolean;
  postQueueAction: PostQueueAction;
}

export interface ServerHealth {
  ok: boolean;
  platform: string;
  toolsReadyCount: number;
  toolsTotalCount: number;
  toolsDir: string;
  tempDir: string;
  logsFile: string;
}
