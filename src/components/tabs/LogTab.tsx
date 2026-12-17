import React, { useMemo, useState } from 'react';
import { Copy, Trash2 } from 'lucide-react';
import type { LogEntry } from '../../types/encoder.ts';

interface LogTabProps {
  logs: LogEntry[];
  t: Record<string, string>;
  onClearLogs: () => void;
}

export const LogTab: React.FC<LogTabProps> = ({ logs, t, onClearLogs }) => {
  const [filter, setFilter] = useState<'all' | 'error' | 'cmd'>('all');
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    if (filter === 'all') return logs;
    if (filter === 'error') return logs.filter((l) => l.level === 'error' || l.level === 'warn');
    return logs.filter((l) => l.level === 'cmd');
  }, [logs, filter]);

  const handleCopy = async () => {
    const text = filtered
      .map((l) => `[${l.timestamp}] [${l.level.toUpperCase()}] [${l.source}] ${l.message}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const levelColor = (level: LogEntry['level']): string => {
    if (level === 'error') return 'text-[#EF4444]';
    if (level === 'warn') return 'text-[#F59E0B]';
    if (level === 'success') return 'text-[#22C55E]';
    if (level === 'cmd') return 'text-[#7AB7FF]';
    return 'text-[#9AA3B2]';
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#E8ECF2]">{t.logTitle}</h3>

        <div className="flex items-center gap-2">
          <div className="flex items-center bg-[#15181E] border border-[#262B35] rounded-md p-0.5 text-xs">
            {(
              [
                ['all', t.logAll],
                ['error', t.logErrors],
                ['cmd', t.logCommands],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1 rounded text-[11px] transition-colors cursor-pointer ${
                  filter === key
                    ? 'bg-[#1D2738] text-[#7AB7FF] font-medium'
                    : 'text-[#9AA3B2] hover:text-[#E8ECF2]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-[#CBD3DF] border border-[#2C313C] hover:border-[#4B5568] cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            {copied ? '✓' : t.copyLog}
          </button>

          <button
            type="button"
            onClick={onClearLogs}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-[#9AA3B2] border border-[#2C313C] hover:text-[#EF4444] hover:border-[#5B252A] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {t.clearLog}
          </button>
        </div>
      </div>

      <div className="border border-[#262B35] rounded-md bg-[#0B0D11] p-3 h-[215px] overflow-y-auto font-mono text-[11.5px] leading-relaxed">
        {filtered.length === 0 ? (
          <div className="text-[#6E7787] italic">—</div>
        ) : (
          filtered.map((entry) => (
            <div key={entry.id} className="flex items-start gap-2 py-0.5">
              <span className="text-[#596273] tabular-nums shrink-0">{entry.timestamp}</span>
              <span className={`uppercase w-14 shrink-0 ${levelColor(entry.level)}`}>
                [{entry.level}]
              </span>
              <span className="text-[#7AB7FF] shrink-0">[{entry.source}]</span>
              <span className="text-[#D5DDE8] break-all">{entry.message}</span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
