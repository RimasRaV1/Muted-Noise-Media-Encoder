import type {
  CropValues,
  EncoderConfig,
  FilterConfig,
  FlipMode,
  RotateMode,
} from '../types/encoder.ts';

export interface PlannedDimensions {
  rotatedWidth: number;
  rotatedHeight: number;
  croppedWidth: number;
  croppedHeight: number;
  outputWidth: number;
  outputHeight: number;
  isVertical: boolean;
}

function makeEven(n: number): number {
  const rounded = Math.max(2, Math.round(n));
  return rounded % 2 === 0 ? rounded : rounded - 1;
}

/** Maps crop edges from raw unrotated/unflipped source space into post-rotation & flip display space (matching FFmpeg: rotate -> flip -> crop). */
export function transformCropFromSource(
  crop: CropValues,
  rotate: RotateMode,
  flip: FlipMode
): CropValues {
  let { top, bottom, left, right } = crop;

  if (rotate === '90cw') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = l;
    right = t;
    bottom = r;
    left = b;
  } else if (rotate === '90ccw') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = r;
    left = t;
    bottom = l;
    right = b;
  } else if (rotate === '180') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = b;
    bottom = t;
    left = r;
    right = l;
  }

  if (flip === 'horizontal' || flip === 'both') {
    const l = left;
    left = right;
    right = l;
  }
  if (flip === 'vertical' || flip === 'both') {
    const t = top;
    top = bottom;
    bottom = t;
  }

  return { top, bottom, left, right };
}

/** Inverse of transformCropFromSource: maps post-rotation/flip display crop back into raw source coordinates. */
export function untransformCropToSource(
  crop: CropValues,
  rotate: RotateMode,
  flip: FlipMode
): CropValues {
  let { top, bottom, left, right } = crop;

  if (flip === 'horizontal' || flip === 'both') {
    const l = left;
    left = right;
    right = l;
  }
  if (flip === 'vertical' || flip === 'both') {
    const t = top;
    top = bottom;
    bottom = t;
  }

  if (rotate === '90cw') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = r;
    left = t;
    bottom = l;
    right = b;
  } else if (rotate === '90ccw') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = l;
    right = t;
    bottom = r;
    left = b;
  } else if (rotate === '180') {
    const t = top;
    const b = bottom;
    const l = left;
    const r = right;
    top = b;
    bottom = t;
    left = r;
    right = l;
  }

  return { top, bottom, left, right };
}

/** Remaps an existing display-space crop when Rotate or Flip changes so crop stays locked to the exact same video pixels. */
export function remapCropForOrientationChange(
  crop: CropValues,
  prevRotate: RotateMode,
  prevFlip: FlipMode,
  nextRotate: RotateMode,
  nextFlip: FlipMode
): CropValues {
  if (prevRotate === nextRotate && prevFlip === nextFlip) return crop;
  const sourceCrop = untransformCropToSource(crop, prevRotate, prevFlip);
  return transformCropFromSource(sourceCrop, nextRotate, nextFlip);
}

/**
 * Deterministic geometry calculation matching the exact filter chain order:
 * 1. Deinterlace -> 2. Rotate & Flip -> 3. Crop (in rotated coordinates) -> 4. Resize
 */
