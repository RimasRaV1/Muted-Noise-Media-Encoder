import React, { useMemo } from 'react';
import {
  AlertTriangle,
  Gauge,
  HardDrive,
  Layers,
  RotateCcw,
  ShieldCheck,
  Terminal,
  Volume2,
} from 'lucide-react';
import {
  COMMUNITY_CODEC_DEFAULTS,
  TRITIUM_TEMPLATES,
} from '../../data/presets.ts';
import type {
  CalibrationAnalysisMode,
  EncoderConfig,
  FfmpegCodecSettings,
  RateControlMode,
  SegmentationSettings,
  TargetSizeConfig,
  TargetSizeUnit,
  TritiumSettings,
  TritiumTargetStrategy,
  TritiumTemplate,
  VideoCodec,
  VideoConfig,
} from '../../types/encoder.ts';
import {
  buildCliPreview,
  codecSupportsTargetSize,
  computeTargetBitrateBudget,
  formatFileSize,
  getCalibrationAnalysisMode,
  getEffectiveRateControlMode,
  getTargetSizeConfig,
  getTritiumTargetStrategy,
  getVideoPasses,
} from '../../utils/encoderMath.ts';

interface VideoTabProps {
  config: EncoderConfig;
  t: Record<string, string>;
  onVideoChange: (next: VideoConfig) => void;
}

const TEMPLATE_KEYS: Array<Exclude<TritiumTemplate, 'custom'>> = [
  'small_file',
  'good_quality',
  'balanced_hq',
  'grainy_film',
  'animation',
];

