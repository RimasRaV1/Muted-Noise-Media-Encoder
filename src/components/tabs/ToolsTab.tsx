import React from 'react';
import { ArrowRight, CheckCircle2, Download, RefreshCw, Wrench, XCircle } from 'lucide-react';
import type { ToolId, ToolInfo } from '../../types/encoder.ts';

interface ToolsTabProps {
  tools: ToolInfo[];
  checking: boolean;
  showStartupPrompt: boolean;
  installingBatch: boolean;
  t: Record<string, string>;
  onRefreshTools: () => void;
  onInstallTool: (id: ToolId) => void;
  onInstallAllMissing: () => void;
  onInstallAndContinue: () => void;
  onContinueToFiles: () => void;
}

export const ToolsTab: React.FC<ToolsTabProps> = ({
  tools,
  checking,
  showStartupPrompt,
  installingBatch,
  t,
  onRefreshTools,
  onInstallTool,
  onInstallAllMissing,
  onInstallAndContinue,
  onContinueToFiles,
}) => {
  const missingCount = tools.filter((tool) => !tool.installed).length;
  const readyCount = tools.length - missingCount;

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
              <th className="py-2 px-3 w-40 text-right">{t.toolColAction}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#222730]">
            {tools.map((tool) => {
              const busy = tool.status === 'downloading' || tool.status === 'extracting';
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
                    <div className="text-[10px] text-[#6E7787]">{tool.sourceLabel}</div>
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
                      <span className="inline-flex items-center gap-1 text-[#22C55E] font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t.installed}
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
                      {t.installUpdate}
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
