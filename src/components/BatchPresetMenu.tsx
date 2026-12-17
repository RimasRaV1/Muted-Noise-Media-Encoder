import React, { useEffect, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronDown,
  Download,
  FileJson,
  Pin,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { TranslationDictionary } from '../data/i18n.ts';
import type { BatchPresetFile, EncoderConfig } from '../types/encoder.ts';
import {
  createBatchPresetFromConfig,
  downloadBatchPresetJson,
  parseBatchPresetJson,
  suggestPresetName,
  summarizeBatchPreset,
} from '../utils/batchPreset.ts';

interface BatchPresetMenuProps {
  config: EncoderConfig;
  savedPresets: BatchPresetFile[];
  activePreset: BatchPresetFile | null;
  pinActivePreset: boolean;
  t: TranslationDictionary;
  onSavePreset: (preset: BatchPresetFile, exportedFileName?: string) => void;
  onApplyPreset: (preset: BatchPresetFile, sourceLabel?: string) => void;
  onDeletePreset: (id: string) => void;
  onTogglePinActivePreset: (pinned: boolean) => void;
  onClearActivePreset: () => void;
}

export const BatchPresetMenu: React.FC<BatchPresetMenuProps> = ({
  config,
  savedPresets,
  activePreset,
  pinActivePreset,
  t,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  onTogglePinActivePreset,
  onClearActivePreset,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [presetDescription, setPresetDescription] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setPresetName(suggestPresetName(config));
    setPresetDescription('');
    setFeedback(null);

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
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
    // Only refresh suggested name when opening the popover
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const handleExportJson = () => {
    const preset = createBatchPresetFromConfig(config, presetName, presetDescription);
    const fileName = downloadBatchPresetJson(preset);
    onSavePreset(preset, fileName);
    setFeedback({ kind: 'ok', text: `${t.presetExportedToast} ${fileName}` });
    setPresetDescription('');
  };

  const handleSaveQuickOnly = () => {
    const preset = createBatchPresetFromConfig(config, presetName, presetDescription);
    onSavePreset(preset);
    setFeedback({ kind: 'ok', text: `${t.presetSavedToast}: ${preset.name}` });
    setPresetDescription('');
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseBatchPresetJson(text, file.name);
      if (!parsed.ok) {
        setFeedback({ kind: 'error', text: `${t.presetInvalidFile}: ${parsed.error}` });
        return;
      }
      onApplyPreset(parsed.preset, file.name);
      setFeedback({ kind: 'ok', text: `${t.presetAppliedToast}: ${parsed.preset.name}` });
    } catch {
      setFeedback({ kind: 'error', text: t.presetInvalidFile });
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        title={t.presetsTitle}
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
          activePreset
            ? 'bg-[#1A283B] border-[#385E8F] text-[#9CC9FF] hover:bg-[#22344D]'
            : 'bg-[#111317] border-[#282E3A] text-[#CBD3DF] hover:text-[#E8ECF2] hover:border-[#3D4657]'
        }`}
      >
        <FileJson className="w-3.5 h-3.5 text-[#7AB7FF] shrink-0" />
        <span className="max-w-[140px] truncate">
          {activePreset ? activePreset.name : t.presetsBtn}
        </span>
        {activePreset && pinActivePreset && (
          <Pin className="w-3 h-3 text-[#7AB7FF] shrink-0" />
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 text-[#8C95A6] transition-transform shrink-0 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportFile(f);
          e.target.value = '';
        }}
      />

      {isOpen && (
        <div className="absolute right-0 mt-2 w-[390px] max-w-[calc(100vw-24px)] bg-[#161A22] border border-[#2B3240] rounded-lg shadow-2xl z-50 overflow-hidden">
          {/* Header */}
          <div className="px-3.5 py-2.5 border-b border-[#252B36] bg-[#13161D] flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#E8ECF2] flex items-center gap-1.5">
                <FileJson className="w-3.5 h-3.5 text-[#7AB7FF]" />
                {t.presetsTitle}
              </div>
              <p className="text-[11px] text-[#8C95A6] mt-0.5 leading-snug">
                {t.presetsSubtitle}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close presets"
              className="p-1 text-[#8C95A6] hover:text-[#E8ECF2] rounded cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-3.5 flex flex-col gap-3">
            {/* Active Preset Banner + Batch Pin Toggle */}
            {activePreset && (
              <div className="bg-[#182231] border border-[#2D4566] rounded-md px-2.5 py-2 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-wider text-[#7AB7FF] font-semibold">
                      {t.presetActiveBadge}
                    </div>
                    <div className="text-xs font-medium text-[#E8ECF2] truncate">
                      {activePreset.name}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClearActivePreset}
                    className="text-[11px] px-2 py-0.5 rounded border border-[#324C70] text-[#9CC9FF] hover:bg-[#223550] whitespace-nowrap cursor-pointer"
                  >
                    {t.presetClearActive}
                  </button>
                </div>
                <label className="inline-flex items-center gap-2 text-[11px] text-[#C4D3E8] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={pinActivePreset}
                    onChange={(e) => onTogglePinActivePreset(e.target.checked)}
                    className="accent-[#7AB7FF] cursor-pointer"
                  />
                  <span>{t.presetAutoApplyLabel}</span>
                </label>
              </div>
            )}

            {/* Export Current Configuration Section */}
            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="batch-preset-name"
                  className="text-[11px] font-medium text-[#9AA3B2]"
                >
                  {t.presetNameLabel}
                </label>
                <input
                  id="batch-preset-name"
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder={t.presetNamePlaceholder}
                  className="w-full bg-[#111317] border border-[#2C3340] focus:border-[#7AB7FF] rounded-md px-2.5 py-1.5 text-xs font-mono text-[#E8ECF2] outline-none"
                />
                <input
                  type="text"
                  value={presetDescription}
                  onChange={(e) => setPresetDescription(e.target.value)}
                  placeholder={t.presetDescPlaceholder}
                  className="w-full bg-[#111317] border border-[#262C37] focus:border-[#7AB7FF] rounded-md px-2.5 py-1.5 text-xs text-[#CBD3DF] outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#1F3452] text-[#7AB7FF] border border-[#3B6296] hover:bg-[#274066] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.presetExportBtn}
                </button>
                <button
                  type="button"
                  onClick={handleSaveQuickOnly}
                  title={t.presetSaveQuickBtn}
                  className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-[#1B202A] text-[#CBD3DF] border border-[#2E3543] hover:bg-[#232A36] hover:text-[#E8ECF2] transition-colors cursor-pointer"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#1B202A] text-[#E8ECF2] border border-[#2E3543] hover:border-[#4A5568] hover:bg-[#232A36] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-[#7AB7FF]" />
                  {t.presetImportBtn}
                </button>
              </div>

              <p className="text-[10px] text-[#7A8497] leading-snug">{t.presetDropHint}</p>
            </div>

            {/* Inline Status / Error Feedback */}
            {feedback && (
              <div
                className={`text-[11px] px-2.5 py-1.5 rounded-md border flex items-center gap-1.5 ${
                  feedback.kind === 'ok'
                    ? 'bg-[#14261E] border-[#24543B] text-[#6EE7B7]'
                    : 'bg-[#281618] border-[#5B252A] text-[#FCA5A5]'
                }`}
              >
                {feedback.kind === 'ok' && <Check className="w-3.5 h-3.5 shrink-0" />}
                <span className="truncate">{feedback.text}</span>
              </div>
            )}

            {/* Quick-Load Saved Presets List */}
            <div className="border-t border-[#252B36] pt-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-[#9AA3B2]">
                <span>
                  {t.presetSavedListTitle} ({savedPresets.length})
                </span>
              </div>

              {savedPresets.length === 0 ? (
                <div className="text-[11px] text-[#7A8497] bg-[#12151B] border border-[#232833] rounded-md px-3 py-3 text-center">
                  {t.presetSavedEmpty}
                </div>
              ) : (
                <div className="max-h-[220px] overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                  {savedPresets.map((preset) => {
                    const isCurrent = activePreset?.id === preset.id;
                    return (
                      <div
                        key={preset.id}
                        className={`rounded-md border px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${
                          isCurrent
                            ? 'bg-[#182334] border-[#355A8C]'
                            : 'bg-[#12151B] border-[#242A35] hover:border-[#363F50]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-[#E8ECF2] truncate flex items-center gap-1.5">
                            <span className="truncate">{preset.name}</span>
                            {isCurrent && (
                              <Check className="w-3 h-3 text-[#7AB7FF] shrink-0" />
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-[#8C95A6] truncate mt-0.5">
                            {summarizeBatchPreset(preset)}
                          </div>
                          {preset.description && (
                            <div className="text-[10px] text-[#7A8497] truncate mt-0.5">
                              {preset.description}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onApplyPreset(preset);
                              setFeedback({
                                kind: 'ok',
                                text: `${t.presetAppliedToast}: ${preset.name}`,
                              });
                            }}
                            className="px-2 py-1 rounded text-[11px] font-medium bg-[#1D2B40] text-[#7AB7FF] border border-[#2F4B73] hover:bg-[#253752] cursor-pointer"
                          >
                            {t.presetApplyBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const fileName = downloadBatchPresetJson(preset);
                              setFeedback({
                                kind: 'ok',
                                text: `${t.presetExportedToast} ${fileName}`,
                              });
                            }}
                            aria-label={`Download ${preset.name}.json`}
                            title={t.presetExportBtn}
                            className="p-1 rounded border border-[#2B313D] text-[#9AA3B2] hover:text-[#E8ECF2] hover:border-[#495367] cursor-pointer"
                          >
                            <Download className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeletePreset(preset.id)}
                            aria-label={`Delete ${preset.name}`}
                            className="p-1 rounded border border-transparent text-[#8C95A6] hover:text-[#EF4444] hover:border-[#4A2529] cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
