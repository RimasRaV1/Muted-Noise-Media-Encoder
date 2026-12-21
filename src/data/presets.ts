import type {
  AudioCodec,
  AudioTrackConfig,
  AudioTrackProbe,
  ChannelLayoutMode,
  ContainerFormat,
  EncoderConfig,
  FfmpegCodecSettings,
  MediaProbeInfo,
  SdrToHdrConfig,
  SubtitleTrackConfig,
  SubtitleTrackProbe,
  TritiumSettings,
  TritiumTemplate,
  VideoCodec,
} from '../types/encoder.ts';

export const ISO_LANGUAGES: Array<{ code: string; lt: string; en: string }> = [
  { code: 'und', lt: 'Nenustatyta (und)', en: 'Undefined (und)' },
  { code: 'lit', lt: 'Lietuvių (lit)', en: 'Lithuanian (lit)' },
  { code: 'eng', lt: 'Anglų (eng)', en: 'English (eng)' },
  { code: 'rus', lt: 'Rusų (rus)', en: 'Russian (rus)' },
  { code: 'pol', lt: 'Lenkų (pol)', en: 'Polish (pol)' },
  { code: 'deu', lt: 'Vokiečių (deu)', en: 'German (deu)' },
  { code: 'fra', lt: 'Prancūzų (fra)', en: 'French (fra)' },
  { code: 'spa', lt: 'Ispanų (spa)', en: 'Spanish (spa)' },
  { code: 'por', lt: 'Portugalų (por)', en: 'Portuguese (por)' },
  { code: 'ita', lt: 'Italų (ita)', en: 'Italian (ita)' },
  { code: 'nld', lt: 'Olandų (nld)', en: 'Dutch (nld)' },
  { code: 'jpn', lt: 'Japonų (jpn)', en: 'Japanese (jpn)' },
  { code: 'kor', lt: 'Korėjiečių (kor)', en: 'Korean (kor)' },
  { code: 'zho', lt: 'Kinų (zho)', en: 'Chinese (zho)' },
  { code: 'ukr', lt: 'Ukrainiečių (ukr)', en: 'Ukrainian (ukr)' },
  { code: 'lav', lt: 'Latvių (lav)', en: 'Latvian (lav)' },
  { code: 'est', lt: 'Estų (est)', en: 'Estonian (est)' },
  { code: 'nor', lt: 'Norvegų (nor)', en: 'Norwegian (nor)' },
  { code: 'nob', lt: 'Norvegų Bokmål (nob)', en: 'Norwegian Bokmål (nob)' },
  { code: 'swe', lt: 'Švedų (swe)', en: 'Swedish (swe)' },
  { code: 'dan', lt: 'Danų (dan)', en: 'Danish (dan)' },
  { code: 'fin', lt: 'Suomių (fin)', en: 'Finnish (fin)' },
  { code: 'ces', lt: 'Čekų (ces)', en: 'Czech (ces)' },
  { code: 'hun', lt: 'Vengrų (hun)', en: 'Hungarian (hun)' },
  { code: 'ron', lt: 'Rumunų (ron)', en: 'Romanian (ron)' },
  { code: 'ell', lt: 'Graikų (ell)', en: 'Greek (ell)' },
  { code: 'tur', lt: 'Turkų (tur)', en: 'Turkish (tur)' },
  { code: 'ara', lt: 'Arabų (ara)', en: 'Arabic (ara)' },
  { code: 'cat', lt: 'Katalonų (cat)', en: 'Catalan (cat)' },
  { code: 'eus', lt: 'Baskų (eus)', en: 'Basque (eus)' },
  { code: 'glg', lt: 'Galisų (glg)', en: 'Galician (glg)' },
  { code: 'hin', lt: 'Hindi (hin)', en: 'Hindi (hin)' },
  { code: 'ind', lt: 'Indoneziečių (ind)', en: 'Indonesian (ind)' },
  { code: 'msa', lt: 'Malajų (msa)', en: 'Malay (msa)' },
  { code: 'tha', lt: 'Tajų (tha)', en: 'Thai (tha)' },
  { code: 'kan', lt: 'Kanadų (kan)', en: 'Kannada (kan)' },
  { code: 'mal', lt: 'Malajalių (mal)', en: 'Malayalam (mal)' },
  { code: 'tam', lt: 'Tamilų (tam)', en: 'Tamil (tam)' },
  { code: 'tel', lt: 'Telugų (tel)', en: 'Telugu (tel)' },
];

