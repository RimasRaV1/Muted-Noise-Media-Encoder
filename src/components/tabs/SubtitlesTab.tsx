import React, { useRef } from 'react';
import { ArrowDown, ArrowUp, BookMarked, Plus, Subtitles, Trash2 } from 'lucide-react';
import { getLanguageOptionsForCode } from '../../data/presets.ts';
import type {
  ChapterInfo,
  Language,
  SubtitleTrackConfig,
} from '../../types/encoder.ts';
import { formatDuration } from '../../utils/encoderMath.ts';

interface SubtitlesTabProps {
  lang: Language;
  tracks: SubtitleTrackConfig[];
  chapters: ChapterInfo[];
  copyChapters: boolean;
  t: Record<string, string>;
  onTracksChange: (next: SubtitleTrackConfig[]) => void;
  onCopyChaptersChange: (copy: boolean) => void;
}

export const SubtitlesTab: React.FC<SubtitlesTabProps> = ({
  lang,
  tracks,
  chapters,
  copyChapters,
  t,
  onTracksChange,
  onCopyChaptersChange,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const firstEnabledId = tracks.find((s) => s.enabled)?.id ?? null;

  const updateTrack = (id: string, patch: Partial<SubtitleTrackConfig>) => {
    onTracksChange(tracks.map((tr) => (tr.id === id ? { ...tr, ...patch } : tr)));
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

  const removeExternal = (id: string) => {
    onTracksChange(tracks.filter((tr) => tr.id !== id));
  };

  const handleAddExternalFile = (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'srt';
    const codec = ext === 'ass' || ext === 'ssa' ? 'ass' : ext === 'vtt' ? 'webvtt' : 'subrip';
    const nextTrack: SubtitleTrackConfig = {
      id: `ext_sub_${Date.now()}`,
      streamIndex: -1,
      externalPath: file.name,
      enabled: true,
      codec,
      language: 'und',
      languageWasUndefined: true,
      title: file.name.replace(/\.[^.]+$/, ''),
      forced: false,
    };
    onTracksChange([...tracks, nextTrack]);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Subtitles Header + Bulk Selection + Add External Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-[#E8ECF2]">{t.subtitlesTitle}</h3>
          {tracks.length > 0 && (
            <span className="text-xs font-mono tabular-nums text-[#9AA3B2]">
              ({tracks.filter((s) => s.enabled).length}/{tracks.length})
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {tracks.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => onTracksChange(tracks.map((tr) => ({ ...tr, enabled: true })))}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[#CBD3DF] border border-[#2C313C] hover:border-[#4B5568] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.selectAll}
              </button>
              <button
                type="button"
                onClick={() => onTracksChange(tracks.map((tr) => ({ ...tr, enabled: false })))}
                className="px-2.5 py-1.5 rounded-md text-xs font-medium text-[#CBD3DF] border border-[#2C313C] hover:border-[#4B5568] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.deselectAll}
              </button>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept=".srt,.ass,.ssa,.vtt,.sup"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleAddExternalFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#181D26] text-[#7AB7FF] border border-[#2C3442] hover:bg-[#202736] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {t.addExternalSub}
          </button>
        </div>
      </div>

      {/* Subtitle Tracks Table */}
      {tracks.length === 0 ? (
        <div className="border border-[#262B35] rounded-md p-5 text-center text-xs text-[#8C95A6] flex flex-col items-center gap-2">
          <Subtitles className="w-5 h-5 opacity-50" />
          <span>{t.noSubtitles}</span>
        </div>
      ) : (
        <div className="border border-[#262B35] rounded-md overflow-x-auto max-h-[260px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 z-10">
              <tr className="border-b border-[#262B35] bg-[#15181E] text-[#9AA3B2]">
                <th className="py-2 px-2.5 w-10 text-center">✓</th>
                <th className="py-2 px-2 w-20">{t.trackOrder}</th>
                <th className="py-2 px-2.5 min-w-[175px]">{t.trackLanguage}</th>
                <th className="py-2 px-2.5 w-32">{t.subFormat}</th>
                <th className="py-2 px-2.5 min-w-[180px]">{t.trackTitle}</th>
                <th className="py-2 px-2.5 w-20 text-center">{t.subForced}</th>
                <th className="py-2 px-2 w-10" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222730]">
              {tracks.map((tr, idx) => {
                const isDefault = tr.id === firstEnabledId;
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
                          aria-label="Move subtitle track up"
                          className="p-1 rounded border border-[#2C313C] text-[#9AA3B2] hover:text-[#E8ECF2] hover:border-[#4B5568] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === tracks.length - 1}
                          onClick={() => moveTrack(idx, 'down')}
                          aria-label="Move subtitle track down"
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

                    <td className="py-2 px-2.5 font-mono text-[#CBD3DF]">
                      {tr.codec}
                      {tr.externalPath && (
                        <div className="text-[10px] text-[#7AB7FF]">{t.externalSubBadge}</div>
                      )}
                    </td>

                    <td className="py-2 px-2.5">
                      <input
                        type="text"
                        value={tr.title}
                        onChange={(e) => updateTrack(tr.id, { title: e.target.value })}
                        className="mn-input !py-1 !px-2 !text-xs"
                      />
                    </td>

                    <td className="py-2 px-2.5 text-center">
                      <input
                        type="checkbox"
                        className="accent-[#7AB7FF] cursor-pointer"
                        checked={tr.forced}
                        onChange={(e) => updateTrack(tr.id, { forced: e.target.checked })}
                      />
                    </td>

                    <td className="py-2 px-2 text-center">
                      {tr.streamIndex === -1 && (
                        <button
                          type="button"
                          onClick={() => removeExternal(tr.id)}
                          aria-label="Remove external subtitle"
                          className="p-1 text-[#9AA3B2] hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Chapters Section */}
      <div className="border border-[#262B35] rounded-md p-3.5 bg-[#15181E] flex flex-col gap-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookMarked className="w-4 h-4 text-[#7AB7FF]" />
            <h4 className="text-xs font-semibold text-[#E8ECF2]">{t.chaptersTitle}</h4>
            <span className="text-xs font-mono tabular-nums text-[#9AA3B2]">
              ({chapters.length})
            </span>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-[#E8ECF2] cursor-pointer">
            <input
              type="checkbox"
              className="accent-[#7AB7FF]"
              checked={copyChapters}
              onChange={(e) => onCopyChaptersChange(e.target.checked)}
            />
            {t.copyChapters}
          </label>
        </div>

        {chapters.length === 0 ? (
          <div className="text-xs text-[#6E7787]">{t.noChapters}</div>
        ) : (
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-1 text-xs ${
              copyChapters ? 'opacity-100' : 'opacity-45'
            }`}
          >
            {chapters.map((ch) => (
              <div
                key={ch.id}
                className="flex items-center justify-between gap-2 py-0.5 border-b border-[#222730]"
              >
                <span className="text-[#CBD3DF] truncate">{ch.title}</span>
                <span className="font-mono tabular-nums text-[#6E7787] shrink-0">
                  {formatDuration(ch.startTime)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