export function computePlannedDimensions(
  sourceWidth: number,
  sourceHeight: number,
  filters: FilterConfig
): PlannedDimensions {
  if (!sourceWidth || !sourceHeight) {
    return {
      rotatedWidth: 0,
      rotatedHeight: 0,
      croppedWidth: 0,
      croppedHeight: 0,
      outputWidth: 0,
      outputHeight: 0,
      isVertical: false,
    };
  }

  const swapAxes = filters.rotate === '90cw' || filters.rotate === '90ccw';
  const rotatedWidth = swapAxes ? sourceHeight : sourceWidth;
  const rotatedHeight = swapAxes ? sourceWidth : sourceHeight;

  const maxCropX = Math.max(0, rotatedWidth - 16);
  const maxCropY = Math.max(0, rotatedHeight - 16);
  const clampedLeft = Math.min(Math.max(0, filters.crop.left), maxCropX);
  const clampedRight = Math.min(Math.max(0, filters.crop.right), maxCropX - clampedLeft);
  const clampedTop = Math.min(Math.max(0, filters.crop.top), maxCropY);
  const clampedBottom = Math.min(Math.max(0, filters.crop.bottom), maxCropY - clampedTop);

  const croppedWidth = makeEven(rotatedWidth - clampedLeft - clampedRight);
  const croppedHeight = makeEven(rotatedHeight - clampedTop - clampedBottom);
  const isVertical = croppedHeight > croppedWidth;

  let outputWidth = croppedWidth;
  let outputHeight = croppedHeight;

  const presetLongEdge: Record<string, number> = {
    '4k': 3840,
    '1440p': 2560,
    '1080p': 1920,
    '720p': 1280,
    '480p': 854,
  };

  if (filters.resizePreset === 'custom') {
    if (filters.customWidth > 0 && filters.customHeight > 0) {
      outputWidth = makeEven(filters.customWidth);
      outputHeight = makeEven(filters.customHeight);
    }
  } else if (filters.resizePreset !== 'original') {
    const targetLong = presetLongEdge[filters.resizePreset];
    if (targetLong) {
      if (isVertical) {
        // Smart 9:16 portrait orientation: targetLong applies to vertical height (e.g., 1080x1920)
        const targetShort =
          filters.resizePreset === '4k'
            ? 2160
            : filters.resizePreset === '1440p'
              ? 1440
              : filters.resizePreset === '1080p'
                ? 1080
                : filters.resizePreset === '720p'
                  ? 720
                  : 480;
        const scale = Math.min(targetShort / croppedWidth, targetLong / croppedHeight);
        outputWidth = makeEven(croppedWidth * scale);
        outputHeight = makeEven(croppedHeight * scale);
      } else {
        const scale = targetLong / croppedWidth;
        outputWidth = makeEven(targetLong);
        outputHeight = makeEven(croppedHeight * scale);
      }
    }
  }

  return {
    rotatedWidth,
    rotatedHeight,
    croppedWidth,
    croppedHeight,
    outputWidth,
    outputHeight,
    isVertical,
  };
}

export function isSdrToHdrActive(config: EncoderConfig): boolean {
  return Boolean(
    config.video.codec !== 'none' &&
      config.video.codec !== 'copy' &&
      config.probe &&
      config.probe.hasVideo !== false &&
      config.probe.hdr.format === 'SDR' &&
      config.hdr.strategy === 'sdr_to_hdr' &&
      config.hdr.sdrToHdr
  );
}

