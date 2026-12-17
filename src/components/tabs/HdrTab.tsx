import React from 'react';
import { ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { DEFAULT_SDR_TO_HDR_CONFIG, SDR_TO_HDR_PRESETS } from '../../data/presets.ts';
import type {
  HdrConfig,
  MediaProbeInfo,
  SdrToHdrConfig,
  SdrToHdrCurve,
  SdrToHdrTransfer,
  ToneMapAlgorithm,
  ToneMapEngine,
} from '../../types/encoder.ts';

interface HdrTabProps {
  probe: MediaProbeInfo | null;
  hdr: HdrConfig;
  t: Record<string, string>;
  onHdrChange: (next: HdrConfig) => void;
}

export const HdrTab: React.FC<HdrTabProps> = ({ probe, hdr, t, onHdrChange }) => {
  const sourceHdr = probe?.hdr;
  const isHdrSource = Boolean(sourceHdr && sourceHdr.format !== 'SDR');
  const sdrToHdr: SdrToHdrConfig = hdr.sdrToHdr ?? DEFAULT_SDR_TO_HDR_CONFIG;

  const updateSdrToHdr = (patch: Partial<SdrToHdrConfig>) => {
    onHdrChange({
      ...hdr,
      strategy: 'sdr_to_hdr',
      sdrToHdr: {
        ...sdrToHdr,
        ...patch,
      },
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left (5/12): Automatic ffprobe HDR Diagnostics */}
      <div className="lg:col-span-5 border border-[#262B35] rounded-md p-4 bg-[#15181E] flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Sun className={`w-4 h-4 ${isHdrSource ? 'text-[#F59E0B]' : 'text-[#7AB7FF]'}`} />
          <h3 className="text-sm font-semibold text-[#E8ECF2]">{t.hdrSourceTitle}</h3>
        </div>

        <div className="divide-y divide-[#222730] text-xs">
          <div className="py-2 flex items-center justify-between gap-4">
            <span className="text-[#9AA3B2]">{t.hdrFormat}</span>
            <span
              className={`font-mono font-semibold ${
                isHdrSource ? 'text-[#F59E0B]' : 'text-[#CBD3DF]'
              }`}
            >
              {sourceHdr ? sourceHdr.format : '—'}
              {sourceHdr?.dolbyVisionProfile ? ` (Profile ${sourceHdr.dolbyVisionProfile})` : ''}
            </span>
          </div>

          <div className="py-2 flex items-center justify-between gap-4">
            <span className="text-[#9AA3B2]">{t.bitDepth}</span>
            <span className="font-mono tabular-nums text-[#E8ECF2]">
              {sourceHdr ? `${sourceHdr.bitDepth}-bit (${probe?.pixelFormat})` : '—'}
            </span>
          </div>

          <div className="py-2 flex items-center justify-between gap-4">
            <span className="text-[#9AA3B2]">{t.colorSpace}</span>
            <span className="font-mono text-[#E8ECF2]">
              {sourceHdr
                ? `${sourceHdr.colorSpace} / ${sourceHdr.colorTransfer} / ${sourceHdr.colorPrimaries}`
                : '—'}
            </span>
          </div>

          <div className="py-2 flex items-center justify-between gap-4">
            <span className="text-[#9AA3B2]">{t.maxCllFall}</span>
            <span className="font-mono tabular-nums text-[#E8ECF2]">
              {sourceHdr?.maxCll !== undefined
                ? `${sourceHdr.maxCll} / ${sourceHdr.maxFall ?? 0} nits`
                : !isHdrSource && hdr.strategy === 'sdr_to_hdr'
                  ? `${sdrToHdr.peakNits} / ${sdrToHdr.maxFallNits} nits (Planned)`
                  : '—'}
            </span>
          </div>

          <div className="py-2 flex flex-col gap-1">
            <span className="text-[#9AA3B2]">{t.masteringDisplay}</span>
            <span className="font-mono text-[11px] text-[#CBD3DF] break-all">
              {sourceHdr?.masteringDisplay ||
                (!isHdrSource && hdr.strategy === 'sdr_to_hdr'
                  ? `DCI-P3 D65 in BT.2020 · ${sdrToHdr.transfer === 'hlg' ? 'HLG BT.2100' : `ST 2084 PQ (${sdrToHdr.peakNits} nits)`}`
                  : '—')}
            </span>
          </div>
        </div>
      </div>

      {/* Right (7/12): Context-Aware Mode — HDR Source (Keep HDR / Tone Map SDR) OR SDR Source (Keep SDR / Convert to HDR) */}
      <div className="lg:col-span-7 border border-[#262B35] rounded-md p-4 bg-[#15181E] flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-[#E8ECF2]">{t.hdrActionTitle}</h3>

        {isHdrSource ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onHdrChange({ ...hdr, strategy: 'keep' })}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  hdr.strategy !== 'tonemap_sdr'
                    ? 'bg-[#1A2434] border-[#7AB7FF]'
                    : 'bg-[#12151B] border-[#292F3B] hover:border-[#3F485A]'
                }`}
              >
                <div className="text-xs font-semibold text-[#E8ECF2]">{t.keepHdr}</div>
                <p className="text-[11px] text-[#9AA3B2] mt-1 leading-relaxed">{t.keepHdrDesc}</p>
              </button>

              <button
                type="button"
                onClick={() => onHdrChange({ ...hdr, strategy: 'tonemap_sdr' })}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  hdr.strategy === 'tonemap_sdr'
                    ? 'bg-[#1A2434] border-[#7AB7FF]'
                    : 'bg-[#12151B] border-[#292F3B] hover:border-[#3F485A]'
                }`}
              >
                <div className="text-xs font-semibold text-[#E8ECF2]">{t.toneMapSdr}</div>
                <p className="text-[11px] text-[#9AA3B2] mt-1 leading-relaxed">{t.toneMapSdrDesc}</p>
              </button>
            </div>

            {hdr.strategy !== 'tonemap_sdr' ? (
              <div className="flex flex-col gap-2 pt-1 text-xs text-[#CBD3DF]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#7AB7FF]"
                    checked={hdr.preserveStaticHdr10}
                    onChange={(e) => onHdrChange({ ...hdr, preserveStaticHdr10: e.target.checked })}
                  />
                  {t.preserveStaticHdr10}
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#7AB7FF]"
                    checked={hdr.preserveDolbyVisionRpu}
                    onChange={(e) =>
                      onHdrChange({ ...hdr, preserveDolbyVisionRpu: e.target.checked })
                    }
                  />
                  {t.preserveDvRpu}
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#7AB7FF]"
                    checked={hdr.preserveHdr10PlusJson}
                    onChange={(e) =>
                      onHdrChange({ ...hdr, preserveHdr10PlusJson: e.target.checked })
                    }
                  />
                  {t.preserveHdr10Plus}
                </label>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2">
                <div className="mn-field">
                  <label className="mn-field-label mn-field-label-surface">{t.toneMapEngine}</label>
                  <select
                    className="mn-input mn-select font-mono text-xs"
                    value={hdr.toneMapEngine}
                    onChange={(e) =>
                      onHdrChange({ ...hdr, toneMapEngine: e.target.value as ToneMapEngine })
                    }
                  >
                    <option value="libplacebo">libplacebo (Best)</option>
                    <option value="zscale">zscale + tonemap</option>
                  </select>
                </div>
                <div className="mn-field">
                  <label className="mn-field-label mn-field-label-surface">{t.toneMapAlgo}</label>
                  <select
                    className="mn-input mn-select font-mono text-xs"
                    value={hdr.toneMapAlgorithm}
                    onChange={(e) =>
                      onHdrChange({
                        ...hdr,
                        toneMapAlgorithm: e.target.value as ToneMapAlgorithm,
                      })
                    }
                  >
                    <option value="bt.2446a">BT.2446a</option>
                    <option value="spline">Spline</option>
                    <option value="hable">Hable</option>
                    <option value="mobius">Mobius</option>
                    <option value="reinhard">Reinhard</option>
                  </select>
                </div>
                <div className="mn-field">
                  <label className="mn-field-label mn-field-label-surface">{t.targetPeakNits}</label>
                  <input
                    type="number"
                    min={50}
                    max={400}
                    step={10}
                    className="mn-input font-mono tabular-nums text-xs"
                    value={hdr.targetPeakNits}
                    onChange={(e) =>
                      onHdrChange({
                        ...hdr,
                        targetPeakNits: Math.max(50, Number(e.target.value) || 100),
                      })
                    }
                  />
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            {/* SDR Source: Keep SDR vs Convert to HDR (SDR -> HDR10) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onHdrChange({ ...hdr, strategy: 'keep' })}
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  hdr.strategy !== 'sdr_to_hdr'
                    ? 'bg-[#1A2434] border-[#7AB7FF]'
                    : 'bg-[#12151B] border-[#292F3B] hover:border-[#3F485A]'
                }`}
              >
                <div className="text-xs font-semibold text-[#E8ECF2]">{t.keepSdr}</div>
                <p className="text-[11px] text-[#9AA3B2] mt-1 leading-relaxed">{t.keepSdrDesc}</p>
              </button>

              <button
                type="button"
                onClick={() =>
                  onHdrChange({
                    ...hdr,
                    strategy: 'sdr_to_hdr',
                    sdrToHdr: hdr.sdrToHdr ?? { ...DEFAULT_SDR_TO_HDR_CONFIG },
                  })
                }
                className={`text-left p-3 rounded-md border transition-colors cursor-pointer ${
                  hdr.strategy === 'sdr_to_hdr'
                    ? 'bg-[#1A2434] border-[#7AB7FF]'
                    : 'bg-[#12151B] border-[#292F3B] hover:border-[#3F485A]'
                }`}
              >
                <div className="text-xs font-semibold text-[#E8ECF2] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#F59E0B]" />
                  {t.convertToHdr}
                </div>
                <p className="text-[11px] text-[#9AA3B2] mt-1 leading-relaxed">
                  {t.convertToHdrDesc}
                </p>
              </button>
            </div>

            {hdr.strategy === 'sdr_to_hdr' && (
              <div className="flex flex-col gap-3 pt-1">
                {/* Quick SDR -> HDR Presets */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['natural_bt2408', t.sdr2hdrPresetNatural],
                      ['cinema_aces', t.sdr2hdrPresetCinema],
                      ['vivid_1500', t.sdr2hdrPresetVivid],
                      ['hlg_tv', t.sdr2hdrPresetHlg],
                    ] as const
                  ).map(([presetKey, label]) => {
                    const p = SDR_TO_HDR_PRESETS[presetKey];
                    const isActive =
                      sdrToHdr.curve === p.curve &&
                      sdrToHdr.transfer === p.transfer &&
                      sdrToHdr.peakNits === p.peakNits &&
                      Math.abs(sdrToHdr.gamutBoost - p.gamutBoost) < 0.01;
                    return (
                      <button
                        key={presetKey}
                        type="button"
                        onClick={() =>
                          updateSdrToHdr({
                            ...p,
                            previewEnabled: sdrToHdr.previewEnabled,
                          })
                        }
                        className={`px-2.5 py-1 text-[11px] rounded transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#1D2738] text-[#7AB7FF] border border-[#2F4668] font-medium'
                            : 'text-[#9AA3B2] hover:text-[#E8ECF2] border border-[#262B35] bg-[#12151B]'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>

                {/* Row 1: Inverse Curve, HDR Transfer, Peak Nits, Diffuse White */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="mn-field">
                    <label className="mn-field-label mn-field-label-surface">
                      {t.sdr2hdrCurve}
                    </label>
                    <select
                      className="mn-input mn-select text-xs"
                      value={sdrToHdr.curve}
                      onChange={(e) => updateSdrToHdr({ curve: e.target.value as SdrToHdrCurve })}
                    >
                      <option value="bt2408">BT.2408-5 Natural</option>
                      <option value="aces">ACES Filmic</option>
                      <option value="reinhard">Reinhard Inverse</option>
                      <option value="pq_direct">ST 2084 Direct</option>
                    </select>
                  </div>

                  <div className="mn-field">
                    <label className="mn-field-label mn-field-label-surface">
                      {t.sdr2hdrTransfer}
                    </label>
                    <select
                      className="mn-input mn-select font-mono text-xs"
                      value={sdrToHdr.transfer}
                      onChange={(e) =>
                        updateSdrToHdr({ transfer: e.target.value as SdrToHdrTransfer })
                      }
                    >
                      <option value="pq">HDR10 (ST 2084 PQ)</option>
                      <option value="hlg">HLG (BT.2100)</option>
                    </select>
                  </div>

                  <div className="mn-field">
                    <label className="mn-field-label mn-field-label-surface">
                      {t.sdr2hdrPeakNits}
                    </label>
                    <input
                      type="number"
                      min={300}
                      max={4000}
                      step={50}
                      className="mn-input font-mono tabular-nums text-xs"
                      value={sdrToHdr.peakNits}
                      onChange={(e) =>
                        updateSdrToHdr({
                          peakNits: Math.min(4000, Math.max(300, Number(e.target.value) || 1000)),
                        })
                      }
                    />
                  </div>

                  <div className="mn-field">
                    <label className="mn-field-label mn-field-label-surface">
                      {t.sdr2hdrDiffuseWhite}
                    </label>
                    <input
                      type="number"
                      min={100}
                      max={300}
                      step={5}
                      className="mn-input font-mono tabular-nums text-xs"
                      value={sdrToHdr.diffuseWhiteNits}
                      onChange={(e) =>
                        updateSdrToHdr({
                          diffuseWhiteNits: Math.min(
                            300,
                            Math.max(100, Number(e.target.value) || 203)
                          ),
                        })
                      }
                    />
                  </div>
                </div>

                {/* Row 2: Skin Protection, Gamut Boost, Specular Bloom, Shadow Lift */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9AA3B2]">{t.sdr2hdrSkinProtection}</span>
                      <span className="font-mono tabular-nums text-[#E8ECF2]">
                        {Math.round(sdrToHdr.skinProtection * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(sdrToHdr.skinProtection * 100)}
                      onChange={(e) =>
                        updateSdrToHdr({ skinProtection: Number(e.target.value) / 100 })
                      }
                      className="w-full h-1.5 accent-[#7AB7FF] bg-[#2C313C] rounded cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9AA3B2]">{t.sdr2hdrGamutBoost}</span>
                      <span className="font-mono tabular-nums text-[#E8ECF2]">
                        {sdrToHdr.gamutBoost.toFixed(2)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={100}
                      max={150}
                      step={1}
                      value={Math.round(sdrToHdr.gamutBoost * 100)}
                      onChange={(e) =>
                        updateSdrToHdr({ gamutBoost: Number(e.target.value) / 100 })
                      }
                      className="w-full h-1.5 accent-[#7AB7FF] bg-[#2C313C] rounded cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9AA3B2]">{t.sdr2hdrBloom}</span>
                      <span className="font-mono tabular-nums text-[#E8ECF2]">
                        {Math.round(sdrToHdr.bloomStrength * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={50}
                      step={1}
                      value={Math.round(sdrToHdr.bloomStrength * 100)}
                      onChange={(e) =>
                        updateSdrToHdr({ bloomStrength: Number(e.target.value) / 100 })
                      }
                      className="w-full h-1.5 accent-[#7AB7FF] bg-[#2C313C] rounded cursor-pointer"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#9AA3B2]">{t.sdr2hdrShadowLift}</span>
                      <span className="font-mono tabular-nums text-[#E8ECF2]">
                        {Math.round(sdrToHdr.shadowLift * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={15}
                      step={1}
                      value={Math.round(sdrToHdr.shadowLift * 100)}
                      onChange={(e) =>
                        updateSdrToHdr({ shadowLift: Number(e.target.value) / 100 })
                      }
                      className="w-full h-1.5 accent-[#7AB7FF] bg-[#2C313C] rounded cursor-pointer"
                    />
                  </div>
                </div>

                {/* Live SDR-Safe Preview Toggle + Technical 10-bit Pipeline Note */}
                <label className="inline-flex items-center gap-2 text-xs text-[#CBD3DF] cursor-pointer">
                  <input
                    type="checkbox"
                    className="accent-[#7AB7FF]"
                    checked={sdrToHdr.previewEnabled}
                    onChange={(e) => updateSdrToHdr({ previewEnabled: e.target.checked })}
                  />
                  {t.sdr2hdrLivePreview}
                </label>

                <div className="rounded-md border border-[#242B37] bg-[#101319] p-2.5 flex items-start gap-2 text-[11px] text-[#9AA3B2] leading-relaxed">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#22C55E] shrink-0 mt-0.5" />
                  <span>{t.sdr2hdrPipelineNote}</span>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
