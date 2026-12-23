import React from 'react';
import {
  ArrowRight,
  ArrowUpCircle,
  CheckCircle2,
  Download,
  RefreshCw,
  ShieldCheck,
  Wrench,
  XCircle,
} from 'lucide-react';
import type { AppUpdateState, ToolId, ToolInfo, UpdatePolicy } from '../../types/encoder.ts';

interface ToolsTabProps {
  tools: ToolInfo[];
  checking: boolean;
  showStartupPrompt: boolean;
  installingBatch: boolean;
  updateState: AppUpdateState | null;
  updateBusy: boolean;
  t: Record<string, string>;
  onRefreshTools: () => void;
  onInstallTool: (id: ToolId) => void;
  onInstallAllMissing: () => void;
  onInstallAndContinue: () => void;
  onContinueToFiles: () => void;
  onCheckAppUpdates: () => void;
  onChangeUpdatePolicy: (policy: UpdatePolicy) => void;
  onOpenUpdateModal: () => void;
}

export const ToolsTab: React.FC<ToolsTabProps> = ({
  tools,
  checking,
  showStartupPrompt,
  installingBatch,
  updateState,
  updateBusy,
  t,
  onRefreshTools,
  onInstallTool,
  onInstallAllMissing,
  onInstallAndContinue,
  onContinueToFiles,
  onCheckAppUpdates,
  onChangeUpdatePolicy,
  onOpenUpdateModal,
}) => {
  const missingCount = tools.filter((tool) => !tool.installed).length;
  const readyCount = tools.length - missingCount;

  const isCheckingApp = updateState?.status === 'checking' || updateBusy;
  const hasAppUpdate = Boolean(updateState?.updateAvailable || updateState?.status === 'staged');

  const appStatusLabel = (() => {
    if (!updateState) return '';
    if (updateState.status === 'checking') return t.updateChecking;
    if (updateState.status === 'downloading') {
      return `${t.updateDownloading} ${updateState.downloadProgress}%`;
    }
    if (updateState.status === 'staged') {
      return `${t.updateReadyShort} (${updateState.latest?.displayVersion || updateState.stagedVersion || ''})`;
    }
    if (updateState.updateAvailable && updateState.latest) {
      return `${t.updateAvailableShort}: ${updateState.latest.displayVersion}`;
    }
    if (updateState.status === 'up_to_date') return t.updateUpToDateShort;
    if (updateState.status === 'error') return updateState.error || t.updateCheckFailed;
    if (updateState.policy === 'disabled') return t.updatePolicyDisabled;
    return t.updateIdleNote;
  })();

  return (
    <div className="flex flex-col gap-3">
      {showStartupPrompt && (
        <div className="border border-[#2C4263] bg-[#141B26] rounded-md p-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5 max-w-3xl">
              <Wrench className="w-4 h-4 text-[#7AB7FF] shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-semibold text-[#E8ECF2]">
                  {t.setupBannerTitle}{' '}
                  <span className="font-mono text-xs text-[#7AB7FF] tabular-nums ml-1">
                    ({readyCount}/{tools.length})
                  </span>
                </h3>
                <p className="text-xs text-[#B4BCCB] mt-1 leading-relaxed">
                  {installingBatch ? t.setupInstallingWait : t.setupBannerDesc}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {missingCount > 0 && (
                <button
                  type="button"
                  disabled={installingBatch}
                  onClick={onInstallAndContinue}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold bg-[#1F3452] text-[#7AB7FF] border border-[#3B6296] hover:bg-[#274066] disabled:opacity-50 whitespace-nowrap cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  {t.setupInstallAndContinue} ({missingCount})
                </button>
              )}

              <button
                type="button"
                disabled={installingBatch}
                onClick={onContinueToFiles}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-medium text-[#E8ECF2] bg-[#1A202B] border border-[#303847] hover:bg-[#222A38] disabled:opacity-40 whitespace-nowrap cursor-pointer"
              >
                {t.setupContinueToFiles}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Application Updates Strip */}
      {updateState && (
        <div className="border border-[#262B35] bg-[#15181E] rounded-md px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
              <span className="font-semibold text-[#E8ECF2]">{t.appUpdatesTitle}</span>
              <span className="font-mono text-[11px] text-[#7C869B] tabular-nums">
                {updateState.currentDisplayVersion}
              </span>
              <span className="text-[#4B5568]">·</span>
              <span
                className={`text-[11px] tabular-nums ${
                  updateState.status === 'error'
                    ? 'text-[#F59E0B]'
                    : hasAppUpdate
                      ? 'text-[#7AB7FF] font-medium'
                      : 'text-[#9AA3B2]'
                }`}
              >
                {appStatusLabel}
              </span>
            </div>
            <p className="text-[11px] text-[#7C869B]">{t.toolsPinnedPolicyNote}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label={t.updatePolicyTitle}
              value={updateState.policy}
              onChange={(e) => onChangeUpdatePolicy(e.target.value as UpdatePolicy)}
              className="bg-[#111419] border border-[#2C3340] rounded-md px-2.5 py-1.5 text-xs text-[#E8ECF2] focus:outline-none focus:border-[#7AB7FF] cursor-pointer"
            >
              <option value="auto_on_restart">{t.updatePolicyAutoRestart}</option>
              <option value="manual_confirm">{t.updatePolicyManual}</option>
              <option value="disabled">{t.updatePolicyDisabled}</option>
            </select>

            <button
              type="button"
              disabled={isCheckingApp || updateState.status === 'downloading'}
              onClick={onCheckAppUpdates}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#CBD3DF] border border-[#2C313C] hover:border-[#4B5568] disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingApp ? 'animate-spin' : ''}`} />
              {t.updateCheckNow}
            </button>

            {hasAppUpdate && (
              <button
                type="button"
                onClick={onOpenUpdateModal}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold bg-[#1F3452] text-[#7AB7FF] border border-[#3B6296] hover:bg-[#274066] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowUpCircle className="w-3.5 h-3.5" />
                {updateState.status === 'staged' ? t.updateReadyBtn : t.updateViewDetailsBtn}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#E8ECF2]">{t.toolsTitle}</h3>
          <p className="text-xs text-[#9AA3B2] mt-0.5">{t.toolsSubtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={checking || installingBatch}
            onClick={onRefreshTools}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-[#CBD3DF] border border-[#2C313C] hover:border-[#4B5568] disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            {t.checkTools}
          </button>

          <button
            type="button"
            disabled={missingCount === 0 || installingBatch}
            onClick={onInstallAllMissing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#1D2738] text-[#7AB7FF] border border-[#2C3E5A] hover:bg-[#243248] disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            {t.updateAllTools} {missingCount > 0 ? `(${missingCount})` : ''}
          </button>
        </div>
      </div>

      <div className="border border-[#262B35] rounded-md overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-[#262B35] bg-[#15181E] text-[#9AA3B2]">
              <th className="py-2 px-3">{t.toolColName}</th>
              <th className="py-2 px-3">{t.toolColPath}</th>
              <th className="py-2 px-3">{t.toolColVersion}</th>
              <th className="py-2 px-3 w-36">{t.colStatus}</th>
              <th className="py-2 px-3 w-44 text-right">{t.toolColAction}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#222730]">
            {tools.map((tool) => {
              const busy = tool.status === 'downloading' || tool.status === 'extracting';
              const needsPinnedSync = tool.installed && tool.isPinnedMatch === false;
              return (
                <tr key={tool.id} className="bg-[#12151A] hover:bg-[#171B22]">
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-[#E8ECF2]">{tool.name}</div>
                    <div className="text-[11px] text-[#9AA3B2]">{tool.role}</div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-[#CBD3DF]">
                    {tool.binaryPath}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-mono text-[11px] text-[#E8ECF2]">{tool.version}</div>
                    <div className="text-[10px] text-[#7C869B] flex flex-wrap items-center gap-x-1.5">
                      {tool.pinnedVersion && (
                        <span className="inline-flex items-center gap-1 text-[#9FB0C8]">
                          <ShieldCheck className="w-3 h-3 text-[#7AB7FF] shrink-0" />
                          {t.toolVerifiedTarget}: {tool.pinnedVersion}
                        </span>
                      )}
                      <span className="text-[#4B5568]">·</span>
                      <span>{tool.sourceLabel}</span>
                    </div>
                    {tool.error && (
                      <div className="text-[11px] text-[#EF4444] mt-0.5">{tool.error}</div>
                    )}
                  </td>
                  <td className="py-2.5 px-3">
                    {busy ? (
                      <div className="flex flex-col gap-1">
                        <span className="text-[#7AB7FF] font-mono tabular-nums text-[11px]">
                          {tool.status === 'downloading' ? t.downloading : t.extracting}{' '}
                          {tool.downloadProgress ?? 0}%
                        </span>
                        <div className="h-1 bg-[#2A303C] rounded overflow-hidden">
                          <div
                            className="h-full bg-[#7AB7FF] transition-all"
                            style={{ width: `${tool.downloadProgress ?? 10}%` }}
                          />
                        </div>
                      </div>
                    ) : tool.installed ? (
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
                          needsPinnedSync ? 'text-[#F59E0B]' : 'text-[#22C55E]'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {needsPinnedSync ? t.toolVersionMismatch : t.installed}
                      </span>
                    ) : tool.status === 'error' ? (
                      <span className="inline-flex items-center gap-1 text-[#EF4444] font-medium">
                        <XCircle className="w-3.5 h-3.5" />
                        {t.missing}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#F59E0B] font-medium">
                        <XCircle className="w-3.5 h-3.5" />
                        {t.missing}
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onInstallTool(tool.id)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-medium bg-[#181D26] text-[#7AB7FF] border border-[#2C3442] hover:bg-[#202736] disabled:opacity-40 whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      {needsPinnedSync ? t.toolSyncVerified : t.installUpdate}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