/** Escapes file paths for FFmpeg filtergraph arguments (handles Windows C:\ drive colons cleanly) */
export function escapeFfmpegFilterPath(filePath: string): string {
  return filePath
    .replace(/\\/g, '/')
    .replace(/:/g, '\\:')
    .replace(/'/g, "\\'");
}

export interface VideoFilterOptions {
  sdrToHdrLutPath?: string | null;
}

/** Builds exact deterministic FFmpeg -vf filter chain matching preview 1:1 */
export function buildVideoFilterChain(
  config: EncoderConfig,
  options: VideoFilterOptions = {}
): string[] {
  const vf: string[] = [];
  const { filters, probe, hdr } = config;

  // 1. Deinterlace
  if (filters.deinterlace === 'yadif_normal') vf.push('yadif=mode=0');
  else if (filters.deinterlace === 'yadif_bob') vf.push('yadif=mode=1');
  else if (filters.deinterlace === 'bwdif') vf.push('bwdif=mode=0');
  else if (filters.deinterlace === 'w3fdif') vf.push('w3fdif=filter=complex:deint=all');

  // 2. Rotate & Flip
  if (filters.rotate === '90cw') vf.push('transpose=1');
  else if (filters.rotate === '90ccw') vf.push('transpose=2');
  else if (filters.rotate === '180') vf.push('transpose=1,transpose=1');

  if (filters.flip === 'horizontal') vf.push('hflip');
  else if (filters.flip === 'vertical') vf.push('vflip');
  else if (filters.flip === 'both') vf.push('hflip,vflip');

  // 3. Crop (in post-rotation/flip coordinates, safely clamped to rotated bounds)
  const dims = probe
    ? computePlannedDimensions(probe.width, probe.height, filters)
    : null;
  const { top, bottom, left, right } = filters.crop;
  if (dims && (top > 0 || bottom > 0 || left > 0 || right > 0)) {
    const maxCropX = Math.max(0, dims.rotatedWidth - 16);
    const maxCropY = Math.max(0, dims.rotatedHeight - 16);
    const clampedLeft = Math.min(Math.max(0, left), maxCropX);
    const clampedTop = Math.min(Math.max(0, top), maxCropY);
    vf.push(`crop=${dims.croppedWidth}:${dims.croppedHeight}:${clampedLeft}:${clampedTop}`);
  }

  // 4. Resize
  if (dims && filters.resizePreset !== 'original') {
    if (dims.outputWidth !== dims.croppedWidth || dims.outputHeight !== dims.croppedHeight) {
      vf.push(`scale=${dims.outputWidth}:${dims.outputHeight}:flags=lanczos`);
    }
  }

  // 5a. HDR -> SDR Rec.709 Tone Map
  if (probe && probe.hdr.format !== 'SDR' && hdr.strategy === 'tonemap_sdr') {
    if (hdr.toneMapEngine === 'libplacebo') {
      vf.push(
        `libplacebo=tonemapping=${hdr.toneMapAlgorithm}:peak_detect=true:colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv:format=yuv420p`
      );
    } else {
      vf.push(
        `zscale=t=linear:npl=${hdr.targetPeakNits},format=gbrpf32le,zscale=p=bt709,tonemap=tonemap=${hdr.toneMapAlgorithm}:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p`
      );
    }
  }

  // 5b. SDR -> HDR10 (PQ / HLG) 10-bit 33x33x33 Tetrahedral 3D LUT Reconstruction
  if (isSdrToHdrActive(config)) {
    const lutPath = options.sdrToHdrLutPath || './temp/job_id/sdr2hdr.cube';
    const trc = hdr.sdrToHdr.transfer === 'hlg' ? 'arib-std-b67' : 'smpte2084';
    vf.push(
      'format=rgb48le',
      `lut3d=file='${escapeFfmpegFilterPath(lutPath)}':interp=tetrahedral`,
      'scale=in_range=full:out_range=tv:out_color_matrix=bt2020',
      'format=yuv420p10le',
      `setparams=color_primaries=bt2020:color_trc=${trc}:colorspace=bt2020nc:range=tv`
    );
  }

  return vf;
}

export interface TritiumParamOptions {
  rpuPath?: string | null;
  hdr10pPath?: string | null;
  includePlaceholderPaths?: boolean;
}

function splitCliTokens(raw: string): string[] {
  const tokens: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    tokens.push(m[1] ?? m[2] ?? m[3]);
  }
  return tokens;
}