export function getLanguageOptionsForCode(
  code: string
): Array<{ code: string; lt: string; en: string }> {
  if (!code || ISO_LANGUAGES.some((l) => l.code === code)) {
    return ISO_LANGUAGES;
  }
  return [
    ...ISO_LANGUAGES,
    { code, lt: `${code.toUpperCase()} (${code})`, en: `${code.toUpperCase()} (${code})` },
  ];
}

export const TRITIUM_TEMPLATES: Record<
  Exclude<TritiumTemplate, 'custom'>,
  Omit<TritiumSettings, 'extraParams'>
> = {
  small_file: {
    template: 'small_file',
    preset: 4,
    crf: 35,
    passes: 1,
    tune: 1,
    lookahead: -1,
    fastDecode: 0,
    keyint: -1,
    enableVarianceBoost: false,
    varianceBoostStrength: 2,
    varianceOctile: 5,
    varianceBoostCurve: 0,
    filmGrain: 0,
    adaptiveFilmGrain: false,
    sharpness: 0,
    sharpTx: false,
    acBias: 1.0,
    enableQm: true,
    qmMin: 4,
  },
  good_quality: {
    template: 'good_quality',
    preset: 4,
    crf: 30,
    passes: 1,
    tune: 0,
    lookahead: -1,
    fastDecode: 0,
    keyint: -1,
    enableVarianceBoost: true,
    varianceBoostStrength: 2,
    varianceOctile: 5,
    varianceBoostCurve: 0,
    filmGrain: 4,
    adaptiveFilmGrain: true,
    sharpness: 0,
    sharpTx: false,
    acBias: 1.0,
    enableQm: true,
    qmMin: 4,
  },
  balanced_hq: {
    template: 'balanced_hq',
    preset: 4,
    crf: 26,
    passes: 1,
    tune: 0,
    lookahead: -1,
    fastDecode: 0,
    keyint: -1,
    enableVarianceBoost: true,
    varianceBoostStrength: 2,
    varianceOctile: 5,
    varianceBoostCurve: 0,
    filmGrain: 6,
    adaptiveFilmGrain: true,
    sharpness: 1,
    sharpTx: true,
    acBias: 1.0,
    enableQm: true,
    qmMin: 3,
  },
  grainy_film: {
    template: 'grainy_film',
    preset: 4,
    crf: 24,
    passes: 1,
    tune: 6,
    lookahead: -1,
    fastDecode: 0,
    keyint: -1,
    enableVarianceBoost: true,
    varianceBoostStrength: 3,
    varianceOctile: 4,
    varianceBoostCurve: 0,
    filmGrain: 16,
    adaptiveFilmGrain: true,
    sharpness: 0,
    sharpTx: true,
    acBias: 1.2,
    enableQm: true,
    qmMin: 2,
  },
  animation: {
    template: 'animation',
    preset: 4,
    crf: 28,
    passes: 1,
    tune: 3,
    lookahead: -1,
    fastDecode: 0,
    keyint: -1,
    enableVarianceBoost: true,
    varianceBoostStrength: 2,
    varianceOctile: 6,
    varianceBoostCurve: 0,
    filmGrain: 0,
    adaptiveFilmGrain: false,
    sharpness: 2,
    sharpTx: true,
    acBias: 0.9,
    enableQm: true,
    qmMin: 4,
  },
};

/** Community-discovered optimal quality defaults for every FFmpeg video codec */
export const COMMUNITY_CODEC_DEFAULTS: Record<
  Exclude<VideoCodec, 'svt_av1_tritium' | 'copy' | 'none'>,
  FfmpegCodecSettings
