import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Film, Play, SlidersHorizontal, X } from 'lucide-react';
import type { TranslationDictionary } from '../data/i18n.ts';
import type {
  CalibrationAnalysisMode,
  EncoderConfig,
  QueueJob,
  RateControlMode,
  TargetSizeUnit,
  TritiumTargetStrategy,
  VideoConfig,
} from '../types/encoder.ts';
import {
  codecSupportsTargetSize,
  computeTargetBitrateBudget,
  formatFileSize,
  getCalibrationAnalysisMode,
  getEffectiveRateControlMode,
  getTargetSizeConfig,
  getTritiumTargetStrategy,
  getVideoPasses,
} from '../utils/encoderMath.ts';

interface RedoVideoModalProps {
  job: QueueJob | null;
  currentEditorVideo: VideoConfig;
  t: TranslationDictionary;
  onConfirm: (jobId: string, nextVideo: VideoConfig, autoStart: boolean) => void;
  onClose: () => void;
}

const QUICK_PERCENTS = [25, 50, 70];
const QUICK_FIXED: Array<{ label: string; value: number; unit: TargetSizeUnit }> = [
  { label: '700 MB', value: 700, unit: 'MB' },
  { label: '2 GB', value: 2, unit: 'GB' },
  { label: '4.7 GB', value: 4.7, unit: 'GB' },
  { label: '8 GB', value: 8, unit: 'GB' },
];