export function buildTritiumParamsArgs(
  config: EncoderConfig,
  options: TritiumParamOptions = {}
): string[] {
  const t = config.video.tritium;
  const lookahead = typeof t.lookahead === 'number' ? t.lookahead : -1;
  const fastDecode = typeof t.fastDecode === 'number' ? t.fastDecode : 0;
  const keyint = typeof t.keyint === 'number' ? t.keyint : -1;

  const args: string[] = [
    '--preset',
    String(t.preset),
    '--crf',
    String(t.crf),
    '--tune',
    String(t.tune),
  ];

  if (lookahead >= 0) {
    args.push('--lookahead', String(lookahead));
  }
  if (fastDecode > 0) {
    args.push('--fast-decode', String(fastDecode));
  }
  if (keyint > 0) {
    args.push('--keyint', String(keyint));
  }

  args.push('--enable-variance-boost', t.enableVarianceBoost ? '1' : '0');
  if (t.enableVarianceBoost) {
    args.push(
      '--variance-boost-strength',
      String(t.varianceBoostStrength),
      '--variance-octile',
      String(t.varianceOctile),
      '--variance-boost-curve',
      String(t.varianceBoostCurve)
    );
  }

  args.push('--film-grain', String(t.filmGrain));
  if (t.filmGrain > 0) {
    args.push('--adaptive-film-grain', t.adaptiveFilmGrain ? '1' : '0');
  }

  if (t.sharpness !== 0) {
    args.push('--sharpness', String(t.sharpness));
  }
  if (t.sharpTx) {
    args.push('--sharp-tx', '1');
  }
  if (Math.abs(t.acBias - 1.0) > 0.001) {
    args.push('--ac-bias', t.acBias.toFixed(1));
  }

  args.push('--enable-qm', t.enableQm ? '1' : '0');
  if (t.enableQm) {
    args.push('--qm-min', String(t.qmMin));
  }

  if (config.probe && config.probe.hdr.format !== 'SDR' && config.hdr.strategy === 'keep') {
    const trcCode = config.probe.hdr.colorTransfer === 'arib-std-b67' ? '18' : '16';
    args.push(
      '--color-primaries',
      '9',
      '--transfer-characteristics',
      trcCode,
      '--matrix-coefficients',
      '9',
      '--color-range',
      '0'
    );
    if (config.probe.hdr.hasDolbyVision && config.hdr.preserveDolbyVisionRpu) {
      const rpu = options.rpuPath ?? (options.includePlaceholderPaths ? './temp/job_id/rpu.bin' : null);
      if (rpu) {
        args.push('--dolby-vision-rpu', rpu);
      }
    }
    if (config.probe.hdr.hasHdr10Plus && config.hdr.preserveHdr10PlusJson) {
      const hdr10p =
        options.hdr10pPath ?? (options.includePlaceholderPaths ? './temp/job_id/hdr10plus.json' : null);
      if (hdr10p) {
        args.push('--hdr10plus-json', hdr10p);
      }
    }
  } else if (isSdrToHdrActive(config)) {
    const s2h = config.hdr.sdrToHdr;
    const isHlg = s2h.transfer === 'hlg';
    args.push(
      '--color-primaries',
      '9',
      '--transfer-characteristics',
      isHlg ? '18' : '16',
      '--matrix-coefficients',
      '9',
      '--color-range',
      '0'
    );
    if (!isHlg) {
      const peakNits = Math.max(300, Math.round(s2h.peakNits || 1000));
      const maxFall = Math.max(100, Math.round(s2h.maxFallNits || 400));
      args.push(
        '--mastering-display',
        `G(0.265,0.690)B(0.150,0.060)R(0.680,0.320)WP(0.3127,0.3290)L(${peakNits}.0,0.0001)`,
        '--content-light',
        `${peakNits},${maxFall}`
      );
    }
  }

  if (t.extraParams.trim()) {
    args.push(...splitCliTokens(t.extraParams.trim()));
  }

  return args;
}

export function buildTritiumParamsString(
  config: EncoderConfig,
  options: TritiumParamOptions = { includePlaceholderPaths: true }
): string {
  return buildTritiumParamsArgs(config, options).join(' ');
}