> = {
  libx265: {
    preset: 'slow',
    crf: 19,
    passes: 1,
    bitDepth: 10,
    tune: 'none',
    profile: 'main10',
    extraParams:
      'no-sao=1:aq-mode=3:deblock=-1,-1:strong-intra-smoothing=0:rect=0:amp=0:psy-rd=2.0:psy-rdoq=1.0:rdoq-level=2:bframes=8:rc-lookahead=40',
    communityOptimalSummary:
      '10-bit · slow · CRF 19 · no-sao=1 · aq-mode=3 · deblock=-1,-1 · psy-rd=2.0',
  },
  libx264: {
    preset: 'slow',
    crf: 18,
    passes: 1,
    bitDepth: 8,
    tune: 'film',
    profile: 'high',
    extraParams:
      'aq-mode=3:aq-strength=0.8:deblock=-1,-1:psy-rd=1.0,0.15:mbtree=1:rc-lookahead=40:bframes=6:ref=4',
    communityOptimalSummary:
      'High Profile · slow · CRF 18 · tune=film · aq-mode=3 · deblock=-1,-1',
  },
  libvpx_vp9: {
    preset: '2',
    crf: 26,
    passes: 2,
    bitDepth: 10,
    tune: 'none',
    profile: 'profile2',
    extraParams:
      'row-mt=1:tile-columns=2:auto-alt-ref=1:lag-in-frames=25:arnr-maxframes=7:arnr-strength=4:aq-mode=2',
    communityOptimalSummary:
      '10-bit · 2-pass · cpu-used=2 · CRF 26 · row-mt=1 · aq-mode=2',
  },
  libsvtav1: {
    preset: '5',
    crf: 26,
    passes: 1,
    bitDepth: 10,
    tune: '0',
    profile: 'main',
    extraParams: 'tune=0:film-grain=8:enable-overlays=1:scd=1:lookahead=40',
    communityOptimalSummary:
      '10-bit · preset 5 · CRF 26 · tune=0 · film-grain=8 · scd=1',
  },
  prores_ks: {
    preset: '3',
    crf: 0,
    passes: 1,
    bitDepth: 10,
    tune: 'none',
    profile: 'hq',
    extraParams: 'vendor=apl0:bits_per_mb=8000',
    communityOptimalSummary: 'ProRes 422 HQ · 10-bit yuv422p10le · vendor=apl0',
  },
};

export function getRecommendedAudioBitrate(
  codec: AudioCodec,
  channels: number,
  channelMode: ChannelLayoutMode
): number {
  const effectiveChannels =
    channelMode === '7.1'
      ? 8
      : channelMode === '5.1'
        ? 6
        : channelMode === '2.0'
          ? 2
          : channelMode === '1.0'
            ? 1
            : channels;

  if (codec === 'copy' || codec === 'flac' || codec === 'pcm_s16le') return 0;
  if (codec === 'libopus') {
    if (effectiveChannels >= 8) return 448;
    if (effectiveChannels >= 6) return 320;
    if (effectiveChannels <= 1) return 64;
    return 128;
  }
  if (codec === 'aac') {
    if (effectiveChannels >= 8) return 512;
    if (effectiveChannels >= 6) return 384;
    if (effectiveChannels <= 1) return 96;
    return 192;
  }
  // libmp3lame
  if (effectiveChannels <= 1) return 128;
  return 256;
}

export function normalizeChannelLayoutLabel(channels: number, rawLayout?: string): string {
  if (channels >= 8) return '7.1';
  if (channels >= 6) return '5.1';
  if (channels === 2) return '2.0';
  if (channels === 1) return '1.0';
  return rawLayout || `${channels}ch`;
}

