import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowUpCircle, RefreshCw, Server, Upload } from 'lucide-react';
import { BatchPresetMenu } from './components/BatchPresetMenu.tsx';
import { BottomControlBar } from './components/BottomControlBar.tsx';
import { CloseConfirmModal } from './components/CloseConfirmModal.tsx';
import { LanguagePicker } from './components/LanguagePicker.tsx';
import { PreviewFiltersPanel } from './components/PreviewFiltersPanel.tsx';
import { RedoVideoModal } from './components/RedoVideoModal.tsx';
import { UpdateModal } from './components/UpdateModal.tsx';
import { AudioTab } from './components/tabs/AudioTab.tsx';
import { FilesTab } from './components/tabs/FilesTab.tsx';
import { HdrTab } from './components/tabs/HdrTab.tsx';
import { LogTab } from './components/tabs/LogTab.tsx';
import { QueueTab } from './components/tabs/QueueTab.tsx';
import { SubtitlesTab } from './components/tabs/SubtitlesTab.tsx';
import { ToolsTab } from './components/tabs/ToolsTab.tsx';
import { VideoTab } from './components/tabs/VideoTab.tsx';
import {
  detectInitialLanguage,
  getLanguageOption,
  TRANSLATIONS,
} from './data/i18n.ts';
import {
  buildAutoOutputPath,
  createDefaultEncoderConfig,
  getRecommendedAudioContainer,
  getRecommendedAudioBitrate,
  isAudioOnlyContainer,
} from './data/presets.ts';
import {
  addLocalQueueJob,
  applyAppUpdate,
  browseLocalFile,
  checkBackendHealth,
  checkForAppUpdates,
  clearLocalAllQueue,
  clearLocalCompletedQueue,
  clearLocalLogs,
  downloadAppUpdate,
  fetchLocalTools,
  fetchUpdateStatus,
  installLocalTool,
  locateLocalFile,
  moveLocalQueueJob,
  pauseAndHibernateLocalQueue,
  pauseLocalQueue,
  probeLocalFile,
  readLocalPresetFile,
  redoLocalQueueJobVideo,
  removeLocalQueueJob,
  retryLocalFailedQueue,
  retryLocalQueueJob,
  runAutocropRequest,
  setAppUpdatePolicy,
  startLocalQueue,
  stopLocalQueue,
  toggleLocalQueueJob,
  triggerLocalPowerAction,
  updateLocalPowerConfig,
  updateLocalQueueSettings,
} from './services/apiClient.ts';
import type {
  ActiveTab,
  AppUpdateState,
  AudioTrackConfig,
  BatchPresetFile,
  ContainerFormat,
  EncoderConfig,
  Language,
  LogEntry,
  LogLevel,
  OversizedAction,
  PostQueueAction,
  PowerConfig,
  QueueJob,
  ToolId,
  ToolInfo,
  UpdatePolicy,
  VideoConfig,
} from './types/encoder.ts';
import {
  applyBatchPresetToConfig,
  loadSavedBatchPresets,
  parseBatchPresetJson,
  saveSavedBatchPresets,
  summarizeBatchPreset,
} from './utils/batchPreset.ts';
import { transformCropFromSource } from './utils/encoderMath.ts';
import {
  isTauriRuntime,
  listenTauriEvent,
  tauriMinimizeToTaskbar,
  tauriMinimizeToTray,
  tauriShutdownAndExit,
  tauriUpdateTrayStatus,
} from './utils/tauriBridge.ts';

function makeLog(level: LogLevel, source: string, message: string): LogEntry {
  return {
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toLocaleTimeString('lt-LT', { hour12: false }),
    level,
    source,
    message,
  };
}