export const VideoTab: React.FC<VideoTabProps> = ({ config, t, onVideoChange }) => {
  const { video } = config;
  const cliCommand = useMemo(() => buildCliPreview(config), [config]);

  const segmentation: SegmentationSettings = video.segmentation ?? {
    enabled: true,
    workers: 2,
    chunkDurationSec: 60,
    autoResume: true,
  };

  const handleCodecChange = (codec: VideoCodec) => {
    onVideoChange({ ...video, codec });
  };

  const applyTritiumTemplate = (template: TritiumTemplate) => {
    if (template === 'custom') {
      onVideoChange({
        ...video,
        tritium: { ...video.tritium, template: 'custom' },
      });
      return;
    }
    const base = TRITIUM_TEMPLATES[template];
    const isHdr = config.probe ? config.probe.hdr.format !== 'SDR' : false;
    onVideoChange({
      ...video,
      tritium: {
        ...base,
        varianceBoostCurve: isHdr && base.enableVarianceBoost ? 3 : base.varianceBoostCurve,
        extraParams: video.tritium.extraParams,
      },
    });
  };

  const updateTritium = (patch: Partial<TritiumSettings>) => {
    onVideoChange({
      ...video,
      tritium: {
        ...video.tritium,
        ...patch,
        template: 'custom',
      },
    });
  };

  const updateSegmentation = (patch: Partial<SegmentationSettings>) => {
    onVideoChange({
      ...video,
      segmentation: {
        ...segmentation,
        ...patch,
      },
    });
  };

  const handleResetOptimal = () => {
    if (video.codec === 'svt_av1_tritium') {
      const isHdr = config.probe ? config.probe.hdr.format !== 'SDR' : false;
      onVideoChange({
        ...video,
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
      });
      return;
    }
    if (video.codec === 'libx265') {
      onVideoChange({ ...video, x265: { ...COMMUNITY_CODEC_DEFAULTS.libx265 } });
    } else if (video.codec === 'libx264') {
      onVideoChange({ ...video, x264: { ...COMMUNITY_CODEC_DEFAULTS.libx264 } });
    } else if (video.codec === 'libvpx_vp9') {
      onVideoChange({ ...video, vp9: { ...COMMUNITY_CODEC_DEFAULTS.libvpx_vp9 } });
    } else if (video.codec === 'libsvtav1') {
      onVideoChange({ ...video, libsvtav1: { ...COMMUNITY_CODEC_DEFAULTS.libsvtav1 } });
    } else if (video.codec === 'prores_ks') {
      onVideoChange({ ...video, prores: { ...COMMUNITY_CODEC_DEFAULTS.prores_ks } });
    }
  };

  const activeFfmpegKey: 'x265' | 'x264' | 'vp9' | 'libsvtav1' | 'prores' | null =
    video.codec === 'libx265'
      ? 'x265'
      : video.codec === 'libx264'
        ? 'x264'
        : video.codec === 'libvpx_vp9'
          ? 'vp9'
          : video.codec === 'libsvtav1'
            ? 'libsvtav1'
            : video.codec === 'prores_ks'
              ? 'prores'
              : null;

  const updateFfmpegCodec = (patch: Partial<FfmpegCodecSettings>) => {
    if (!activeFfmpegKey) return;
    onVideoChange({
      ...video,
      [activeFfmpegKey]: {
        ...video[activeFfmpegKey],
        ...patch,
      },
    });
  };

  const getTemplateLabel = (tpl: Exclude<TritiumTemplate, 'custom'>): string => {
    if (tpl === 'small_file') return t.tplSmallFile;
    if (tpl === 'good_quality') return t.tplGoodQuality;
    if (tpl === 'balanced_hq') return t.tplBalancedHq;
    if (tpl === 'grainy_film') return t.tplGrainyFilm;
    return t.tplAnimation;
  };

  const hasDynamicHdr = Boolean(
    config.probe &&
      config.hdr.strategy === 'keep' &&
      ((config.probe.hdr.hasDolbyVision && config.hdr.preserveDolbyVisionRpu) ||
        (config.probe.hdr.hasHdr10Plus && config.hdr.preserveHdr10PlusJson))
  );

  const supportsTargetSize = codecSupportsTargetSize(video.codec);
  const rateControlMode: RateControlMode = getEffectiveRateControlMode(config);
  const isTargetSizeMode = rateControlMode === 'target_size';
  const targetSizeCfg: TargetSizeConfig = getTargetSizeConfig(config);
  const targetBudget = useMemo(
    () => (isTargetSizeMode ? computeTargetBitrateBudget(config) : null),
    [config, isTargetSizeMode]
  );
  const currentPasses: 1 | 2 = getVideoPasses(config);
  const tritiumStrategy: TritiumTargetStrategy = getTritiumTargetStrategy(config);
  const calibrationMode: CalibrationAnalysisMode = getCalibrationAnalysisMode(config);
  const isTritiumFull2Pass =
    isTargetSizeMode &&
    video.codec === 'svt_av1_tritium' &&
    tritiumStrategy === 'full_2pass_vbr';

  const handleRateControlChange = (nextMode: RateControlMode) => {
    onVideoChange({
      ...video,
      rateControlMode: nextMode,
      targetSize: video.targetSize ?? targetSizeCfg,
    });
  };

  const updateTargetSize = (patch: Partial<TargetSizeConfig>) => {
    onVideoChange({
      ...video,
      rateControlMode: 'target_size',
      targetSize: {
        ...targetSizeCfg,
        ...patch,
      },
    });
  };

  const handleTritiumStrategyChange = (nextStrategy: TritiumTargetStrategy) => {
    onVideoChange({
      ...video,
      rateControlMode: 'target_size',
      targetSize: {
        ...targetSizeCfg,
        tritiumStrategy: nextStrategy,
      },
      tritium: {
        ...video.tritium,
        passes: nextStrategy === 'full_2pass_vbr' ? 2 : 1,
      },
    });
  };

  const handleActivePassesChange = (passes: 1 | 2) => {
    if (video.codec === 'svt_av1_tritium') {
      updateTritium({ passes });
    } else if (activeFfmpegKey) {
      updateFfmpegCodec({ passes });
    }
  };

  const estimatedSegments = useMemo(() => {
    const dur = config.probe?.durationSec ?? 0;
    if (!dur || !segmentation.chunkDurationSec) return null;
    return Math.max(1, Math.round(dur / segmentation.chunkDurationSec));
  }, [config.probe?.durationSec, segmentation.chunkDurationSec]);

  return (
    <div className="flex flex-col gap-4">
      {/* Top Codec Selector + Community Optimal Reset */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="mn-field w-full sm:w-[320px]">
            <label htmlFor="video-codec" className="mn-field-label">
              {t.codecLabel}
            </label>
            <select
              id="video-codec"
              className="mn-input mn-select font-medium"
              value={video.codec}
              onChange={(e) => handleCodecChange(e.target.value as VideoCodec)}
            >
              <option value="svt_av1_tritium" disabled={config.probe?.hasVideo === false}>
                SVT-AV1-Tritium (Default · 10-bit AV1)
              </option>
              <option value="libx265" disabled={config.probe?.hasVideo === false}>
                H.265 / HEVC (FFmpeg libx265 · 10-bit)
              </option>
              <option value="libx264" disabled={config.probe?.hasVideo === false}>
                H.264 / AVC (FFmpeg libx264 · High)
              </option>
              <option value="libvpx_vp9" disabled={config.probe?.hasVideo === false}>
                VP9 (FFmpeg libvpx-vp9 · 10-bit 2-pass)
              </option>
              <option value="libsvtav1" disabled={config.probe?.hasVideo === false}>
                SVT-AV1 (FFmpeg libsvtav1 · 10-bit)
              </option>
              <option value="prores_ks" disabled={config.probe?.hasVideo === false}>
                Apple ProRes 422 HQ (FFmpeg prores_ks)
              </option>
              <option value="copy" disabled={config.probe?.hasVideo === false}>
                Copy (Video Passthrough)
              </option>
              <option value="none">{t.videoCodecNone}</option>
            </select>
          </div>

          {activeFfmpegKey && (
            <div className="text-xs text-[#9AA3B2] font-mono">
              <span className="text-[#7AB7FF] font-sans font-medium mr-1.5">
                {t.communityOptimalLabel}:
              </span>
              {video[activeFfmpegKey].communityOptimalSummary}
            </div>
          )}
        </div>

        {video.codec !== 'copy' && video.codec !== 'none' && (
          <button
            type="button"
            onClick={handleResetOptimal}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#7AB7FF] bg-[#181D26] border border-[#2C3442] hover:bg-[#202736] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {t.resetOptimal}
          </button>
        )}
      </div>

      {/* Rate Control Mode & Target File Size Strategy */}
      {supportsTargetSize && (
        <div className="border border-[#262B35] rounded-md p-3 bg-[#15181E] flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Gauge className="w-3.5 h-3.5 text-[#7AB7FF]" />
              <span className="text-xs font-semibold text-[#E8ECF2]">{t.rateControlLabel}</span>
            </div>
            <div className="inline-flex items-center rounded-md border border-[#2C3442] bg-[#101318] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => handleRateControlChange('crf')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  !isTargetSizeMode
                    ? 'bg-[#1D2738] text-[#7AB7FF] border border-[#2F4668]'
                    : 'text-[#9AA3B2] hover:text-[#E8ECF2] border border-transparent'
                }`}
              >
                {t.rateControlCrf}
              </button>
              <button
                type="button"
                onClick={() => handleRateControlChange('target_size')}
                className={`px-2.5 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                  isTargetSizeMode
                    ? 'bg-[#1D2738] text-[#7AB7FF] border border-[#2F4668]'
                    : 'text-[#9AA3B2] hover:text-[#E8ECF2] border border-transparent'
                }`}
              >
                {t.rateControlTargetSize}
              </button>
            </div>
          </div>

          {isTargetSizeMode && (
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-end gap-2.5">
                {/* Mode: Fixed MB/GB vs % of Source */}
                <div className="mn-field w-[155px]">
                  <label className="mn-field-label mn-field-label-surface">
                    {t.targetSizeLabel}
                  </label>
                  <select
                    className="mn-input mn-select text-xs"
                    value={targetSizeCfg.mode}
                    onChange={(e) =>
                      updateTargetSize({
                        mode: e.target.value === 'percent' ? 'percent' : 'fixed',
                      })
                    }
                  >
                    <option value="fixed">{t.targetSizeModeFixed}</option>
                    <option value="percent" disabled={!config.probe}>
                      {t.targetSizeModePercent}
                    </option>
                  </select>
                </div>

                {targetSizeCfg.mode === 'fixed' ? (
                  <>
                    <div className="mn-field w-[110px]">
                      <label className="mn-field-label mn-field-label-surface">
                        {targetSizeCfg.unit}
                      </label>
                      <input
                        type="number"
                        min={targetSizeCfg.unit === 'GB' ? 0.1 : 10}
                        step={targetSizeCfg.unit === 'GB' ? 0.1 : 50}
                        className="mn-input font-mono tabular-nums"
                        value={targetSizeCfg.value}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v > 0) {
                            updateTargetSize({ value: Math.round(v * 100) / 100 });
                          }
                        }}
                      />
                    </div>
                    <div className="mn-field w-[84px]">
                      <label className="mn-field-label mn-field-label-surface">
                        {t.targetSizeUnitLabel}
                      </label>
                      <select
                        className="mn-input mn-select font-mono"
                        value={targetSizeCfg.unit}
                        onChange={(e) =>
                          updateTargetSize({ unit: e.target.value as TargetSizeUnit })
                        }
                      >
                        <option value="MB">MB</option>
                        <option value="GB">GB</option>
                      </select>
                    </div>
                  </>
                ) : (
                  <div className="mn-field w-[120px]">
                    <label className="mn-field-label mn-field-label-surface">
                      % {t.targetSizeOfSource}
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={95}
                      step={5}
                      className="mn-input font-mono tabular-nums"
                      value={targetSizeCfg.percent}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v)) {
                          updateTargetSize({ percent: Math.min(95, Math.max(5, Math.round(v))) });
                        }
                      }}
                    />
                  </div>
                )}

                {/* SVT-AV1-Tritium Strategy & Analysis Depth vs FFmpeg 1-Pass/2-Pass VBR */}
                {video.codec === 'svt_av1_tritium' ? (
                  <>
                    <div className="mn-field w-[235px]">
                      <label className="mn-field-label mn-field-label-surface">
                        {t.targetStrategyLabel}
                      </label>
                      <select
                        className="mn-input mn-select text-xs"
                        value={tritiumStrategy}
                        onChange={(e) =>
                          handleTritiumStrategyChange(e.target.value as TritiumTargetStrategy)
                        }
                      >
                        <option value="global_crf">{t.strategyGlobalCrf}</option>
                        <option value="full_2pass_vbr">{t.strategyFull2PassVbr}</option>
                        <option value="vbr_1pass">{t.strategyVbr1Pass}</option>
                      </select>
                    </div>

                    {tritiumStrategy === 'global_crf' && (
                      <div className="mn-field w-[205px]">
                        <label className="mn-field-label mn-field-label-surface">
                          {t.calibrationModeLabel}
                        </label>
                        <select
                          className="mn-input mn-select text-xs"
                          value={calibrationMode}
                          onChange={(e) =>
                            updateTargetSize({
                              calibrationMode: e.target.value as CalibrationAnalysisMode,
                            })
                          }
                        >
                          <option value="fast_sample">{t.calibrationFastSample}</option>
                          <option value="full_scan">{t.calibrationFullScan}</option>
                        </select>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="mn-field w-[115px]">
                    <label className="mn-field-label mn-field-label-surface">{t.passesLabel}</label>
                    <select
                      className="mn-input mn-select font-mono"
                      value={currentPasses}
                      onChange={(e) =>
                        handleActivePassesChange(Number(e.target.value) === 2 ? 2 : 1)
                      }
                    >
                      <option value={1}>1-Pass VBR</option>
                      <option value={2}>2-Pass VBR</option>
                    </select>
                  </div>
                )}

                {/* Quick Presets */}
                <div className="flex flex-wrap items-center gap-1 ml-auto">
                  <span className="text-[11px] text-[#8E98AA] mr-1">{t.targetSizePresetsLabel}:</span>
                  {[25, 50, 70].map((pct) => {
                    const active =
                      targetSizeCfg.mode === 'percent' && targetSizeCfg.percent === pct;
                    return (
                      <button
                        key={`pct-${pct}`}
                        type="button"
                        disabled={!config.probe}
                        onClick={() => updateTargetSize({ mode: 'percent', percent: pct })}
                        className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums transition-colors disabled:opacity-35 cursor-pointer ${
                          active
                            ? 'bg-[#1D2738] text-[#7AB7FF] border border-[#2F4668] font-medium'
                            : 'bg-[#101319] text-[#CBD3DF] border border-[#262D3A] hover:border-[#3D4B63]'
                        }`}
                      >
                        {pct}%
                      </button>
                    );
                  })}
                  {(
                    [
                      { label: '700 MB', value: 700, unit: 'MB' as TargetSizeUnit },
                      { label: '2 GB', value: 2, unit: 'GB' as TargetSizeUnit },
                      { label: '4.7 GB', value: 4.7, unit: 'GB' as TargetSizeUnit },
                      { label: '8 GB', value: 8, unit: 'GB' as TargetSizeUnit },
                    ] as const
                  ).map((preset) => {
                    const active =
                      targetSizeCfg.mode === 'fixed' &&
                      targetSizeCfg.unit === preset.unit &&
                      Math.abs(targetSizeCfg.value - preset.value) < 0.01;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          updateTargetSize({
                            mode: 'fixed',
                            value: preset.value,
                            unit: preset.unit,
                          })
                        }
                        className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1D2738] text-[#7AB7FF] border border-[#2F4668] font-medium'
                            : 'bg-[#101319] text-[#CBD3DF] border border-[#262D3A] hover:border-[#3D4B63]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Bitrate Budget Breakdown Strip */}
              {targetBudget ? (
                <div
                  className={`rounded-md border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                    targetBudget.exceedsAudioBudget
                      ? 'bg-[#261816] border-[#662D2A] text-[#F87171]'
                      : 'bg-[#101319] border-[#242B37] text-[#CBD3DF]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1.5 text-[#E8ECF2] font-semibold">
                      <HardDrive className="w-3.5 h-3.5 text-[#7AB7FF]" />
                      {formatFileSize(targetBudget.targetBytes)}
                      {targetBudget.percentOfSource !== null && (
                        <span className="text-[11px] font-normal text-[#8E98AA]">
                          ({targetBudget.percentOfSource}% {t.targetSizeOfSource})
                        </span>
                      )}
                    </span>
                    <span className="text-[#566074]">→</span>
                    <span>
                      <span className="text-[#8E98AA]">{t.targetSizeBudgetVideo}: </span>
                      <strong className="text-[#7AB7FF]">
                        {targetBudget.videoBitrateKbps.toLocaleString('en-US')} kb/s
                      </strong>
                      <span className="text-[#8E98AA] ml-1">
                        ({formatFileSize(targetBudget.videoBytes)})
                      </span>
                    </span>
                    <span className="text-[#566074]">+</span>
                    <span>
                      <span className="text-[#8E98AA]">{t.targetSizeBudgetAudio}: </span>
                      <span className="text-[#34D399]">
                        {targetBudget.audioBitrateKbps.toLocaleString('en-US')} kb/s
                      </span>
                      <span className="text-[#8E98AA] ml-1">
                        ({formatFileSize(targetBudget.audioBytes)})
                      </span>
                    </span>
                    <span className="text-[#566074]">+</span>
                    <span>
                      <span className="text-[#8E98AA]">{t.targetSizeBudgetOverhead}: </span>
                      <span>
                        {formatFileSize(targetBudget.overheadBytes + targetBudget.subtitleBytes)}
                      </span>
                    </span>
                  </div>
                  {targetBudget.exceedsAudioBudget && (
                    <div className="inline-flex items-center gap-1.5 text-[11px] text-[#FBBF24]">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.targetSizeAudioExceeds}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-md border border-[#242B37] bg-[#101319] px-3 py-2 text-[11px] text-[#8E98AA]">
                  {t.targetSizeLoadFileHint}
                </div>
              )}

              {/* Tritium Target Strategy Inline Context Notice */}
              {video.codec === 'svt_av1_tritium' && tritiumStrategy === 'full_2pass_vbr' && (
                <div className="rounded-md border border-[#52401B] bg-[#231D12] px-3 py-2 flex items-start gap-2 text-[11px] text-[#F5C16C] leading-relaxed">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#F59E0B]" />
                  <span>{t.full2PassNoChunksNotice}</span>
                </div>
              )}
              {video.codec === 'svt_av1_tritium' && tritiumStrategy === 'global_crf' && (
                <div className="rounded-md border border-[#223047] bg-[#10151E] px-3 py-2 flex items-start gap-2 text-[11px] text-[#9EB5D6] leading-relaxed">
                  <Gauge className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#7AB7FF]" />
                  <span>{t.globalCrfHint}</span>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {video.codec === 'none' && (
        <div className="border border-[#262B35] rounded-md p-3.5 bg-[#15181E] flex items-start gap-2.5 text-xs text-[#CBD3DF]">
          <Volume2 className="w-4 h-4 text-[#7AB7FF] shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            <span className="font-semibold text-[#E8ECF2]">{t.videoCodecNone}</span>
            <span className="text-[#9AA3B2] leading-relaxed">
              {config.probe?.hasVideo === false
                ? t.audioOnlyInputNotice
                : t.audioOnlyVideoNotice}
            </span>
          </div>
        </div>
      )}

      {/* SVT-AV1-Tritium + Native Segmentation Unified Workspace */}
      {video.codec === 'svt_av1_tritium' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left column (7/12): SVT-AV1-Tritium Templates & Full Manual Controls */}
          <div className="xl:col-span-7 border border-[#262B35] rounded-md p-3.5 bg-[#15181E] flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h4 className="text-xs font-semibold text-[#E8ECF2]">{t.tritiumSection}</h4>
                {video.tritium.template === 'custom' && (
                  <span className="text-[10px] font-mono text-[#F59E0B] bg-[#241E12] border border-[#4D3B18] px-1.5 py-0.5 rounded">
                    {t.tplCustom}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {TEMPLATE_KEYS.map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => applyTritiumTemplate(tpl)}
                    className={`px-2 py-1 text-[11px] rounded transition-colors whitespace-nowrap cursor-pointer ${
                      video.tritium.template === tpl
                        ? 'bg-[#1D2738] text-[#7AB7FF] border border-[#2F4668] font-medium'
                        : 'text-[#9AA3B2] hover:text-[#E8ECF2] border border-transparent'
                    }`}
                  >
                    {getTemplateLabel(tpl)}
                  </button>
                ))}
              </div>
            </div>

            {/* Primary row: Preset, CRF, Passes, Tune */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.presetLabel}</label>
                <input
                  type="number"
                  min={0}
                  max={13}
                  className="mn-input font-mono tabular-nums"
                  value={video.tritium.preset}
                  onChange={(e) =>
                    updateTritium({
                      preset: Math.min(13, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                />
              </div>

              <div className={`mn-field ${isTargetSizeMode ? 'opacity-45' : ''}`}>
                <label className="mn-field-label mn-field-label-surface">{t.crfLabel}</label>
                <input
                  type="number"
                  min={1}
                  max={63}
                  disabled={isTargetSizeMode}
                  className="mn-input font-mono tabular-nums"
                  value={video.tritium.crf}
                  onChange={(e) =>
                    updateTritium({
                      crf: Math.min(63, Math.max(1, Number(e.target.value) || 30)),
                    })
                  }
                />
              </div>

              <div className={`mn-field ${isTargetSizeMode ? 'opacity-45' : ''}`}>
                <label className="mn-field-label mn-field-label-surface">{t.passesLabel}</label>
                <select
                  disabled={isTargetSizeMode}
                  className="mn-input mn-select font-mono"
                  value={video.tritium.passes}
                  onChange={(e) =>
                    updateTritium({ passes: Number(e.target.value) === 2 ? 2 : 1 })
                  }
                >
                  <option value={1}>1-Pass</option>
                  <option value={2}>2-Pass</option>
                </select>
              </div>

              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.tuneLabel}</label>
                <select
                  className="mn-input mn-select"
                  value={video.tritium.tune}
                  onChange={(e) => updateTritium({ tune: Number(e.target.value) })}
                >
                  <option value={0}>0 · VQ (Visual)</option>
                  <option value={1}>1 · PSNR</option>
                  <option value={2}>2 · SSIM</option>
                  <option value={3}>3 · Subjective SSIM</option>
                  <option value={6}>6 · Film Grain (Tritium)</option>
                </select>
              </div>
            </div>

            {/* Core SVT-AV1 row: Lookahead, Fast Decode, Keyint, Film Grain */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.lookaheadLabel}</label>
                <input
                  type="number"
                  min={-1}
                  max={120}
                  className="mn-input font-mono tabular-nums"
                  value={video.tritium.lookahead ?? -1}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    updateTritium({
                      lookahead: Number.isFinite(v) ? Math.min(120, Math.max(-1, v)) : -1,
                    });
                  }}
                />
              </div>

              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.fastDecodeLabel}</label>
                <select
                  className="mn-input mn-select font-mono"
                  value={video.tritium.fastDecode ?? 0}
                  onChange={(e) => updateTritium({ fastDecode: Number(e.target.value) || 0 })}
                >
                  <option value={0}>0 · Off (Default)</option>
                  <option value={1}>1 · Fast</option>
                  <option value={2}>2 · Faster</option>
                  <option value={3}>3 · Fastest</option>
                </select>
              </div>

              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.keyintLabel}</label>
                <input
                  type="number"
                  min={-1}
                  max={600}
                  className="mn-input font-mono tabular-nums"
                  value={video.tritium.keyint ?? -1}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    updateTritium({
                      keyint: Number.isFinite(v) ? Math.min(600, Math.max(-1, v)) : -1,
                    });
                  }}
                />
              </div>

              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.filmGrain}</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  className="mn-input font-mono tabular-nums"
                  value={video.tritium.filmGrain}
                  onChange={(e) =>
                    updateTritium({
                      filmGrain: Math.min(50, Math.max(0, Number(e.target.value) || 0)),
                    })
                  }
                />
              </div>
            </div>

            {/* Psychovisual tuning row: Variance Boost & Sharpness/AC-Bias/QM */}
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.varianceStrength}</label>
                <input
                  type="number"
                  min={1}
                  max={4}
                  disabled={!video.tritium.enableVarianceBoost}
                  className="mn-input font-mono tabular-nums"
                  value={video.tritium.varianceBoostStrength}
                  onChange={(e) =>
                    updateTritium({
                      varianceBoostStrength: Math.min(4, Math.max(1, Number(e.target.value) || 2)),
                    })
                  }
                />
              </div>

              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.varianceOctile}</label>
                <input
                  type="number"
                  min={1}
                  max={8}
                  disabled={!video.tritium.enableVarianceBoost}
                  className="mn-input font-mono tabular-nums"
                  value={video.tritium.varianceOctile}
                  onChange={(e) =>
                    updateTritium({
                      varianceOctile: Math.min(8, Math.max(1, Number(e.target.value) || 5)),
                    })
                  }
                />
              </div>

              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.varianceCurve}</label>
                <select
                  disabled={!video.tritium.enableVarianceBoost}
                  className="mn-input mn-select font-mono"
                  value={video.tritium.varianceBoostCurve}
                  onChange={(e) => updateTritium({ varianceBoostCurve: Number(e.target.value) })}
                >
                  <option value={0}>0 (Default)</option>
                  <option value={1}>1 (Low)</option>
                  <option value={2}>2 (Aggressive)</option>
                  <option value={3}>3 (HDR PQ)</option>
                </select>
              </div>

              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.sharpness}</label>
                <input
                  type="number"
                  min={-7}
                  max={7}
                  className="mn-input font-mono tabular-nums"
                  value={video.tritium.sharpness}
                  onChange={(e) =>
                    updateTritium({
                      sharpness: Math.min(7, Math.max(-7, Number(e.target.value) || 0)),
                    })
                  }
                />
              </div>

              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.acBias}</label>
                <input
                  type="number"
                  min={0}
                  max={8}
                  step={0.1}
                  className="mn-input font-mono tabular-nums"
                  value={video.tritium.acBias}
                  onChange={(e) =>
                    updateTritium({
                      acBias: Math.min(8, Math.max(0, Number(e.target.value) || 1)),
                    })
                  }
                />
              </div>

              <div className="mn-field">
                <label className="mn-field-label mn-field-label-surface">{t.qmMin}</label>
                <input
                  type="number"
                  min={0}
                  max={15}
                  disabled={!video.tritium.enableQm}
                  className="mn-input font-mono tabular-nums"
                  value={video.tritium.qmMin}
                  onChange={(e) =>
                    updateTritium({
                      qmMin: Math.min(15, Math.max(0, Number(e.target.value) || 4)),
                    })
                  }
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#CBD3DF]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-[#7AB7FF]"
                  checked={video.tritium.enableVarianceBoost}
                  onChange={(e) => updateTritium({ enableVarianceBoost: e.target.checked })}
                />
                {t.varianceBoost}
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-[#7AB7FF]"
                  checked={video.tritium.adaptiveFilmGrain}
                  onChange={(e) => updateTritium({ adaptiveFilmGrain: e.target.checked })}
                />
                {t.adaptiveFilmGrain}
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-[#7AB7FF]"
                  checked={video.tritium.sharpTx}
                  onChange={(e) => updateTritium({ sharpTx: e.target.checked })}
                />
                {t.sharpTx}
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-[#7AB7FF]"
                  checked={video.tritium.enableQm}
                  onChange={(e) => updateTritium({ enableQm: e.target.checked })}
                />
                {t.enableQm}
              </label>
            </div>

            <div className="mn-field">
              <label className="mn-field-label mn-field-label-surface">{t.extraParams}</label>
              <input
                type="text"
                placeholder="--enable-restoration 1 --enable-cdef 1"
                className="mn-input font-mono text-xs"
                value={video.tritium.extraParams}
                onChange={(e) => updateTritium({ extraParams: e.target.value })}
              />
            </div>
          </div>

          {/* Right column (5/12): Native FFmpeg + Tritium Segmentation & Recovery */}
          <div className="xl:col-span-5 border border-[#262B35] rounded-md p-3.5 bg-[#15181E] flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#7AB7FF]" />
                <h4 className="text-xs font-semibold text-[#E8ECF2]">{t.segmentationSection}</h4>
              </div>
              <label
                className={`inline-flex items-center gap-2 text-xs text-[#7AB7FF] font-medium ${
                  isTritiumFull2Pass ? 'opacity-45 pointer-events-none' : 'cursor-pointer'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={isTritiumFull2Pass}
                  className="accent-[#7AB7FF]"
                  checked={segmentation.enabled}
                  onChange={(e) => updateSegmentation({ enabled: e.target.checked })}
                />
                {t.segmentationToggleOn}
              </label>
            </div>

            {isTritiumFull2Pass && (
              <div className="rounded-md border border-[#52401B] bg-[#231D12] px-2.5 py-1.5 flex items-center gap-2 text-[11px] text-[#F5C16C]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-[#F59E0B]" />
                <span>{t.segmentationBypassed2Pass}</span>
              </div>
            )}

            <div
              className={`flex flex-col gap-3 transition-opacity ${
                segmentation.enabled && !isTritiumFull2Pass
                  ? 'opacity-100'
                  : 'opacity-45 pointer-events-none'
              }`}
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="mn-field">
                  <label className="mn-field-label mn-field-label-surface">{t.workers}</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    className="mn-input font-mono tabular-nums"
                    value={segmentation.workers}
                    onChange={(e) =>
                      updateSegmentation({
                        workers: Math.min(8, Math.max(1, Number(e.target.value) || 2)),
                      })
                    }
                  />
                </div>

                <div className="mn-field">
                  <label className="mn-field-label mn-field-label-surface">
                    {t.chunkDurationLabel}
                  </label>
                  <select
                    className="mn-input mn-select font-mono"
                    value={segmentation.chunkDurationSec}
                    onChange={(e) =>
                      updateSegmentation({ chunkDurationSec: Number(e.target.value) || 60 })
                    }
                  >
                    <option value={30}>{t.chunkDuration30}</option>
                    <option value={60}>{t.chunkDuration60}</option>
                    <option value={120}>{t.chunkDuration120}</option>
                    <option value={180}>{t.chunkDuration180}</option>
                  </select>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#CBD3DF] cursor-pointer">
                <input
                  type="checkbox"
                  className="accent-[#7AB7FF]"
                  checked={segmentation.autoResume}
                  onChange={(e) => updateSegmentation({ autoResume: e.target.checked })}
                />
                {t.enableAutoResume}
              </label>

              <div className="rounded-md border border-[#242B37] bg-[#101319] p-2.5 flex flex-col gap-2 text-[11px] text-[#9AA3B2] leading-relaxed">
                <p>{t.segmentationHint}</p>
                <div className="flex items-start gap-1.5 text-[#CBD3DF]">
                  <ShieldCheck
                    className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                      hasDynamicHdr ? 'text-[#22C55E]' : 'text-[#7AB7FF]'
                    }`}
                  />
                  <span>
                    {t.segmentationHdrNote}
                    {estimatedSegments !== null && (
                      <span className="font-mono text-[#7AB7FF] ml-1.5">
                        (~{estimatedSegments} seg.)
                      </span>
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Community-Optimized FFmpeg Codecs (x265, x264, VP9, libsvtav1, ProRes) */}
      {activeFfmpegKey && (
        <div className="border border-[#262B35] rounded-md p-3.5 bg-[#15181E] flex flex-col gap-3">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="mn-field">
              <label className="mn-field-label mn-field-label-surface">{t.presetLabel}</label>
              {activeFfmpegKey === 'x265' || activeFfmpegKey === 'x264' ? (
                <select
                  className="mn-input mn-select font-mono"
                  value={video[activeFfmpegKey].preset}
                  onChange={(e) => updateFfmpegCodec({ preset: e.target.value })}
                >
                  {['ultrafast', 'fast', 'medium', 'slow', 'slower', 'veryslow'].map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              ) : activeFfmpegKey === 'prores' ? (
                <select
                  className="mn-input mn-select font-mono"
                  value={video.prores.preset}
                  onChange={(e) => updateFfmpegCodec({ preset: e.target.value })}
                >
                  <option value="0">0 · Proxy</option>
                  <option value="1">1 · LT</option>
                  <option value="2">2 · Standard 422</option>
                  <option value="3">3 · HQ 422 (Optimal)</option>
                  <option value="4">4 · 4444</option>
                </select>
              ) : (
                <input
                  type="text"
                  className="mn-input font-mono tabular-nums"
                  value={video[activeFfmpegKey].preset}
                  onChange={(e) => updateFfmpegCodec({ preset: e.target.value })}
                />
              )}
            </div>

            {activeFfmpegKey !== 'prores' && (
              <div className={`mn-field ${isTargetSizeMode ? 'opacity-45' : ''}`}>
                <label className="mn-field-label mn-field-label-surface">{t.crfLabel}</label>
                <input
                  type="number"
                  min={0}
                  max={63}
                  disabled={isTargetSizeMode}
                  className="mn-input font-mono tabular-nums"
                  value={video[activeFfmpegKey].crf}
                  onChange={(e) =>
                    updateFfmpegCodec({ crf: Math.max(0, Number(e.target.value) || 19) })
                  }
                />
              </div>
            )}

            <div className="mn-field">
              <label className="mn-field-label mn-field-label-surface">{t.bitDepth}</label>
              <select
                className="mn-input mn-select font-mono"
                value={video[activeFfmpegKey].bitDepth}
                onChange={(e) =>
                  updateFfmpegCodec({ bitDepth: Number(e.target.value) === 10 ? 10 : 8 })
                }
              >
                <option value={10}>10-bit</option>
                <option value={8}>8-bit</option>
              </select>
            </div>

            <div className="mn-field">
              <label className="mn-field-label mn-field-label-surface">{t.passesLabel}</label>
              <select
                className="mn-input mn-select font-mono"
                value={video[activeFfmpegKey].passes}
                onChange={(e) =>
                  updateFfmpegCodec({ passes: Number(e.target.value) === 2 ? 2 : 1 })
                }
              >
                <option value={1}>1-Pass</option>
                <option value={2}>2-Pass</option>
              </select>
            </div>

            <div className="mn-field">
              <label className="mn-field-label mn-field-label-surface">{t.tuneLabel}</label>
              <input
                type="text"
                className="mn-input font-mono"
                value={video[activeFfmpegKey].tune}
                onChange={(e) => updateFfmpegCodec({ tune: e.target.value })}
              />
            </div>
          </div>

          <div className="mn-field">
            <label className="mn-field-label mn-field-label-surface">{t.extraParams}</label>
            <input
              type="text"
              className="mn-input font-mono text-xs"
              value={video[activeFfmpegKey].extraParams}
              onChange={(e) => updateFfmpegCodec({ extraParams: e.target.value })}
            />
          </div>
        </div>
      )}

      {/* Live Generated CLI Command Preview */}
      <div className="border border-[#242933] rounded-md px-3 py-2 bg-[#0D0F13] flex items-start gap-2">
        <Terminal className="w-3.5 h-3.5 text-[#7AB7FF] shrink-0 mt-0.5" />
        <div className="min-w-0 flex-1">
          <div className="text-[11px] text-[#6E7787] mb-0.5">{t.cliPreview}</div>
          <code className="block font-mono text-[11px] text-[#B8C4D8] break-all leading-relaxed">
            {cliCommand}
          </code>
        </div>
      </div>
    </div>
  );
};