export function createAudioTrackConfigs(tracks: AudioTrackProbe[]): AudioTrackConfig[] {
  return tracks.map((t, idx) => {
    const lang = t.language && t.language !== '' ? t.language.toLowerCase() : 'und';
    const layoutLabel = normalizeChannelLayoutLabel(t.channels, t.channelLayout);
    return {
      id: `aud_${t.streamIndex}_${idx}`,
      streamIndex: t.streamIndex,
      enabled: true,
      sourceCodec: t.codec,
      sourceChannels: t.channels,
      sourceLayout: layoutLabel,
      sourceTitle: t.title || `${t.codec.toUpperCase()} ${layoutLabel}`,
      language: lang,
      languageWasUndefined: lang === 'und',
      title: t.title || '',
      codec: 'libopus',
      channelMode: 'auto',
      bitrateKbps: getRecommendedAudioBitrate('libopus', t.channels, 'auto'),
    };
  });
}

export function createSubtitleTrackConfigs(tracks: SubtitleTrackProbe[]): SubtitleTrackConfig[] {
  return tracks.map((t, idx) => {
    const lang = t.language && t.language !== '' ? t.language.toLowerCase() : 'und';
    return {
      id: `sub_${t.streamIndex}_${idx}`,
      streamIndex: t.streamIndex,
      enabled: true,
      codec: t.codec,
      language: lang,
      languageWasUndefined: lang === 'und',
      title: t.title || '',
      forced: t.isForced,
    };
  });
}

export const AUDIO_ONLY_CONTAINERS: ContainerFormat[] = [
  'opus',
  'm4a',
  'mp3',
  'flac',
  'wav',
  'ogg',
  'mka',
];

export const VIDEO_CONTAINERS: ContainerFormat[] = ['mkv', 'mp4', 'mov', 'avi'];

export function isAudioOnlyContainer(container: string): boolean {
  return AUDIO_ONLY_CONTAINERS.includes(container as ContainerFormat);
}

export function getRecommendedAudioContainer(tracks: AudioTrackConfig[]): ContainerFormat {
  const enabled = tracks.filter((tr) => tr.enabled);
  if (enabled.length === 0) return 'mka';
  if (enabled.length > 1) return 'mka';
  const track = enabled[0];
  if (track.codec === 'libopus') return 'opus';
  if (track.codec === 'aac') return 'm4a';
  if (track.codec === 'libmp3lame') return 'mp3';
  if (track.codec === 'flac') return 'flac';
  if (track.codec === 'pcm_s16le') return 'wav';
  // copy passthrough: derive extension from source codec
  const src = track.sourceCodec.toLowerCase();
  if (src.includes('opus')) return 'opus';
  if (src.includes('aac')) return 'm4a';
  if (src.includes('mp3')) return 'mp3';
  if (src.includes('flac')) return 'flac';
  if (src.startsWith('pcm')) return 'wav';
  if (src.includes('vorbis')) return 'ogg';
  return 'mka';
}

export const DEFAULT_SDR_TO_HDR_CONFIG: SdrToHdrConfig = {
  curve: 'bt2408',
  transfer: 'pq',
  peakNits: 1000,
  diffuseWhiteNits: 203,
  maxFallNits: 400,
  gamutBoost: 1.15,
  skinProtection: 0.85,
  bloomStrength: 0.12,
  shadowLift: 0.02,
  previewEnabled: true,
};

export const SDR_TO_HDR_PRESETS: Record<
  'natural_bt2408' | 'cinema_aces' | 'vivid_1500' | 'hlg_tv',
  SdrToHdrConfig
> = {
  natural_bt2408: { ...DEFAULT_SDR_TO_HDR_CONFIG },
  cinema_aces: {
    curve: 'aces',
    transfer: 'pq',
    peakNits: 1000,
    diffuseWhiteNits: 203,
    maxFallNits: 350,
    gamutBoost: 1.12,
    skinProtection: 0.9,
    bloomStrength: 0.1,
    shadowLift: 0.01,
    previewEnabled: true,
  },
  vivid_1500: {
    curve: 'bt2408',
    transfer: 'pq',
    peakNits: 1500,
    diffuseWhiteNits: 220,
    maxFallNits: 500,
    gamutBoost: 1.25,
    skinProtection: 0.85,
    bloomStrength: 0.2,
    shadowLift: 0.03,
    previewEnabled: true,
  },
  hlg_tv: {
    curve: 'bt2408',
    transfer: 'hlg',
    peakNits: 1000,
    diffuseWhiteNits: 203,
    maxFallNits: 400,
    gamutBoost: 1.12,
    skinProtection: 0.88,
    bloomStrength: 0.1,
    shadowLift: 0.02,
    previewEnabled: true,
  },
};

