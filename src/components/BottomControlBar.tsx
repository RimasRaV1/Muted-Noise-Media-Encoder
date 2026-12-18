import React from 'react';
import { AlertTriangle, ListPlus, Moon, Pause, Play, Power, Square } from 'lucide-react';
import type {
  ActiveTaskKind,
  ActiveTaskProgress,
  PostQueueAction,
  PowerConfig,
  QueueJob,
} from '../types/encoder.ts';
import type { TranslationDictionary } from '../data/i18n.ts';
import { formatFileSize } from '../utils/encoderMath.ts';

interface BottomControlBarProps {
  canAdd: boolean;
  isRunning: boolean;
  isPaused: boolean;
  hasResumableJobs?: boolean;
  activeJob: QueueJob | null;
  queueCount: number;
  power: PowerConfig;
  countdownSeconds: number | null;
  countdownAction: PostQueueAction;
  t: TranslationDictionary;
  onStartOrResume: () => void;
  onPause: () => void;
  onPauseAndHibernate: () => void;
  onStop: () => void;
  onAddToQueue: () => void;
  onPowerChange: (next: PowerConfig) => void;
  onCancelCountdown: () => void;
  onExecuteCountdownNow: () => void;
  onRedoActiveVideo?: (job: QueueJob) => void;
}

function taskBarColor(kind: ActiveTaskKind): string {
  switch (kind) {
    case 'prepare':
      return 'bg-[#F59E0B]';
    case 'audio':
      return 'bg-[#34D399]';
    case 'mux':
      return 'bg-[#A78BFA]';
    case 'video':
    default:
      return 'bg-[#60A5FA]';
  }
}

function taskBadgeColor(kind: ActiveTaskKind): string {
  switch (kind) {
    case 'prepare':
      return 'text-[#FBBF24]';
    case 'audio':
      return 'text-[#34D399]';
    case 'mux':
      return 'text-[#C4B5FD]';
    case 'video':
    default:
      return 'text-[#7AB7FF]';
  }
}

