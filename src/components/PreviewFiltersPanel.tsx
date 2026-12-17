import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Crop, Film, RotateCcw, ScanLine, Sparkles, Volume2 } from 'lucide-react';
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
import { processSdrToHdrPreviewRgba } from '../utils/sdrToHdr.ts';

type CropHandle = 'top' | 'bottom' | 'left' | 'right' | 'nw' | 'ne' | 'sw' | 'se';

interface DragSession {
  handle: CropHandle;
  startX: number;
  startY: number;
  startCrop: CropValues;
  stageWidth: number;
  stageHeight: number;
  rotatedWidth: number;
  rotatedHeight: number;
}

function clampEven(val: number, min: number, max: number): number {
  const clamped = Math.max(min, Math.min(max, val));
  const even = Math.round(clamped / 2) * 2;
  return Math.max(min, Math.min(max, even));
}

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
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [activeHandle, setActiveHandle] = useState<CropHandle | null>(null);
  const [stageHovered, setStageHovered] = useState(false);
  const [compareOriginalSdr, setCompareOriginalSdr] = useState(false);
  const [hdrCanvasReady, setHdrCanvasReady] = useState(false);
  const [hdrCanvasTainted, setHdrCanvasTainted] = useState(false);
  const [mediaRevision, setMediaRevision] = useState(0);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const hdrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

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
  const showSdrToHdrPreview = Boolean(
    isSdrToHdrMode && hdr?.sdrToHdr?.previewEnabled && !compareOriginalSdr
  );

  const frameSrc = useMemo(() => {
    if (!probe || isAudioOnlyInput || !probe.filePath) return '';
    return getLocalFrameUrl(probe.filePath, previewTimeSec, filters.deinterlace);
  }, [probe, isAudioOnlyInput, previewTimeSec, filters.deinterlace]);

  useEffect(() => {
    setImgError(false);
    setHdrCanvasReady(false);
    setHdrCanvasTainted(false);
  }, [frameSrc]);

  useEffect(() => {
    if (!isSdrToHdrMode) {
      setCompareOriginalSdr(false);
    }
  }, [isSdrToHdrMode]);

  // Real-time O(1) LUT SDR -> HDR preview renderer (Rec.709 sRGB safe, never applies BT.2020 matrix on screen)
  useEffect(() => {
    if (!showSdrToHdrPreview || !hdr?.sdrToHdr) {
      setHdrCanvasReady(false);
      return;
    }
    const canvas = hdrCanvasRef.current;
    const srcEl = imgRef.current;
    if (!canvas || !srcEl) return;

    const raf = window.requestAnimationFrame(() => {
      const natW = srcEl.naturalWidth;
      const natH = srcEl.naturalHeight;
      if (!natW || !natH) return;

      const maxDim = 960;
      const scale = Math.min(1, maxDim / Math.max(natW, natH));
      const w = Math.max(2, Math.round(natW * scale));
      const h = Math.max(2, Math.round(natH * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;

      try {
        ctx.drawImage(srcEl, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        processSdrToHdrPreviewRgba(imageData.data, hdr.sdrToHdr);
        ctx.putImageData(imageData, 0, 0);
        setHdrCanvasTainted(false);
        setHdrCanvasReady(true);
      } catch {
        // Cross-origin image without CORS headers: fall back cleanly to CSS approximation
        setHdrCanvasTainted(true);
        setHdrCanvasReady(false);
      }
    });

    return () => window.cancelAnimationFrame(raf);
  }, [showSdrToHdrPreview, hdr?.sdrToHdr, mediaRevision, previewTimeSec]);

  // Measure outer preview viewport inner content box so the video stage matches exact rendered frame bounds
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const syncSize = () => {
      const style = window.getComputedStyle(el);
      const padX = parseFloat(style.paddingLeft || '0') + parseFloat(style.paddingRight || '0');
      const padY = parseFloat(style.paddingTop || '0') + parseFloat(style.paddingBottom || '0');
      const w = Math.max(0, Math.floor(el.clientWidth - padX));
      const h = Math.max(0, Math.floor(el.clientHeight - padY));
      setViewportSize((prev) => (prev.width === w && prev.height === h ? prev : { width: w, height: h }));
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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

  // Interactive crop handle dragging (pointer capture for smooth 1:1 dragging)
  const startCropDrag = useCallback(
    (handle: CropHandle, e: React.PointerEvent<HTMLDivElement>) => {
      if (!dims || !dims.rotatedWidth || !dims.rotatedHeight || !stageRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      const rect = stageRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unavailable
      }

      dragSessionRef.current = {
        handle,
        startX: e.clientX,
        startY: e.clientY,
        startCrop: { ...filtersRef.current.crop },
        stageWidth: rect.width,
        stageHeight: rect.height,
        rotatedWidth: dims.rotatedWidth,
        rotatedHeight: dims.rotatedHeight,
      };
      setActiveHandle(handle);
    },
    [dims]
  );

  const handleCropPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const session = dragSessionRef.current;
      if (!session) return;
      e.preventDefault();
      e.stopPropagation();

      const dxVid = ((e.clientX - session.startX) / session.stageWidth) * session.rotatedWidth;
      const dyVid = ((e.clientY - session.startY) / session.stageHeight) * session.rotatedHeight;
      const mirror = e.shiftKey;
      const { handle, startCrop, rotatedWidth, rotatedHeight } = session;

      let { left, right, top, bottom } = startCrop;
      const maxHalfX = Math.max(0, Math.floor((rotatedWidth - 16) / 2));
      const maxHalfY = Math.max(0, Math.floor((rotatedHeight - 16) / 2));

      if (handle === 'left' || handle === 'nw' || handle === 'sw') {
        if (mirror && handle === 'left') {
          const sym = clampEven(startCrop.left + dxVid, 0, maxHalfX);
          left = sym;
          right = sym;
        } else {
          left = clampEven(startCrop.left + dxVid, 0, Math.max(0, rotatedWidth - right - 16));
        }
      }
      if (handle === 'right' || handle === 'ne' || handle === 'se') {
        if (mirror && handle === 'right') {
          const sym = clampEven(startCrop.right - dxVid, 0, maxHalfX);
          right = sym;
          left = sym;
        } else {
          right = clampEven(startCrop.right - dxVid, 0, Math.max(0, rotatedWidth - left - 16));
        }
      }
      if (handle === 'top' || handle === 'nw' || handle === 'ne') {
        if (mirror && handle === 'top') {
          const sym = clampEven(startCrop.top + dyVid, 0, maxHalfY);
          top = sym;
          bottom = sym;
        } else {
          top = clampEven(startCrop.top + dyVid, 0, Math.max(0, rotatedHeight - bottom - 16));
        }
      }
      if (handle === 'bottom' || handle === 'sw' || handle === 'se') {
        if (mirror && handle === 'bottom') {
          const sym = clampEven(startCrop.bottom - dyVid, 0, maxHalfY);
          bottom = sym;
          top = sym;
        } else {
          bottom = clampEven(startCrop.bottom - dyVid, 0, Math.max(0, rotatedHeight - top - 16));
        }
      }

      const cur = filtersRef.current.crop;
      if (left !== cur.left || right !== cur.right || top !== cur.top || bottom !== cur.bottom) {
        onFiltersChange({
          ...filtersRef.current,
          crop: { left, right, top, bottom },
        });
      }
    },
    [onFiltersChange]
  );

  const endCropDrag = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragSessionRef.current) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
    dragSessionRef.current = null;
    setActiveHandle(null);
  }, []);

  // Calculate visual crop percentages in exact post-rotation coordinate space
  const cropPercents = useMemo(() => {
    if (!dims || !dims.rotatedWidth || !dims.rotatedHeight) {
      return { top: 0, bottom: 0, left: 0, right: 0 };
    }
    const maxCropX = Math.max(0, dims.rotatedWidth - 16);
    const maxCropY = Math.max(0, dims.rotatedHeight - 16);
    const leftPx = Math.min(Math.max(0, filters.crop.left), maxCropX);
    const rightPx = Math.min(Math.max(0, filters.crop.right), maxCropX - leftPx);
    const topPx = Math.min(Math.max(0, filters.crop.top), maxCropY);
    const bottomPx = Math.min(Math.max(0, filters.crop.bottom), maxCropY - topPx);

    return {
      top: (topPx / dims.rotatedHeight) * 100,
      bottom: (bottomPx / dims.rotatedHeight) * 100,
      left: (leftPx / dims.rotatedWidth) * 100,
      right: (rightPx / dims.rotatedWidth) * 100,
    };
  }, [dims, filters.crop]);

  // Compute CSS transform matching FFmpeg order (rotate first, then flip in post-rotation coordinates)
  const transformCss = useMemo(() => {
    const scaleX = filters.flip === 'horizontal' || filters.flip === 'both' ? -1 : 1;
    const scaleY = filters.flip === 'vertical' || filters.flip === 'both' ? -1 : 1;
    const deg =
      filters.rotate === '90cw'
        ? 90
        : filters.rotate === '90ccw'
          ? -90
          : filters.rotate === '180'
            ? 180
            : 0;
    return `scale(${scaleX}, ${scaleY}) rotate(${deg}deg)`;
  }, [filters.flip, filters.rotate]);

  const isRotated90 = filters.rotate === '90cw' || filters.rotate === '90ccw';
  const stageAspect =
    dims && dims.rotatedWidth && dims.rotatedHeight
      ? dims.rotatedWidth / dims.rotatedHeight
      : 16 / 9;

  // Exact pixel dimensions of the rendered video frame inside the outer viewport
  const fittedStageSize = useMemo(() => {
    const { width: cw, height: ch } = viewportSize;
    if (cw <= 0 || ch <= 0 || !Number.isFinite(stageAspect) || stageAspect <= 0) {
      return null;
    }
    const containerAspect = cw / ch;
    if (containerAspect > stageAspect) {
      const h = ch;
      const w = Math.max(1, Math.round(h * stageAspect));
      return { width: w, height: h };
    }
    const w = cw;
    const h = Math.max(1, Math.round(w / stageAspect));
    return { width: w, height: h };
  }, [viewportSize, stageAspect]);

  const deinterlaceActive = filters.deinterlace !== 'none';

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

  const hasImagePreview = Boolean(!isAudioOnlyInput && probe && frameSrc && !imgError);
  const hasCrop = !isCropZero(filters.crop);
  const showHandles = hasCrop || stageHovered || activeHandle !== null;

  const mediaStyle: React.CSSProperties = fittedStageSize
    ? {
        width: isRotated90 ? `${fittedStageSize.height}px` : '100%',
        height: isRotated90 ? `${fittedStageSize.width}px` : '100%',
        maxWidth: 'none',
        transform: transformCss,
      }
    : {
        width: isRotated90 ? `${(1 / stageAspect) * 100}%` : '100%',
        height: isRotated90 ? `${stageAspect * 100}%` : '100%',
        maxWidth: 'none',
        transform: transformCss,
      };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_330px] gap-4 items-stretch">
      {/* Left: Framed FastFlix-style Video Preview Viewport */}
      <div className="flex flex-col gap-2 min-w-0">
        <div
          ref={viewportRef}
          className="relative flex-1 min-h-[290px] max-h-[540px] p-2.5 border border-[#525866] bg-[#0B0D10] flex items-center justify-center overflow-hidden select-none"
        >
          {probe && hasImagePreview ? (
            <div
              ref={stageRef}
              onMouseEnter={() => setStageHovered(true)}
              onMouseLeave={() => setStageHovered(false)}
              className="relative flex items-center justify-center shrink-0"
              style={
                fittedStageSize
                  ? {
                      width: `${fittedStageSize.width}px`,
                      height: `${fittedStageSize.height}px`,
                    }
                  : {
                      aspectRatio: `${stageAspect}`,
                      maxWidth: '100%',
                      maxHeight: '100%',
                      width: stageAspect >= 1 ? '100%' : 'auto',
                      height: stageAspect < 1 ? '100%' : 'auto',
                    }
              }
            >
              <div className="absolute inset-0 flex items-center justify-center overflow-hidden">
                <img
                  ref={imgRef}
                  src={frameSrc}
                  alt={probe.fileName}
                  crossOrigin="anonymous"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  onLoad={() => setMediaRevision((r) => r + 1)}
                  onError={() => setImgError(true)}
                  className="shrink-0 object-fill transition-transform duration-150 pointer-events-none"
                  style={{
                    ...mediaStyle,
                    filter:
                      showSdrToHdrPreview && hdrCanvasTainted && hdr?.sdrToHdr
                        ? `contrast(${(1.06 + hdr.sdrToHdr.bloomStrength * 0.25).toFixed(2)}) saturate(${hdr.sdrToHdr.gamutBoost.toFixed(2)}) brightness(${(1.02 + hdr.sdrToHdr.shadowLift * 0.5).toFixed(2)})`
                        : undefined,
                  }}
                />

                {/* Real-time O(1) LUT SDR -> HDR Preview Canvas Overlay (Rec.709 sRGB space) */}
                {showSdrToHdrPreview && (
                  <canvas
                    ref={hdrCanvasRef}
                    className={`shrink-0 pointer-events-none absolute object-fill transition-transform duration-150 ${
                      hdrCanvasReady ? 'opacity-100' : 'opacity-0'
                    }`}
                    style={mediaStyle}
                  />
                )}
              </div>

              {/* Exact 1:1 Interactive Crop Overlay & Draggable Edge/Corner Handles */}
              {dims && (
                <div className="absolute inset-0 pointer-events-none">
                  {/* Cropped-out dark scrims strictly within actual video frame */}
                  {cropPercents.top > 0 && (
                    <div
                      className="absolute top-0 left-0 right-0 bg-black/72"
                      style={{ height: `${cropPercents.top}%` }}
                    />
                  )}
                  {cropPercents.bottom > 0 && (
                    <div
                      className="absolute bottom-0 left-0 right-0 bg-black/72"
                      style={{ height: `${cropPercents.bottom}%` }}
                    />
                  )}
                  {cropPercents.left > 0 && (
                    <div
                      className="absolute left-0 bg-black/72"
                      style={{
                        top: `${cropPercents.top}%`,
                        bottom: `${cropPercents.bottom}%`,
                        width: `${cropPercents.left}%`,
                      }}
                    />
                  )}
                  {cropPercents.right > 0 && (
                    <div
                      className="absolute right-0 bg-black/72"
                      style={{
                        top: `${cropPercents.top}%`,
                        bottom: `${cropPercents.bottom}%`,
                        width: `${cropPercents.right}%`,
                      }}
                    />
                  )}

                  {/* Active kept-area frame + interactive drag handles */}
                  <div
                    className={`absolute transition-colors ${
                      hasCrop || activeHandle
                        ? 'border border-dashed border-[#7AB7FF]'
                        : stageHovered
                          ? 'border border-dashed border-[#7AB7FF]/45'
                          : 'border border-transparent'
                    }`}
                    style={{
                      top: `${cropPercents.top}%`,
                      bottom: `${cropPercents.bottom}%`,
                      left: `${cropPercents.left}%`,
                      right: `${cropPercents.right}%`,
                    }}
                  >
                    {/* Live pixel readout while dragging */}
                    {activeHandle && (
                      <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-2.5 py-1 rounded bg-[#0B0D10]/90 border border-[#7AB7FF]/60 text-[11px] font-mono tabular-nums text-[#E8ECF2] whitespace-nowrap shadow-lg">
                        {dims.croppedWidth}×{dims.croppedHeight} · L:{filters.crop.left} R:
                        {filters.crop.right} T:{filters.crop.top} B:{filters.crop.bottom}
                      </div>
                    )}

                    {/* TOP edge drag handle */}
                    <div
                      role="slider"
                      aria-label={t.top}
                      aria-valuenow={filters.crop.top}
                      onPointerDown={(e) => startCropDrag('top', e)}
                      onPointerMove={handleCropPointerMove}
                      onPointerUp={endCropDrag}
                      onPointerCancel={endCropDrag}
                      className="pointer-events-auto absolute -top-2 left-3 right-3 h-4 cursor-ns-resize flex items-center justify-center group touch-none"
                    >
                      <span
                        className={`h-1 w-10 rounded-full transition-all ${
                          activeHandle === 'top'
                            ? 'bg-[#7AB7FF] scale-x-125 shadow-[0_0_8px_rgba(122,183,255,0.8)]'
                            : showHandles
                              ? 'bg-[#7AB7FF]/80 group-hover:bg-[#7AB7FF] group-hover:scale-x-110'
                              : 'opacity-0'
                        }`}
                      />
                    </div>

                    {/* BOTTOM edge drag handle */}
                    <div
                      role="slider"
                      aria-label={t.bottom}
                      aria-valuenow={filters.crop.bottom}
                      onPointerDown={(e) => startCropDrag('bottom', e)}
                      onPointerMove={handleCropPointerMove}
                      onPointerUp={endCropDrag}
                      onPointerCancel={endCropDrag}
                      className="pointer-events-auto absolute -bottom-2 left-3 right-3 h-4 cursor-ns-resize flex items-center justify-center group touch-none"
                    >
                      <span
                        className={`h-1 w-10 rounded-full transition-all ${
                          activeHandle === 'bottom'
                            ? 'bg-[#7AB7FF] scale-x-125 shadow-[0_0_8px_rgba(122,183,255,0.8)]'
                            : showHandles
                              ? 'bg-[#7AB7FF]/80 group-hover:bg-[#7AB7FF] group-hover:scale-x-110'
                              : 'opacity-0'
                        }`}
                      />
                    </div>

                    {/* LEFT edge drag handle */}
                    <div
                      role="slider"
                      aria-label={t.left}
                      aria-valuenow={filters.crop.left}
                      onPointerDown={(e) => startCropDrag('left', e)}
                      onPointerMove={handleCropPointerMove}
                      onPointerUp={endCropDrag}
                      onPointerCancel={endCropDrag}
                      className="pointer-events-auto absolute -left-2 top-3 bottom-3 w-4 cursor-ew-resize flex items-center justify-center group touch-none"
                    >
                      <span
                        className={`w-1 h-10 rounded-full transition-all ${
                          activeHandle === 'left'
                            ? 'bg-[#7AB7FF] scale-y-125 shadow-[0_0_8px_rgba(122,183,255,0.8)]'
                            : showHandles
                              ? 'bg-[#7AB7FF]/80 group-hover:bg-[#7AB7FF] group-hover:scale-y-110'
                              : 'opacity-0'
                        }`}
                      />
                    </div>

                    {/* RIGHT edge drag handle */}
                    <div
                      role="slider"
                      aria-label={t.right}
                      aria-valuenow={filters.crop.right}
                      onPointerDown={(e) => startCropDrag('right', e)}
                      onPointerMove={handleCropPointerMove}
                      onPointerUp={endCropDrag}
                      onPointerCancel={endCropDrag}
                      className="pointer-events-auto absolute -right-2 top-3 bottom-3 w-4 cursor-ew-resize flex items-center justify-center group touch-none"
                    >
                      <span
                        className={`w-1 h-10 rounded-full transition-all ${
                          activeHandle === 'right'
                            ? 'bg-[#7AB7FF] scale-y-125 shadow-[0_0_8px_rgba(122,183,255,0.8)]'
                            : showHandles
                              ? 'bg-[#7AB7FF]/80 group-hover:bg-[#7AB7FF] group-hover:scale-y-110'
                              : 'opacity-0'
                        }`}
                      />
                    </div>

                    {/* 4 Corner handles (NW, NE, SW, SE) */}
                    {(
                      [
                        { id: 'nw', pos: '-top-2 -left-2', cursor: 'cursor-nwse-resize' },
                        { id: 'ne', pos: '-top-2 -right-2', cursor: 'cursor-nesw-resize' },
                        { id: 'sw', pos: '-bottom-2 -left-2', cursor: 'cursor-nesw-resize' },
                        { id: 'se', pos: '-bottom-2 -right-2', cursor: 'cursor-nwse-resize' },
                      ] as const
                    ).map((corner) => (
                      <div
                        key={corner.id}
                        onPointerDown={(e) => startCropDrag(corner.id, e)}
                        onPointerMove={handleCropPointerMove}
                        onPointerUp={endCropDrag}
                        onPointerCancel={endCropDrag}
                        className={`pointer-events-auto absolute ${corner.pos} w-4 h-4 ${corner.cursor} flex items-center justify-center group touch-none`}
                      >
                        <span
                          className={`w-2.5 h-2.5 rounded-[2px] border border-[#0B0D10] transition-all ${
                            activeHandle === corner.id
                              ? 'bg-[#7AB7FF] scale-125'
                              : showHandles
                                ? 'bg-[#7AB7FF]/90 group-hover:bg-[#A6CEFF] group-hover:scale-115'
                                : 'opacity-0'
                          }`}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : isAudioOnlyInput && probe ? (
            <div className="flex flex-col items-center justify-center gap-2.5 text-[#9AA3B2] text-sm px-6 text-center max-w-lg">
              <Volume2 className="w-8 h-8 text-[#7AB7FF] opacity-80" />
              <div className="font-mono text-xs text-[#E8ECF2] truncate max-w-full">
                {probe.fileName}
              </div>
              <span className="text-xs text-[#8C95A6]">{t.audioOnlyPreviewLabel}</span>
              <span className="font-mono text-[11px] text-[#6E7787] tabular-nums">
                {formatDuration(probe.durationSec)} · {probe.audioTracks.length} audio
              </span>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center gap-2 text-[#8C95A6] text-sm px-6 text-center max-w-lg">
              <Film className="w-7 h-7 opacity-45" />
              {probe && imgError ? (
                <span className="text-xs text-[#F59E0B]">{t.previewFfmpegError}</span>
              ) : (
                <span className="italic">{t.previewAreaEmpty}</span>
              )}
            </div>
          )}

          {/* Subtle measured top-left technical overlay when frame is loaded */}
          {probe && !isAudioOnlyInput && dims && (
            <div className="absolute top-2 left-2.5 px-2 py-0.5 bg-black/75 text-[11px] font-mono tabular-nums text-[#D4DCE8] flex items-center gap-2">
              <span className="pointer-events-none">
                {dims.outputWidth}×{dims.outputHeight}
              </span>
              <span className="pointer-events-none text-[#6E7787]">·</span>
              <span className="pointer-events-none">
                {isSdrToHdrMode && hdr?.sdrToHdr
                  ? `${t.sdr2hdrPreviewBadge} (${hdr.sdrToHdr.transfer === 'hlg' ? 'HLG' : `${hdr.sdrToHdr.peakNits} nits`})`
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
        </div>

        {/* Timeline Scrubber directly below preview */}
        <div className="flex items-center gap-3 px-0.5">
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

      {/* Right: Outlined Material/Fluent Filters Panel (matching screenshot geometry) */}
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

          {/* 2x2 Floating-label Crop Numeric Grid matching screenshot: Left / Right, Top / Bottom */}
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
  );
};