export const RedoVideoModal: React.FC<RedoVideoModalProps> = ({
  job,
  currentEditorVideo,
  t,
  onConfirm,
  onClose,
}) => {
  const [draftVideo, setDraftVideo] = useState<VideoConfig>(() =>
    job ? JSON.parse(JSON.stringify(job.config.video)) : JSON.parse(JSON.stringify(currentEditorVideo))
  );
  const [submitting, setSubmitting] = useState(false);

  const previewConfig: EncoderConfig | null = useMemo(() => {
    if (!job) return null;
    return { ...job.config, video: draftVideo };
  }, [job, draftVideo]);

  if (!job || !previewConfig) return null;

  const supportsTargetSize = codecSupportsTargetSize(draftVideo.codec);
  const rateControlMode: RateControlMode = getEffectiveRateControlMode(previewConfig);
  const targetCfg = getTargetSizeConfig(previewConfig);
  const passes = getVideoPasses(previewConfig);
  const tritiumStrategy: TritiumTargetStrategy = getTritiumTargetStrategy(previewConfig);
  const calibrationMode: CalibrationAnalysisMode = getCalibrationAnalysisMode(previewConfig);
  const budget =
    rateControlMode === 'target_size' ? computeTargetBitrateBudget(previewConfig) : null;
  const sourceBytes = job.config.probe?.fileSizeBytes ?? 0;

  const currentCrf =
    draftVideo.codec === 'svt_av1_tritium'
      ? draftVideo.tritium.crf
      : draftVideo.codec === 'libx265'
        ? draftVideo.x265.crf
        : draftVideo.codec === 'libx264'
          ? draftVideo.x264.crf
          : draftVideo.codec === 'libvpx_vp9'
            ? draftVideo.vp9.crf
            : draftVideo.codec === 'libsvtav1'
              ? draftVideo.libsvtav1.crf
              : 24;

  const crfBounds =
    draftVideo.codec === 'svt_av1_tritium' ||
    draftVideo.codec === 'libsvtav1' ||
    draftVideo.codec === 'libvpx_vp9'
      ? { min: 1, max: 63 }
      : { min: 0, max: 51 };

  const setCrf = (raw: number) => {
    const val = Math.min(crfBounds.max, Math.max(crfBounds.min, Math.round(raw)));
    setDraftVideo((prev) => {
      if (prev.codec === 'svt_av1_tritium') {
        return { ...prev, tritium: { ...prev.tritium, crf: val, template: 'custom' } };
      }
      if (prev.codec === 'libx265') {
        return { ...prev, x265: { ...prev.x265, crf: val } };
      }
      if (prev.codec === 'libx264') {
        return { ...prev, x264: { ...prev.x264, crf: val } };
      }
      if (prev.codec === 'libvpx_vp9') {
        return { ...prev, vp9: { ...prev.vp9, crf: val } };
      }
      if (prev.codec === 'libsvtav1') {
        return { ...prev, libsvtav1: { ...prev.libsvtav1, crf: val } };
      }
      return prev;
    });
  };

  const setPasses = (nextPasses: 1 | 2) => {
    setDraftVideo((prev) => {
      if (prev.codec === 'svt_av1_tritium') {
        return { ...prev, tritium: { ...prev.tritium, passes: nextPasses } };
      }
      if (prev.codec === 'libx265') {
        return { ...prev, x265: { ...prev.x265, passes: nextPasses } };
      }
      if (prev.codec === 'libx264') {
        return { ...prev, x264: { ...prev.x264, passes: nextPasses } };
      }
      if (prev.codec === 'libvpx_vp9') {
        return { ...prev, vp9: { ...prev.vp9, passes: nextPasses } };
      }
      if (prev.codec === 'libsvtav1') {
        return { ...prev, libsvtav1: { ...prev.libsvtav1, passes: nextPasses } };
      }
      return prev;
    });
  };

  const setTargetPatch = (patch: Partial<typeof targetCfg>) => {
    setDraftVideo((prev) => ({
      ...prev,
      rateControlMode: 'target_size',
      targetSize: { ...getTargetSizeConfig({ ...job.config, video: prev }), ...patch },
    }));
  };

  const setTritiumStrategy = (nextStrategy: TritiumTargetStrategy) => {
    setDraftVideo((prev) => ({
      ...prev,
      rateControlMode: 'target_size',
      targetSize: {
        ...getTargetSizeConfig({ ...job.config, video: prev }),
        tritiumStrategy: nextStrategy,
      },
      tritium: {
        ...prev.tritium,
        passes: nextStrategy === 'full_2pass_vbr' ? 2 : 1,
      },
    }));
  };

  const keptItems: string[] = [];
  if (job.cachedAudioCount && job.cachedAudioCount > 0) {
    keptItems.push(`${job.cachedAudioCount} ${t.tabAudio.toLowerCase()}`);
  }
  if (job.hasCachedRpu) keptItems.push('Dolby Vision RPU');
  if (job.hasCachedHdr10p) keptItems.push('HDR10+ JSON');

  const handleSubmit = (autoStart: boolean) => {
    setSubmitting(true);
    onConfirm(job.id, draftVideo, autoStart);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-[#161A22] border border-[#343C4C] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[#252B36] flex items-center justify-between gap-3 bg-[#13171F]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Film className="w-4 h-4 text-[#7AB7FF] shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-[#E8ECF2] truncate">
                {t.redoVideoTitle}
              </h3>
              <p className="text-[11px] font-mono text-[#8E98AA] truncate">{job.inputName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancelAction}
            className="p-1 text-[#8E98AA] hover:text-[#E8ECF2] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-4 text-xs">
          <p className="text-[#9AA3B2] leading-relaxed">{t.redoVideoSubtitle}</p>

          {/* Preserved artifacts banner */}
          <div className="rounded-md bg-[#12221B] border border-[#244A39] px-3.5 py-2.5 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
            <div className="text-[#B8ECD7] leading-snug">
              {keptItems.length > 0 ? (
                <>
                  <span className="font-semibold">{t.redoVideoKeptAudio}</span>{' '}
                  <span className="font-mono text-[#6EE7B7]">{keptItems.join(' · ')}</span>
                </>
              ) : (
                <span>{t.redoVideoKeptStreams}</span>
              )}
            </div>
          </div>

          {/* Source vs previous estimate readout when available */}
          {(sourceBytes > 0 || (job.estimatedSizeBytes && job.estimatedSizeBytes > 0)) && (
            <div className="rounded-md bg-[#12161E] border border-[#262C38] px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
              <span className="text-[#8E98AA]">{t.redoVideoSourceVsEst}:</span>
              <div className="flex items-center gap-2">
                {sourceBytes > 0 && (
                  <span className="text-[#CBD3DF]">{formatFileSize(sourceBytes)}</span>
                )}
                {job.estimatedSizeBytes && job.estimatedSizeBytes > 0 && (
                  <>
                    <span className="text-[#566073]">→</span>
                    <span
                      className={
                        job.oversizedState === 'oversized'
                          ? 'text-[#EF4444] font-semibold'
                          : job.oversizedState === 'warning'
                            ? 'text-[#F59E0B] font-semibold'
                            : 'text-[#9EC5FE]'
                      }
                    >
                      {t.estSizePrefix} {formatFileSize(job.estimatedSizeBytes)}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Rate Control Switcher */}
          {supportsTargetSize && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#CBD3DF] font-medium">{t.rateControlLabel}</span>
                <button
                  type="button"
                  onClick={() => setDraftVideo(JSON.parse(JSON.stringify(currentEditorVideo)))}
                  className="inline-flex items-center gap-1.5 text-[11px] text-[#7AB7FF] hover:text-[#A5CEFF] cursor-pointer"
                >
                  <SlidersHorizontal className="w-3 h-3" />
                  {t.redoVideoUseCurrentTab}
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDraftVideo((prev) => ({ ...prev, rateControlMode: 'crf' }))
                  }
                  className={`px-3 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                    rateControlMode === 'crf'
                      ? 'bg-[#192638] border-[#4A7CC2] text-[#E8ECF2]'
                      : 'bg-[#12151C] border-[#282F3D] text-[#9AA3B2] hover:text-[#E8ECF2]'
                  }`}
                >
                  {t.rateControlCrf}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraftVideo((prev) => ({
                      ...prev,
                      rateControlMode: 'target_size',
                      targetSize: getTargetSizeConfig({ ...job.config, video: prev }),
                    }))
                  }
                  className={`px-3 py-2 rounded-md border text-xs font-medium transition-colors cursor-pointer ${
                    rateControlMode === 'target_size'
                      ? 'bg-[#192638] border-[#4A7CC2] text-[#E8ECF2]'
                      : 'bg-[#12151C] border-[#282F3D] text-[#9AA3B2] hover:text-[#E8ECF2]'
                  }`}
                >
                  {t.rateControlTargetSize}
                </button>
              </div>
            </div>
          )}

          {/* CRF Controls */}
          {rateControlMode === 'crf' && draftVideo.codec !== 'copy' && draftVideo.codec !== 'prores_ks' && (
            <div className="rounded-md bg-[#12161E] border border-[#262C38] p-3.5 flex flex-col gap-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-[#9AA3B2]">CRF ({crfBounds.min}–{crfBounds.max})</label>
                  <input
                    type="number"
                    min={crfBounds.min}
                    max={crfBounds.max}
                    value={currentCrf}
                    onChange={(e) => setCrf(Number(e.target.value))}
                    className="bg-[#171B23] border border-[#323947] rounded px-2.5 py-1.5 text-sm font-mono tabular-nums text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
                  />
                </div>

                {draftVideo.codec === 'svt_av1_tritium' && (
                  <>
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-[#9AA3B2]">Preset (0–13)</label>
                      <input
                        type="number"
                        min={0}
                        max={13}
                        value={draftVideo.tritium.preset}
                        onChange={(e) =>
                          setDraftVideo((prev) => ({
                            ...prev,
                            tritium: {
                              ...prev.tritium,
                              preset: Math.min(13, Math.max(0, Number(e.target.value) || 0)),
                            },
                          }))
                        }
                        className="bg-[#171B23] border border-[#323947] rounded px-2.5 py-1.5 text-sm font-mono tabular-nums text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] text-[#9AA3B2]">{t.workers}</label>
                      <input
                        type="number"
                        min={1}
                        max={8}
                        value={draftVideo.segmentation.workers}
                        onChange={(e) =>
                          setDraftVideo((prev) => ({
                            ...prev,
                            segmentation: {
                              ...prev.segmentation,
                              workers: Math.min(8, Math.max(1, Number(e.target.value) || 1)),
                            },
                          }))
                        }
                        className="bg-[#171B23] border border-[#323947] rounded px-2.5 py-1.5 text-sm font-mono tabular-nums text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
                      />
                    </div>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-[#8E98AA]">{t.redoVideoCrfNudgeHint}</span>
                {[2, 4, 6].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => setCrf(currentCrf + delta)}
                    className="px-2 py-0.5 rounded bg-[#1A2130] border border-[#2F3E57] text-[#9EC5FE] font-mono text-[11px] hover:bg-[#232D42] cursor-pointer"
                  >
                    +{delta} CRF
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Target File Size Controls */}
          {rateControlMode === 'target_size' && supportsTargetSize && (
            <div className="rounded-md bg-[#12161E] border border-[#262C38] p-3.5 flex flex-col gap-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] text-[#9AA3B2]">{t.targetSizeLabel}</label>
                  <select
                    value={targetCfg.mode}
                    onChange={(e) =>
                      setTargetPatch({
                        mode: e.target.value === 'percent' ? 'percent' : 'fixed',
                      })
                    }
                    className="bg-[#171B23] border border-[#323947] rounded px-2.5 py-1.5 text-xs text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
                  >
                    <option value="percent">{t.targetSizeModePercent}</option>
                    <option value="fixed">{t.targetSizeModeFixed}</option>
                  </select>
                </div>

                {targetCfg.mode === 'percent' ? (
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-[#9AA3B2]">{t.targetSizeModePercent}</label>
                    <input
                      type="number"
                      min={5}
                      max={95}
                      value={targetCfg.percent}
                      onChange={(e) =>
                        setTargetPatch({
                          percent: Math.min(95, Math.max(5, Number(e.target.value) || 50)),
                        })
                      }
                      className="bg-[#171B23] border border-[#323947] rounded px-2.5 py-1.5 text-sm font-mono tabular-nums text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-[#9AA3B2]">{t.targetSizeLabel}</label>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min={1}
                        step="0.1"
                        value={targetCfg.value}
                        onChange={(e) =>
                          setTargetPatch({
                            value: Math.max(1, Number(e.target.value) || 100),
                          })
                        }
                        className="flex-1 min-w-0 bg-[#171B23] border border-[#323947] rounded px-2 py-1.5 text-sm font-mono tabular-nums text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
                      />
                      <select
                        value={targetCfg.unit}
                        onChange={(e) =>
                          setTargetPatch({
                            unit: e.target.value === 'GB' ? 'GB' : 'MB',
                          })
                        }
                        className="bg-[#171B23] border border-[#323947] rounded px-2 py-1.5 text-xs font-mono text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
                      >
                        <option value="MB">MB</option>
                        <option value="GB">GB</option>
                      </select>
                    </div>
                  </div>
                )}

                {draftVideo.codec === 'svt_av1_tritium' ? (
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-[#9AA3B2]">{t.targetStrategyLabel}</label>
                    <select
                      value={tritiumStrategy}
                      onChange={(e) =>
                        setTritiumStrategy(e.target.value as TritiumTargetStrategy)
                      }
                      className="bg-[#171B23] border border-[#323947] rounded px-2.5 py-1.5 text-xs text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
                    >
                      <option value="global_crf">{t.strategyGlobalCrf}</option>
                      <option value="full_2pass_vbr">{t.strategyFull2PassVbr}</option>
                      <option value="vbr_1pass">{t.strategyVbr1Pass}</option>
                    </select>
                  </div>
                ) : (
                  <div className="flex flex-col gap-1">
                    <label className="text-[11px] text-[#9AA3B2]">{t.passesLabel}</label>
                    <select
                      value={passes}
                      onChange={(e) => setPasses(Number(e.target.value) === 2 ? 2 : 1)}
                      className="bg-[#171B23] border border-[#323947] rounded px-2.5 py-1.5 text-xs text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
                    >
                      <option value={1}>1-Pass VBR</option>
                      <option value={2}>2-Pass VBR</option>
                    </select>
                  </div>
                )}
              </div>

              {draftVideo.codec === 'svt_av1_tritium' && tritiumStrategy === 'global_crf' && (
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] text-[#9AA3B2]">{t.calibrationModeLabel}</label>
                    <select
                      value={calibrationMode}
                      onChange={(e) =>
                        setTargetPatch({
                          calibrationMode: e.target.value as CalibrationAnalysisMode,
                        })
                      }
                      className="bg-[#171B23] border border-[#323947] rounded px-2.5 py-1 text-xs text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
                    >
                      <option value="fast_sample">{t.calibrationFastSample}</option>
                      <option value="full_scan">{t.calibrationFullScan}</option>
                    </select>
                  </div>
                  <p className="text-[11px] text-[#9EB5D6] leading-snug">{t.globalCrfHint}</p>
                </div>
              )}

              {draftVideo.codec === 'svt_av1_tritium' && tritiumStrategy === 'full_2pass_vbr' && (
                <div className="rounded border border-[#52401B] bg-[#231D12] px-2.5 py-1.5 flex items-start gap-2 text-[11px] text-[#F5C16C] leading-snug">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#F59E0B]" />
                  <span>{t.full2PassNoChunksNotice}</span>
                </div>
              )}

              {/* Quick size presets */}
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_PERCENTS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setTargetPatch({ mode: 'percent', percent: pct })}
                    className={`px-2 py-0.5 rounded font-mono text-[11px] border cursor-pointer ${
                      targetCfg.mode === 'percent' && targetCfg.percent === pct
                        ? 'bg-[#1D2D44] border-[#4A7CC2] text-[#E8ECF2]'
                        : 'bg-[#171C26] border-[#2C3342] text-[#9AA3B2] hover:text-[#E8ECF2]'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
                {QUICK_FIXED.map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() =>
                      setTargetPatch({ mode: 'fixed', value: p.value, unit: p.unit })
                    }
                    className={`px-2 py-0.5 rounded font-mono text-[11px] border cursor-pointer ${
                      targetCfg.mode === 'fixed' &&
                      targetCfg.value === p.value &&
                      targetCfg.unit === p.unit
                        ? 'bg-[#1D2D44] border-[#4A7CC2] text-[#E8ECF2]'
                        : 'bg-[#171C26] border-[#2C3342] text-[#9AA3B2] hover:text-[#E8ECF2]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {/* Live bitrate budget breakdown */}
              {budget && (
                <div className="rounded bg-[#171C26] border border-[#2B3344] px-3 py-2 flex flex-col gap-1 font-mono text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[#CBD3DF]">
                    <span>
                      {t.targetSizeLabel}:{' '}
                      <strong className="text-[#E8ECF2]">{formatFileSize(budget.targetBytes)}</strong>
                    </span>
                    <span>
                      {t.targetSizeBudgetVideo}:{' '}
                      <strong className="text-[#7AB7FF]">
                        {budget.videoBitrateKbps.toLocaleString('en-US')} kb/s
                      </strong>
                    </span>
                  </div>
                  <div className="text-[10px] text-[#8E98AA]">
                    {t.targetSizeBudgetAudio}: {formatFileSize(budget.audioBytes)} ·{' '}
                    {t.targetSizeBudgetOverhead}:{' '}
                    {formatFileSize(budget.overheadBytes + budget.subtitleBytes)}
                  </div>
                  {budget.exceedsAudioBudget && (
                    <div className="flex items-center gap-1.5 text-[#EF4444] text-[11px] font-sans mt-0.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>{t.targetSizeAudioExceeds}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#252B36] bg-[#13171F] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-md text-xs font-medium text-[#9AA3B2] border border-[#2C3240] hover:text-[#E8ECF2] cursor-pointer"
          >
            {t.cancelAction}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(false)}
            className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-[#1B202B] text-[#CBD3DF] border border-[#343C4E] hover:bg-[#232A38] cursor-pointer"
          >
            {t.redoVideoSavePausedBtn}
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => handleSubmit(true)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md text-xs font-semibold bg-[#1B2C44] text-[#7AB7FF] border border-[#365D91] hover:bg-[#233958] cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {t.redoVideoStartBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