export const BottomControlBar: React.FC<BottomControlBarProps> = ({
  canAdd,
  isRunning,
  isPaused,
  hasResumableJobs = false,
  activeJob,
  queueCount,
  power,
  countdownSeconds,
  countdownAction,
  t,
  onStartOrResume,
  onPause,
  onPauseAndHibernate,
  onStop,
  onAddToQueue,
  onPowerChange,
  onCancelCountdown,
  onExecuteCountdownNow,
  onRedoActiveVideo,
}) => {
  const progressPct = activeJob ? Math.min(100, Math.max(0, activeJob.progress)) : 0;
  const activeTasks: ActiveTaskProgress[] = activeJob?.activeTasks?.length
    ? activeJob.activeTasks.slice(0, 4)
    : activeJob && activeJob.status === 'running'
      ? [
          {
            id: 'stage',
            kind: 'video',
            label: activeJob.currentStage || t.activeTaskLabel,
            progress: progressPct,
            detail: activeJob.fps > 0 ? `${activeJob.fps.toFixed(1)} fps` : activeJob.speed,
          },
        ]
      : [];

  return (
    <>
      <footer className="border-t border-[#242934] bg-[#13161B] px-4 py-2.5 flex flex-wrap items-center gap-3.5 shrink-0">
        {/* Left Action Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          {!isRunning ? (
            <button
              type="button"
              disabled={!canAdd && queueCount === 0}
              onClick={onStartOrResume}
              className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium bg-[#18202D] text-[#7AB7FF] border border-[#2C3A50] hover:bg-[#202C3E] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isPaused || hasResumableJobs ? t.resumeEncoding : t.startEncoding}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={isPaused ? onStartOrResume : onPause}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-medium bg-[#221F18] text-[#F59E0B] border border-[#4D4127] hover:bg-[#2D281E] transition-colors whitespace-nowrap cursor-pointer"
              >
                {isPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    {t.resumeEncoding}
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    {t.pauseEncoding}
                  </>
                )}
              </button>
              {!isPaused && (
                <button
                  type="button"
                  onClick={onPauseAndHibernate}
                  title={t.pauseAndHibernate}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium bg-[#1D1A2B] text-[#C4B5FD] border border-[#3E3563] hover:bg-[#27223B] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span className="hidden 2xl:inline">{t.pauseAndHibernate}</span>
                  <span className="2xl:hidden">{t.powerHibernateShort}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onStop}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-sm font-medium bg-[#281618] text-[#EF4444] border border-[#5B252A] hover:bg-[#361C20] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                {t.stopEncoding}
              </button>
            </>
          )}

          <button
            type="button"
            disabled={!canAdd}
            onClick={onAddToQueue}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-medium bg-[#181D26] text-[#7AB7FF] border border-[#2B3342] hover:bg-[#202736] transition-colors disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <ListPlus className="w-4 h-4" />
            {t.addToQueue}
          </button>
        </div>

        {/* Center: 2-Tier Live Progress Area */}
        <div className="flex-1 min-w-[280px] flex flex-col gap-1.5">
          {activeJob ? (
            <>
              {/* Tier 1: Active Task(s) — single full-width bar OR 2..4 parallel worker mini-bars */}
              {activeTasks.length > 0 && (
                <div
                  className={`grid gap-2 ${
                    activeTasks.length === 1
                      ? 'grid-cols-1'
                      : activeTasks.length === 2
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : activeTasks.length === 3
                          ? 'grid-cols-1 sm:grid-cols-3'
                          : 'grid-cols-2 lg:grid-cols-4'
                  }`}
                >
                  {activeTasks.map((task) => {
                    const pct = Math.min(100, Math.max(0, task.progress));
                    return (
                      <div
                        key={task.id}
                        className="bg-[#171B23] border border-[#252B37] rounded px-2 py-1 flex flex-col gap-1 min-w-0"
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
                          <span
                            className={`font-medium truncate ${taskBadgeColor(task.kind)}`}
                            title={task.label}
                          >
                            {task.label}
                          </span>
                          <span className="font-mono tabular-nums text-[#CBD3DF] shrink-0">
                            {pct.toFixed(1)}%
                            {task.detail ? (
                              <span className="text-[#8892A4]"> · {task.detail}</span>
                            ) : null}
                          </span>
                        </div>
                        <div className="h-1.5 bg-[#2A313E] rounded-sm overflow-hidden">
                          <div
                            className={`h-full ${taskBarColor(task.kind)} transition-all duration-150`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tier 2: Overall Job Progress */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-[11px] leading-tight">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="font-semibold text-[#E8ECF2] shrink-0">
                      {t.overallProgressLabel}
                    </span>
                    <span className="text-[#8E98AA] truncate">
                      {activeJob.overallStage || activeJob.currentStage}
                    </span>
                    {activeJob.chunksTotal ? (
                      <span className="font-mono tabular-nums text-[10px] text-[#7AB7FF] bg-[#182334] border border-[#293E5C] px-1.5 py-0.2 rounded shrink-0">
                        {activeJob.chunksDone ?? 0}/{activeJob.chunksTotal} {t.segmentsLabel}
                      </span>
                    ) : null}
                  </div>
                  <span className="font-mono tabular-nums text-[#CBD3DF] whitespace-nowrap shrink-0 flex items-center gap-1.5">
                    <span>
                      <strong className="text-[#E8ECF2]">{progressPct.toFixed(1)}%</strong> ·{' '}
                      {activeJob.fps.toFixed(1)} fps · {activeJob.speed} · ETA {activeJob.eta}
                    </span>
                    {typeof activeJob.estimatedSizeBytes === 'number' &&
                      activeJob.estimatedSizeBytes > 0 && (
                        <span
                          title={
                            activeJob.oversizedReason ||
                            (activeJob.avgBitrateKbps
                              ? `${t.estSizePrefix} ${formatFileSize(activeJob.estimatedSizeBytes)} (${activeJob.avgBitrateKbps.toLocaleString('en-US')} kb/s avg video)`
                              : undefined)
                          }
                          className={`inline-flex items-center gap-1 pl-1.5 border-l border-[#2D3545] ${
                            activeJob.oversizedState === 'oversized'
                              ? 'text-[#EF4444] font-semibold'
                              : activeJob.oversizedState === 'warning'
                                ? 'text-[#F59E0B] font-semibold'
                                : 'text-[#9EC5FE]'
                          }`}
                        >
                          {(activeJob.oversizedState === 'oversized' ||
                            activeJob.oversizedState === 'warning') && (
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                          )}
                          {t.estSizePrefix} {formatFileSize(activeJob.estimatedSizeBytes)}
                          {onRedoActiveVideo &&
                            (activeJob.oversizedState === 'oversized' ||
                              activeJob.oversizedState === 'warning') &&
                            activeJob.config.video.codec !== 'none' &&
                            activeJob.config.probe?.hasVideo !== false && (
                              <button
                                type="button"
                                onClick={() => onRedoActiveVideo(activeJob)}
                                title={t.redoVideoTitle}
                                className="ml-1 px-1.5 py-0.2 rounded bg-[#2A1F14] border border-[#6B4A1E] text-[#FBBF24] hover:bg-[#38291A] font-sans text-[10px] font-medium cursor-pointer"
                              >
                                {t.redoVideoBtn}
                              </button>
                            )}
                        </span>
                      )}
                  </span>
                </div>
                <div className="h-2 bg-[#2F3644] rounded-sm overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${
                      activeJob.oversizedState === 'oversized'
                        ? 'bg-[#EF4444]'
                        : activeJob.oversizedState === 'warning'
                          ? 'bg-[#F59E0B]'
                          : 'bg-[#7AB7FF]'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-3">
              <span className="font-sans text-sm text-[#CBD3DF] whitespace-nowrap shrink-0">
                {t.ready}
              </span>
              <div className="flex-1 h-2 bg-[#2F3644] rounded-sm overflow-hidden">
                <div className="h-full bg-[#7AB7FF] w-0" />
              </div>
            </div>
          )}
        </div>

        {/* Right: Windows Power Management controls */}
        <div className="flex items-center gap-3 shrink-0 text-xs text-[#CBD3DF]">
          <label className="inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              className="accent-[#7AB7FF]"
              checked={power.preventSleep}
              onChange={(e) => onPowerChange({ ...power, preventSleep: e.target.checked })}
            />
            {t.preventSleep}
          </label>

          <div className="flex items-center gap-1.5">
            <span className="text-[#9AA3B2] whitespace-nowrap hidden xl:inline">
              {t.afterQueue}
            </span>
            <select
              aria-label={t.afterQueue}
              value={power.postQueueAction}
              onChange={(e) =>
                onPowerChange({
                  ...power,
                  postQueueAction: e.target.value as PostQueueAction,
                })
              }
              className="bg-[#171B22] border border-[#323845] rounded px-2 py-1 text-xs text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
            >
              <option value="none">{t.powerNone}</option>
              <option value="sleep">{t.powerSleep}</option>
              <option value="hibernate">{t.powerHibernate}</option>
              <option value="shutdown">{t.powerShutdown}</option>
            </select>
          </div>
        </div>
      </footer>

      {/* 60-Second Cancellable Post-Queue / Pause & Hibernate Power Countdown Modal */}
      {countdownSeconds !== null && countdownAction !== 'none' && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#161A22] border border-[#384152] rounded-lg p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2.5 text-[#F59E0B]">
              {countdownAction === 'hibernate' ? (
                <Moon className="w-5 h-5 text-[#C4B5FD]" />
              ) : (
                <Power className="w-5 h-5" />
              )}
              <h3 className="text-base font-semibold text-[#E8ECF2]">{t.powerCountdownTitle}</h3>
            </div>
            <p className="text-sm text-[#CBD3DF]">
              {countdownAction === 'hibernate'
                ? t.powerCountdownDescHibernate
                : countdownAction === 'sleep'
                  ? t.powerCountdownDescSleep
                  : t.powerCountdownDescShutdown}{' '}
              <span className="font-mono font-semibold tabular-nums text-[#7AB7FF]">
                {countdownSeconds} {t.seconds}
              </span>
            </p>
            <div className="h-1.5 bg-[#2A303C] rounded overflow-hidden">
              <div
                className={`h-full transition-all duration-1000 ${
                  countdownAction === 'hibernate' ? 'bg-[#A78BFA]' : 'bg-[#F59E0B]'
                }`}
                style={{ width: `${(countdownSeconds / 60) * 100}%` }}
              />
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onExecuteCountdownNow}
                className="px-4 py-2 rounded-md text-sm font-medium bg-[#1D1A2B] text-[#C4B5FD] border border-[#3E3563] hover:bg-[#27223B] cursor-pointer"
              >
                {countdownAction === 'hibernate' ? t.powerHibernateNow : t.powerExecuteNow}
              </button>
              <button
                type="button"
                onClick={onCancelCountdown}
                className="px-4 py-2 rounded-md text-sm font-medium bg-[#1D2738] text-[#7AB7FF] border border-[#2F4668] hover:bg-[#243248] cursor-pointer"
              >
                {t.cancelAction}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