export default function App() {
  const [lang, setLang] = useState<Language>(() => detectInitialLanguage());
  const [showCloseModal, setShowCloseModal] = useState(false);
  const isDesktopApp = useMemo(() => isTauriRuntime(), []);
  const [backendAvailable, setBackendAvailable] = useState(false);
  const [backendChecked, setBackendChecked] = useState(false);
  const [backendConnecting, setBackendConnecting] = useState(false);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('files');

  const [config, setConfig] = useState<EncoderConfig>(() => createDefaultEncoderConfig(null));
  const [previewTimeSec, setPreviewTimeSec] = useState<number>(0);
  const [probing, setProbing] = useState(false);
  const [browsing, setBrowsing] = useState(false);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [autocropLoading, setAutocropLoading] = useState(false);

  const [queue, setQueue] = useState<QueueJob[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [oversizedAction, setOversizedAction] = useState<OversizedAction>('warn');

  const [tools, setTools] = useState<ToolInfo[]>([]);
  const [toolsChecking, setToolsChecking] = useState(false);
  const [showStartupPrompt, setShowStartupPrompt] = useState(false);
  const [installingBatch, setInstallingBatch] = useState(false);

  const [updateState, setUpdateState] = useState<AppUpdateState | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [updateBusy, setUpdateBusy] = useState(false);
  const [updateActionNotice, setUpdateActionNotice] = useState<string | null>(null);

  const [logs, setLogs] = useState<LogEntry[]>(() => [
    makeLog(
      'info',
      'System',
      'Muted Noise Media Encoder ready. Default pipeline: SVT-AV1-Tritium (Native Segments) + Opus (7.1/5.1/2.0) + MKV.'
    ),
  ]);

  const [power, setPower] = useState<PowerConfig>({
    preventSleep: true,
    postQueueAction: 'none',
  });
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const [countdownAction, setCountdownAction] = useState<PostQueueAction>('none');

  const [savedPresets, setSavedPresets] = useState<BatchPresetFile[]>(() =>
    loadSavedBatchPresets()
  );
  const [activePreset, setActivePreset] = useState<BatchPresetFile | null>(null);
  const [pinActivePreset, setPinActivePreset] = useState<boolean>(true);

  const activePresetRef = useRef<BatchPresetFile | null>(activePreset);
  activePresetRef.current = activePreset;
  const pinActivePresetRef = useRef<boolean>(pinActivePreset);
  pinActivePresetRef.current = pinActivePreset;

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  // Keep <html lang> and <html dir> synchronized for all 60 languages including RTL (Arabic/Hebrew/Persian/Urdu)
  useEffect(() => {
    const opt = getLanguageOption(lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = opt.dir || 'ltr';
  }, [lang]);

  const appendLog = useCallback((level: LogLevel, source: string, message: string) => {
    setLogs((prev) => [...prev.slice(-499), makeLog(level, source, message)]);
  }, []);

  const upsertSavedPreset = useCallback((preset: BatchPresetFile) => {
    setSavedPresets((prev) => {
      const next = [
        preset,
        ...prev.filter(
          (p) => p.id !== preset.id && p.name.toLowerCase() !== preset.name.toLowerCase()
        ),
      ].slice(0, 30);
      saveSavedBatchPresets(next);
      return next;
    });
  }, []);

  const handleSaveBatchPreset = useCallback(
    (preset: BatchPresetFile, exportedFileName?: string) => {
      upsertSavedPreset(preset);
      setActivePreset(preset);
      appendLog(
        'success',
        'Preset',
        exportedFileName
          ? `Exported batch preset "${preset.name}" → ${exportedFileName} (${summarizeBatchPreset(preset)})`
          : `Saved batch preset "${preset.name}" to quick-load list (${summarizeBatchPreset(preset)})`
      );
    },
    [appendLog, upsertSavedPreset]
  );

  const handleApplyBatchPreset = useCallback(
    (preset: BatchPresetFile, sourceLabel?: string) => {
      upsertSavedPreset(preset);
      setActivePreset(preset);
      setConfig((prev) => applyBatchPresetToConfig(prev, preset));
      appendLog(
        'success',
        'Preset',
        `Loaded batch preset "${preset.name}"${sourceLabel ? ` from ${sourceLabel}` : ''} (${summarizeBatchPreset(preset)})`
      );
    },
    [appendLog, upsertSavedPreset]
  );

  const handleDeleteBatchPreset = useCallback((id: string) => {
    setSavedPresets((prev) => {
      const next = prev.filter((p) => p.id !== id);
      saveSavedBatchPresets(next);
      return next;
    });
    setActivePreset((prev) => (prev?.id === id ? null : prev));
  }, []);

  const handleClearActivePreset = useCallback(() => {
    setActivePreset(null);
  }, []);

  const connectLocalBackend = useCallback(
    async (options: { userInitiated?: boolean; keepCurrentFile?: boolean } = {}): Promise<boolean> => {
      const { userInitiated = false, keepCurrentFile = false } = options;
      setBackendConnecting(true);
      if (userInitiated) setBackendError(null);
      try {
        const health = await checkBackendHealth();
        if (!health?.ok) {
          setBackendAvailable(false);
          if (userInitiated) {
            setBackendError(TRANSLATIONS[lang].localConnectFailed);
            appendLog('error', 'Bridge', TRANSLATIONS[lang].localConnectFailed);
          }
          return false;
        }

        setBackendAvailable(true);
        setBackendChecked(true);
        setBackendError(null);
        const localTools = await fetchLocalTools();
        if (localTools.length > 0) setTools(localTools);

        // Allow working immediately as soon as ffmpeg & ffprobe are present in ./tools/ (or subfolders)
        const ffmpegReady = Boolean(localTools.find((tool) => tool.id === 'ffmpeg')?.installed);
        const ffprobeReady = Boolean(localTools.find((tool) => tool.id === 'ffprobe')?.installed);
        const essentialMissing = !ffmpegReady || !ffprobeReady;

        setProbeError(null);
        setConfig((prev) => {
          if (keepCurrentFile && prev.probe) {
            return prev;
          }
          return prev.probe ? prev : createDefaultEncoderConfig(null);
        });

        if (essentialMissing) {
          setShowStartupPrompt(true);
          setActiveTab('tools');
          appendLog(
            'warn',
            'Setup',
            `Local engine connected (${health.toolsReadyCount}/${health.toolsTotalCount} tools ready in ${health.toolsDir}). FFmpeg/FFprobe missing — showing setup banner.`
          );
        } else {
          setShowStartupPrompt(false);
          if (!userInitiated) {
            setActiveTab('files');
          }
          appendLog(
            'success',
            'Bridge',
            `Connected to local engine (${health.toolsReadyCount}/${health.toolsTotalCount} tools ready in ${health.toolsDir}).`
          );
        }
        return true;
      } finally {
        setBackendConnecting(false);
      }
    },
    [appendLog, lang]
  );

  // Auto-detect local Express backend on startup with retry loop
  useEffect(() => {
    let active = true;
    const isLocalHost =
      typeof window !== 'undefined' &&
      (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
    const maxAttempts = isLocalHost ? 10 : 3;

    const runDiscovery = async () => {
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (!active) return;
        const ok = await connectLocalBackend({ userInitiated: false });
        if (ok || !active) return;
        if (attempt < maxAttempts) {
          await new Promise((r) => window.setTimeout(r, 1000));
        }
      }
      if (active) setBackendChecked(true);
    };

    void runDiscovery();
    return () => {
      active = false;
    };
    // Run once on mount; connectLocalBackend reads latest lang when manually triggered
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Connect SSE when local engine is available
  useEffect(() => {
    if (!backendAvailable) return;
    let es: EventSource | null = null;
    try {
      es = new EventSource('/api/events');
      es.addEventListener('init', (evt) => {
        const data = JSON.parse((evt as MessageEvent).data) as {
          queue?: QueueJob[];
          isRunning?: boolean;
          isPaused?: boolean;
          oversizedAction?: OversizedAction;
          logs?: LogEntry[];
          updateState?: AppUpdateState;
        };
        if (data.queue) setQueue(data.queue);
        if (typeof data.isRunning === 'boolean') setIsRunning(data.isRunning);
        if (typeof data.isPaused === 'boolean') setIsPaused(data.isPaused);
        if (data.oversizedAction) setOversizedAction(data.oversizedAction);
        if (data.logs && data.logs.length > 0) setLogs(data.logs);
        if (data.updateState) setUpdateState(data.updateState);
      });
      es.addEventListener('update_state', (evt) => {
        const nextUpdate = JSON.parse((evt as MessageEvent).data) as AppUpdateState;
        setUpdateState(nextUpdate);
      });
      es.addEventListener('queue', (evt) => {
        const data = JSON.parse((evt as MessageEvent).data) as {
          queue: QueueJob[];
          isRunning: boolean;
          isPaused: boolean;
          oversizedAction?: OversizedAction;
        };
        setQueue(data.queue);
        setIsRunning(data.isRunning);
        setIsPaused(data.isPaused);
        if (data.oversizedAction) setOversizedAction(data.oversizedAction);
      });
      es.addEventListener('log', (evt) => {
        const entry = JSON.parse((evt as MessageEvent).data) as LogEntry;
        setLogs((prev) => [...prev.slice(-499), entry]);
      });
      es.addEventListener('tool_progress', (evt) => {
        const p = JSON.parse((evt as MessageEvent).data) as {
          toolId: ToolId;
          stage: 'downloading' | 'extracting';
          percent: number;
        };
        setTools((prev) =>
          prev.map((tool) =>
            tool.id === p.toolId
              ? { ...tool, status: p.stage, downloadProgress: p.percent }
              : tool
          )
        );
      });
      es.addEventListener('power_countdown', (evt) => {
        const p = JSON.parse((evt as MessageEvent).data) as {
          action: PostQueueAction;
          seconds: number;
        };
        setCountdownAction(p.action);
        setCountdownSeconds(p.seconds);
      });
    } catch {
      // Fallback safely if EventSource fails
    }

    void fetchLocalTools().then((list) => {
      if (list.length > 0) setTools(list);
    });
    void fetchUpdateStatus().then((st) => {
      if (st) setUpdateState(st);
    });

    return () => {
      es?.close();
    };
  }, [backendAvailable]);

  const handleCheckForAppUpdates = useCallback(async () => {
    setUpdateBusy(true);
    setUpdateActionNotice(null);
    try {
      const next = await checkForAppUpdates();
      setUpdateState(next);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'Updater', msg);
    } finally {
      setUpdateBusy(false);
    }
  }, [appendLog]);

  const handleChangeUpdatePolicy = useCallback(
    async (policy: UpdatePolicy) => {
      try {
        const next = await setAppUpdatePolicy(policy);
        setUpdateState(next);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        appendLog('error', 'Updater', msg);
      }
    },
    [appendLog]
  );

  const handleDownloadAppUpdate = useCallback(async () => {
    setUpdateBusy(true);
    setUpdateActionNotice(null);
    try {
      const next = await downloadAppUpdate();
      setUpdateState(next);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'Updater', msg);
    } finally {
      setUpdateBusy(false);
    }
  }, [appendLog]);

  const handleApplyAppUpdate = useCallback(async () => {
    setUpdateBusy(true);
    setUpdateActionNotice(null);
    try {
      const result = await applyAppUpdate();
      if (result.update) setUpdateState(result.update);
      if (result.action === 'restarting') {
        setUpdateActionNotice(t.updateRestartingNotice);
        if (isDesktopApp) {
          window.setTimeout(() => {
            void tauriShutdownAndExit();
          }, 350);
        }
      } else {
        setUpdateActionNotice(t.updateInstallerOpenedNotice);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'Updater', msg);
    } finally {
      setUpdateBusy(false);
    }
  }, [appendLog, isDesktopApp, t.updateInstallerOpenedNotice, t.updateRestartingNotice]);

  // 60-second cancellable post-queue power countdown timer
  useEffect(() => {
    if (countdownSeconds === null) return;
    if (countdownSeconds <= 0) {
      const actionToRun = countdownAction;
      setCountdownSeconds(null);
      setCountdownAction('none');
      void triggerLocalPowerAction(actionToRun);
      return;
    }
    const id = window.setTimeout(() => {
      setCountdownSeconds((s) => (s !== null ? s - 1 : null));
    }, 1000);
    return () => window.clearTimeout(id);
  }, [countdownSeconds, countdownAction]);

  // Local path probe via Express backend
  const handleProbeLocalPath = useCallback(
    async (filePath: string) => {
      setProbing(true);
      setProbeError(null);
      try {
        const { probe, suggestedOutputPath } = await probeLocalFile(filePath, config.container);
        let next = createDefaultEncoderConfig(probe);
        if (pinActivePresetRef.current && activePresetRef.current) {
          next = applyBatchPresetToConfig(next, activePresetRef.current);
        }
        if (probe.hasVideo === false) {
          // Audio-only file: keep auto-selected audio container (e.g., opus) and matching output path
          const serverExtMatches =
            suggestedOutputPath &&
            suggestedOutputPath.toLowerCase().endsWith(`.${next.container}`);
          next.outputPath = serverExtMatches
            ? suggestedOutputPath
            : buildAutoOutputPath(filePath, next.container, 1);
        } else {
          const targetContainer: ContainerFormat =
            pinActivePresetRef.current && activePresetRef.current
              ? next.container
              : isAudioOnlyContainer(config.container)
                ? 'mkv'
                : config.container;
          next.container = targetContainer;
          const serverExtMatches =
            suggestedOutputPath &&
            suggestedOutputPath.toLowerCase().endsWith(`.${targetContainer}`);
          next.outputPath = serverExtMatches
            ? suggestedOutputPath
            : buildAutoOutputPath(filePath, targetContainer, 1);
        }
        setConfig(next);
        setPreviewTimeSec(
          probe.hasVideo === false ? 0 : Math.min(15, Math.floor(probe.durationSec * 0.1))
        );
        appendLog(
          'success',
          'ffprobe',
          probe.hasVideo === false
            ? `Analyzed ${probe.fileName} (Audio Only): ${probe.audioTracks.length} audio, ${probe.chapters.length} chapters → .${next.container}`
            : `Analyzed ${probe.fileName}: ${probe.width}×${probe.height} ${probe.hdr.format}${probe.hdr.dolbyVisionProfile ? ` P${probe.hdr.dolbyVisionProfile}` : ''} (${probe.audioTracks.length} audio, ${probe.subtitleTracks.length} subs, ${probe.chapters.length} chapters)${pinActivePresetRef.current && activePresetRef.current ? ` · Preset: ${activePresetRef.current.name}` : ''}.`
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setProbeError(msg);
        appendLog('error', 'ffprobe', msg);
      } finally {
        setProbing(false);
      }
    },
    [config.container, appendLog]
  );

  // Native OS file dialog in Local Backend mode (returns real full disk path + runs ffprobe)
  const handleBrowseLocalFile = useCallback(async () => {
    setBrowsing(true);
    setProbeError(null);
    try {
      const { filePath, cancelled } = await browseLocalFile('video');
      if (cancelled || !filePath) return;
      setConfig((prev) => ({
        ...prev,
        inputPath: filePath,
        outputPath: buildAutoOutputPath(filePath, prev.container, 1),
      }));
      await handleProbeLocalPath(filePath);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setProbeError(msg);
      appendLog('error', 'Browse', msg);
    } finally {
      setBrowsing(false);
    }
  }, [handleProbeLocalPath, appendLog]);

  const handleContainerChange = useCallback((container: ContainerFormat) => {
    setConfig((prev) => {
      let nextAudioTracks = prev.audioTracks;
      if (prev.video.codec === 'none') {
        const containerToCodec: Partial<Record<ContainerFormat, AudioTrackConfig['codec']>> = {
          opus: 'libopus',
          m4a: 'aac',
          mp3: 'libmp3lame',
          flac: 'flac',
          wav: 'pcm_s16le',
        };
        const targetCodec = containerToCodec[container];
        if (targetCodec) {
          nextAudioTracks = prev.audioTracks.map((tr) => {
            if (!tr.enabled || tr.codec === 'copy' || tr.codec === targetCodec) return tr;
            return {
              ...tr,
              codec: targetCodec,
              bitrateKbps: getRecommendedAudioBitrate(targetCodec, tr.sourceChannels, tr.channelMode),
            };
          });
        }
      }
      return {
        ...prev,
        container,
        audioTracks: nextAudioTracks,
        outputPath: prev.inputPath ? buildAutoOutputPath(prev.inputPath, container, 1) : prev.outputPath,
      };
    });
  }, []);

  const handleVideoChange = useCallback((video: VideoConfig) => {
    setConfig((prev) => {
      let nextContainer = prev.container;
      let nextOutputPath = prev.outputPath;
      if (video.codec === 'none' && !isAudioOnlyContainer(prev.container)) {
        nextContainer = getRecommendedAudioContainer(prev.audioTracks);
        if (prev.inputPath) {
          nextOutputPath = buildAutoOutputPath(prev.inputPath, nextContainer, 1);
        }
      } else if (video.codec !== 'none' && isAudioOnlyContainer(prev.container)) {
        nextContainer = 'mkv';
        if (prev.inputPath) {
          nextOutputPath = buildAutoOutputPath(prev.inputPath, nextContainer, 1);
        }
      }
      return {
        ...prev,
        video,
        container: nextContainer,
        outputPath: nextOutputPath,
      };
    });
  }, []);

  const handleAudioTracksChange = useCallback((audioTracks: AudioTrackConfig[]) => {
    setConfig((prev) => {
      if (prev.video.codec === 'none') {
        const recommended = getRecommendedAudioContainer(audioTracks);
        if (recommended !== prev.container) {
          return {
            ...prev,
            audioTracks,
            container: recommended,
            outputPath: prev.inputPath
              ? buildAutoOutputPath(prev.inputPath, recommended, 1)
              : prev.outputPath,
          };
        }
      }
      return { ...prev, audioTracks };
    });
  }, []);

  // Autocrop + Undo Autocrop + Reset(0)
  const handleRunAutocrop = useCallback(async () => {
    if (!config.probe) return;
    setAutocropLoading(true);
    setProbeError(null);
    try {
      const detectedSource = await runAutocropRequest(config.probe);
      const detected = transformCropFromSource(
        detectedSource,
        config.filters.rotate,
        config.filters.flip
      );
      const hasBars =
        detected.top > 0 || detected.bottom > 0 || detected.left > 0 || detected.right > 0;

      setConfig((prev) => {
        const mapped = transformCropFromSource(
          detectedSource,
          prev.filters.rotate,
          prev.filters.flip
        );
        const changed =
          mapped.top !== prev.filters.crop.top ||
          mapped.bottom !== prev.filters.crop.bottom ||
          mapped.left !== prev.filters.crop.left ||
          mapped.right !== prev.filters.crop.right;
        return {
          ...prev,
          filters: {
            ...prev.filters,
            previousCropBeforeAutocrop: changed
              ? { ...prev.filters.crop }
              : prev.filters.previousCropBeforeAutocrop,
            crop: mapped,
            autocropApplied: changed && hasBars,
          },
        };
      });
      if (hasBars) {
        appendLog(
          'success',
          'Autocrop',
          `Detected black bars: Top=${detected.top}, Bottom=${detected.bottom}, Left=${detected.left}, Right=${detected.right}.`
        );
      } else {
        appendLog('info', 'Autocrop', t.autocropNoBars);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setProbeError(`Autocrop: ${msg}`);
      appendLog('error', 'Autocrop', msg);
    } finally {
      setAutocropLoading(false);
    }
  }, [
    config.probe,
    config.filters.rotate,
    config.filters.flip,
    appendLog,
    t.autocropNoBars,
  ]);

  const handleUndoAutocrop = useCallback(() => {
    setConfig((prev) => {
      if (!prev.filters.previousCropBeforeAutocrop) return prev;
      return {
        ...prev,
        filters: {
          ...prev.filters,
          crop: { ...prev.filters.previousCropBeforeAutocrop },
          previousCropBeforeAutocrop: null,
          autocropApplied: false,
        },
      };
    });
    appendLog('info', 'Autocrop', 'Autocrop results reverted to previous crop values.');
  }, [appendLog]);

  const handleResetCrop = useCallback(() => {
    setConfig((prev) => ({
      ...prev,
      filters: {
        ...prev.filters,
        crop: { top: 0, bottom: 0, left: 0, right: 0 },
        previousCropBeforeAutocrop: null,
        autocropApplied: false,
      },
    }));
  }, []);

  // Queue Operations (Local Engine)
  const handleAddToQueue = useCallback(async () => {
    if (!config.probe) return;
    const nextQueue = await addLocalQueueJob(config);
    setQueue(nextQueue);
  }, [config]);

  const handleToggleJob = useCallback(async (id: string) => {
    const nextQueue = await toggleLocalQueueJob(id);
    setQueue(nextQueue);
  }, []);

  const handleMoveJob = useCallback(async (id: string, direction: 'up' | 'down') => {
    const nextQueue = await moveLocalQueueJob(id, direction);
    setQueue(nextQueue);
  }, []);

  const handleRemoveJob = useCallback(async (id: string) => {
    const nextQueue = await removeLocalQueueJob(id);
    setQueue(nextQueue);
  }, []);

  const [redoVideoJob, setRedoVideoJob] = useState<QueueJob | null>(null);

  const handleRetryJob = useCallback(async (id: string) => {
    const nextQueue = await retryLocalQueueJob(id, true);
    setQueue(nextQueue);
  }, []);

  const handleConfirmRedoVideo = useCallback(
    async (jobId: string, nextVideo: VideoConfig, autoStart: boolean) => {
      setRedoVideoJob(null);
      const nextQueue = await redoLocalQueueJobVideo(jobId, {
        video: nextVideo,
        autoStart,
      });
      setQueue(nextQueue);
    },
    []
  );

  const handleRetryFailed = useCallback(async () => {
    const nextQueue = await retryLocalFailedQueue(true);
    setQueue(nextQueue);
  }, []);

  const handleClearCompleted = useCallback(async () => {
    const nextQueue = await clearLocalCompletedQueue();
    setQueue(nextQueue);
  }, []);

  const handleClearAll = useCallback(async () => {
    const nextQueue = await clearLocalAllQueue();
    setQueue(nextQueue);
  }, []);

  const hasResumableJobs = useMemo(
    () =>
      !queue.some((j) => j.enabled && j.status === 'pending') &&
      queue.some((j) => j.enabled && (j.status === 'paused' || j.status === 'error')),
    [queue]
  );

  const handleStartOrResume = useCallback(async () => {
    let currentQueue = queue;
    const hasRunnable = currentQueue.some(
      (j) =>
        j.enabled &&
        (j.status === 'pending' || j.status === 'paused' || j.status === 'error')
    );
    if (!hasRunnable && config.probe) {
      currentQueue = await addLocalQueueJob(config);
      setQueue(currentQueue);
    }
    await startLocalQueue();
  }, [config, queue]);

  const handlePause = useCallback(async () => {
    await pauseLocalQueue();
  }, []);

  const handlePauseAndHibernate = useCallback(async () => {
    await pauseAndHibernateLocalQueue();
  }, []);

  const handleOversizedActionChange = useCallback(
    (action: OversizedAction) => {
      setOversizedAction(action);
      if (backendAvailable) {
        void updateLocalQueueSettings(action);
      }
    },
    [backendAvailable]
  );

  const handleStop = useCallback(async () => {
    setIsRunning(false);
    setIsPaused(false);
    await stopLocalQueue();
  }, []);

  // Tools Manager handlers
  const handleRefreshTools = useCallback(async () => {
    setToolsChecking(true);
    try {
      const list = await fetchLocalTools();
      setBackendAvailable(true);
      setTools(list);
      appendLog(
        'info',
        'Tools',
        `Scanned ./tools/: ${list.filter((x) => x.installed).length}/${list.length} tools ready.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'Tools', `Failed to scan local ./tools/: ${msg}`);
    } finally {
      setToolsChecking(false);
    }
  }, [appendLog]);

  const handleInstallTool = useCallback(
    async (id: ToolId): Promise<ToolInfo[] | null> => {
      setTools((prev) =>
        prev.map((tool) =>
          tool.id === id
            ? { ...tool, status: 'downloading', downloadProgress: 5, error: undefined }
            : tool
        )
      );
      try {
        const updated = await installLocalTool(id);
        setBackendAvailable(true);
        setTools((prev) => {
          const prevErrors = new Map(
            prev
              .filter((x) => x.id !== id && x.status === 'error' && x.error)
              .map((x) => [x.id, x.error])
          );
          return updated.map((tool) =>
            !tool.installed && prevErrors.has(tool.id)
              ? { ...tool, status: 'error', error: prevErrors.get(tool.id) }
              : tool
          );
        });
        appendLog('success', 'Tools', `Installed/updated ${id} into ./tools/.`);
        return updated;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setTools((prev) =>
          prev.map((tool) =>
            tool.id === id
              ? { ...tool, installed: false, status: 'error', error: msg }
              : tool
          )
        );
        appendLog('error', 'Tools', msg);
        return null;
      }
    },
    [appendLog]
  );

  const handleInstallAllMissing = useCallback(
    async (autoContinueToFiles = false) => {
      setInstallingBatch(true);
      try {
        let latestList = tools;
        try {
          latestList = await fetchLocalTools();
          setTools(latestList);
        } catch {
          // proceed with current list
        }
        const order: ToolId[] = [
          'ffmpeg',
          'ffprobe',
          'SvtAv1EncApp',
          'mkvmerge',
          'dovi_tool',
          'hdr10plus_tool',
        ];
        for (const id of order) {
          const current = latestList.find((x) => x.id === id);
          if (!current || current.installed) continue;
          const updated = await handleInstallTool(id);
          if (updated) {
            latestList = updated;
          }
        }
        const essentialIds: ToolId[] = ['ffmpeg', 'ffprobe'];
        const allEssentialReady = essentialIds.every((id) =>
          Boolean(latestList.find((x) => x.id === id)?.installed)
        );
        if (autoContinueToFiles && allEssentialReady) {
          setShowStartupPrompt(false);
          setActiveTab('files');
          appendLog('success', 'Setup', 'FFmpeg & FFprobe ready — switched to Files tab.');
        }
      } finally {
        setInstallingBatch(false);
      }
    },
    [tools, handleInstallTool, appendLog]
  );

  const handlePowerChange = useCallback(
    (next: PowerConfig) => {
      setPower(next);
      if (backendAvailable) {
        void updateLocalPowerConfig(next.preventSleep, next.postQueueAction);
      }
    },
    [backendAvailable]
  );

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [locatingDrop, setLocatingDrop] = useState(false);
  const dragDepthRef = useRef(0);
  const lastNativeDropRef = useRef<{ sig: string; ts: number }>({ sig: '', ts: 0 });

  const addDroppedSubtitle = useCallback(
    (resolvedPath: string, displayName: string, switchToTab = true) => {
      const ext = (displayName.split('.').pop() || 'srt').toLowerCase();
      setConfig((prev) => ({
        ...prev,
        subtitleTracks: [
          ...prev.subtitleTracks,
          {
            id: `ext_sub_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            streamIndex: -1,
            externalPath: resolvedPath,
            enabled: true,
            codec: ext,
            language: 'und',
            languageWasUndefined: true,
            title: displayName,
            forced: false,
          },
        ],
      }));
      if (switchToTab) {
        setActiveTab('subtitles');
      }
      appendLog('success', 'Subtitles', `Added external subtitle: ${displayName}`);
    },
    [appendLog]
  );

  // Handles exact OS disk paths delivered by Tauri v2 native drag-and-drop (or direct path drops)
  const handleDroppedPaths = useCallback(
    async (rawPaths: string[]) => {
      const SUBTITLE_EXT_RE = /\.(srt|ass|ssa|vtt|sup)$/i;
      const cleanedPaths = rawPaths
        .map((p) => (typeof p === 'string' ? p.trim().replace(/^["']+|["']+$/g, '').trim() : ''))
        .filter(Boolean);

      if (cleanedPaths.length === 0) return;

      const jsonPaths: string[] = [];
      const subtitlePaths: string[] = [];
      const mediaPaths: string[] = [];

      for (const p of cleanedPaths) {
        if (/\.json$/i.test(p)) jsonPaths.push(p);
        else if (SUBTITLE_EXT_RE.test(p)) subtitlePaths.push(p);
        else mediaPaths.push(p);
      }

      // 1) Batch Preset (.json) files
      for (const presetPath of jsonPaths) {
        const displayName = presetPath.split(/[\\/]/).pop() || 'preset.json';
        try {
          const { fileName, content } = await readLocalPresetFile(presetPath);
          const parsed = parseBatchPresetJson(content, fileName);
          if (parsed.ok) {
            handleApplyBatchPreset(parsed.preset, fileName);
            setProbeError(null);
          } else {
            setProbeError(`${t.presetInvalidFile}: ${parsed.error}`);
            appendLog('error', 'Preset', `${fileName}: ${parsed.error}`);
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : t.presetInvalidFile;
          setProbeError(`${t.presetInvalidFile}: ${msg}`);
          appendLog('error', 'Preset', `Failed to load dropped preset ${displayName}: ${msg}`);
        }
      }

      // 2) Subtitle files (.srt, .ass, .ssa, .vtt, .sup)
      for (const subPath of subtitlePaths) {
        const displayName = subPath.split(/[\\/]/).pop() || subPath;
        addDroppedSubtitle(subPath, displayName, mediaPaths.length === 0);
      }

      // 3) Video / Audio media file
      if (mediaPaths.length > 0) {
        const primaryPath = mediaPaths[0];
        setShowStartupPrompt(false);
        if (activeTab === 'tools' || activeTab === 'log') {
          setActiveTab('files');
        }
        setConfig((prev) => ({
          ...prev,
          inputPath: primaryPath,
          outputPath: buildAutoOutputPath(primaryPath, prev.container, 1),
        }));
        await handleProbeLocalPath(primaryPath);
      }
    },
    [
      activeTab,
      addDroppedSubtitle,
      appendLog,
      handleApplyBatchPreset,
      handleProbeLocalPath,
      t.presetInvalidFile,
    ]
  );

  const handleDroppedData = useCallback(
    async (dataTransfer: DataTransfer) => {
      const SUBTITLE_EXT_RE = /\.(srt|ass|ssa|vtt|sup)$/i;

      // 1. Check for text/uri-list or text/plain containing a full disk path or file:/// URI
      const uriList = (dataTransfer.getData('text/uri-list') || '')
        .split(/\r?\n/)
        .map((l) => l.trim())
        .find((l) => l && !l.startsWith('#'));
      const plainText = (dataTransfer.getData('text/plain') || '')
        .trim()
        .replace(/^["']+|["']+$/g, '')
        .trim();

      const looksLikePath = (s: string) =>
        /^file:\/\//i.test(s) || /^[a-zA-Z]:[\\/]/.test(s) || /^\\\\/.test(s) || s.startsWith('/');

      const droppedFile = dataTransfer.files?.[0] as (File & { path?: string }) | undefined;
      const directPath =
        (droppedFile?.path && droppedFile.path.trim()) ||
        (uriList && looksLikePath(uriList) ? uriList : '') ||
        (plainText && looksLikePath(plainText) ? plainText : '');

      // Case 0: Batch Preset (.json) file dropped anywhere on the window
      const candidateName = droppedFile?.name || directPath.split(/[\\/]/).pop() || '';
      if (droppedFile && /\.json$/i.test(droppedFile.name)) {
        try {
          const text = await droppedFile.text();
          const parsed = parseBatchPresetJson(text, droppedFile.name);
          if (parsed.ok) {
            handleApplyBatchPreset(parsed.preset, droppedFile.name);
            setProbeError(null);
          } else {
            setProbeError(`${t.presetInvalidFile}: ${parsed.error}`);
            appendLog('error', 'Preset', `${droppedFile.name}: ${parsed.error}`);
          }
        } catch {
          setProbeError(t.presetInvalidFile);
          appendLog('error', 'Preset', `Failed to read dropped preset file ${droppedFile.name}`);
        }
        return;
      }

      if (directPath) {
        await handleDroppedPaths([directPath]);
        return;
      }

      // Case A: Subtitle file dropped in standard browser mode (without direct OS path)
      if (candidateName && SUBTITLE_EXT_RE.test(candidateName) && droppedFile) {
        setLocatingDrop(true);
        try {
          const hintDir = config.inputPath
            ? config.inputPath.replace(/[\\/][^\\/]+$/, '')
            : undefined;
          const located = await locateLocalFile(droppedFile.name, droppedFile.size, hintDir);
          addDroppedSubtitle(located || droppedFile.name, droppedFile.name);
        } finally {
          setLocatingDrop(false);
        }
        return;
      }

      // Case B: Video / Audio media file dropped in standard browser mode
      if (droppedFile) {
        setShowStartupPrompt(false);
        if (activeTab === 'tools' || activeTab === 'log') {
          setActiveTab('files');
        }
        setLocatingDrop(true);
        setProbing(true);
        setProbeError(null);
        try {
          const hintDir = config.inputPath
            ? config.inputPath.replace(/[\\/][^\\/]+$/, '')
            : undefined;
          const located = await locateLocalFile(droppedFile.name, droppedFile.size, hintDir);
          if (located) {
            setConfig((prev) => ({
              ...prev,
              inputPath: located,
              outputPath: buildAutoOutputPath(located, prev.container, 1),
            }));
            await handleProbeLocalPath(located);
          } else {
            setActiveTab('files');
            setProbeError(`${droppedFile.name} — ${t.dropzonePathHidden}`);
            appendLog(
              'warn',
              'Drop',
              `Could not auto-locate "${droppedFile.name}" on disk. Use Browse or Shift+Right Click → Copy as path.`
            );
          }
        } finally {
          setLocatingDrop(false);
          setProbing(false);
        }
      }
    },
    [
      activeTab,
      addDroppedSubtitle,
      config.inputPath,
      handleDroppedPaths,
      handleProbeLocalPath,
      handleApplyBatchPreset,
      appendLog,
      t.dropzonePathHidden,
      t.presetInvalidFile,
    ]
  );

  // Native Tauri v2 OS Drag-and-Drop listeners (Windows WebView2 / macOS WKWebView / Linux WebKitGTK)
  // Tauri intercepts OS drops natively when dragDropEnabled=true and delivers exact disk paths.
  useEffect(() => {
    const extractPaths = (payload: unknown): string[] => {
      if (Array.isArray(payload)) {
        return payload.filter((item): item is string => typeof item === 'string');
      }
      if (payload && typeof payload === 'object' && 'paths' in payload) {
        const raw = (payload as { paths?: unknown }).paths;
        if (Array.isArray(raw)) {
          return raw.filter((item): item is string => typeof item === 'string');
        }
      }
      return [];
    };

    const handleNativeDrop = (payload: unknown) => {
      dragDepthRef.current = 0;
      setIsDraggingOver(false);
      const paths = extractPaths(payload);
      if (paths.length === 0) return;

      // Deduplicate when both Rust-forwarded app://file-drag-drop and built-in tauri://drag-drop fire
      const sig = paths.join('|');
      const now = Date.now();
      if (
        lastNativeDropRef.current.sig === sig &&
        now - lastNativeDropRef.current.ts < 400
      ) {
        return;
      }
      lastNativeDropRef.current = { sig, ts: now };
      void handleDroppedPaths(paths);
    };

    const handleNativeEnter = () => {
      setIsDraggingOver(true);
    };

    const handleNativeLeave = () => {
      dragDepthRef.current = 0;
      setIsDraggingOver(false);
    };

    const unlisteners = [
      listenTauriEvent<string[]>('app://file-drag-enter', handleNativeEnter),
      listenTauriEvent('app://file-drag-over', handleNativeEnter),
      listenTauriEvent<string[]>('app://file-drag-drop', handleNativeDrop),
      listenTauriEvent('app://file-drag-leave', handleNativeLeave),
      listenTauriEvent<{ paths?: string[] }>('tauri://drag-enter', handleNativeEnter),
      listenTauriEvent('tauri://drag-over', handleNativeEnter),
      listenTauriEvent<{ paths?: string[] }>('tauri://drag-drop', handleNativeDrop),
      listenTauriEvent('tauri://drag-leave', handleNativeLeave),
    ];

    return () => {
      for (const unlisten of unlisteners) {
        unlisten();
      }
    };
  }, [handleDroppedPaths]);

  // Global window-level HTML5 drag-and-drop listeners (for standard browser sessions)
  useEffect(() => {
    const hasDroppablePayload = (dt: DataTransfer | null): boolean => {
      if (!dt) return false;
      const types = Array.from(dt.types || []);
      if (
        types.includes('Files') ||
        types.includes('text/uri-list') ||
        types.includes('application/x-moz-file')
      ) {
        return true;
      }
      return Boolean(dt.items && Array.from(dt.items).some((it) => it.kind === 'file'));
    };

    const onDragEnter = (e: DragEvent) => {
      if (!hasDroppablePayload(e.dataTransfer)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDraggingOver(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasDroppablePayload(e.dataTransfer)) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = 'copy';
      }
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasDroppablePayload(e.dataTransfer)) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) {
        setIsDraggingOver(false);
      }
    };

    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDraggingOver(false);
      if (e.dataTransfer) {
        void handleDroppedData(e.dataTransfer);
      }
    };

    const onResetDrag = () => {
      dragDepthRef.current = 0;
      setIsDraggingOver(false);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    window.addEventListener('dragend', onResetDrag);
    window.addEventListener('blur', onResetDrag);

    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
      window.removeEventListener('dragend', onResetDrag);
      window.removeEventListener('blur', onResetDrag);
    };
  }, [handleDroppedData]);

  const activeJob = useMemo(
    () => queue.find((j) => j.status === 'running') ?? null,
    [queue]
  );

  // Desktop Tauri close-window interception + System Tray pause/resume + live tooltip sync
  useEffect(() => {
    const unlistenClose = listenTauriEvent('app://close-requested', () => {
      setShowCloseModal(true);
    });
    const unlistenTrayToggle = listenTauriEvent('app://tray-toggle-pause', () => {
      if (isRunning && !isPaused) {
        void handlePause();
      } else if (isPaused || queue.some((j) => j.enabled && j.status === 'pending')) {
        void handleStartOrResume();
      }
    });
    return () => {
      unlistenClose();
      unlistenTrayToggle();
    };
  }, [handlePause, handleStartOrResume, isPaused, isRunning, queue]);

  useEffect(() => {
    if (!isDesktopApp) return;
    const tooltip = activeJob
      ? `${t.appTitle} — ${activeJob.progress.toFixed(1)}% (${activeJob.currentStage})`
      : `${t.appTitle} — ${t.ready}`;
    void tauriUpdateTrayStatus(tooltip, isRunning && !isPaused);
  }, [activeJob, isDesktopApp, isPaused, isRunning, t.appTitle, t.ready]);

  // Browser fallback guard against accidental tab close while encoding
  useEffect(() => {
    if (isDesktopApp || !isRunning) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDesktopApp, isRunning]);

  const tabs: Array<{ id: ActiveTab; label: string }> = [
    { id: 'files', label: t.tabFiles },
    { id: 'video', label: t.tabVideo },
    { id: 'audio', label: t.tabAudio },
    { id: 'subtitles', label: t.tabSubtitles },
    { id: 'hdr', label: t.tabHdr },
    { id: 'queue', label: queue.length > 0 ? `${t.tabQueue} (${queue.length})` : t.tabQueue },
    { id: 'tools', label: t.tabTools },
    { id: 'log', label: t.tabLog },
  ];

  return (
    <div className="h-screen w-full flex flex-col bg-[#111317] text-[#E8ECF2] overflow-hidden">
      {/* Top Underline Tab Bar matching user's Flet screenshot */}
      <header className="bg-[#15181E] border-b border-[#242934] px-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-6 min-w-0 overflow-x-auto">
          <div className="flex items-center gap-2 whitespace-nowrap shrink-0 py-3">
            <span className="text-sm font-bold tracking-tight text-[#E8ECF2]">
              {t.appTitle}
            </span>
            <span className="text-[11px] font-mono text-[#7C869B]">
              {updateState?.currentDisplayVersion || 'v2026-12.3'}
            </span>
            {(updateState?.updateAvailable || updateState?.status === 'staged') && (
              <button
                type="button"
                onClick={() => {
                  setUpdateActionNotice(null);
                  setUpdateModalOpen(true);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[#1B314E] text-[#7AB7FF] border border-[#355A8C] hover:bg-[#233E63] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={t.updateAvailableTitle}
              >
                <ArrowUpCircle className="w-3 h-3 shrink-0" />
                {updateState.status === 'staged'
                  ? t.updateReadyBtn
                  : `${t.updateHeaderBtn} ${updateState.latest?.displayVersion || ''}`.trim()}
              </button>
            )}
          </div>

          <nav className="flex items-center gap-1" aria-label="Primary sections">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative px-3 py-3 text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#7AB7FF]' : 'text-[#B4BCCB] hover:text-[#E8ECF2]'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute bottom-0 left-2 right-2 h-[2px] bg-[#7AB7FF] rounded-t" />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right: Batch Presets (.json) & Language switcher */}
        <div className="flex items-center gap-2 shrink-0 py-2">
          <BatchPresetMenu
            config={config}
            savedPresets={savedPresets}
            activePreset={activePreset}
            pinActivePreset={pinActivePreset}
            t={t}
            onSavePreset={handleSaveBatchPreset}
            onApplyPreset={handleApplyBatchPreset}
            onDeletePreset={handleDeleteBatchPreset}
            onTogglePinActivePreset={setPinActivePreset}
            onClearActivePreset={handleClearActivePreset}
          />

          <LanguagePicker language={lang} onChange={setLang} t={t} />
        </div>
      </header>

      {/* Only shown if the local backend engine is unreachable */}
      {backendChecked && !backendAvailable && (
        <div className="bg-[#251E15] border-b border-[#523E24] px-4 py-2 flex flex-wrap items-center justify-between gap-2.5 text-xs shrink-0">
          <div className="flex items-center gap-2 text-[#F5C065] min-w-0">
            <AlertTriangle className="w-4 h-4 text-[#F59E0B] shrink-0" />
            <span className="leading-snug text-[#E5C998]">
              {backendConnecting ? t.connectingLocal : backendError || t.backendOfflineBanner}
            </span>
          </div>

          <button
            type="button"
            disabled={backendConnecting}
            onClick={() => {
              void connectLocalBackend({ userInitiated: true, keepCurrentFile: true });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold bg-[#1F3452] text-[#7AB7FF] border border-[#3B6296] hover:bg-[#274066] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {backendConnecting ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Server className="w-3.5 h-3.5" />
            )}
            {t.retryConnectionBtn}
          </button>
        </div>
      )}

      {/* Main Scrollable Workspace: Active Tab Panel + Expandable Persistent Preview & Filters */}
      <main className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 flex flex-col gap-4 w-full max-w-[2400px] mx-auto">
        <div className="shrink-0 min-h-[160px]">
          {activeTab === 'files' && (
            <FilesTab
              config={config}
              probing={probing}
              browsing={browsing}
              probeError={probeError}
              t={t}
              onProbeLocalPath={handleProbeLocalPath}
              onBrowseLocalFile={handleBrowseLocalFile}
              onContainerChange={handleContainerChange}
              onOutputPathChange={(outputPath) => setConfig((prev) => ({ ...prev, outputPath }))}
            />
          )}

          {activeTab === 'video' && (
            <VideoTab
              config={config}
              t={t}
              onVideoChange={handleVideoChange}
            />
          )}

          {activeTab === 'audio' && (
            <AudioTab
              lang={lang}
              tracks={config.audioTracks}
              t={t}
              onTracksChange={handleAudioTracksChange}
            />
          )}

          {activeTab === 'subtitles' && (
            <SubtitlesTab
              lang={lang}
              tracks={config.subtitleTracks}
              chapters={config.probe?.chapters ?? []}
              copyChapters={config.copyChapters}
              t={t}
              onTracksChange={(subtitleTracks) =>
                setConfig((prev) => ({ ...prev, subtitleTracks }))
              }
              onCopyChaptersChange={(copyChapters) =>
                setConfig((prev) => ({ ...prev, copyChapters }))
              }
            />
          )}

          {activeTab === 'hdr' && (
            <HdrTab
              probe={config.probe}
              hdr={config.hdr}
              t={t}
              onHdrChange={(hdr) => setConfig((prev) => ({ ...prev, hdr }))}
            />
          )}

          {activeTab === 'queue' && (
            <QueueTab
              queue={queue}
              isRunning={isRunning}
              oversizedAction={oversizedAction}
              t={t}
              onOversizedActionChange={handleOversizedActionChange}
              onToggleJob={handleToggleJob}
              onMoveJob={handleMoveJob}
              onRetryJob={handleRetryJob}
              onRedoVideo={(job) => setRedoVideoJob(job)}
              onRetryFailed={handleRetryFailed}
              onRemoveJob={handleRemoveJob}
              onClearCompleted={handleClearCompleted}
              onClearAll={handleClearAll}
            />
          )}

          {activeTab === 'tools' && (
            <ToolsTab
              tools={tools}
              checking={toolsChecking}
              showStartupPrompt={showStartupPrompt}
              installingBatch={installingBatch}
              updateState={updateState}
              updateBusy={updateBusy}
              t={t}
              onRefreshTools={() => {
                void handleRefreshTools();
              }}
              onInstallTool={(id) => {
                void handleInstallTool(id);
              }}
              onInstallAllMissing={() => {
                void handleInstallAllMissing(false);
              }}
              onInstallAndContinue={() => {
                void handleInstallAllMissing(true);
              }}
              onContinueToFiles={() => {
                setShowStartupPrompt(false);
                setActiveTab('files');
              }}
              onCheckAppUpdates={() => {
                void handleCheckForAppUpdates();
              }}
              onChangeUpdatePolicy={(policy) => {
                void handleChangeUpdatePolicy(policy);
              }}
              onOpenUpdateModal={() => {
                setUpdateActionNotice(null);
                setUpdateModalOpen(true);
              }}
            />
          )}

          {activeTab === 'log' && (
            <LogTab
              logs={logs}
              t={t}
              onClearLogs={() => {
                setLogs([]);
                void clearLocalLogs();
              }}
            />
          )}
        </div>

        {/* Always-Visible Video Preview & Filters Block — expands vertically & horizontally with window */}
        <div className="flex-1 min-h-[340px] flex flex-col pt-2 border-t border-[#232833]">
          <PreviewFiltersPanel
            probe={config.probe}
            hdr={config.hdr}
            videoDisabled={config.video.codec === 'none'}
            filters={config.filters}
            previewTimeSec={previewTimeSec}
            autocropLoading={autocropLoading}
            t={t}
            onPreviewTimeChange={setPreviewTimeSec}
            onFiltersChange={(filters) => setConfig((prev) => ({ ...prev, filters }))}
            onRunAutocrop={handleRunAutocrop}
            onUndoAutocrop={handleUndoAutocrop}
            onResetCrop={handleResetCrop}
          />
        </div>
      </main>

      {/* Always-Visible Bottom Action / Progress / Power Management Bar */}
      <BottomControlBar
        canAdd={Boolean(config.probe)}
        isRunning={isRunning}
        isPaused={isPaused}
        hasResumableJobs={hasResumableJobs}
        activeJob={activeJob}
        queueCount={queue.length}
        power={power}
        countdownSeconds={countdownSeconds}
        countdownAction={countdownAction}
        t={t}
        onStartOrResume={handleStartOrResume}
        onPause={handlePause}
        onPauseAndHibernate={handlePauseAndHibernate}
        onStop={handleStop}
        onAddToQueue={handleAddToQueue}
        onPowerChange={handlePowerChange}
        onCancelCountdown={() => {
          setCountdownSeconds(null);
          setCountdownAction('none');
          appendLog('info', 'Power', 'System power action cancelled by user.');
        }}
        onExecuteCountdownNow={() => {
          const actionToRun = countdownAction;
          setCountdownSeconds(null);
          setCountdownAction('none');
          if (actionToRun !== 'none') {
            void triggerLocalPowerAction(actionToRun);
          }
        }}
        onRedoActiveVideo={(job) => setRedoVideoJob(job)}
      />
      {redoVideoJob && (
        <RedoVideoModal
          key={redoVideoJob.id}
          job={redoVideoJob}
          currentEditorVideo={config.video}
          t={t}
          onConfirm={(jobId, nextVideo, autoStart) => {
            void handleConfirmRedoVideo(jobId, nextVideo, autoStart);
          }}
          onClose={() => setRedoVideoJob(null)}
        />
      )}
      <CloseConfirmModal
        open={showCloseModal}
        isEncoding={isRunning}
        isDesktopApp={isDesktopApp}
        t={t}
        onStopAndExit={() => {
          setShowCloseModal(false);
          if (isDesktopApp) {
            void tauriShutdownAndExit();
          } else if (isRunning) {
            void handleStop();
          }
        }}
        onMinimizeToTray={() => {
          setShowCloseModal(false);
          void tauriMinimizeToTray();
        }}
        onMinimizeToTaskbar={() => {
          setShowCloseModal(false);
          void tauriMinimizeToTaskbar();
        }}
        onCancel={() => setShowCloseModal(false)}
      />

      <UpdateModal
        open={updateModalOpen}
        lang={lang}
        updateState={updateState}
        isEncoding={isRunning}
        busy={updateBusy}
        actionNotice={updateActionNotice}
        t={t}
        onClose={() => setUpdateModalOpen(false)}
        onCheckNow={() => {
          void handleCheckForAppUpdates();
        }}
        onPolicyChange={(policy) => {
          void handleChangeUpdatePolicy(policy);
        }}
        onDownload={() => {
          void handleDownloadAppUpdate();
        }}
        onApply={() => {
          void handleApplyAppUpdate();
        }}
      />

      {/* Full-Window Drag-and-Drop Overlay */}
      {(isDraggingOver || locatingDrop) && (
        <div className="fixed inset-0 z-50 pointer-events-none bg-[#0B0E14]/82 backdrop-blur-[2px] flex items-center justify-center p-6">
          <div className="w-full h-full border-2 border-dashed border-[#7AB7FF]/85 rounded-xl bg-[#131A26]/45 flex flex-col items-center justify-center gap-3 text-center px-6">
            <div className="w-14 h-14 rounded-xl bg-[#1A2942] border border-[#355A8C] flex items-center justify-center text-[#7AB7FF] shadow-lg">
              {locatingDrop ? (
                <RefreshCw className="w-7 h-7 animate-spin" />
              ) : (
                <Upload className="w-7 h-7" />
              )}
            </div>
            <div className="text-lg font-semibold text-[#E8ECF2] tracking-tight">
              {locatingDrop ? t.dropzoneLocating : t.dropzoneTitle}
            </div>
            <div className="text-xs text-[#9FB0C8] font-mono">
              {t.dropzoneSubtitle}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
