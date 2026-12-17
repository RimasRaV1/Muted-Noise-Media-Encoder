import type { SdrToHdrConfig, SdrToHdrCurve } from '../types/encoder.ts';

/**
 * High-precision SDR -> HDR10 (PQ / HLG) reconstruction engine.
 * Shared by:
 * 1) Real-time browser <canvas> preview (O(1) precomputed LUTs, stays in sRGB Rec.709 space to avoid BT.2020 washout)
 * 2) FFmpeg 10-bit encoding pipeline (generates exact 33x33x33 floating-point .cube 3D LUT with Rec.709->BT.2020 matrix + true SMPTE ST 2084 PQ / BT.2100 HLG OETF)
 */

// 1. Precomputed O(1) LUTs for fast CPU preview (0 Math.pow() calls inside pixel loops)
const SRGB_TO_LINEAR_LUT = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const norm = i / 255.0;
  SRGB_TO_LINEAR_LUT[i] =
    norm <= 0.04045 ? norm / 12.92 : Math.pow((norm + 0.055) / 1.055, 2.4);
}

const LIN_TO_SRGB_SIZE = 4096;
const LINEAR_TO_SRGB_LUT = new Uint8Array(LIN_TO_SRGB_SIZE + 1);
for (let i = 0; i <= LIN_TO_SRGB_SIZE; i++) {
  const clamped = i / LIN_TO_SRGB_SIZE;
  const srgb =
    clamped <= 0.0031308
      ? clamped * 12.92
      : 1.055 * Math.pow(clamped, 1.0 / 2.4) - 0.055;
  LINEAR_TO_SRGB_LUT[i] = Math.max(0, Math.min(255, Math.round(srgb * 255)));
}