export function createDefaultEncoderConfig(probe: MediaProbeInfo | null = null): EncoderConfig {
  const isAudioOnly = Boolean(probe && probe.hasVideo === false);
  const isHdr = probe && !isAudioOnly ? probe.hdr.format !== 'SDR' : false;
  const audioTracks = probe ? createAudioTrackConfigs(probe.audioTracks) : [];
  const defaultContainer: ContainerFormat = isAudioOnly
    ? getRecommendedAudioContainer(audioTracks)
    : 'mkv';

  return {
    inputPath: probe?.filePath ?? '',
    outputPath: probe ? buildAutoOutputPath(probe.filePath, defaultContainer, 1) : '',
    container: defaultContainer,
    probe,
    video: {
      codec: isAudioOnly ? 'none' : 'svt_av1_tritium',
      rateControlMode: 'crf',
      targetSize: {
        mode: 'fixed',
        value: 4,
        unit: 'GB',
        percent: 50,
        tritiumStrategy: 'global_crf',
        calibrationMode: 'fast_sample',
      },
      tritium: {
        ...TRITIUM_TEMPLATES.good_quality,
        varianceBoostCurve: isHdr ? 3 : 0,
        extraParams: '',
      },
      segmentation: {
        enabled: true,
        workers: 2,
        chunkDurationSec: 60,
        autoResume: true,
      },
      x265: { ...COMMUNITY_CODEC_DEFAULTS.libx265 },
      x264: { ...COMMUNITY_CODEC_DEFAULTS.libx264 },
      vp9: { ...COMMUNITY_CODEC_DEFAULTS.libvpx_vp9 },
      libsvtav1: { ...COMMUNITY_CODEC_DEFAULTS.libsvtav1 },
      prores: { ...COMMUNITY_CODEC_DEFAULTS.prores_ks },
    },
    audioTracks,
    subtitleTracks: probe && !isAudioOnly ? createSubtitleTrackConfigs(probe.subtitleTracks) : [],
    copyChapters: true,
    hdr: {
      strategy: 'keep',
      preserveStaticHdr10: true,
      preserveDolbyVisionRpu: true,
      preserveHdr10PlusJson: true,
      toneMapEngine: 'libplacebo',
      toneMapAlgorithm: 'bt.2446a',
      targetPeakNits: 100,
      sdrToHdr: { ...DEFAULT_SDR_TO_HDR_CONFIG },
    },
    filters: {
      deinterlace: probe?.isInterlaced ? 'bwdif' : 'none',
      flip: 'none',
      rotate: 'none',
      crop: { top: 0, bottom: 0, left: 0, right: 0 },
      previousCropBeforeAutocrop: null,
      autocropApplied: false,
      resizePreset: 'original',
      customWidth: probe?.width ?? 1920,
      customHeight: probe?.height ?? 1080,
      maintainAspect: true,
    },
  };
}

export function buildAutoOutputPath(
  inputPath: string,
  container: string,
  sequence = 1
): string {
  if (!inputPath) return '';
  const sep = inputPath.includes('\\') ? '\\' : '/';
  const lastSep = inputPath.lastIndexOf(sep);
  const dir = lastSep >= 0 ? inputPath.slice(0, lastSep + 1) : '';
  const baseName = lastSep >= 0 ? inputPath.slice(lastSep + 1) : inputPath;
  const dotIdx = baseName.lastIndexOf('.');
  const stem = dotIdx > 0 ? baseName.slice(0, dotIdx) : baseName;
  const cleanStem = stem.replace(/_MNC\d{3}$/, '');
  const seqStr = String(sequence).padStart(3, '0');
  return `${dir}${cleanStem}_MNC${seqStr}.${container}`;
}
