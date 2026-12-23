import React, { useEffect, useMemo, useState } from 'react';
import { Crop, Maximize2, RotateCcw, ScanLine, Sparkles } from 'lucide-react';
import { getLocalFrameUrl } from '../services/apiClient.ts';
import type {
  CropValues,
  DeinterlaceMode,
  FilterConfig,
  FlipMode,
  HdrConfig,
  MediaProbeInfo,
  ResizePreset,
  RotateMode,
} from '../types/encoder.ts';
import {
  computePlannedDimensions,
  formatDuration,
  isCropZero,
  remapCropForOrientationChange,
} from '../utils/encoderMath.ts';
import { FullscreenPreviewModal } from './FullscreenPreviewModal.tsx';
import { VideoPreviewStage } from './VideoPreviewStage.tsx';

interface PreviewFiltersPanelProps {
  probe: MediaProbeInfo | null;
  hdr?: HdrConfig;
  videoDisabled?: boolean;
  filters: FilterConfig;
  previewTimeSec: number;
  autocropLoading: boolean;
  t: Record<string, string>;
  onPreviewTimeChange: (sec: number) => void;
  onFiltersChange: (next: FilterConfig) => void;
  onRunAutocrop: () => void;
  onUndoAutocrop: () => void;
  onResetCrop: () => void;
}

