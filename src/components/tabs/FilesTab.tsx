import React, { useEffect, useMemo, useState } from 'react';
import { FolderOpen, Search } from 'lucide-react';
import type {
  ContainerFormat,
  EncoderConfig,
} from '../../types/encoder.ts';
import {
  computePlannedDimensions,
  computeTargetBitrateBudget,
  formatDuration,
  formatFileSize,
  getEffectiveRateControlMode,
  getTritiumTargetStrategy,
  getVideoPasses,
} from '../../utils/encoderMath.ts';

interface FilesTabProps {
  config: EncoderConfig;
  probing: boolean;
  browsing: boolean;
  probeError: string | null;
  t: Record<string, string>;
  onProbeLocalPath: (filePath: string) => void;
  onBrowseLocalFile: () => void;
  onContainerChange: (container: ContainerFormat) => void;
  onOutputPathChange: (outputPath: string) => void;
}

export const FilesTab: React.FC<FilesTabProps> = ({
  config,
  probing,
  browsing,
  probeError,
  t,
  onProbeLocalPath,
  onBrowseLocalFile,
  onContainerChange,
  onOutputPathChange,
}) => {
  const [localPathInput, setLocalPathInput] = useState(config.inputPath);

  useEffect(() => {
    setLocalPathInput(config.inputPath);
  }, [config.inputPath]);

  const dims = useMemo(() => {
    if (!config.probe) return null;
    return computePlannedDimensions(config.probe.width, config.probe.height, config.filters);
  }, [config.probe, config.filters]);

  const enabledAudioCount = config.audioTracks.filter((a) => a.enabled).length;
  const enabledSubCount = config.subtitleTracks.filter((s) => s.enabled).length;

  const isAudioOnlyOutput = config.video.codec === 'none';
  const isAudioOnlyInput = Boolean(config.probe && config.probe.hasVideo === false);

  const videoCodecSummary = useMemo(() => {
    const v = config.video;
    if (v.codec === 'none') return t.videoCodecNone || 'None (Audio Only)';
    const isTargetSize = getEffectiveRateControlMode(config) === 'target_size';
    const budget = isTargetSize ? computeTargetBitrateBudget(config) : null;
    const passes = getVideoPasses(config);
    const vbrSuffix = isTargetSize
      ? budget
        ? `VBR ${budget.videoBitrateKbps}k · ${passes}-Pass · Target ${formatFileSize(budget.targetBytes)}`
        : `Target Size VBR · ${passes}-Pass`
      : null;

    if (v.codec === 'svt_av1_tritium') {
      if (isTargetSize) {
        const strategy = getTritiumTargetStrategy(config);
        const targetLabel = budget ? `Target ${formatFileSize(budget.targetBytes)}` : 'Target Size';
        const kbpsLabel = budget ? `${budget.videoBitrateKbps}k` : 'auto';
        if (strategy === 'full_2pass_vbr') {
          return `SVT-AV1-Tritium · Preset ${v.tritium.preset} · Full 2-Pass VBR ${kbpsLabel} · ${targetLabel}`;
        }
        const rateText =
          strategy === 'global_crf'
            ? `Global CRF (~${kbpsLabel}) · ${targetLabel}`
            : `1-Pass VBR ${kbpsLabel} · ${targetLabel}`;
        const segText = v.segmentation?.enabled
          ? `Preset ${v.tritium.preset} · ${rateText} · ${v.segmentation.workers}w (~${v.segmentation.chunkDurationSec}s seg)`
          : `Direct · Preset ${v.tritium.preset} · ${rateText}`;
        return `SVT-AV1-Tritium · ${segText}`;
      }
      const rateText = `CRF ${v.tritium.crf}`;
      const segText = v.segmentation?.enabled
        ? `Preset ${v.tritium.preset} · ${rateText} · ${v.segmentation.workers}w (~${v.segmentation.chunkDurationSec}s seg)`
        : `Direct · Preset ${v.tritium.preset} · ${rateText}`;
      return `SVT-AV1-Tritium · ${segText}`;
    }
    if (v.codec === 'libx265')
      return `H.265 (libx265) · 10-bit · ${v.x265.preset} · ${vbrSuffix ?? `CRF ${v.x265.crf}`}`;
    if (v.codec === 'libx264')
      return `H.264 (libx264) · ${v.x264.preset} · ${vbrSuffix ?? `CRF ${v.x264.crf}`}`;
    if (v.codec === 'libvpx_vp9')
      return `VP9 (libvpx-vp9) · ${vbrSuffix ?? `CRF ${v.vp9.crf} · ${v.vp9.passes}-pass`}`;
    if (v.codec === 'libsvtav1')
      return `SVT-AV1 (FFmpeg) · Preset ${v.libsvtav1.preset} · ${vbrSuffix ?? `CRF ${v.libsvtav1.crf}`}`;
    if (v.codec === 'prores_ks') return `ProRes 422 HQ (10-bit)`;
    return 'Copy (Passthrough)';
  }, [config, t.videoCodecNone]);

  const audioPlannedSummary = useMemo(() => {
    const enabled = config.audioTracks.filter((a) => a.enabled);
    if (enabled.length === 0) return 'None';
    return enabled
      .map((a, idx) => {
        const ch = a.channelMode === 'auto' ? a.sourceLayout : a.channelMode;
        const br =
          a.codec === 'copy' || a.codec === 'flac' || a.codec === 'pcm_s16le'
            ? ''
            : ` ${a.bitrateKbps}k`;
        const codecLabel =
          a.codec === 'libopus'
            ? 'Opus'
            : a.codec === 'libmp3lame'
              ? 'MP3'
              : a.codec === 'pcm_s16le'
                ? 'WAV'
                : a.codec.toUpperCase();
        return `${idx === 0 ? '[Default] ' : ''}${a.language.toUpperCase()} ${codecLabel} ${ch}${br}`;
      })
      .join(' · ');
  }, [config.audioTracks]);

  const inputAudioSummary = useMemo(() => {
    if (!config.probe || config.probe.audioTracks.length === 0) return t.noFileSelected;
    return config.probe.audioTracks
      .map((a) => `${a.language.toUpperCase()} ${a.codec.toUpperCase()} ${a.channelLayout}`)
      .join(' · ');
  }, [config.probe, t.noFileSelected]);

  const submitLocalPath = () => {
    const cleaned = localPathInput.trim().replace(/^["']+|["']+$/g, '').trim();
    if (cleaned) {
      setLocalPathInput(cleaned);
      onProbeLocalPath(cleaned);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Row 1: Input path + Analyze + Browse */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[260px] flex items-center gap-2 text-sm">
          <span className="text-[#9AA3B2] shrink-0">{t.inputLabel}:</span>
          <div className="flex-1 flex items-center gap-2 max-w-3xl">
            <input
              type="text"
              value={localPathInput}
              onChange={(e) => setLocalPathInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitLocalPath();
              }}
              placeholder={t.localFilePathPlaceholder}
              className="flex-1 bg-[#171A20] border border-[#323845] focus:border-[#7AB7FF] rounded-md px-3 py-1.5 text-sm font-mono text-[#E8ECF2] outline-none"
            />
            <button
              type="button"
              disabled={probing || !localPathInput.trim()}
              onClick={submitLocalPath}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#1D2738] text-[#7AB7FF] border border-[#2C3E5A] hover:bg-[#243248] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              {t.analyzePath}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={browsing || probing}
            onClick={onBrowseLocalFile}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium bg-[#181D26] text-[#7AB7FF] border border-[#2C3442] hover:bg-[#202736] transition-colors disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
            {browsing ? '...' : t.browse}
          </button>
        </div>
      </div>

      {probeError && (
        <div className="text-xs text-[#EF4444] bg-[#281618] border border-[#5B252A] rounded-md px-3 py-2">
          {probeError}
        </div>
      )}

      {/* Row 2: Output path + Outlined Container Dropdown (exact screenshot layout) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[260px] flex items-center gap-2 text-sm">
          <span className="text-[#9AA3B2] shrink-0">{t.outputLabel}:</span>
          <input
            type="text"
            value={config.outputPath}
            onChange={(e) => onOutputPathChange(e.target.value)}
            placeholder={t.noFileSelected}
            className="flex-1 bg-transparent border-b border-transparent hover:border-[#2C313C] focus:border-[#7AB7FF] py-0.5 font-mono text-[13px] text-[#E8ECF2] outline-none truncate"
          />
        </div>

        <div className="w-[155px] shrink-0">
          <div className="mn-field">
            <label htmlFor="output-container" className="mn-field-label">
              {t.containerLabel}
            </label>
            <select
              id="output-container"
              className="mn-input mn-select font-mono text-sm"
              value={config.container}
              onChange={(e) => onContainerChange(e.target.value as ContainerFormat)}
            >
              {isAudioOnlyOutput ? (
                <>
                  <option value="opus">OPUS</option>
                  <option value="m4a">M4A</option>
                  <option value="mp3">MP3</option>
                  <option value="flac">FLAC</option>
                  <option value="wav">WAV</option>
                  <option value="ogg">OGG</option>
                  <option value="mka">MKA</option>
                </>
              ) : (
                <>
                  <option value="mkv">MKV</option>
                  <option value="mp4">MP4</option>
                  <option value="mov">MOV</option>
                  <option value="avi">AVI</option>
                </>
              )}
            </select>
          </div>
        </div>
      </div>

      <hr className="border-[#252A34]" />

      {/* Input Video Information Block (clean hairline-separated metadata like screenshot) */}
      <div className="flex flex-col gap-1 text-[13px]">
        <div className="font-semibold text-[#E8ECF2] mb-0.5">{t.inputInfoTitle}</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1 text-[#CBD3DF]">
          <div>
            <span className="text-[#9AA3B2]">{t.resolution}: </span>
            <span className="font-mono tabular-nums">
              {config.probe
                ? isAudioOnlyInput
                  ? `${t.audioOnlyTag} · ${formatDuration(config.probe.durationSec)} · ${formatFileSize(config.probe.fileSizeBytes)}`
                  : `${config.probe.width}×${config.probe.height} · ${config.probe.fpsDisplay} fps · ${formatDuration(config.probe.durationSec)} · ${formatFileSize(config.probe.fileSizeBytes)}`
                : t.noFileSelected}
            </span>
          </div>
          <div>
            <span className="text-[#9AA3B2]">{t.hdrBitDepth}: </span>
            <span className="font-mono">
              {config.probe
                ? isAudioOnlyInput
                  ? '—'
                  : `${config.probe.hdr.format}${config.probe.hdr.dolbyVisionProfile ? ` (P${config.probe.hdr.dolbyVisionProfile})` : ''} · ${config.probe.hdr.bitDepth}-bit · ${config.probe.hdr.colorSpace} · ${config.probe.isInterlaced ? t.interlaced : t.progressive}`
                : t.noFileSelected}
            </span>
          </div>
          <div>
            <span className="text-[#9AA3B2]">{t.videoCodec}: </span>
            <span className="font-mono">
              {config.probe
                ? isAudioOnlyInput
                  ? t.videoCodecNone
                  : `${config.probe.videoCodec} (${config.probe.pixelFormat})`
                : t.noFileSelected}
            </span>
          </div>
          <div>
            <span className="text-[#9AA3B2]">{t.subtitlesChapters}: </span>
            <span className="font-mono tabular-nums">
              {config.probe
                ? `${config.probe.subtitleTracks.length} sub · ${config.probe.chapters.length} chapters`
                : t.noFileSelected}
            </span>
          </div>
          <div className="md:col-span-2 truncate">
            <span className="text-[#9AA3B2]">{t.audioCodecs}: </span>
            <span className="font-mono">{inputAudioSummary}</span>
          </div>
        </div>
      </div>

      <hr className="border-[#252A34]" />

      {/* Planned Output Video Information Block */}
      <div className="flex flex-col gap-1 text-[13px]">
        <div className="font-semibold text-[#E8ECF2] mb-0.5">{t.plannedOutputTitle}</div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-1 text-[#CBD3DF]">
          <div>
            <span className="text-[#9AA3B2]">{t.resolution}: </span>
            <span className="font-mono tabular-nums text-[#7AB7FF]">
              {isAudioOnlyOutput
                ? `${t.audioOnlyTag} (.${config.container})`
                : dims && dims.outputWidth
                  ? `${dims.outputWidth}×${dims.outputHeight} (${t.plannedTag})`
                  : `${t.noFileSelected} (${t.plannedTag})`}
            </span>
          </div>
          <div>
            <span className="text-[#9AA3B2]">{t.videoCodec}: </span>
            <span className="font-mono">
              {videoCodecSummary}
              {!isAudioOnlyOutput &&
                config.probe?.hdr.format === 'SDR' &&
                config.hdr.strategy === 'sdr_to_hdr' && (
                  <span className="text-[#F59E0B] ml-2">
                    ·{' '}
                    {config.hdr.sdrToHdr?.transfer === 'hlg'
                      ? 'HLG BT.2100'
                      : `HDR10 PQ ${config.hdr.sdrToHdr?.peakNits ?? 1000} nits`}
                  </span>
                )}
            </span>
          </div>
          <div className="md:col-span-2 truncate">
            <span className="text-[#9AA3B2]">{t.audioCodecs} ({enabledAudioCount}): </span>
            <span className="font-mono">{audioPlannedSummary}</span>
            <span className="text-[#6E7787] mx-2">·</span>
            <span className="text-[#9AA3B2]">
              {t.subtitlesChapters}:{' '}
            </span>
            <span className="font-mono tabular-nums">
              {enabledSubCount} sub · Chapters {config.copyChapters ? 'ON' : 'OFF'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
