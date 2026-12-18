import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Film,
  ListVideo,
  Play,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { JobStatus, OversizedAction, QueueJob } from '../../types/encoder.ts';
import { formatFileSize } from '../../utils/encoderMath.ts';

interface QueueTabProps {
  queue: QueueJob[];
  isRunning: boolean;
  oversizedAction: OversizedAction;
  t: Record<string, string>;
  onOversizedActionChange: (action: OversizedAction) => void;
  onToggleJob: (id: string) => void;
  onMoveJob: (id: string, direction: 'up' | 'down') => void;
  onRetryJob: (id: string) => void;
  onRedoVideo: (job: QueueJob) => void;
  onRetryFailed: () => void;
  onRemoveJob: (id: string) => void;
  onClearCompleted: () => void;
  onClearAll: () => void;
}

export const QueueTab: React.FC<QueueTabProps> = ({
  queue,
  isRunning,
  oversizedAction,
  t,
  onOversizedActionChange,
  onToggleJob,
  onMoveJob,
  onRetryJob,
  onRedoVideo,
  onRetryFailed,
  onRemoveJob,
  onClearCompleted,
  onClearAll,
}) => {
  const failedCount = queue.filter((j) => j.status === 'error').length;

  const statusLabel = (status: JobStatus): string => {
    switch (status) {
      case 'pending':
        return t.statusPending;
      case 'skipped':
        return t.statusSkipped;
      case 'running':
        return t.statusRunning;
      case 'paused':
        return t.statusPaused;
      case 'completed':
        return t.statusCompleted;
      case 'error':
        return t.statusError;
      case 'cancelled':
        return t.statusCancelled;
    }
  };

  const statusColor = (status: JobStatus): string => {
    switch (status) {
      case 'completed':
        return 'text-[#22C55E]';
      case 'running':
        return 'text-[#7AB7FF]';
      case 'error':
        return 'text-[#EF4444]';
      case 'paused':
      case 'skipped':
        return 'text-[#F59E0B]';
      default:
        return 'text-[#9AA3B2]';
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-[#E8ECF2]">
            {t.queueTitle} ({queue.length})
          </h3>
          <p className="text-xs text-[#9AA3B2] mt-0.5">{t.queueHint}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-xs text-[#9AA3B2]">
            <span className="whitespace-nowrap">{t.oversizedGuardLabel || 'If oversized:'}</span>
            <select
              aria-label={t.oversizedGuardLabel || 'If oversized:'}
              value={oversizedAction}
              onChange={(e) => onOversizedActionChange(e.target.value as OversizedAction)}
              className="bg-[#171B22] border border-[#323845] rounded px-2 py-1 text-xs text-[#E8ECF2] outline-none focus:border-[#7AB7FF]"
            >
              <option value="warn">{t.oversizedWarn || 'Warn Only'}</option>
              <option value="pause">{t.oversizedPause || 'Pause'}</option>
              <option value="pause_hibernate">
                {t.oversizedPauseHibernate || 'Pause & Hibernate'}
              </option>
            </select>
          </div>
          {failedCount > 0 && (
            <button
              type="button"
              onClick={onRetryFailed}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-[#18202D] text-[#7AB7FF] border border-[#2C3A50] hover:bg-[#202C3E] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.retryFailed || 'Retry Failed'} ({failedCount})
            </button>
          )}
          <button
            type="button"
            disabled={queue.length === 0}
            onClick={onClearCompleted}
            className="px-3 py-1.5 rounded-md text-xs font-medium text-[#9AA3B2] border border-[#2C313C] hover:text-[#E8ECF2] hover:border-[#4A5263] disabled:opacity-35 whitespace-nowrap cursor-pointer"
          >
            {t.removeCompleted}
          </button>
          <button
            type="button"
            disabled={queue.length === 0 || isRunning}
            onClick={onClearAll}
            className="px-3 py-1.5 rounded-md text-xs font-medium text-[#EF4444] border border-[#4A2529] hover:bg-[#281618] disabled:opacity-35 whitespace-nowrap cursor-pointer"
          >
            {t.clearQueue}
          </button>
        </div>
      </div>

      {queue.length === 0 ? (
        <div className="border border-[#262B35] rounded-md p-6 text-center text-xs text-[#8C95A6] flex flex-col items-center gap-2">
          <ListVideo className="w-5 h-5 opacity-50" />
          <span>{t.queueEmpty}</span>
        </div>
      ) : (
        <div className="border border-[#262B35] rounded-md overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#262B35] bg-[#15181E] text-[#9AA3B2]">
                <th className="py-2 px-2.5 w-10 text-center">✓</th>
                <th className="py-2 px-2 w-20">{t.trackOrder}</th>
                <th className="py-2 px-2.5 min-w-[220px]">{t.inputLabel} / {t.outputLabel}</th>
                <th className="py-2 px-2.5 min-w-[160px]">{t.videoCodec}</th>
                <th className="py-2 px-2.5 w-36">{t.colProgress || 'Progress'}</th>
                <th className="py-2 px-2.5 w-24">{t.colStatus || 'Status'}</th>
                <th className="py-2 px-2.5 w-32 text-right" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222730]">
              {queue.map((job, idx) => {
                const canResume = job.status === 'error' || job.status === 'paused';
                const canRequeue = job.status === 'cancelled';
                const isVideoJob =
                  job.config.video.codec !== 'none' && job.config.probe?.hasVideo !== false;
                const canRedoVideo =
                  isVideoJob &&
                  (job.status === 'paused' ||
                    job.status === 'error' ||
                    (job.status === 'running' &&
                      (job.progress > 0 ||
                        Boolean(job.cachedAudioCount) ||
                        job.oversizedState === 'oversized' ||
                        job.oversizedState === 'warning')));
                return (
                  <tr
                    key={job.id}
                    className={`transition-colors ${
                      job.enabled
                        ? 'bg-[#12151A] hover:bg-[#171B22]'
                        : 'bg-[#101216] opacity-50'
                    }`}
                  >
                    <td className="py-2 px-2.5 text-center">
                      <input
                        type="checkbox"
                        disabled={job.status === 'running'}
                        checked={job.enabled}
                        onChange={() => onToggleJob(job.id)}
                        aria-label={`Include ${job.inputName} in queue`}
                        className="accent-[#7AB7FF] cursor-pointer disabled:opacity-40"
                      />
                    </td>

                    <td className="py-2 px-2">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0 || job.status === 'running'}
                          onClick={() => onMoveJob(job.id, 'up')}
                          aria-label="Move job up"
                          className="p-1 rounded border border-[#2C313C] text-[#9AA3B2] hover:text-[#E8ECF2] hover:border-[#4B5568] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === queue.length - 1 || job.status === 'running'}
                          onClick={() => onMoveJob(job.id, 'down')}
                          aria-label="Move job down"
                          className="p-1 rounded border border-[#2C313C] text-[#9AA3B2] hover:text-[#E8ECF2] hover:border-[#4B5568] disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>

                    <td className="py-2 px-2.5">
                      <div className="font-medium text-[#E8ECF2] truncate max-w-[320px]">
                        {job.inputName}
                      </div>
                      <div className="font-mono text-[11px] text-[#6E7787] truncate max-w-[320px]">
                        → {job.outputPath}
                      </div>
                      {job.errorMessage && (
                        <div className="text-[11px] text-[#EF4444] mt-0.5">{job.errorMessage}</div>
                      )}
                    </td>

                    <td className="py-2 px-2.5 font-mono text-[11px] text-[#CBD3DF]">
                      {job.summary}
                      {job.chunksTotal ? (
                        <div className="text-[10px] text-[#6E7787] tabular-nums">
                          {t.chunksLabel || 'Chunks'}: {job.chunksDone ?? 0}/{job.chunksTotal}
                        </div>
                      ) : null}
                      {job.cachedAudioCount && job.cachedAudioCount > 0 ? (
                        <div className="text-[10px] text-[#34D399] tabular-nums">
                          ✓ {job.cachedAudioCount} {t.cachedAudioBadge || 'audio cached'}
                        </div>
                      ) : null}
                    </td>

                    <td className="py-2 px-2.5">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-[#2A303C] rounded overflow-hidden">
                          <div
                            className={`h-full transition-all duration-150 ${
                              job.oversizedState === 'oversized'
                                ? 'bg-[#EF4444]'
                                : job.oversizedState === 'warning'
                                  ? 'bg-[#F59E0B]'
                                  : 'bg-[#7AB7FF]'
                            }`}
                            style={{ width: `${job.progress}%` }}
                          />
                        </div>
                        <span className="font-mono tabular-nums text-[11px] w-11 text-right text-[#CBD3DF]">
                          {job.progress.toFixed(1)}%
                        </span>
                      </div>
                      {job.status === 'running' && (
                        <div className="font-mono tabular-nums text-[10px] text-[#8E98AA] mt-0.5 truncate max-w-[230px]">
                          {job.currentStage ? `${job.currentStage} · ` : ''}
                          {job.fps.toFixed(1)} fps · ETA {job.eta}
                        </div>
                      )}
                      {typeof job.estimatedSizeBytes === 'number' && job.estimatedSizeBytes > 0 && (
                        <div
                          title={job.oversizedReason || undefined}
                          className={`font-mono tabular-nums text-[10px] mt-0.5 flex items-center gap-1.5 truncate max-w-[240px] ${
                            job.oversizedState === 'oversized'
                              ? 'text-[#EF4444] font-semibold'
                              : job.oversizedState === 'warning'
                                ? 'text-[#F59E0B] font-medium'
                                : 'text-[#9AA3B2]'
                          }`}
                        >
                          {(job.oversizedState === 'oversized' ||
                            job.oversizedState === 'warning') && (
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                          )}
                          <span>
                            {t.estSizePrefix || 'Est.'} {formatFileSize(job.estimatedSizeBytes)}
                            {job.avgBitrateKbps && job.avgBitrateKbps > 0
                              ? ` (${job.avgBitrateKbps.toLocaleString('en-US')} kb/s)`
                              : ''}
                          </span>
                        </div>
                      )}
                    </td>

                    <td className={`py-2 px-2.5 font-medium ${statusColor(job.status)}`}>
                      {!job.enabled && job.status !== 'completed'
                        ? t.statusSkipped
                        : statusLabel(job.status)}
                    </td>

                    <td className="py-2 px-2.5">
                      <div className="flex items-center justify-end gap-1.5">
                        {canRedoVideo && (
                          <button
                            type="button"
                            onClick={() => onRedoVideo(job)}
                            title={t.redoVideoTitle || 'Redo Video Only (Keep Audio & Metadata)'}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium border whitespace-nowrap cursor-pointer ${
                              job.oversizedState === 'oversized' || job.oversizedState === 'warning'
                                ? 'bg-[#2A1F14] text-[#FBBF24] border-[#6B4A1E] hover:bg-[#38291A]'
                                : 'bg-[#17212A] text-[#9EC5FE] border-[#293B52] hover:bg-[#1E2C3B]'
                            }`}
                          >
                            <Film className="w-3 h-3" />
                            {t.redoVideoBtn || 'Redo Video'}
                          </button>
                        )}
                        {(canResume || canRequeue) && (
                          <button
                            type="button"
                            onClick={() => onRetryJob(job.id)}
                            title={canResume ? t.resumeEncoding : t.requeueJob || 'Retry'}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium bg-[#18202D] text-[#7AB7FF] border border-[#2C3A50] hover:bg-[#202C3E] whitespace-nowrap cursor-pointer"
                          >
                            {canResume ? (
                              <Play className="w-3 h-3 fill-current" />
                            ) : (
                              <RotateCcw className="w-3 h-3" />
                            )}
                            {canResume ? t.resumeEncoding : t.requeueJob || 'Retry'}
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={job.status === 'running'}
                          onClick={() => onRemoveJob(job.id)}
                          aria-label="Remove job"
                          className="p-1 text-[#9AA3B2] hover:text-[#EF4444] disabled:opacity-30 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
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
