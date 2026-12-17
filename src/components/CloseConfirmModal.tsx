import React from 'react';
import { AlertTriangle, EyeOff, Minus, Power, X } from 'lucide-react';
import type { TranslationDictionary } from '../data/i18n.ts';

interface CloseConfirmModalProps {
  open: boolean;
  isEncoding: boolean;
  isDesktopApp: boolean;
  t: TranslationDictionary;
  onStopAndExit: () => void;
  onMinimizeToTray: () => void;
  onMinimizeToTaskbar: () => void;
  onCancel: () => void;
}

export const CloseConfirmModal: React.FC<CloseConfirmModalProps> = ({
  open,
  isEncoding,
  isDesktopApp,
  t,
  onStopAndExit,
  onMinimizeToTray,
  onMinimizeToTaskbar,
  onCancel,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-[1px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="close-modal-title"
    >
      <div className="w-full max-w-md bg-[#161A22] border border-[#323B4B] rounded-lg shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#252B37] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle
              className={`w-5 h-5 shrink-0 ${isEncoding ? 'text-[#F59E0B]' : 'text-[#7AB7FF]'}`}
            />
            <h3 id="close-modal-title" className="text-base font-semibold text-[#E8ECF2]">
              {t.closeDialogTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label={t.cancelAction}
            className="text-[#8B95A7] hover:text-white p-1 rounded hover:bg-[#222834] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-sm text-[#CBD3DF]">
            {isEncoding ? t.closeDialogDescActive : t.closeDialogDescIdle}
          </p>

          <div className="space-y-2 pt-1">
            {/* 1. Minimize to System Tray */}
            {isDesktopApp && (
              <button
                type="button"
                onClick={onMinimizeToTray}
                className="w-full flex items-start gap-3 p-3 rounded-md bg-[#182334] hover:bg-[#1E2E45] border border-[#2D476B] text-left transition-colors cursor-pointer"
              >
                <EyeOff className="w-4 h-4 text-[#7AB7FF] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#E8ECF2]">{t.closeActionTray}</div>
                  <div className="text-xs text-[#9AA6BA] mt-0.5">{t.closeActionTrayHint}</div>
                </div>
              </button>
            )}

            {/* 2. Minimize to Taskbar */}
            {isDesktopApp && (
              <button
                type="button"
                onClick={onMinimizeToTaskbar}
                className="w-full flex items-start gap-3 p-3 rounded-md bg-[#1A1F29] hover:bg-[#222936] border border-[#2F3747] text-left transition-colors cursor-pointer"
              >
                <Minus className="w-4 h-4 text-[#CBD3DF] mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#E8ECF2]">
                    {t.closeActionTaskbar}
                  </div>
                  <div className="text-xs text-[#9AA6BA] mt-0.5">{t.closeActionTaskbarHint}</div>
                </div>
              </button>
            )}

            {/* 3. Stop Encoding & Exit */}
            <button
              type="button"
              onClick={onStopAndExit}
              className="w-full flex items-start gap-3 p-3 rounded-md bg-[#2A1619] hover:bg-[#381C21] border border-[#5D262D] text-left transition-colors cursor-pointer"
            >
              <Power className="w-4 h-4 text-[#F87171] mt-0.5 shrink-0" />
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#FCA5A5]">
                  {isEncoding ? t.closeActionStopExit : t.closeActionStopExitIdle}
                </div>
                <div className="text-xs text-[#D19AA1] mt-0.5">{t.closeActionStopExitHint}</div>
              </div>
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-[#252B37] bg-[#12151C] flex justify-end">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-1.5 rounded text-xs font-medium bg-[#1C212C] hover:bg-[#252C3A] text-[#CBD3DF] border border-[#303848] transition-colors cursor-pointer"
          >
            {t.cancelAction}
          </button>
        </div>
      </div>
    </div>
  );
};
