import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crop,
  FlipHorizontal2,
  FlipVertical2,
  Maximize2,
  Minimize2,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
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
import { tauriIsFullscreen, tauriSetFullscreen } from '../utils/tauriBridge.ts';
import { VideoPreviewStage, type CropHandle } from './VideoPreviewStage.tsx';

interface FullscreenPreviewModalProps {
  probe: MediaProbeInfo;
  hdr?: HdrConfig;
  videoDisabled?: boolean;
  filters: FilterConfig;
  previewTimeSec: number;
  frameSrc: string;
  imgError: boolean;
  compareOriginalSdr: boolean;
  autocropLoading: boolean;
  t: Record<string, string>;
  onImgError: () => void;
  onToggleCompareSdr: () => void;
  onPreviewTimeChange: (sec: number) => void;
  onFiltersChange: (next: FilterConfig) => void;
  onRunAutocrop: () => void;
  onUndoAutocrop: () => void;
  onResetCrop: () => void;
  onClose: () => void;
}

export const FullscreenPreviewModal: React.FC<FullscreenPreviewModalProps> = ({
  probe,
  hdr,
  videoDisabled = false,
  filters,
  previewTimeSec,
  frameSrc,
  imgError,
  compareOriginalSdr,
  autocropLoading,
  t,
  onImgError,
  onToggleCompareSdr,
  onPreviewTimeChange,
  onFiltersChange,
  onRunAutocrop,
  onUndoAutocrop,
  onResetCrop,
  onClose,
}) => {
  const [overlayCollapsed, setOverlayCollapsed] = useState(false);
  const [activeDragHandle, setActiveDragHandle] = useState<CropHandle | null>(null);
  const [isOsFullscreen, setIsOsFullscreen] = useState(false);

  const dims = useMemo(
    () => computePlannedDimensions(probe.width, probe.height, filters),
    [probe.width, probe.height, filters]
  );

  const maxSec = Math.max(1, Math.floor(probe.durationSec || 1));
  const isSdrToHdrMode = Boolean(
    !videoDisabled && probe.hdr.format === 'SDR' && hdr?.strategy === 'sdr_to_hdr' && hdr.sdrToHdr
  );
  const deinterlaceActive = filters.deinterlace !== 'none';
  const isDraggingCrop = activeDragHandle !== null;

  // Sync native/web fullscreen status on mount & fullscreenchange events
  useEffect(() => {
    let active = true;
    void tauriIsFullscreen().then((fs) => {
      if (active) setIsOsFullscreen(fs);
    });
    const onFsChange = () => {
      setIsOsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      active = false;
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const handleClose = useCallback(async () => {
    try {
      const currentlyFs = await tauriIsFullscreen();
      if (currentlyFs) {
        await tauriSetFullscreen(false);
      }
    } catch {
      // ignore
    }
    onClose();
  }, [onClose]);

  const handleToggleOsFullscreen = useCallback(async () => {
    const next = !isOsFullscreen;
    const result = await tauriSetFullscreen(next);
    setIsOsFullscreen(result);
  }, [isOsFullscreen]);

  const stepPreviewTime = useCallback(
    (delta: number) => {
      const next = Math.max(0, Math.min(maxSec, Math.round(previewTimeSec + delta)));
      if (next !== previewTimeSec) {
        onPreviewTimeChange(next);
      }
    },
    [maxSec, onPreviewTimeChange, previewTimeSec]
  );

  // Keyboard shortcuts while studio is open (ignored when editing numeric/select inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isFormField =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'SELECT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable);

      if (e.key === 'Escape') {
        e.preventDefault();
        if (isOsFullscreen) {
          void tauriSetFullscreen(false).then(setIsOsFullscreen);
        } else {
          void handleClose();
        }
        return;
      }

      if (isFormField) return;

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        void handleToggleOsFullscreen();
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setOverlayCollapsed((prev) => !prev);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        stepPreviewTime(e.shiftKey ? -5 : -1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        stepPreviewTime(e.shiftKey ? 5 : 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleClose, handleToggleOsFullscreen, isOsFullscreen, stepPreviewTime]);

  const updateCropField = (field: keyof CropValues, raw: string) => {
    const parsed = Math.max(0, parseInt(raw || '0', 10) || 0);
    let maxAllowed = 4000;
    if (dims.rotatedWidth > 16 && dims.rotatedHeight > 16) {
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

  const applyRotate = (nextRotate: RotateMode) => {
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
  };

  const applyFlip = (nextFlip: FlipMode) => {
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
  };

  const resizeOptions: Array<{ value: ResizePreset; label: string }> = useMemo(() => {
    const vert = dims.isVertical;
    return [
      { value: 'original', label: t.resizeOriginal },
      { value: '4k', label: vert ? '4K (2160×3840)' : '4K (3840×2160)' },
      { value: '1440p', label: vert ? '1440p (1440×2560)' : '1440p (2560×1440)' },
      { value: '1080p', label: vert ? '1080p (1080×1920)' : '1080p (1920×1080)' },
      { value: '720p', label: vert ? '720p (720×1280)' : '720p (1280×720)' },
      { value: '480p', label: vert ? '480p (480×854)' : '480p (854×480)' },
      { value: 'custom', label: t.resizeCustom },
    ];
  }, [dims.isVertical, t.resizeOriginal, t.resizeCustom]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.fullscreenPreview}
      className="fixed inset-0 z-50 bg-[#07090C] flex flex-col overflow-hidden select-none"
    >
      {/* Full-Canvas Interactive Precision Crop Stage */}
      <div className="relative flex-1 min-h-0 w-full h-full">
        <VideoPreviewStage
          probe={probe}
          hdr={hdr}
          videoDisabled={videoDisabled}
          filters={filters}
          previewTimeSec={previewTimeSec}
          frameSrc={frameSrc}
          imgError={imgError}
          compareOriginalSdr={compareOriginalSdr}
          isFullscreen
          t={t}
          onImgError={onImgError}
          onFiltersChange={onFiltersChange}
          onActiveHandleChange={setActiveDragHandle}
        />

        {/* Top-Left: Translucent Liquid Matte Technical Readout */}
        <div
          className={`absolute top-3 left-4 z-20 mn-liquid-matte-bar rounded-xl px-3 py-1.5 text-xs font-mono tabular-nums text-[#E8ECF2] flex items-center gap-2 transition-opacity duration-150 ${
            isDraggingCrop ? 'opacity-20 pointer-events-none' : 'opacity-100'
          }`}
        >
          <span>
            {dims.outputWidth}×{dims.outputHeight}
          </span>
          <span className="text-white/25">·</span>
          <span className="text-[#CBD5E5]">
            {isSdrToHdrMode && hdr?.sdrToHdr
              ? `${t.sdr2hdrPreviewBadge} (${
                  hdr.sdrToHdr.transfer === 'hlg' ? 'HLG' : `${hdr.sdrToHdr.peakNits} nits`
                })`
              : probe.hdr.format}
          </span>
          {isSdrToHdrMode && hdr?.sdrToHdr?.previewEnabled && (
            <>
              <span className="text-white/25">·</span>
              <button
                type="button"
                onClick={onToggleCompareSdr}
                className="text-[11px] font-sans font-medium text-[#7AB7FF] hover:text-[#A8D0FF] transition-colors cursor-pointer"
              >
                {compareOriginalSdr ? t.sdr2hdrOriginalLabel : 'A/B'}
              </button>
            </>
          )}
          {deinterlaceActive && (
            <>
              <span className="text-white/25">·</span>
              <span className="text-[#7AB7FF] font-sans text-[11px]">
                {filters.deinterlace.replace('_', ' ').toUpperCase()}
              </span>
            </>
          )}
        </div>

        {/* Top-Right: Monitor Fullscreen + Close Studio Liquid Matte Controls */}
        <div
          className={`absolute top-3 right-4 z-20 flex items-center gap-2 transition-opacity duration-150 ${
            isDraggingCrop ? 'opacity-20 pointer-events-none' : 'opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              void handleToggleOsFullscreen();
            }}
            title={`${isOsFullscreen ? t.exitMonitorFullscreen : t.monitorFullscreen} (F)`}
            className="mn-liquid-matte-bar rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#E8ECF2] hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isOsFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-[#7AB7FF]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-[#7AB7FF]" />
            )}
            <span>{isOsFullscreen ? t.exitMonitorFullscreen : t.monitorFullscreen}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              void handleClose();
            }}
            title={`${t.exitFullscreen} (Esc)`}
            className="mn-liquid-matte-bar rounded-xl px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#E8ECF2] hover:text-white hover:border-white/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5 text-[#CBD5E5]" />
            <span>{t.exitFullscreen}</span>
          </button>
        </div>

        {/* Bottom-Right (above Timeline Bar): Collapsible Apple Liquid Matte All-Filters Overlay */}
        <div
          className={`absolute right-4 bottom-[74px] z-20 transition-opacity duration-150 ${
            isDraggingCrop ? 'opacity-10 pointer-events-none' : 'opacity-100'
          }`}
        >
          {overlayCollapsed ? (
            <button
              type="button"
              onClick={() => setOverlayCollapsed(false)}
              title={`${t.showFiltersOverlay} (H)`}
              className="mn-liquid-matte rounded-2xl px-3.5 py-2 inline-flex items-center gap-2 text-xs font-medium text-[#EEF2F8] hover:border-white/25 transition-colors cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#7AB7FF]" />
              <span>{t.filtersTitle}</span>
              {!isCropZero(filters.crop) && (
                <span className="font-mono tabular-nums text-[11px] text-[#7AB7FF]">
                  {dims.croppedWidth}×{dims.croppedHeight}
                </span>
              )}
            </button>
          ) : (
            <div className="mn-liquid-matte rounded-2xl w-[312px] max-h-[calc(100vh-154px)] overflow-y-auto p-3.5 flex flex-col gap-3 text-xs text-[#E8ECF2]">
              {/* Overlay Header */}
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-white/10">
                <div className="flex items-center gap-2 min-w-0">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#7AB7FF] shrink-0" />
                  <span className="font-semibold text-[13px] tracking-tight text-[#F2F6FC] truncate">
                    {t.filtersTitle}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOverlayCollapsed(true)}
                  title={`${t.hideFiltersOverlay} (H)`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] text-[#B8C4D8] hover:text-white hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>{t.hideFiltersOverlay}</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Crop Actions & 2x2 Pixel Inputs */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#B8C4D8]">{t.cropTitle}</span>
                  <span className="text-[11px] font-mono tabular-nums text-[#7AB7FF]">
                    {dims.croppedWidth}×{dims.croppedHeight}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={autocropLoading}
                    onClick={onRunAutocrop}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium bg-[#7AB7FF]/20 text-[#A8D1FF] border border-[#7AB7FF]/35 hover:bg-[#7AB7FF]/30 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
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
                      className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-[11px] font-medium bg-amber-500/15 text-amber-300 border border-amber-400/30 hover:bg-amber-500/25 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      {t.undoAutocrop}
                    </button>
                  )}

                  {!isCropZero(filters.crop) && (
                    <button
                      type="button"
                      onClick={onResetCrop}
                      className="inline-flex items-center px-2 py-1.5 rounded-lg text-[11px] font-medium text-[#CBD5E5] bg-white/6 border border-white/12 hover:bg-white/12 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {t.resetCrop}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { key: 'left', label: t.left },
                      { key: 'right', label: t.right },
                      { key: 'top', label: t.top },
                      { key: 'bottom', label: t.bottom },
                    ] as const
                  ).map((item) => (
                    <label key={item.key} className="flex flex-col gap-1">
                      <span className="text-[10px] text-[#9EA9BC]">{item.label}</span>
                      <input
                        type="number"
                        min={0}
                        step={2}
                        className="mn-liquid-input px-2 py-1 text-xs font-mono tabular-nums text-center w-full"
                        value={filters.crop[item.key]}
                        onChange={(e) => updateCropField(item.key, e.target.value)}
                      />
                    </label>
                  ))}
                </div>
                <p className="text-[10px] text-[#8E9AB0] leading-snug">{t.shiftSymmetryHint}</p>
              </div>

              <div className="h-px bg-white/10" />

              {/* Quick Tactile Rotate & Flip */}
              <div className="flex flex-col gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#B8C4D8]">{t.rotate}</span>
                  <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-black/35 border border-white/10">
                    {(
                      [
                        { value: 'none', label: '0°', icon: null },
                        { value: '90ccw', label: '90°', icon: 'ccw' },
                        { value: '90cw', label: '90°', icon: 'cw' },
                        { value: '180', label: '180°', icon: null },
                      ] as const
                    ).map((opt) => {
                      const active = filters.rotate === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => applyRotate(opt.value)}
                          className={`py-1 px-1.5 rounded-md text-[11px] font-mono inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#7AB7FF]/25 text-[#E8F3FF] border border-[#7AB7FF]/45'
                              : 'text-[#B4C0D4] hover:text-white hover:bg-white/8 border border-transparent'
                          }`}
                        >
                          {opt.icon === 'ccw' && <RotateCcw className="w-3 h-3" />}
                          {opt.icon === 'cw' && <RotateCw className="w-3 h-3" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#B8C4D8]">{t.flip}</span>
                  <div className="grid grid-cols-4 gap-1 p-0.5 rounded-lg bg-black/35 border border-white/10">
                    {(
                      [
                        { value: 'none', label: 'Off', icon: null },
                        { value: 'horizontal', label: 'H', icon: 'h' },
                        { value: 'vertical', label: 'V', icon: 'v' },
                        { value: 'both', label: 'H+V', icon: null },
                      ] as const
                    ).map((opt) => {
                      const active = filters.flip === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => applyFlip(opt.value)}
                          className={`py-1 px-1.5 rounded-md text-[11px] font-mono inline-flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#7AB7FF]/25 text-[#E8F3FF] border border-[#7AB7FF]/45'
                              : 'text-[#B4C0D4] hover:text-white hover:bg-white/8 border border-transparent'
                          }`}
                        >
                          {opt.icon === 'h' && <FlipHorizontal2 className="w-3 h-3" />}
                          {opt.icon === 'v' && <FlipVertical2 className="w-3 h-3" />}
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="h-px bg-white/10" />

              {/* Deinterlace & Resize */}
              <div className="flex flex-col gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#B8C4D8]">{t.deinterlace}</span>
                  <select
                    className="mn-liquid-input mn-select px-2.5 py-1.5 text-xs w-full"
                    value={filters.deinterlace}
                    onChange={(e) =>
                      onFiltersChange({
                        ...filters,
                        deinterlace: e.target.value as DeinterlaceMode,
                      })
                    }
                  >
                    <option value="none">{t.deintNone}</option>
                    <option value="yadif_normal">{t.deintYadifNormal}</option>
                    <option value="yadif_bob">{t.deintYadifBob}</option>
                    <option value="bwdif">{t.deintBwdif}</option>
                    <option value="w3fdif">{t.deintW3fdif}</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-[#B8C4D8]">{t.resize}</span>
                  <select
                    className="mn-liquid-input mn-select px-2.5 py-1.5 text-xs w-full"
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
                </label>

                {filters.resizePreset === 'custom' && (
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-[#9EA9BC]">{t.width}</span>
                      <input
                        type="number"
                        min={16}
                        step={2}
                        className="mn-liquid-input px-2 py-1 text-xs font-mono tabular-nums text-center w-full"
                        value={filters.customWidth}
                        onChange={(e) =>
                          onFiltersChange({
                            ...filters,
                            customWidth: Math.max(16, parseInt(e.target.value || '0', 10) || 16),
                          })
                        }
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[10px] text-[#9EA9BC]">{t.height}</span>
                      <input
                        type="number"
                        min={16}
                        step={2}
                        className="mn-liquid-input px-2 py-1 text-xs font-mono tabular-nums text-center w-full"
                        value={filters.customHeight}
                        onChange={(e) =>
                          onFiltersChange({
                            ...filters,
                            customHeight: Math.max(16, parseInt(e.target.value || '0', 10) || 16),
                          })
                        }
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Translucent Apple Liquid Matte Timeline Scrubber */}
        <div
          className={`absolute bottom-3 left-4 right-4 z-20 mn-liquid-matte-bar rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5 transition-opacity duration-150 ${
            isDraggingCrop ? 'opacity-10 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => stepPreviewTime(-5)}
              className="px-2 py-1 rounded-lg text-[11px] font-mono tabular-nums text-[#CBD5E5] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="-5s"
            >
              -5s
            </button>
            <button
              type="button"
              onClick={() => stepPreviewTime(-1)}
              className="p-1 rounded-lg text-[#CBD5E5] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="-1s"
              aria-label="-1s"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          </div>

          <span className="text-xs text-[#E8ECF2] font-mono tabular-nums whitespace-nowrap shrink-0">
            {formatDuration(previewTimeSec)}
          </span>

          <input
            type="range"
            min={0}
            max={maxSec}
            step={1}
            value={Math.min(previewTimeSec, maxSec)}
            onChange={(e) => onPreviewTimeChange(Number(e.target.value))}
            aria-label="Fullscreen preview timeline scrub"
            className="flex-1 h-1.5 accent-[#7AB7FF] bg-white/18 rounded-full cursor-pointer"
          />

          <span className="text-xs text-[#9EA9BC] font-mono tabular-nums whitespace-nowrap shrink-0">
            {formatDuration(probe.durationSec)}
          </span>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => stepPreviewTime(1)}
              className="p-1 rounded-lg text-[#CBD5E5] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="+1s"
              aria-label="+1s"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => stepPreviewTime(5)}
              className="px-2 py-1 rounded-lg text-[11px] font-mono tabular-nums text-[#CBD5E5] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              title="+5s"
            >
              +5s
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