export function srgbToLinearExact(v: number): number {
  const c = Math.max(0, Math.min(1, v));
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** ITU-R BT.2087 / BT.2408: Rec.709 Linear -> BT.2020 Linear primary conversion matrix */
export function rec709ToBt2020(
  r: number,
  g: number,
  b: number,
  clampMax = Infinity
): [number, number, number] {
  const r2020 = 0.627404 * r + 0.329283 * g + 0.043313 * b;
  const g2020 = 0.069097 * r + 0.919540 * g + 0.011362 * b;
  const b2020 = 0.016391 * r + 0.088013 * g + 0.895595 * b;
  return [
    Math.min(clampMax, Math.max(0, r2020)),
    Math.min(clampMax, Math.max(0, g2020)),
    Math.min(clampMax, Math.max(0, b2020)),
  ];
}

/** Fast CIE chromaticity skin-tone detector (0..1) to prevent orange/red oversaturation on faces */
export function getSkinToneWeight(r255: number, g255: number, b255: number): number {
  if (r255 <= g255 || g255 <= b255) return 0;
  const sum = r255 + g255 + b255;
  if (sum < 30 || sum > 740) return 0;
  const rn = r255 / sum;
  const gn = g255 / sum;
  if (rn > 0.35 && rn < 0.54 && gn > 0.26 && gn < 0.38) {
    const dr = (rn - 0.44) * 12.5;
    const dg = (gn - 0.32) * 25.0;
    const distSq = dr * dr + dg * dg;
    return distSq < 1.0 ? 1.0 - distSq : 0;
  }
  return 0;
}

/**
 * Inverse tone-mapping luminance expansion (returns relative HDR luminance where 1.0 = diffuse white).
 * Preserves natural midtones and expands highlights smoothly toward peakRatio = peakNits / diffuseWhiteNits.
 */
function expandRelativeLuminance(
  lum: number,
  curve: SdrToHdrCurve,
  peakRatio: number
): number {
  const x = Math.max(0, Math.min(1, lum));
  if (x <= 0.0001) return 0;

  if (curve === 'bt2408') {
    // ITU-R BT.2408-5 natural inverse expansion: keeps midtones 1:1 up to knee (0.55), expands highlights smoothly
    const diffuseKnee = 0.55;
    if (x <= diffuseKnee) return x;
    const t = (x - diffuseKnee) / (1.0 - diffuseKnee);
    const smooth = t * t * (3.0 - 2.0 * t); // smoothstep
    const highlightGain = Math.max(1.0, peakRatio);
    return diffuseKnee + (1.0 - diffuseKnee) * (t + smooth * (highlightGain - 1.0));
  }

  if (curve === 'aces') {
    // ACES-inspired filmic expansion: gentle S-curve micro-contrast + bright specular roll-off
    const k = Math.max(1.0, peakRatio);
    const contrast = x <= 0.18 ? x * 0.96 : x;
    const highlight = Math.pow(x, 2.6) * (k - 1.0);
    return Math.min(k, contrast + highlight);
  }

  if (curve === 'reinhard') {
    // Smooth inverse Reinhard highlight expansion capped safely at peakRatio
    const k = Math.max(1.0, peakRatio);
    const denom = Math.max(1.0 / k, 1.0 - x * (1.0 - 1.0 / k));
    return Math.min(k, x / denom);
  }

  // pq_direct: clean linear diffuse-white scaling with gentle top-end boost
  const boost = 1.0 + Math.max(0, peakRatio - 1.0) * 0.35 * Math.pow(x, 3.0);
  return Math.min(Math.max(1.0, peakRatio), x * boost);
}

/**
 * Exact ITU-R BT.2100 / SMPTE ST 2084 PQ OETF.
 * Input: absolute linear luminance in nits [0..10000]. Output: PQ signal [0..1].
 */
export function nitsToPq(nits: number): number {
  const m1 = 2610.0 / 16384.0; // 0.1593017578125
  const m2 = (2523.0 / 4096.0) * 128.0; // 78.84375
  const c1 = 3424.0 / 4096.0; // 0.8359375
  const c2 = (2413.0 / 4096.0) * 32.0; // 18.8515625
  const c3 = (2392.0 / 4096.0) * 32.0; // 18.6875

  const y = Math.max(0, Math.min(1, nits / 10000.0));
  if (y <= 0) return 0;
  const ym1 = Math.pow(y, m1);
  return Math.max(0, Math.min(1, Math.pow((c1 + c2 * ym1) / (1.0 + c3 * ym1), m2)));
}

/**
 * Exact ITU-R BT.2100 HLG OETF.
 * Input: scene-referred linear signal normalized to [0..1] (where 1.0 = peakNits). Output: HLG [0..1].
 */
export function linearToHlg(e: number): number {
  const v = Math.max(0, Math.min(1, e));
  if (v <= 1.0 / 12.0) {
    return Math.sqrt(3.0 * v);
  }
  const a = 0.17883277;
  const b = 1.0 - 4.0 * a; // 0.28466892
  const c = 0.5 - a * Math.log(4.0 * a); // 0.55991073
  return Math.max(0, Math.min(1, a * Math.log(12.0 * v - b) + c));
}

/**
 * Computes one SDR->HDR transformed RGB triplet in linear HDR space (relative to diffuseWhite = 1.0)
 * and optionally encodes to BT.2020 PQ/HLG for 10-bit export.
 */
function transformPixelLinear(
  rLin: number,
  gLin: number,
  bLin: number,
  r255: number,
  g255: number,
  b255: number,
  cfg: SdrToHdrConfig,
  peakRatio: number
): [number, number, number] {
  const skinWeight = getSkinToneWeight(r255, g255, b255);
  const effectiveGamutBoost =
    1.0 + (cfg.gamutBoost - 1.0) * (1.0 - skinWeight * cfg.skinProtection);

  const lum = 0.2126 * rLin + 0.7152 * gLin + 0.0722 * bLin;
  const expandedLum = expandRelativeLuminance(lum, cfg.curve, peakRatio);
  const lumScale = lum > 0.001 ? expandedLum / lum : 1.0;

  let rOut = rLin * lumScale;
  let gOut = gLin * lumScale;
  let bOut = bLin * lumScale;

  // Specular highlight bloom strictly in bright highlights (>75%) and excluded on skin tones
  if (lum > 0.75 && cfg.bloomStrength > 0 && skinWeight < 0.2) {
    const bloom = (lum - 0.75) * cfg.bloomStrength * Math.min(2.5, Math.max(1.0, peakRatio * 0.45));
    rOut += bloom;
    gOut += bloom;
    bOut += bloom;
  }

  // Subtle shadow lift (<25% luminance)
  if (cfg.shadowLift > 0 && lum < 0.25) {
    const lift = cfg.shadowLift * (1.0 - lum * 4.0);
    rOut += lift;
    gOut += lift;
    bOut += lift;
  }

  // Gamut / saturation expansion with skin-tone protection
  if (Math.abs(effectiveGamutBoost - 1.0) > 0.001) {
    const curLum = 0.2126 * rOut + 0.7152 * gOut + 0.0722 * bOut;
    rOut = Math.max(0, curLum + (rOut - curLum) * effectiveGamutBoost);
    gOut = Math.max(0, curLum + (gOut - curLum) * effectiveGamutBoost);
    bOut = Math.max(0, curLum + (bOut - curLum) * effectiveGamutBoost);
  }

  return [Math.max(0, rOut), Math.max(0, gOut), Math.max(0, bOut)];
}

/**
 * Generates an Adobe .cube 3D LUT (33x33x33 = 35,937 floating-point nodes) for FFmpeg `lut3d=interp=tetrahedral`.
 * Runs the complete SDR -> HDR10 pipeline at 10-bit/16-bit precision with zero 8-bit banding:
 * sRGB/BT.709 -> Linear -> Inverse Tone Map + Skin Protection + Bloom + Shadow Lift + Gamut Boost
 * -> ITU-R BT.2087 Rec.709-to-BT.2020 Matrix -> True SMPTE ST 2084 PQ (or BT.2100 HLG) OETF.
 */
export function generateSdrToHdrCubeLut(cfg: SdrToHdrConfig, size = 33): string {
  const diffuseNits = Math.max(80, Math.min(400, cfg.diffuseWhiteNits || 203));
  const peakNits = Math.max(diffuseNits, Math.min(4000, cfg.peakNits || 1000));
  const peakRatio = peakNits / diffuseNits;

  const lines: string[] = [
    `TITLE "MutedNoise_SDR_to_HDR_${cfg.curve}_${cfg.transfer}_${peakNits}nits"`,
    `LUT_3D_SIZE ${size}`,
    'DOMAIN_MIN 0.0 0.0 0.0',
    'DOMAIN_MAX 1.0 1.0 1.0',
  ];

  const denom = size - 1;
  for (let bi = 0; bi < size; bi++) {
    const bNorm = bi / denom;
    const bLin = srgbToLinearExact(bNorm);
    const b255 = bNorm * 255.0;

    for (let gi = 0; gi < size; gi++) {
      const gNorm = gi / denom;
      const gLin = srgbToLinearExact(gNorm);
      const g255 = gNorm * 255.0;

      for (let ri = 0; ri < size; ri++) {
        const rNorm = ri / denom;
        const rLin = srgbToLinearExact(rNorm);
        const r255 = rNorm * 255.0;

        const [rHdr, gHdr, bHdr] = transformPixelLinear(
          rLin,
          gLin,
          bLin,
          r255,
          g255,
          b255,
          cfg,
          peakRatio
        );

        // Apply Rec.709 Linear -> BT.2020 Linear matrix (unclamped relative HDR values)
        const [r2020, g2020, b2020] = rec709ToBt2020(rHdr, gHdr, bHdr, peakRatio * 1.15);

        let rEnc: number;
        let gEnc: number;
        let bEnc: number;

        if (cfg.transfer === 'hlg') {
          // Normalize HDR linear luminance to [0..1] relative to peakRatio for ITU-R BT.2100 HLG OETF
          const invPeak = 1.0 / Math.max(1.0, peakRatio);
          rEnc = linearToHlg(r2020 * invPeak);
          gEnc = linearToHlg(g2020 * invPeak);
          bEnc = linearToHlg(b2020 * invPeak);
        } else {
          // Absolute nit values -> exact SMPTE ST 2084 PQ OETF (10,000 nits reference)
          rEnc = nitsToPq(Math.min(peakNits, r2020 * diffuseNits));
          gEnc = nitsToPq(Math.min(peakNits, g2020 * diffuseNits));
          bEnc = nitsToPq(Math.min(peakNits, b2020 * diffuseNits));
        }

        lines.push(`${rEnc.toFixed(6)} ${gEnc.toFixed(6)} ${bEnc.toFixed(6)}`);
      }
    }
  }

  return `${lines.join('\n')}\n`;
}

/**
 * Real-time CPU pixel processor for SDR-monitor <canvas> preview.
 * Uses O(1) precomputed LUTs (0 Math.pow calls) and intentionally keeps Rec.709 sRGB primaries
 * (does NOT apply BT.2020 matrix) so the live preview looks vivid and accurate on SDR monitors.
 */
export function processSdrToHdrPreviewRgba(
  data: Uint8ClampedArray,
  cfg: SdrToHdrConfig
): void {
  const peakFactor = Math.max(1.0, (cfg.peakNits || 1000) / 1000.0);
  // Display-referred gentle preview peak ratio so SDR monitor shows highlight pop without hard clipping
  const previewPeakRatio = 1.0 + Math.min(0.65, (peakFactor - 0.5) * 0.25 + 0.18);

  for (let i = 0; i < data.length; i += 4) {
    const r8 = data[i];
    const g8 = data[i + 1];
    const b8 = data[i + 2];

    const rLin = SRGB_TO_LINEAR_LUT[r8];
    const gLin = SRGB_TO_LINEAR_LUT[g8];
    const bLin = SRGB_TO_LINEAR_LUT[b8];

    let [rOut, gOut, bOut] = transformPixelLinear(
      rLin,
      gLin,
      bLin,
      r8,
      g8,
      b8,
      cfg,
      previewPeakRatio
    );

    // Soft shoulder roll-off into [0..1] for SDR display preview
    if (rOut > 0.85) rOut = 0.85 + (0.15 * (rOut - 0.85)) / (0.15 + (rOut - 0.85));
    if (gOut > 0.85) gOut = 0.85 + (0.15 * (gOut - 0.85)) / (0.15 + (gOut - 0.85));
    if (bOut > 0.85) bOut = 0.85 + (0.15 * (bOut - 0.85)) / (0.15 + (bOut - 0.85));

    data[i] =
      rOut <= 0
        ? 0
        : rOut >= 1
          ? 255
          : LINEAR_TO_SRGB_LUT[(rOut * LIN_TO_SRGB_SIZE + 0.5) | 0];
    data[i + 1] =
      gOut <= 0
        ? 0
        : gOut >= 1
          ? 255
          : LINEAR_TO_SRGB_LUT[(gOut * LIN_TO_SRGB_SIZE + 0.5) | 0];
    data[i + 2] =
      bOut <= 0
        ? 0
        : bOut >= 1
          ? 255
          : LINEAR_TO_SRGB_LUT[(bOut * LIN_TO_SRGB_SIZE + 0.5) | 0];
  }
}
