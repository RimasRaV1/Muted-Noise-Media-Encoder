import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, RotateCcw, Search } from 'lucide-react';
import type { Language } from '../types/encoder.ts';
import {
  getBrowserPreferredLanguages,
  getLanguageOption,
  getSmartOrderedLanguages,
  LANG_STORAGE_KEY,
  LANGUAGE_OPTIONS,
  WORLD_REGION_ORDER,
  type LanguageOption,
  type SmartLanguageEntry,
  type TranslationDictionary,
  type WorldRegionId,
} from '../data/i18n.ts';

interface LanguagePickerProps {
  language: Language;
  onChange: (lang: Language) => void;
  t: TranslationDictionary;
}

type SortMode = 'smart' | 'region' | 'az';

function getRegionLabel(region: WorldRegionId, t: TranslationDictionary): string {
  switch (region) {
    case 'baltic_east_eu':
      return t.langRegionBalticEastEu;
    case 'north_west_eu':
      return t.langRegionNorthWestEu;
    case 'central_south_eu':
      return t.langRegionCentralSouthEu;
    case 'eurasia_caucasus':
      return t.langRegionEurasiaCaucasus;
    case 'asia_pacific':
      return t.langRegionAsiaPacific;
    case 'mena_africa':
      return t.langRegionMenaAfrica;
  }
}

