import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Film, Loader2, Volume2 } from 'lucide-react';
import type {
  CropValues,
  FilterConfig,
  HdrConfig,
  MediaProbeInfo,
} from '../types/encoder.ts';
import {
  computePlannedDimensions,
  formatDuration,
  isCropZero,
} from '../utils/encoderMath.ts';
import { processSdrToHdrPreviewRgba } from '../utils/sdrToHdr.ts';

export type CropHandle = 'top' | 'bottom' | 'left' | 'right' | 'nw' | 'ne' | 'sw' | 'se';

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

export interface VideoPreviewStageProps {
  probe: MediaProbeInfo | null;
  hdr?: HdrConfig;
  videoDisabled?: boolean;
  filters: FilterConfig;
  previewTimeSec: number;
  frameSrc: string;
  imgError: boolean;
  compareOriginalSdr: boolean;
  isFullscreen?: boolean;
  t: Record<string, string>;
  onImgError: () => void;
  onFiltersChange: (next: FilterConfig) => void;
  onActiveHandleChange?: (handle: CropHandle | null) => void;
  onDoubleClickStage?: () => void;
}

export const VideoPreviewStage: React.FC<VideoPreviewStageProps> = ({
  probe,
  hdr,
  videoDisabled = false,
  filters,
  previewTimeSec,
  frameSrc,
  imgError,
  compareOriginalSdr,
  isFullscreen = false,
  t,
  onImgError,
  onFiltersChange,
  onActiveHandleChange,
  onDoubleClickStage,
}) => {
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [activeHandle, setActiveHandle] = useState<CropHandle | null>(null);
  const [stageHovered, setStageHovered] = useState(false);
  const [hdrCanvasReady, setHdrCanvasReady] = useState(false);
  const [hdrCanvasTainted, setHdrCanvasTainted] = useState(false);
  const [mediaRevision, setMediaRevision] = useState(0);
  const [displayedFrameSrc, setDisplayedFrameSrc] = useState<string>(frameSrc);
  const [frameLoading, setFrameLoading] = useState(false);

  const imgRef = useRef<HTMLImageElement | null>(null);
  const hdrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const filtersRef = useRef(filters);
  filtersRef.current = filters;

  const setActiveHandleSynced = useCallback(
    (next: CropHandle | null) => {
      setActiveHandle(next);
      onActiveHandleChange?.(next);
    },
    [onActiveHandleChange]
  );

  useEffect(() => {
    return () => {
      onActiveHandleChange?.(null);
    };
  }, [onActiveHandleChange]);

  const dims = useMemo(() => {
    if (!probe) return null;
    return computePlannedDimensions(probe.width, probe.height, filters);
  }, [probe, filters]);

  const isAudioOnlyInput = Boolean(probe && probe.hasVideo === false);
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

  const onImgErrorRef = useRef(onImgError);
  onImgErrorRef.current = onImgError;

  // Reset displayed frame immediately when switching files
  useEffect(() => {
    setDisplayedFrameSrc(frameSrc);
    setFrameLoading(Boolean(frameSrc));
  }, [probe?.filePath]);

  // Preload new full-resolution PNG frames in the background so the previous frame stays visible with zero flicker
  useEffect(() => {
    if (!frameSrc) {
      setDisplayedFrameSrc('');
      setFrameLoading(false);
      return;
    }
    if (frameSrc === displayedFrameSrc) {
      setFrameLoading(false);
      return;
    }
    let cancelled = false;
    setFrameLoading(true);
    const loader = new Image();
    loader.crossOrigin = 'anonymous';
    loader.referrerPolicy = 'no-referrer';
    loader.onload = () => {
      if (cancelled) return;
      setDisplayedFrameSrc(frameSrc);
      setFrameLoading(false);
    };
    loader.onerror = () => {
      if (cancelled) return;
      setFrameLoading(false);
      onImgErrorRef.current();
    };
    loader.src = frameSrc;
    return () => {
      cancelled = true;
      loader.onload = null;
      loader.onerror = null;
      loader.src = '';
    };
  }, [frameSrc, displayedFrameSrc]);

  useEffect(() => {
    setHdrCanvasReady(false);
    setHdrCanvasTainted(false);
  }, [displayedFrameSrc]);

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

      const maxDim = isFullscreen ? 2560 : 1280;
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
        setHdrCanvasTainted(true);
        setHdrCanvasReady(false);
      }
    });

    return () => window.cancelAnimationFrame(raf);
  }, [showSdrToHdrPreview, hdr?.sdrToHdr, mediaRevision, previewTimeSec, isFullscreen]);

  // Measure outer viewport inner content box so the video stage matches exact rendered frame bounds
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const syncSize = () => {
      const style = window.getComputedStyle(el);
      const padX = parseFloat(style.paddingLeft || '0') + parseFloat(style.paddingRight || '0');
      const padY = parseFloat(style.paddingTop || '0') + parseFloat(style.paddingBottom || '0');
      const w = Math.max(0, Math.floor(el.clientWidth - padX));
      const h = Math.max(0, Math.floor(el.clientHeight - padY));
      setViewportSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h }
      );
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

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
      setActiveHandleSynced(handle);
    },
    [dims, setActiveHandleSynced]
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

  const endCropDrag = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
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
      setActiveHandleSynced(null);
    },
    [setActiveHandleSynced]
  );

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

  const hasImagePreview = Boolean(!isAudioOnlyInput && probe && frameSrc && !imgError);
  const hasCrop = !isCropZero(filters.crop);
  // In fullscreen studio, keep crop handles subtly visible at all times for instant precision grabbing
  const showHandles = isFullscreen || hasCrop || stageHovered || activeHandle !== null;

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

  const edgeBarLenClass = isFullscreen ? 'w-14 h-1.5' : 'w-10 h-1';
  const vertEdgeBarLenClass = isFullscreen ? 'h-14 w-1.5' : 'h-10 w-1';
  const cornerHitClass = isFullscreen ? 'w-6 h-6' : 'w-4 h-4';
  const cornerDotClass = isFullscreen ? 'w-3.5 h-3.5 rounded-[3px]' : 'w-2.5 h-2.5 rounded-[2px]';

  return (
    <div
      ref={viewportRef}
      className={`w-full h-full flex items-center justify-center overflow-hidden select-none ${
        isFullscreen ? 'pt-14 pb-[84px] px-6' : 'p-2.5'
      }`}
    >
      {probe && hasImagePreview ? (
        <div
          ref={stageRef}
          onMouseEnter={() => setStageHovered(true)}
          onMouseLeave={() => setStageHovered(false)}
          onDoubleClick={(e) => {
            if (activeHandle) return;
            e.stopPropagation();
            onDoubleClickStage?.();
          }}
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
              src={displayedFrameSrc || frameSrc}
              alt={probe.fileName}
              crossOrigin="anonymous"
              referrerPolicy="no-referrer"
              draggable={false}
              onLoad={() => {
                setFrameLoading(false);
                setMediaRevision((r) => r + 1);
              }}
              onError={onImgError}
              className="shrink-0 object-fill transition-transform duration-150 pointer-events-none"
              style={{
                ...mediaStyle,
                filter:
                  showSdrToHdrPreview && hdrCanvasTainted && hdr?.sdrToHdr
                    ? `contrast(${(1.06 + hdr.sdrToHdr.bloomStrength * 0.25).toFixed(2)}) saturate(${hdr.sdrToHdr.gamutBoost.toFixed(2)}) brightness(${(1.02 + hdr.sdrToHdr.shadowLift * 0.5).toFixed(2)})`
                    : undefined,
              }}
            />

            {frameLoading && (
              <div className="absolute bottom-2.5 left-2.5 z-10 p-1.5 rounded-full bg-black/60 backdrop-blur-sm border border-white/15 pointer-events-none">
                <Loader2 className="w-3.5 h-3.5 text-[#7AB7FF] animate-spin" />
              </div>
            )}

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
          {dims && !videoDisabled && (
            <div className="absolute inset-0 pointer-events-none">
              {/* Cropped-out dark scrims strictly within actual video frame */}
              {cropPercents.top > 0 && (
                <div
                  className="absolute top-0 left-0 right-0 bg-black/74"
                  style={{ height: `${cropPercents.top}%` }}
                />
              )}
              {cropPercents.bottom > 0 && (
                <div
                  className="absolute bottom-0 left-0 right-0 bg-black/74"
                  style={{ height: `${cropPercents.bottom}%` }}
                />
              )}
              {cropPercents.left > 0 && (
                <div
                  className="absolute left-0 bg-black/74"
                  style={{
                    top: `${cropPercents.top}%`,
                    bottom: `${cropPercents.bottom}%`,
                    width: `${cropPercents.left}%`,
                  }}
                />
              )}
              {cropPercents.right > 0 && (
                <div
                  className="absolute right-0 bg-black/74"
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
                    : showHandles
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
                {/* Subtle rule-of-thirds precision alignment grid while dragging */}
                {activeHandle && (
                  <div className="pointer-events-none absolute inset-0 opacity-35">
                    <div className="absolute top-1/3 left-0 right-0 h-px bg-white/60" />
                    <div className="absolute top-2/3 left-0 right-0 h-px bg-white/60" />
                    <div className="absolute left-1/3 top-0 bottom-0 w-px bg-white/60" />
                    <div className="absolute left-2/3 top-0 bottom-0 w-px bg-white/60" />
                  </div>
                )}

                {/* Live pixel readout while dragging */}
                {activeHandle && (
                  <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg mn-liquid-matte text-xs font-mono tabular-nums text-[#F2F6FC] whitespace-nowrap">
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
                  className={`pointer-events-auto absolute ${
                    isFullscreen ? '-top-2.5 left-4 right-4 h-5' : '-top-2 left-3 right-3 h-4'
                  } cursor-ns-resize flex items-center justify-center group touch-none`}
                >
                  <span
                    className={`${edgeBarLenClass} rounded-full transition-all ${
                      activeHandle === 'top'
                        ? 'bg-[#7AB7FF] scale-x-125 shadow-[0_0_10px_rgba(122,183,255,0.9)]'
                        : showHandles
                          ? 'bg-[#7AB7FF]/85 group-hover:bg-[#A6CEFF] group-hover:scale-x-110 shadow-[0_0_6px_rgba(0,0,0,0.85)]'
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
                  className={`pointer-events-auto absolute ${
                    isFullscreen ? '-bottom-2.5 left-4 right-4 h-5' : '-bottom-2 left-3 right-3 h-4'
                  } cursor-ns-resize flex items-center justify-center group touch-none`}
                >
                  <span
                    className={`${edgeBarLenClass} rounded-full transition-all ${
                      activeHandle === 'bottom'
                        ? 'bg-[#7AB7FF] scale-x-125 shadow-[0_0_10px_rgba(122,183,255,0.9)]'
                        : showHandles
                          ? 'bg-[#7AB7FF]/85 group-hover:bg-[#A6CEFF] group-hover:scale-x-110 shadow-[0_0_6px_rgba(0,0,0,0.85)]'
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
                  className={`pointer-events-auto absolute ${
                    isFullscreen ? '-left-2.5 top-4 bottom-4 w-5' : '-left-2 top-3 bottom-3 w-4'
                  } cursor-ew-resize flex items-center justify-center group touch-none`}
                >
                  <span
                    className={`${vertEdgeBarLenClass} rounded-full transition-all ${
                      activeHandle === 'left'
                        ? 'bg-[#7AB7FF] scale-y-125 shadow-[0_0_10px_rgba(122,183,255,0.9)]'
                        : showHandles
                          ? 'bg-[#7AB7FF]/85 group-hover:bg-[#A6CEFF] group-hover:scale-y-110 shadow-[0_0_6px_rgba(0,0,0,0.85)]'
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
                  className={`pointer-events-auto absolute ${
                    isFullscreen ? '-right-2.5 top-4 bottom-4 w-5' : '-right-2 top-3 bottom-3 w-4'
                  } cursor-ew-resize flex items-center justify-center group touch-none`}
                >
                  <span
                    className={`${vertEdgeBarLenClass} rounded-full transition-all ${
                      activeHandle === 'right'
                        ? 'bg-[#7AB7FF] scale-y-125 shadow-[0_0_10px_rgba(122,183,255,0.9)]'
                        : showHandles
                          ? 'bg-[#7AB7FF]/85 group-hover:bg-[#A6CEFF] group-hover:scale-y-110 shadow-[0_0_6px_rgba(0,0,0,0.85)]'
                          : 'opacity-0'
                    }`}
                  />
                </div>

                {/* 4 Corner handles (NW, NE, SW, SE) */}
                {(
                  [
                    {
                      id: 'nw',
                      pos: isFullscreen ? '-top-3 -left-3' : '-top-2 -left-2',
                      cursor: 'cursor-nwse-resize',
                    },
                    {
                      id: 'ne',
                      pos: isFullscreen ? '-top-3 -right-3' : '-top-2 -right-2',
                      cursor: 'cursor-nesw-resize',
                    },
                    {
                      id: 'sw',
                      pos: isFullscreen ? '-bottom-3 -left-3' : '-bottom-2 -left-2',
                      cursor: 'cursor-nesw-resize',
                    },
                    {
                      id: 'se',
                      pos: isFullscreen ? '-bottom-3 -right-3' : '-bottom-2 -right-2',
                      cursor: 'cursor-nwse-resize',
                    },
                  ] as const
                ).map((corner) => (
                  <div
                    key={corner.id}
                    onPointerDown={(e) => startCropDrag(corner.id, e)}
                    onPointerMove={handleCropPointerMove}
                    onPointerUp={endCropDrag}
                    onPointerCancel={endCropDrag}
                    className={`pointer-events-auto absolute ${corner.pos} ${cornerHitClass} ${corner.cursor} flex items-center justify-center group touch-none`}
                  >
                    <span
                      className={`${cornerDotClass} border border-[#07090C] transition-all ${
                        activeHandle === corner.id
                          ? 'bg-[#7AB7FF] scale-125 shadow-[0_0_10px_rgba(122,183,255,0.95)]'
                          : showHandles
                            ? 'bg-[#7AB7FF]/95 group-hover:bg-[#B2D5FF] group-hover:scale-115 shadow-[0_0_6px_rgba(0,0,0,0.85)]'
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
    </div>
  );
};