export const PreviewFiltersPanel: React.FC<PreviewFiltersPanelProps> = ({
  probe,
  hdr,
  videoDisabled = false,
  filters,
  previewTimeSec,
  autocropLoading,
  t,
  onPreviewTimeChange,
  onFiltersChange,
  onRunAutocrop,
  onUndoAutocrop,
  onResetCrop,
}) => {
  const [imgError, setImgError] = useState(false);
  const [compareOriginalSdr, setCompareOriginalSdr] = useState(false);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);

  const dims = useMemo(() => {
    if (!probe) return null;
    return computePlannedDimensions(probe.width, probe.height, filters);
  }, [probe, filters]);

  const isAudioOnlyInput = Boolean(probe && probe.hasVideo === false);
  const filtersInactive = isAudioOnlyInput || videoDisabled;
  const isSdrToHdrMode = Boolean(
    !isAudioOnlyInput &&
      !videoDisabled &&
      probe &&
      probe.hdr.format === 'SDR' &&
      hdr?.strategy === 'sdr_to_hdr' &&
      hdr.sdrToHdr
  );
  const deinterlaceActive = filters.deinterlace !== 'none';

  const [debouncedPreviewTimeSec, setDebouncedPreviewTimeSec] = useState(previewTimeSec);

  // Debounce rapid timeline slider drags so full-res 4K PNG extraction stays responsive
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedPreviewTimeSec(previewTimeSec);
    }, 110);
    return () => window.clearTimeout(timer);
  }, [previewTimeSec]);

  // Reset immediately when loading a new file
  useEffect(() => {
    setDebouncedPreviewTimeSec(previewTimeSec);
  }, [probe?.filePath]);

  const previewHdrOptions = useMemo(() => {
    if (!probe || isAudioOnlyInput || probe.hdr.format === 'SDR') {
      return { hdrMode: 'none' as const };
    }
    const isDovi5 = /^\s*(?:profile\s*)?5(?:\b|\.)/i.test(probe.hdr.dolbyVisionProfile || '');
    const hdrMode = isDovi5
      ? ('dovi5' as const)
      : probe.hdr.format === 'HLG' ||
          probe.hdr.colorTransfer.toLowerCase().includes('arib-std-b67')
        ? ('hlg' as const)
        : ('pq' as const);

    const rawAlgo = hdr?.strategy === 'tonemap_sdr' ? hdr.toneMapAlgorithm : 'hable';
    const toneMapAlgorithm: 'hable' | 'mobius' | 'reinhard' =
      rawAlgo === 'mobius' || rawAlgo === 'reinhard' ? rawAlgo : 'hable';
    const targetPeakNits =
      hdr?.strategy === 'tonemap_sdr' && hdr.targetPeakNits ? hdr.targetPeakNits : 100;

    return { hdrMode, toneMapAlgorithm, targetPeakNits };
  }, [probe, isAudioOnlyInput, hdr?.strategy, hdr?.toneMapAlgorithm, hdr?.targetPeakNits]);

  const frameSrc = useMemo(() => {
    if (!probe || isAudioOnlyInput || !probe.filePath) return '';
    return getLocalFrameUrl(
      probe.filePath,
      debouncedPreviewTimeSec,
      filters.deinterlace,
      previewHdrOptions
    );
  }, [probe, isAudioOnlyInput, debouncedPreviewTimeSec, filters.deinterlace, previewHdrOptions]);

  useEffect(() => {
    setImgError(false);
  }, [frameSrc]);

  useEffect(() => {
    if (!isSdrToHdrMode) {
      setCompareOriginalSdr(false);
    }
  }, [isSdrToHdrMode]);

  useEffect(() => {
    if (!probe || isAudioOnlyInput) {
      setFullscreenOpen(false);
    }
  }, [probe, isAudioOnlyInput]);

  const updateCropField = (field: keyof CropValues, raw: string) => {
    const parsed = Math.max(0, parseInt(raw || '0', 10) || 0);
    let maxAllowed = 4000;
    if (dims && dims.rotatedWidth > 16 && dims.rotatedHeight > 16) {
      if (field === 'left') maxAllowed = Math.max(0, dims.rotatedWidth - filters.crop.right - 16);
      else if (field === 'right') maxAllowed = Math.max(0, dims.rotatedWidth - filters.crop.left - 16);
      else if (field === 'top') maxAllowed = Math.max(0, dims.rotatedHeight - filters.crop.bottom - 16);
      else if (field === 'bottom') maxAllowed = Math.max(0, dims.rotatedHeight - filters.crop.top - 16);
    }
    const val = Math.min(maxAllowed, parsed);
    onFiltersChange({
      ...filters,
      crop: {
        ...filters.crop,
        [field]: val,
      },
    });
  };

  const resizeOptions: Array<{ value: ResizePreset; label: string }> = useMemo(() => {
    const vert = dims?.isVertical ?? false;
    return [
      { value: 'original', label: t.resizeOriginal },
      { value: '4k', label: vert ? '4K (2160×3840 · 9:16)' : '4K UHD (3840×2160)' },
      { value: '1440p', label: vert ? '1440p (1440×2560 · 9:16)' : '1440p QHD (2560×1440)' },
      { value: '1080p', label: vert ? '1080p (1080×1920 · 9:16)' : '1080p FHD (1920×1080)' },
      { value: '720p', label: vert ? '720p (720×1280 · 9:16)' : '720p HD (1280×720)' },
      { value: '480p', label: vert ? '480p (480×854 · 9:16)' : '480p SD (854×480)' },
      { value: 'custom', label: t.resizeCustom },
    ];
  }, [dims?.isVertical, t.resizeOriginal, t.resizeCustom]);

  const canOpenFullscreen = Boolean(probe && !isAudioOnlyInput);

  return (
    <>
      <section className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] gap-4 items-stretch">
        {/* Left: Expandable Framed Video Preview Viewport */}
        <div className="flex flex-col gap-2 min-w-0 min-h-0 flex-1">
          <div className="relative flex-1 min-h-[290px] border border-[#525866] bg-[#0B0D10] overflow-hidden select-none">
            <VideoPreviewStage
              probe={probe}
              hdr={hdr}
              videoDisabled={videoDisabled}
              filters={filters}
              previewTimeSec={previewTimeSec}
              frameSrc={frameSrc}
              imgError={imgError}
              compareOriginalSdr={compareOriginalSdr}
              t={t}
              onImgError={() => setImgError(true)}
              onFiltersChange={onFiltersChange}
              onDoubleClickStage={canOpenFullscreen ? () => setFullscreenOpen(true) : undefined}
            />

            {/* Top-left technical readout when frame is loaded */}
            {probe && !isAudioOnlyInput && dims && (
              <div className="absolute top-2 left-2.5 px-2 py-0.5 bg-black/75 text-[11px] font-mono tabular-nums text-[#D4DCE8] flex items-center gap-2">
                <span className="pointer-events-none">
                  {dims.outputWidth}×{dims.outputHeight}
                </span>
                <span className="pointer-events-none text-[#6E7787]">·</span>
                <span className="pointer-events-none">
                  {isSdrToHdrMode && hdr?.sdrToHdr
                    ? `${t.sdr2hdrPreviewBadge} (${
                        hdr.sdrToHdr.transfer === 'hlg' ? 'HLG' : `${hdr.sdrToHdr.peakNits} nits`
                      })`
                    : probe.hdr.format}
                </span>
                {isSdrToHdrMode && hdr?.sdrToHdr?.previewEnabled && (
                  <>
                    <span className="pointer-events-none text-[#6E7787]">·</span>
                    <button
                      type="button"
                      onClick={() => setCompareOriginalSdr((prev) => !prev)}
                      className="text-[10px] font-sans font-medium text-[#7AB7FF] hover:underline cursor-pointer"
                    >
                      {compareOriginalSdr ? t.sdr2hdrOriginalLabel : 'A/B'}
                    </button>
                  </>
                )}
                {deinterlaceActive && (
                  <>
                    <span className="pointer-events-none text-[#6E7787]">·</span>
                    <span className="pointer-events-none text-[#7AB7FF]">
                      {t.deintPreviewActive} ({filters.deinterlace.replace('_', ' ').toUpperCase()})
                    </span>
                  </>
                )}
              </div>
            )}

            {/* Top-right Fullscreen Precision Studio button */}
            {canOpenFullscreen && (
              <button
                type="button"
                onClick={() => setFullscreenOpen(true)}
                title={t.fullscreenPreview}
                className="absolute top-2 right-2.5 z-10 mn-liquid-matte-bar rounded-lg px-2.5 py-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#E8ECF2] hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Maximize2 className="w-3 h-3 text-[#7AB7FF]" />
                <span>{t.fullscreenPreview}</span>
              </button>
            )}
          </div>

          {/* Timeline Scrubber directly below preview */}
          <div className="flex items-center gap-3 px-0.5 shrink-0">
            <span className="text-xs text-[#9AA3B2] font-mono tabular-nums whitespace-nowrap shrink-0">
              {t.previewFrameTime}: {formatDuration(previewTimeSec)}
            </span>
            <input
              type="range"
              min={0}
              max={Math.max(1, Math.floor(probe?.durationSec ?? 100))}
              step={1}
              value={Math.min(previewTimeSec, Math.floor(probe?.durationSec ?? 100))}
              disabled={!probe || isAudioOnlyInput}
              onChange={(e) => {
                setImgError(false);
                onPreviewTimeChange(Number(e.target.value));
              }}
              aria-label="Preview timeline scrub"
              className="flex-1 h-1.5 accent-[#7AB7FF] bg-[#2C313C] rounded cursor-pointer disabled:opacity-40"
            />
            <span className="text-xs text-[#6E7787] font-mono tabular-nums whitespace-nowrap shrink-0">
              {formatDuration(probe?.durationSec ?? 0)}
            </span>
          </div>
        </div>

        {/* Right: Outlined Material/Fluent Filters Panel */}
        <div
          className={`flex flex-col gap-3.5 min-w-0 pr-0.5 transition-opacity ${
            filtersInactive ? 'opacity-45 pointer-events-none' : ''
          }`}
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#E8ECF2]">{t.filtersTitle}</h3>
            {probe?.isInterlaced && filters.deinterlace === 'none' && (
              <span className="text-[11px] text-[#F59E0B] flex items-center gap-1">
                <ScanLine className="w-3.5 h-3.5" />
                {t.interlaced}
              </span>
            )}
          </div>

          {/* Deinterlace */}
          <div className="mn-field">
            <label htmlFor="flt-deinterlace" className="mn-field-label">
              {t.deinterlace}
            </label>
            <select
              id="flt-deinterlace"
              className="mn-input mn-select"
              value={filters.deinterlace}
              onChange={(e) => {
                setImgError(false);
                onFiltersChange({
                  ...filters,
                  deinterlace: e.target.value as DeinterlaceMode,
                });
              }}
            >
              <option value="none">{t.deintNone}</option>
              <option value="yadif_normal">{t.deintYadifNormal}</option>
              <option value="yadif_bob">{t.deintYadifBob}</option>
              <option value="bwdif">{t.deintBwdif}</option>
              <option value="w3fdif">{t.deintW3fdif}</option>
            </select>
          </div>

          {/* Flip & Rotate row */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="mn-field">
              <label htmlFor="flt-flip" className="mn-field-label">
                {t.flip}
              </label>
              <select
                id="flt-flip"
                className="mn-input mn-select"
                value={filters.flip}
                onChange={(e) => {
                  const nextFlip = e.target.value as FlipMode;
                  onFiltersChange({
                    ...filters,
                    flip: nextFlip,
                    crop: remapCropForOrientationChange(
                      filters.crop,
                      filters.rotate,
                      filters.flip,
                      filters.rotate,
                      nextFlip
                    ),
                    previousCropBeforeAutocrop: filters.previousCropBeforeAutocrop
                      ? remapCropForOrientationChange(
                          filters.previousCropBeforeAutocrop,
                          filters.rotate,
                          filters.flip,
                          filters.rotate,
                          nextFlip
                        )
                      : null,
                  });
                }}
              >
                <option value="none">{t.flipNone}</option>
                <option value="horizontal">{t.flipH}</option>
                <option value="vertical">{t.flipV}</option>
                <option value="both">{t.flipBoth}</option>
              </select>
            </div>

            <div className="mn-field">
              <label htmlFor="flt-rotate" className="mn-field-label">
                {t.rotate}
              </label>
              <select
                id="flt-rotate"
                className="mn-input mn-select"
                value={filters.rotate}
                onChange={(e) => {
                  const nextRotate = e.target.value as RotateMode;
                  onFiltersChange({
                    ...filters,
                    rotate: nextRotate,
                    crop: remapCropForOrientationChange(
                      filters.crop,
                      filters.rotate,
                      filters.flip,
                      nextRotate,
                      filters.flip
                    ),
                    previousCropBeforeAutocrop: filters.previousCropBeforeAutocrop
                      ? remapCropForOrientationChange(
                          filters.previousCropBeforeAutocrop,
                          filters.rotate,
                          filters.flip,
                          nextRotate,
                          filters.flip
                        )
                      : null,
                  });
                }}
              >
                <option value="none">{t.rotateNone}</option>
                <option value="90cw">{t.rotate90cw}</option>
                <option value="90ccw">{t.rotate90ccw}</option>
                <option value="180">{t.rotate180}</option>
              </select>
            </div>
          </div>

          {/* Orientation-aware Resize */}
          <div className="mn-field">
            <label htmlFor="flt-resize" className="mn-field-label">
              {t.resize}
            </label>
            <select
              id="flt-resize"
              className="mn-input mn-select"
              value={filters.resizePreset}
              onChange={(e) =>
                onFiltersChange({
                  ...filters,
                  resizePreset: e.target.value as ResizePreset,
                })
              }
            >
              {resizeOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {filters.resizePreset === 'custom' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="mn-field">
                <label htmlFor="flt-cw" className="mn-field-label">
                  {t.width}
                </label>
                <input
                  id="flt-cw"
                  type="number"
                  min={16}
                  step={2}
                  className="mn-input font-mono tabular-nums text-center"
                  value={filters.customWidth}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      customWidth: Math.max(16, parseInt(e.target.value || '0', 10) || 16),
                    })
                  }
                />
              </div>
              <div className="mn-field">
                <label htmlFor="flt-ch" className="mn-field-label">
                  {t.height}
                </label>
                <input
                  id="flt-ch"
                  type="number"
                  min={16}
                  step={2}
                  className="mn-input font-mono tabular-nums text-center"
                  value={filters.customHeight}
                  onChange={(e) =>
                    onFiltersChange({
                      ...filters,
                      customHeight: Math.max(16, parseInt(e.target.value || '0', 10) || 16),
                    })
                  }
                />
              </div>
            </div>
          )}

          {/* Crop section with Autocrop + Undo Autocrop + Reset(0) + 2x2 Grid */}
          <div className="flex flex-col gap-2.5 pt-0.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#E8ECF2]">{t.cropTitle}</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={!probe || autocropLoading}
                onClick={onRunAutocrop}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#1D2738] text-[#7AB7FF] border border-[#2C3E5A] hover:bg-[#243248] transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {autocropLoading ? (
                  <Sparkles className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Crop className="w-3.5 h-3.5" />
                )}
                {autocropLoading ? t.autocropRunning : t.autocrop}
              </button>

              {filters.autocropApplied && filters.previousCropBeforeAutocrop && (
                <button
                  type="button"
                  onClick={onUndoAutocrop}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#251E18] text-[#F59E0B] border border-[#523E24] hover:bg-[#31271E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  {t.undoAutocrop}
                </button>
              )}

              {!isCropZero(filters.crop) && (
                <button
                  type="button"
                  onClick={onResetCrop}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium text-[#9AA3B2] border border-[#2C313C] hover:text-[#E8ECF2] hover:border-[#4A5263] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {t.resetCrop}
                </button>
              )}
            </div>

            {/* 2x2 Floating-label Crop Numeric Grid: Left / Right, Top / Bottom */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="mn-field">
                <label htmlFor="crop-left" className="mn-field-label">
                  {t.left}
                </label>
                <input
                  id="crop-left"
                  type="number"
                  min={0}
                  step={2}
                  className="mn-input font-mono tabular-nums text-center"
                  value={filters.crop.left}
                  onChange={(e) => updateCropField('left', e.target.value)}
                />
              </div>

              <div className="mn-field">
                <label htmlFor="crop-right" className="mn-field-label">
                  {t.right}
                </label>
                <input
                  id="crop-right"
                  type="number"
                  min={0}
                  step={2}
                  className="mn-input font-mono tabular-nums text-center"
                  value={filters.crop.right}
                  onChange={(e) => updateCropField('right', e.target.value)}
                />
              </div>

              <div className="mn-field">
                <label htmlFor="crop-top" className="mn-field-label">
                  {t.top}
                </label>
                <input
                  id="crop-top"
                  type="number"
                  min={0}
                  step={2}
                  className="mn-input font-mono tabular-nums text-center"
                  value={filters.crop.top}
                  onChange={(e) => updateCropField('top', e.target.value)}
                />
              </div>

              <div className="mn-field">
                <label htmlFor="crop-bottom" className="mn-field-label">
                  {t.bottom}
                </label>
                <input
                  id="crop-bottom"
                  type="number"
                  min={0}
                  step={2}
                  className="mn-input font-mono tabular-nums text-center"
                  value={filters.crop.bottom}
                  onChange={(e) => updateCropField('bottom', e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Fullscreen Precision Crop & Liquid Matte Filters Studio */}
      {fullscreenOpen && probe && !isAudioOnlyInput && (
        <FullscreenPreviewModal
          probe={probe}
          hdr={hdr}
          videoDisabled={videoDisabled}
          filters={filters}
          previewTimeSec={previewTimeSec}
          frameSrc={frameSrc}
          imgError={imgError}
          compareOriginalSdr={compareOriginalSdr}
          autocropLoading={autocropLoading}
          t={t}
          onImgError={() => setImgError(true)}
          onToggleCompareSdr={() => setCompareOriginalSdr((prev) => !prev)}
          onPreviewTimeChange={(sec) => {
            setImgError(false);
            onPreviewTimeChange(sec);
          }}
          onFiltersChange={onFiltersChange}
          onRunAutocrop={onRunAutocrop}
          onUndoAutocrop={onUndoAutocrop}
          onResetCrop={onResetCrop}
          onClose={() => setFullscreenOpen(false)}
        />
      )}
    </>
  );
};
