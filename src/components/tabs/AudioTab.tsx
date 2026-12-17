import React from 'react';
import { ArrowDown, ArrowUp, Volume2 } from 'lucide-react';
import {
  getLanguageOptionsForCode,
  getRecommendedAudioBitrate,
} from '../../data/presets.ts';
import type {
  AudioCodec,
  AudioTrackConfig,
  ChannelLayoutMode,
  Language,
} from '../../types/encoder.ts';

interface AudioTabProps {
  lang: Language;
  tracks: AudioTrackConfig[];
  t: Record<string, string>;
  onTracksChange: (next: AudioTrackConfig[]) => void;
}

export const AudioTab: React.FC<AudioTabProps> = ({
  lang,
  tracks,
  t,
  onTracksChange,
}) => {
  const firstEnabledId = tracks.find((tr) => tr.enabled)?.id ?? null;

  const updateTrack = (id: string, patch: Partial<AudioTrackConfig>) => {
    onTracksChange(
      tracks.map((tr) => {
        if (tr.id !== id) return tr;
        const nextCodec = patch.codec ?? tr.codec;
        const nextCh = patch.channelMode ?? tr.channelMode;
        const autoBitrate =
          patch.codec !== undefined || patch.channelMode !== undefined
            ? getRecommendedAudioBitrate(nextCodec, tr.sourceChannels, nextCh)
            : tr.bitrateKbps;
        return {
          ...tr,
          ...patch,
          bitrateKbps: patch.bitrateKbps !== undefined ? patch.bitrateKbps : autoBitrate,
        };
      })
    );
  };

  const moveTrack = (index: number, direction: 'up' | 'down') => {
    const swap = direction === 'up' ? index - 1 : index + 1;
    if (swap < 0 || swap >= tracks.length) return;
    const copy = [...tracks];
    const tmp = copy[index];
    copy[index] = copy[swap];
    copy[swap] = tmp;
    onTracksChange(copy);
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 className="text-sm font-semibold text-[#E8ECF2]">{t.audioTitle}</h3>
        <p className="text-xs text-[#9AA3B2] mt-0.5">{t.audioHint}</p>
      </div>

      {tracks.length === 0 ? (
        <div className="border border-[#262B35] rounded-md p-6 text-center text-xs text-[#8C95A6] flex flex-col items-center gap-2">
          <Volume2 className="w-5 h-5 opacity-50" />
          <span>{t.noAudioTracks}</span>
        </div>
      ) : (
        <div className="border border-[#262B35] rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#262B35] bg-[#15181E] text-[#9AA3B2]">
                <th className="py-2 px-2.5 w-10 text-center">✓</th>
                <th className="py-2 px-2 w-20">{t.trackOrder}</th>
                <th className="py-2 px-2.5 min-w-[165px]">{t.trackLanguage}</th>
                <th className="py-2 px-2.5 min-w-[155px]">{t.trackCodec}</th>
                <th className="py-2 px-2.5 min-w-[130px]">{t.trackChannels}</th>
                <th className="py-2 px-2.5 w-28">{t.trackBitrate}</th>
                <th className="py-2 px-2.5 min-w-[160px]">{t.trackTitle}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222730]">
              {tracks.map((tr, idx) => {
                const isDefault = tr.id === firstEnabledId;
                const isBitrateDisabled =
                  tr.codec === 'copy' || tr.codec === 'flac' || tr.codec === 'pcm_s16le';
                const langUnset = tr.language === 'und';

                return (
                  <tr
                    key={tr.id}
                    className={`transition-colors ${
                      tr.enabled ? 'bg-[#12151A] hover:bg-[#171B22]' : 'bg-[#101216] opacity-45'
                    }`}
                  >
                    <td className="py-2 px-2.5 text-center">
                      <input
                        type="checkbox"
                        className="accent-[#7AB7FF] cursor-pointer"
                        checked={tr.enabled}
                        onChange={(e) => updateTrack(tr.id, { enabled: e.target.checked })}
                      />
                    </td>

                    <td className="py-2 px-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveTrack(idx, 'up')}
                          aria-label="Move audio track up"
                          className="p-1 rounded border border-[#2C313C] text-[#9AA3B2] hover:text-[#E8ECF2] hover:border-[#4B5568] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === tracks.length - 1}
                          onClick={() => moveTrack(idx, 'down')}
                          aria-label="Move audio track down"
                          className="p-1 rounded border border-[#2C313C] text-[#9AA3B2] hover:text-[#E8ECF2] hover:border-[#4B5568] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      {isDefault && (
                        <div className="text-[10px] font-semibold text-[#7AB7FF] mt-0.5">
                          {t.trackDefault}
                        </div>
                      )}
                    </td>

                    <td className="py-2 px-2.5">
                      <select
                        value={tr.language}
                        onChange={(e) => updateTrack(tr.id, { language: e.target.value })}
                        className={`mn-input mn-select !py-1 !text-xs ${
                          langUnset ? '!border-[#D97706]' : ''
                        }`}
                      >
                        {getLanguageOptionsForCode(tr.language).map((l) => (
                          <option key={l.code} value={l.code}>
                            {lang === 'lt' ? l.lt : l.en}
                          </option>
                        ))}
                      </select>
                      {langUnset && (
                        <div className="text-[10px] text-[#F59E0B] mt-0.5">{t.langMissingHint}</div>
                      )}
                    </td>

                    <td className="py-2 px-2.5">
                      <select
                        value={tr.codec}
                        onChange={(e) => updateTrack(tr.id, { codec: e.target.value as AudioCodec })}
                        className="mn-input mn-select !py-1 !text-xs font-mono"
                      >
                        <option value="libopus">Opus (libopus)</option>
                        <option value="copy">Copy (Passthrough)</option>
                        <option value="aac">AAC</option>
                        <option value="libmp3lame">MP3 (libmp3lame)</option>
                        <option value="flac">FLAC (Lossless)</option>
                        <option value="pcm_s16le">WAV (PCM 16-bit)</option>
                      </select>
                      <div className="text-[10px] text-[#6E7787] font-mono mt-0.5">
                        Src: {tr.sourceCodec.toUpperCase()} · {tr.sourceLayout}
                      </div>
                    </td>

                    <td className="py-2 px-2.5">
                      <select
                        disabled={tr.codec === 'copy'}
                        value={tr.channelMode}
                        onChange={(e) =>
                          updateTrack(tr.id, {
                            channelMode: e.target.value as ChannelLayoutMode,
                          })
                        }
                        className="mn-input mn-select !py-1 !text-xs font-mono"
                      >
                        <option value="auto">
                          {t.channelsAuto} ({tr.sourceLayout})
                        </option>
                        <option value="7.1">7.1 (8 ch)</option>
                        <option value="5.1">5.1 (6 ch)</option>
                        <option value="2.0">2.0 Stereo</option>
                        <option value="1.0">1.0 Mono</option>
                      </select>
                    </td>

                    <td className="py-2 px-2.5">
                      <div className="flex items-center gap-1">
                        <input
                          type="number"
                          min={32}
                          max={1536}
                          step={16}
                          disabled={isBitrateDisabled}
                          value={isBitrateDisabled ? '' : tr.bitrateKbps}
                          placeholder={tr.codec === 'copy' ? 'Copy' : 'Lossless'}
                          onChange={(e) =>
                            updateTrack(tr.id, {
                              bitrateKbps: Math.max(32, Number(e.target.value) || 128),
                            })
                          }
                          className="mn-input !py-1 !px-2 !text-xs font-mono tabular-nums"
                        />
                        {!isBitrateDisabled && (
                          <span className="text-[10px] text-[#6E7787] font-mono">k</span>
                        )}
                      </div>
                    </td>

                    <td className="py-2 px-2.5">
                      <input
                        type="text"
                        value={tr.title}
                        placeholder={tr.sourceTitle}
                        onChange={(e) => updateTrack(tr.id, { title: e.target.value })}
                        className="mn-input !py-1 !px-2 !text-xs"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