export function buildCliPreview(config: EncoderConfig): string {
  const input = config.inputPath || 'input.mkv';
  const output = config.outputPath || 'output_MNC001.mkv';
  const vfChain = buildVideoFilterChain(config);
  const vfPart = vfChain.length > 0 ? ` -vf "${vfChain.join(',')}"` : '';

  const enabledAudio = config.audioTracks.filter((a) => a.enabled);
  const audioArgs = enabledAudio
    .map((a, outIdx) => {
      const disp = outIdx === 0 ? 'default' : '0';
      if (a.codec === 'copy') {
        return `-map 0:${a.streamIndex} -c:a:${outIdx} copy -metadata:s:a:${outIdx} language=${a.language} -disposition:a:${outIdx} ${disp}`;
      }
      const chFlag =
        a.channelMode === '7.1'
          ? ' -ac 8'
          : a.channelMode === '5.1'
            ? ' -ac 6'
            : a.channelMode === '2.0'
              ? ' -ac 2'
              : a.channelMode === '1.0'
                ? ' -ac 1'
                : '';
      const isMultichannelOpus =
        a.channelMode === '5.1' ||
        a.channelMode === '7.1' ||
        (a.channelMode === 'auto' && a.sourceChannels >= 3);
      const opusLayoutFilter =
        a.channelMode === '7.1'
          ? 'aformat=channel_layouts=7.1'
          : a.channelMode === '5.1'
            ? 'aformat=channel_layouts=5.1'
            : a.channelMode === '2.0'
              ? 'aformat=channel_layouts=stereo'
              : a.channelMode === '1.0'
                ? 'aformat=channel_layouts=mono'
                : 'aformat=channel_layouts=7.1|6.1|5.1|5.0|quad|3.0|stereo|mono';
      const opusExtra =
        a.codec === 'libopus'
          ? ` -filter:a:${outIdx} "${opusLayoutFilter}" -b:a:${outIdx} ${a.bitrateKbps}k -vbr on -compression_level 10${isMultichannelOpus ? ' -mapping_family 1' : ''}`
          : a.codec === 'flac'
            ? ' -compression_level 8'
            : a.codec === 'pcm_s16le'
              ? ''
              : ` -b:a:${outIdx} ${a.bitrateKbps}k`;
      return `-map 0:${a.streamIndex} -c:a:${outIdx} ${a.codec}${chFlag}${opusExtra} -metadata:s:a:${outIdx} language=${a.language} -disposition:a:${outIdx} ${disp}`;
    })
    .join(' ');

  const enabledSubs = config.subtitleTracks.filter((s) => s.enabled);
  const subArgs = enabledSubs
    .map((s, outIdx) => {
      const disp = outIdx === 0 ? (s.forced ? 'default+forced' : 'default') : s.forced ? 'forced' : '0';
      return `-map 0:${s.streamIndex} -c:s:${outIdx} copy -metadata:s:s:${outIdx} language=${s.language} -disposition:s:${outIdx} ${disp}`;
    })
    .join(' ');

  const chapterFlag = config.copyChapters ? '-map_chapters 0' : '-map_chapters -1';
  const sdr2hdr = isSdrToHdrActive(config);
  const hdrTagPart = sdr2hdr
    ? ` -color_primaries bt2020 -color_trc ${config.hdr.sdrToHdr.transfer === 'hlg' ? 'arib-std-b67' : 'smpte2084'} -colorspace bt2020nc -color_range tv`
    : '';

  if (config.video.codec === 'none') {
    const metaFlag = '-map_metadata 0';
    const chapPart = config.container === 'mka' ? ` ${chapterFlag}` : '';
    return `./tools/ffmpeg -i "${input}" -vn -sn -dn ${audioArgs} ${metaFlag}${chapPart} "${output}"`;
  }

  if (config.video.codec === 'svt_av1_tritium' && config.video.segmentation?.enabled) {
    const seg = config.video.segmentation;
    const perChunkRpu =
      config.probe?.hdr.hasDolbyVision && config.hdr.strategy === 'keep' && config.hdr.preserveDolbyVisionRpu
        ? './temp/job_id/chunks/chunk_XXXX_rpu.bin'
        : null;
    const perChunkHdr10p =
      config.probe?.hdr.hasHdr10Plus && config.hdr.strategy === 'keep' && config.hdr.preserveHdr10PlusJson
        ? './temp/job_id/chunks/chunk_XXXX_hdr10p.json'
        : null;
    const svtParams = buildTritiumParamsString(config, {
      rpuPath: perChunkRpu,
      hdr10pPath: perChunkHdr10p,
      includePlaceholderPaths: false,
    });
    const dynTag = [
      perChunkRpu ? 'DV RPU slice' : null,
      perChunkHdr10p ? 'HDR10+ slice' : null,
      sdr2hdr
        ? `SDR→${config.hdr.sdrToHdr.transfer === 'hlg' ? 'HLG' : `HDR10 ${config.hdr.sdrToHdr.peakNits}nits`} 3D LUT`
        : null,
    ]
      .filter(Boolean)
      .join(' + ');
    const header = `[Native Segments · ${seg.workers}w · ~${seg.chunkDurationSec}s${dynTag ? ` · ${dynTag}` : ''}]`;
    return `${header} ./tools/ffmpeg -ss <chunk_seek> -copyts -i "${input}"${vfPart} -frames:v <N> -pix_fmt yuv420p10le -f yuv4mpegpipe - | ./tools/SvtAv1EncApp -i stdin ${svtParams} -b ./temp/job_id/chunks/chunk_XXXX.ivf && ./tools/ffmpeg -y -f concat -safe 0 -i ./temp/job_id/chunks.txt -i "${input}" -map 0:v:0 -c:v copy${hdrTagPart} ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'svt_av1_tritium') {
    return `./tools/ffmpeg -i "${input}"${vfPart} -pix_fmt yuv420p10le -f yuv4mpegpipe - | ./tools/SvtAv1EncApp -i stdin ${buildTritiumParamsString(config)} -b ./temp/job_id/video.ivf && ./tools/ffmpeg -y -i ./temp/job_id/video.ivf -i "${input}" -map 0:v:0 -c:v copy${hdrTagPart} ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'copy') {
    return `./tools/ffmpeg -i "${input}" -map 0:v:0 -c:v copy ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'libx265') {
    const c = config.video.x265;
    const pix = sdr2hdr || c.bitDepth === 10 ? 'yuv420p10le' : 'yuv420p';
    return `./tools/ffmpeg -i "${input}"${vfPart} -map 0:v:0 -c:v libx265 -pix_fmt ${pix} -preset ${c.preset} -crf ${c.crf}${hdrTagPart} -x265-params "${c.extraParams}" ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'libx264') {
    const c = config.video.x264;
    return `./tools/ffmpeg -i "${input}"${vfPart} -map 0:v:0 -c:v libx264 -pix_fmt yuv420p -profile:v ${c.profile} -preset ${c.preset} -crf ${c.crf} -tune ${c.tune}${hdrTagPart} -x264-params "${c.extraParams}" ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'libvpx_vp9') {
    const c = config.video.vp9;
    const pix = sdr2hdr || c.bitDepth === 10 ? 'yuv420p10le' : 'yuv420p';
    return `./tools/ffmpeg -i "${input}"${vfPart} -map 0:v:0 -c:v libvpx-vp9 -pix_fmt ${pix} -b:v 0 -crf ${c.crf} -cpu-used ${c.preset} -row-mt 1 -tile-columns 2 -auto-alt-ref 1 -lag-in-frames 25 -aq-mode 2${hdrTagPart} ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  if (config.video.codec === 'libsvtav1') {
    const c = config.video.libsvtav1;
    const pix = sdr2hdr || c.bitDepth === 10 ? 'yuv420p10le' : 'yuv420p';
    return `./tools/ffmpeg -i "${input}"${vfPart} -map 0:v:0 -c:v libsvtav1 -pix_fmt ${pix} -preset ${c.preset} -crf ${c.crf}${hdrTagPart} -svtav1-params "${c.extraParams}" ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
  }

  // prores_ks
  const p = config.video.prores;
  return `./tools/ffmpeg -i "${input}"${vfPart} -map 0:v:0 -c:v prores_ks -profile:v ${p.preset} -pix_fmt yuv422p10le -vendor apl0${hdrTagPart} ${audioArgs} ${subArgs} ${chapterFlag} "${output}"`;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00:00';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatFileSize(bytes: number): string {
  if (!bytes) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let idx = 0;
  let val = bytes;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx++;
  }
  return `${val.toFixed(val >= 10 ? 1 : 2)} ${units[idx]}`;
}

export function isCropZero(crop: CropValues): boolean {
  return crop.top === 0 && crop.bottom === 0 && crop.left === 0 && crop.right === 0;
}
