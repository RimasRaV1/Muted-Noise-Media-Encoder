import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  RotateCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AppUpdateState, Language, UpdatePolicy } from '../types/encoder.ts';

interface UpdateModalProps {
  open: boolean;
  lang: Language;
  updateState: AppUpdateState | null;
  isEncoding: boolean;
  busy: boolean;
  actionNotice: string | null;
  t: Record<string, string>;
  onClose: () => void;
  onCheckNow: () => void;
  onPolicyChange: (policy: UpdatePolicy) => void;
  onDownload: () => void;
  onApply: () => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 MB';
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokens: React.ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(text.slice(lastIndex, match.index));
    }
    const raw = match[0];
    if (raw.startsWith('**') && raw.endsWith('**')) {
      tokens.push(
        <strong key={`b_${keyIdx++}`} className="font-semibold text-[#E8ECF2]">
          {raw.slice(2, -2)}
        </strong>
      );
    } else if (raw.startsWith('`') && raw.endsWith('`')) {
      tokens.push(
        <code
          key={`c_${keyIdx++}`}
          className="font-mono text-[11px] text-[#7AB7FF] bg-[#1B2230] px-1 py-0.5 rounded"
        >
          {raw.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push(text.slice(lastIndex));
  }
  return tokens;
}

function renderNotesLines(rawNotes: string): React.ReactNode {
  const lines = rawNotes
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) return null;

  const bullets: string[] = [];
  const paragraphs: string[] = [];
  for (const line of lines) {
    if (/^[-*•]\s+/.test(line)) {
      bullets.push(line.replace(/^[-*•]\s+/, ''));
    } else {
      paragraphs.push(line);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {paragraphs.map((para, idx) => (
        <p key={`p_${idx}`} className="text-xs text-[#C6CEDC] leading-relaxed">
          {renderInlineMarkdown(para)}
        </p>
      ))}
      {bullets.length > 0 && (
        <ul className="flex flex-col gap-1.5 pl-4 list-disc marker:text-[#7AB7FF]">
          {bullets.map((item, idx) => (
            <li key={`li_${idx}`} className="text-xs text-[#C6CEDC] leading-relaxed">
              {renderInlineMarkdown(item)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  lang,
  updateState,
  isEncoding,
  busy,
  actionNotice,
  t,
  onClose,
  onCheckNow,
  onPolicyChange,
  onDownload,
  onApply,
}) => {
  if (!open || !updateState) return null;

  const latest = updateState.latest;
  const asset = latest?.asset ?? null;
  const isDownloading = updateState.status === 'downloading';
  const isStaged = updateState.status === 'staged';
  const isApplying = updateState.status === 'applying';
  const isChecking = updateState.status === 'checking';

  const localizedNotes = latest
    ? lang === 'lt'
      ? latest.notes.lt || latest.notes.en
      : latest.notes.en || latest.notes.lt
    : '';

  const policyOptions: { value: UpdatePolicy; label: string; desc: string }[] = [
    {
      value: 'auto_on_restart',
      label: t.updatePolicyAutoRestart,
      desc: t.updatePolicyAutoRestartDesc,
    },
    {
      value: 'manual_confirm',
      label: t.updatePolicyManual,
      desc: t.updatePolicyManualDesc,
    },
    {
      value: 'disabled',
      label: t.updatePolicyDisabled,
      desc: t.updatePolicyDisabledDesc,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#15181E] border border-[#2A313E] rounded-lg shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#242A35] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="update-modal-title"
              className="text-sm font-semibold text-[#E8ECF2] tracking-tight"
            >
              {updateState.updateAvailable ? t.updateAvailableTitle : t.updateModalTitle}
            </h2>
            <div className="mt-1 text-xs font-mono text-[#9AA3B2] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{updateState.currentDisplayVersion}</span>
              {latest && updateState.updateAvailable && (
                <>
                  <span className="text-[#5E687B]">→</span>
                  <span className="text-[#7AB7FF] font-semibold">{latest.displayVersion}</span>
                </>
              )}
              {latest?.releaseDate && (
                <>
                  <span className="text-[#4B5568]">·</span>
                  <span>{latest.releaseDate}</span>
                </>
              )}
              {asset && asset.size > 0 && (
                <>
                  <span className="text-[#4B5568]">·</span>
                  <span>{formatBytes(asset.size)}</span>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeBtn}
            className="p-1.5 rounded text-[#8B95A7] hover:text-[#E8ECF2] hover:bg-[#1E232D] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 overflow-y-auto flex flex-col gap-4">
          {/* Status / Error / Action Notice */}
          {updateState.error && (
            <div className="border border-[#5A2D2D] bg-[#241517] rounded-md px-3.5 py-2.5 text-xs text-[#F4A6A6] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#EF4444] shrink-0 mt-0.5" />
              <span className="leading-relaxed break-words">{updateState.error}</span>
            </div>
          )}

          {actionNotice && (
            <div className="border border-[#284D38] bg-[#13221A] rounded-md px-3.5 py-2.5 text-xs text-[#9CE5B4] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0 mt-0.5" />
              <span className="leading-relaxed">{actionNotice}</span>
            </div>
          )}

          {isStaged && (
            <div className="border border-[#2B4362] bg-[#141D2A] rounded-md px-3.5 py-2.5 text-xs text-[#BBD7F8] flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#7AB7FF] shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                {updateState.policy === 'auto_on_restart' && updateState.supportsSeamlessRestart
                  ? t.updateStagedAutoRestartNote
                  : t.updateStagedManualNote}
              </span>
            </div>
          )}

          {isStaged && isEncoding && (
            <div className="border border-[#5B4523] bg-[#241D13] rounded-md px-3.5 py-2.5 text-xs text-[#F5C065] flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0 mt-0.5" />
              <span className="leading-relaxed">{t.updateBlockedEncoding}</span>
            </div>
          )}

          {/* Download Progress */}
          {isDownloading && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD3DF] font-medium">{t.updateDownloading}</span>
                <span className="font-mono text-[#7AB7FF] tabular-nums">
                  {updateState.downloadProgress}% ({formatBytes(updateState.downloadedBytes)}
                  {updateState.totalBytes > 0 ? ` / ${formatBytes(updateState.totalBytes)}` : ''})
                </span>
              </div>
              <div className="h-1.5 w-full bg-[#242A35] rounded overflow-hidden">
                <div
                  className="h-full bg-[#7AB7FF] transition-all duration-150"
                  style={{ width: `${Math.max(4, updateState.downloadProgress)}%` }}
                />
              </div>
            </div>
          )}

          {/* What's New Changelog */}
          {updateState.updateAvailable && localizedNotes && (
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#9AA3B2]">
                  {t.updateWhatsNew}
                </h3>
                {latest?.releaseUrl && (
                  <a
                    href={latest.releaseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] text-[#7AB7FF] hover:underline whitespace-nowrap"
                  >
                    GitHub Release
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
              <div className="border border-[#242A35] bg-[#111419] rounded-md p-3.5 max-h-56 overflow-y-auto">
                {renderNotesLines(localizedNotes)}
              </div>
            </div>
          )}

          {!updateState.updateAvailable && !isChecking && (
            <div className="border border-[#242A35] bg-[#111419] rounded-md px-3.5 py-3 text-xs text-[#B4BCCB] flex items-center gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
              <span>{t.updateUpToDateDesc}</span>
            </div>
          )}

          {/* Update Mode Selector (3 user-chosen modes) */}
          <div className="border-t border-[#242A35] pt-3.5 flex flex-col gap-2">
            <div className="text-xs font-semibold text-[#E8ECF2]">{t.updatePolicyTitle}</div>
            <div className="flex flex-col gap-1.5">
              {policyOptions.map((opt) => {
                const selected = updateState.policy === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`flex items-start gap-2.5 px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                      selected
                        ? 'border-[#3B6296] bg-[#162030]'
                        : 'border-[#242A35] bg-[#12151B] hover:border-[#343C4C]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="app-update-policy"
                      checked={selected}
                      onChange={() => onPolicyChange(opt.value)}
                      className="mt-0.5 accent-[#7AB7FF] cursor-pointer"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[#E8ECF2]">{opt.label}</div>
                      <div className="text-[11px] text-[#9AA3B2] leading-snug mt-0.5">
                        {opt.desc}
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[#242A35] bg-[#12151B] flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            disabled={isChecking || isDownloading || isApplying || busy}
            onClick={onCheckNow}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#CBD3DF] border border-[#2C3340] hover:border-[#4B5568] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            {t.updateCheckNow}
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-md text-xs font-medium text-[#B4BCCB] border border-[#2C3340] hover:text-[#E8ECF2] hover:border-[#4B5568] whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t.updateLaterBtn}
            </button>

            {updateState.updateAvailable && !isStaged && asset && (
              <button
                type="button"
                disabled={isDownloading || isApplying || busy}
                onClick={onDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#1F3452] text-[#7AB7FF] border border-[#3B6296] hover:bg-[#274066] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                {isDownloading ? `${t.updateDownloading} ${updateState.downloadProgress}%` : t.updateDownloadBtn}
              </button>
            )}

            {isStaged && (
              <button
                type="button"
                disabled={isEncoding || isApplying || busy}
                onClick={onApply}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#1E442F] text-[#7CE5A2] border border-[#2E6B48] hover:bg-[#25553A] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCw className={`w-3.5 h-3.5 ${isApplying ? 'animate-spin' : ''}`} />
                {updateState.supportsSeamlessRestart
                  ? t.updateInstallRestartBtn
                  : t.updateOpenInstallerBtn}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