export const LanguagePicker: React.FC<LanguagePickerProps> = ({ language, onChange, t }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('smart');
  const rootRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const currentOpt = useMemo(() => getLanguageOption(language), [language]);
  const smartData = useMemo(() => getSmartOrderedLanguages(), []);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => searchInputRef.current?.focus(), 20);
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const selectLanguage = (code: Language) => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, code);
    } catch {
      // ignore storage quota/privacy errors
    }
    onChange(code);
    setIsOpen(false);
    setSearch('');
  };

  const resetToAuto = () => {
    try {
      window.localStorage.removeItem(LANG_STORAGE_KEY);
    } catch {
      // ignore
    }
    const preferred = getBrowserPreferredLanguages();
    onChange(preferred[0] || 'en');
    setIsOpen(false);
    setSearch('');
  };

  const matchesQuery = (opt: LanguageOption, q: string) => {
    if (!q) return true;
    return (
      opt.code.toLowerCase().includes(q) ||
      opt.nativeName.toLowerCase().includes(q) ||
      opt.englishName.toLowerCase().includes(q) ||
      opt.lithuanianName.toLowerCase().includes(q)
    );
  };

  const q = search.trim().toLowerCase();

  const filteredSmartTop = useMemo(
    () => smartData.topPriority.filter((e) => matchesQuery(e.option, q)),
    [smartData, q]
  );
  const filteredSmartRest = useMemo(
    () => smartData.alphabeticalRest.filter((e) => matchesQuery(e.option, q)),
    [smartData, q]
  );

  const filteredAz = useMemo(
    () =>
      LANGUAGE_OPTIONS.filter((opt) => matchesQuery(opt, q))
        .slice()
        .sort((a, b) => a.code.localeCompare(b.code, 'en')),
    [q]
  );

  const filteredByRegion = useMemo(() => {
    const groups: { region: WorldRegionId; items: LanguageOption[] }[] = [];
    for (const region of WORLD_REGION_ORDER) {
      const items = LANGUAGE_OPTIONS.filter(
        (opt) => opt.region === region && matchesQuery(opt, q)
      );
      if (items.length > 0) {
        groups.push({ region, items });
      }
    }
    return groups;
  }, [q]);

  const renderRow = (opt: LanguageOption, badge?: string, badgeType?: SmartLanguageEntry['priorityType']) => {
    const active = opt.code === language;
    const badgeClass =
      badgeType === 'browser1' || badgeType === 'browser2'
        ? 'bg-[#1D2D44] text-[#7AB7FF] border-[#2F4E75]'
        : badgeType === 'english'
          ? 'bg-[#1F2937] text-[#CBD3DF] border-[#374151]'
          : 'bg-[#182722] text-[#34D399] border-[#264D3E]';

    return (
      <button
        key={opt.code}
        type="button"
        onClick={() => selectLanguage(opt.code)}
        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-left transition-colors cursor-pointer ${
          active
            ? 'bg-[#1D2A3D] text-[#E8ECF2]'
            : 'text-[#CBD3DF] hover:bg-[#1C212B] hover:text-white'
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-sm leading-none shrink-0" aria-hidden="true">
            {opt.flag}
          </span>
          <span className="font-mono text-[11px] uppercase text-[#7AB7FF] w-6 shrink-0">
            {opt.code}
          </span>
          <div className="min-w-0 flex flex-col">
            <span className="text-xs font-medium truncate">{opt.nativeName}</span>
            <span className="text-[10px] text-[#7D8798] truncate">
              {language === 'lt' ? opt.lithuanianName : opt.englishName}
              {opt.dir === 'rtl' ? ' · RTL' : ''}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {badge && (
            <span
              className={`text-[10px] px-1.5 py-0.5 rounded border font-mono leading-none ${badgeClass}`}
            >
              {badge}
            </span>
          )}
          {active && <Check className="w-3.5 h-3.5 text-[#7AB7FF]" />}
        </div>
      </button>
    );
  };

  const hasAnyResults =
    sortMode === 'smart'
      ? filteredSmartTop.length + filteredSmartRest.length > 0
      : sortMode === 'az'
        ? filteredAz.length > 0
        : filteredByRegion.length > 0;

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        title={`${currentOpt.nativeName} (${currentOpt.code.toUpperCase()})`}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#2A303D] bg-[#161920] hover:bg-[#1D222D] hover:border-[#394254] text-xs font-medium text-[#E8ECF2] transition-colors cursor-pointer"
      >
        <Globe className="w-3.5 h-3.5 text-[#7AB7FF] shrink-0" />
        <span className="leading-none" aria-hidden="true">
          {currentOpt.flag}
        </span>
        <span className="font-mono uppercase text-[11px] text-[#E8ECF2]">{currentOpt.code}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#8A94A6] transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Language selector"
          className="absolute right-0 mt-1.5 w-80 max-w-[92vw] bg-[#141820] border border-[#2D3544] rounded-lg shadow-2xl z-50 overflow-hidden flex flex-col"
        >
          {/* Search + Auto Reset */}
          <div className="p-2.5 border-b border-[#242A36] flex items-center gap-1.5 bg-[#11141B]">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-[#7B8596] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.langSearchPlaceholder}
                className="w-full bg-[#171C26] border border-[#2C3443] focus:border-[#7AB7FF] rounded pl-8 pr-2.5 py-1.5 text-xs text-[#E8ECF2] placeholder-[#6B7485] outline-none"
              />
            </div>
            <button
              type="button"
              onClick={resetToAuto}
              title={t.langAutoBtn}
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded text-[11px] font-medium bg-[#18202D] text-[#7AB7FF] border border-[#2C3A50] hover:bg-[#202C3E] transition-colors shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              {t.langAutoBtn}
            </button>
          </div>

          {/* 3 Sort Mode Tabs */}
          <div className="px-2.5 py-1.5 border-b border-[#242A36] flex items-center gap-1 bg-[#13171F]">
            {(
              [
                ['smart', t.langSortSmart],
                ['region', t.langSortRegion],
                ['az', t.langSortAz],
              ] as [SortMode, string][]
            ).map(([mode, label]) => (
              <button
                key={mode}
                type="button"
                onClick={() => setSortMode(mode)}
                className={`flex-1 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                  sortMode === mode
                    ? 'bg-[#1F2B3E] text-[#7AB7FF] border border-[#304769]'
                    : 'text-[#8C95A6] hover:text-[#E8ECF2] border border-transparent'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Language List */}
          <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
            {!hasAnyResults ? (
              <div className="py-6 text-center text-xs text-[#7D8798]">{t.langNoResults}</div>
            ) : sortMode === 'smart' ? (
              <>
                {filteredSmartTop.map((entry) =>
                  renderRow(entry.option, entry.priorityBadge, entry.priorityType)
                )}
                {filteredSmartTop.length > 0 && filteredSmartRest.length > 0 && (
                  <div className="my-1.5 border-t border-[#242A36]" />
                )}
                {filteredSmartRest.map((entry) =>
                  renderRow(entry.option, entry.priorityBadge, entry.priorityType)
                )}
              </>
            ) : sortMode === 'region' ? (
              filteredByRegion.map((group) => (
                <div key={group.region} className="mb-2 last:mb-0">
                  <div className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#7D8798]">
                    {getRegionLabel(group.region, t)}
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((opt) => renderRow(opt))}
                  </div>
                </div>
              ))
            ) : (
              filteredAz.map((opt) => renderRow(opt))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
