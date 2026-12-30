import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import {
  ACCENT_PRESETS,
  DEFAULT_SETTINGS,
  INITIAL_DOWNLOADS,
  INITIAL_FILES,
  INITIAL_TASKS,
  OS_APPS,
  ROOT_FOLDER_IDS,
} from '../data/apps';
import {
  AIActivityLog,
  AIRoutine,
  AISystemAction,
  AgendaTask,
  AppId,
  ClipboardItem,
  DownloadItem,
  FSNode,
  FSNodeType,
  OSSettings,
  PowerState,
  TaskPriority,
  WindowInstance,
  WindowPayload,
  WindowSnapSide,
} from '../types/os';
import {buildSearchUrl, DEFAULT_AI_ROUTINES, isRoutineDue} from '../utils/autopilot';
import {parseBackup, serializeBackup} from '../utils/backup';
import {
  createFile,
  createFolder,
  deletePermanently,
  emptyTrash,
  moveToTrash,
  renameNode,
  restoreFromTrash,
  updateTextFileContent,
} from '../utils/filesystem';
import {playSystemSound} from '../utils/sound';
import {
  closeWindow,
  focusWindow,
  getTopFocusedWindowId,
  minimizeWindow,
  moveWindow,
  openAppWindow,
  resizeWindow,
  snapWindow,
  toggleMaximizeWindow,
  ViewportSize,
} from '../utils/windowManager';

const STORAGE_KEYS = {
  FILES: 'nexus_os_files_v1',
  SETTINGS: 'nexus_os_settings_v1',
  DOWNLOADS: 'nexus_os_downloads_v1',
  TASKS: 'nexus_os_tasks_v1',
  ROUTINES: 'nexus_os_routines_v1',
  AUTOPILOT: 'nexus_os_autopilot_v1',
  AI_LOGS: 'nexus_os_ai_logs_v1',
  CLIPBOARD: 'nexus_os_clipboard_v1',
};

function safeLoad<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSave<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota exceeded; keep in memory
  }
}

function ensureSystemFolders(loaded: FSNode[]): FSNode[] {
  const existingIds = new Set(loaded.map((n) => n.id));
  const missingSystem = INITIAL_FILES.filter((n) => n.protected && !existingIds.has(n.id));
  return missingSystem.length > 0 ? [...missingSystem, ...loaded] : loaded;
}

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'error';
}

interface OSContextValue {
  windows: WindowInstance[];
  focusedWindowId: string | null;
  files: FSNode[];
  downloads: DownloadItem[];
  tasks: AgendaTask[];
  settings: OSSettings;
  powerState: PowerState;
  isLocked: boolean;
  viewport: ViewportSize;
  toasts: ToastMessage[];
  openApp: (appId: AppId, payload?: WindowPayload) => void;
  focusWin: (windowId: string) => void;
  minimizeWin: (windowId: string) => void;
  toggleMaximizeWin: (windowId: string) => void;
  snapWin: (windowId: string, side: Exclude<WindowSnapSide, 'none'>) => void;
  resizeWin: (windowId: string, width: number, height: number) => void;
  closeWin: (windowId: string) => void;
  moveWin: (windowId: string, x: number, y: number) => void;
  createFolderAction: (parentId: string, name: string) => {error?: string; created?: FSNode};
  createFileAction: (
    parentId: string,
    name: string,
    type: Exclude<FSNodeType, 'folder'>,
    options?: {content?: string; mediaUrl?: string; mimeType?: string; sizeBytes?: number}
  ) => {error?: string; created?: FSNode};
  updateTextFileAction: (fileId: string, content: string) => void;
  renameNodeAction: (id: string, newName: string) => {error?: string};
  moveToTrashAction: (id: string) => {error?: string};
  restoreFromTrashAction: (id: string) => void;
  deletePermanentlyAction: (id: string) => void;
  emptyTrashAction: () => void;
  addDownload: (item: Omit<DownloadItem, 'id' | 'downloadedAt'>) => void;
  removeDownload: (id: string) => void;
  addTask: (title: string, dueDate: string, priority: TaskPriority) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  updateSettings: (partial: Partial<OSSettings>) => void;
  resetSettings: () => void;
  lockScreen: () => void;
  unlockScreen: (pinInput: string) => boolean;
  exportBackupJson: () => string;
  importBackupJson: (rawJson: string) => {error?: string};
  executeAIAction: (action: AISystemAction) => string;
  routines: AIRoutine[];
  autopilotEnabled: boolean;
  activityLogs: AIActivityLog[];
  runningRoutineId: string | null;
  toggleAutopilot: () => void;
  toggleRoutine: (id: string) => void;
  addRoutine: (title: string, prompt: string, intervalMinutes: number) => void;
  deleteRoutine: (id: string) => void;
  runRoutineNow: (id: string) => Promise<void>;
  runAssistantCommand: (
    prompt: string,
    source?: AIActivityLog['source'],
    history?: Array<{role: 'user' | 'assistant'; text: string}>
  ) => Promise<{reply: string; executedLogs: string[]}>;
  triggerRestart: () => void;
  triggerShutdown: () => void;
  powerOn: () => void;
  showToast: (text: string, tone?: ToastMessage['tone']) => void;
  clipboardHistory: ClipboardItem[];
  addClipboardItem: (text: string) => void;
  togglePinClipboardItem: (id: string) => void;
  removeClipboardItem: (id: string) => void;
  clearClipboardHistory: () => void;
}

const OSContext = createContext<OSContextValue | null>(null);

export const OSProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [viewport, setViewport] = useState<ViewportSize>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  const [windows, setWindows] = useState<WindowInstance[]>([]);
  const [files, setFiles] = useState<FSNode[]>(() =>
    ensureSystemFolders(safeLoad<FSNode[]>(STORAGE_KEYS.FILES, INITIAL_FILES))
  );
  const [downloads, setDownloads] = useState<DownloadItem[]>(() =>
    safeLoad<DownloadItem[]>(STORAGE_KEYS.DOWNLOADS, INITIAL_DOWNLOADS)
  );
  const [tasks, setTasks] = useState<AgendaTask[]>(() =>
    safeLoad<AgendaTask[]>(STORAGE_KEYS.TASKS, INITIAL_TASKS)
  );
  const [settings, setSettings] = useState<OSSettings>(() => {
    const saved = safeLoad<Partial<OSSettings>>(STORAGE_KEYS.SETTINGS, {});
    const merged: OSSettings = {
      ...DEFAULT_SETTINGS,
      ...saved,
    };
    try {
      const migrated = localStorage.getItem('nexus_os_solar_default_v1');
      if (!migrated) {
        localStorage.setItem('nexus_os_solar_default_v1', '1');
        if (!saved.wallpaperId || saved.wallpaperId === 'obsidian-wave') {
          merged.wallpaperId = 'solar-system';
        }
      }
    } catch {
      // Ignore storage failures
    }
    return merged;
  });
  const [powerState, setPowerState] = useState<PowerState>('running');
  const [isLocked, setIsLocked] = useState<boolean>(() => {
    const saved = safeLoad<Partial<OSSettings>>(STORAGE_KEYS.SETTINGS, {});
    return Boolean(saved.lockPin && saved.lockPin.length === 4);
  });
  const [routines, setRoutines] = useState<AIRoutine[]>(() =>
    safeLoad<AIRoutine[]>(STORAGE_KEYS.ROUTINES, DEFAULT_AI_ROUTINES)
  );
  const [autopilotEnabled, setAutopilotEnabled] = useState<boolean>(() =>
    safeLoad<boolean>(STORAGE_KEYS.AUTOPILOT, true)
  );
  const [activityLogs, setActivityLogs] = useState<AIActivityLog[]>(() =>
    safeLoad<AIActivityLog[]>(STORAGE_KEYS.AI_LOGS, [])
  );
  const [runningRoutineId, setRunningRoutineId] = useState<string | null>(null);
  const [clipboardHistory, setClipboardHistory] = useState<ClipboardItem[]>(() =>
    safeLoad<ClipboardItem[]>(STORAGE_KEYS.CLIPBOARD, [])
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const onResize = () => {
      setViewport({width: window.innerWidth, height: window.innerHeight});
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const persistable = files.map((f) =>
      f.mediaUrl?.startsWith('blob:') ? {...f, mediaUrl: undefined} : f
    );
    safeSave(STORAGE_KEYS.FILES, persistable);
  }, [files]);

  useEffect(() => {
    safeSave(STORAGE_KEYS.DOWNLOADS, downloads);
  }, [downloads]);

  useEffect(() => {
    safeSave(STORAGE_KEYS.TASKS, tasks);
  }, [tasks]);

  useEffect(() => {
    safeSave(STORAGE_KEYS.SETTINGS, settings);
  }, [settings]);

  useEffect(() => {
    safeSave(STORAGE_KEYS.ROUTINES, routines);
  }, [routines]);

  useEffect(() => {
    safeSave(STORAGE_KEYS.AUTOPILOT, autopilotEnabled);
  }, [autopilotEnabled]);

  useEffect(() => {
    safeSave(STORAGE_KEYS.AI_LOGS, activityLogs.slice(0, 30));
  }, [activityLogs]);

  useEffect(() => {
    safeSave(STORAGE_KEYS.CLIPBOARD, clipboardHistory.slice(0, 40));
  }, [clipboardHistory]);

  // Automatically record copy/cut selections made inside NEXUS
  useEffect(() => {
    const onCopyOrCut = () => {
      try {
        const selection = window.getSelection()?.toString() ?? '';
        const active = document.activeElement;
        let text = selection;
        if (
          !text &&
          active &&
          (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement)
        ) {
          const start = active.selectionStart ?? 0;
          const end = active.selectionEnd ?? 0;
          if (end > start) {
            text = active.value.slice(start, end);
          }
        }
        const trimmed = text.trim();
        if (!trimmed) return;
        setClipboardHistory((prev) => {
          const existing = prev.find((c) => c.text === trimmed);
          if (existing) {
            return [{...existing, createdAt: Date.now()}, ...prev.filter((c) => c.id !== existing.id)];
          }
          const next: ClipboardItem = {
            id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            text: trimmed.slice(0, 4000),
            pinned: false,
            createdAt: Date.now(),
          };
          return [next, ...prev].slice(0, 40);
        });
      } catch {
        // Ignore selection errors
      }
    };
    document.addEventListener('copy', onCopyOrCut);
    document.addEventListener('cut', onCopyOrCut);
    return () => {
      document.removeEventListener('copy', onCopyOrCut);
      document.removeEventListener('cut', onCopyOrCut);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const preset = ACCENT_PRESETS[settings.accentPreset] ?? ACCENT_PRESETS['neon-blue'];
    root.style.setProperty('--nexus-accent', preset.hex);
    root.style.setProperty('--nexus-accent-rgb', preset.rgb);
  }, [settings.theme, settings.accentPreset]);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), {id, text, tone}]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const openApp = useCallback(
    (appId: AppId, payload?: WindowPayload) => {
      const def = OS_APPS.find((a) => a.id === appId);
      if (!def) return;
      playSystemSound('open', settings.soundEnabled);
      setWindows((prev) => openAppWindow(prev, def, viewport, payload));
    },
    [viewport, settings.soundEnabled]
  );

  const focusWin = useCallback((windowId: string) => {
    setWindows((prev) => focusWindow(prev, windowId));
  }, []);

  const minimizeWin = useCallback(
    (windowId: string) => {
      playSystemSound('click', settings.soundEnabled);
      setWindows((prev) => minimizeWindow(prev, windowId));
    },
    [settings.soundEnabled]
  );

  const toggleMaximizeWin = useCallback(
    (windowId: string) => {
      playSystemSound('click', settings.soundEnabled);
      setWindows((prev) => toggleMaximizeWindow(prev, windowId));
    },
    [settings.soundEnabled]
  );

  const snapWin = useCallback(
    (windowId: string, side: Exclude<WindowSnapSide, 'none'>) => {
      playSystemSound('click', settings.soundEnabled);
      setWindows((prev) => snapWindow(prev, windowId, side, viewport));
    },
    [viewport, settings.soundEnabled]
  );

  const resizeWin = useCallback(
    (windowId: string, width: number, height: number) => {
      setWindows((prev) => resizeWindow(prev, windowId, width, height, viewport));
    },
    [viewport]
  );

  const closeWin = useCallback(
    (windowId: string) => {
      playSystemSound('close', settings.soundEnabled);
      setWindows((prev) => closeWindow(prev, windowId));
    },
    [settings.soundEnabled]
  );

  const moveWin = useCallback(
    (windowId: string, x: number, y: number) => {
      setWindows((prev) => moveWindow(prev, windowId, x, y, viewport));
    },
    [viewport]
  );

  const createFolderAction = useCallback(
    (parentId: string, name: string) => {
      let outcome: {error?: string; created?: FSNode} = {};
      setFiles((prev) => {
        const res = createFolder(prev, parentId, name);
        outcome = {error: res.error, created: res.created};
        return res.nodes;
      });
      if (!outcome.error) {
        playSystemSound('notify', settings.soundEnabled);
      }
      return outcome;
    },
    [settings.soundEnabled]
  );

  const createFileAction = useCallback(
    (
      parentId: string,
      name: string,
      type: Exclude<FSNodeType, 'folder'>,
      options?: {content?: string; mediaUrl?: string; mimeType?: string; sizeBytes?: number}
    ) => {
      let outcome: {error?: string; created?: FSNode} = {};
      setFiles((prev) => {
        const res = createFile(prev, parentId, name, type, options);
        outcome = {error: res.error, created: res.created};
        return res.nodes;
      });
      if (!outcome.error) {
        playSystemSound('notify', settings.soundEnabled);
      }
      return outcome;
    },
    [settings.soundEnabled]
  );

  const updateTextFileAction = useCallback((fileId: string, content: string) => {
    setFiles((prev) => updateTextFileContent(prev, fileId, content));
  }, []);

  const renameNodeAction = useCallback((id: string, newName: string) => {
    let error: string | undefined;
    setFiles((prev) => {
      const res = renameNode(prev, id, newName);
      error = res.error;
      return res.nodes;
    });
    return {error};
  }, []);

  const moveToTrashAction = useCallback(
    (id: string) => {
      let error: string | undefined;
      setFiles((prev) => {
        const res = moveToTrash(prev, id);
        error = res.error;
        return res.nodes;
      });
      if (!error) {
        playSystemSound('close', settings.soundEnabled);
      }
      return {error};
    },
    [settings.soundEnabled]
  );

  const restoreFromTrashAction = useCallback(
    (id: string) => {
      playSystemSound('notify', settings.soundEnabled);
      setFiles((prev) => restoreFromTrash(prev, id));
    },
    [settings.soundEnabled]
  );

  const deletePermanentlyAction = useCallback(
    (id: string) => {
      playSystemSound('close', settings.soundEnabled);
      setFiles((prev) => deletePermanently(prev, id));
    },
    [settings.soundEnabled]
  );

  const emptyTrashAction = useCallback(() => {
    playSystemSound('close', settings.soundEnabled);
    setFiles((prev) => emptyTrash(prev));
  }, [settings.soundEnabled]);

  const addDownload = useCallback((item: Omit<DownloadItem, 'id' | 'downloadedAt'>) => {
    const entry: DownloadItem = {
      ...item,
      id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      downloadedAt: Date.now(),
    };
    setDownloads((prev) => [entry, ...prev]);
  }, []);

  const removeDownload = useCallback((id: string) => {
    setDownloads((prev) => prev.filter((d) => d.id !== id));
  }, []);

  const addTask = useCallback(
    (title: string, dueDate: string, priority: TaskPriority) => {
      const clean = title.trim();
      if (!clean) return;
      playSystemSound('notify', settings.soundEnabled);
      const task: AgendaTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: clean,
        dueDate: dueDate || new Date().toISOString().slice(0, 10),
        priority,
        completed: false,
        createdAt: Date.now(),
      };
      setTasks((prev) => [task, ...prev]);
    },
    [settings.soundEnabled]
  );

  const toggleTask = useCallback(
    (id: string) => {
      playSystemSound('click', settings.soundEnabled);
      setTasks((prev) =>
        prev.map((t) => (t.id === id ? {...t, completed: !t.completed} : t))
      );
    },
    [settings.soundEnabled]
  );

  const deleteTask = useCallback((id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const updateSettings = useCallback((partial: Partial<OSSettings>) => {
    setSettings((prev) => ({...prev, ...partial}));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_SETTINGS);
  }, []);

  const lockScreen = useCallback(() => {
    playSystemSound('close', settings.soundEnabled);
    setIsLocked(true);
  }, [settings.soundEnabled]);

  const unlockScreen = useCallback(
    (pinInput: string) => {
      if (!settings.lockPin || pinInput === settings.lockPin) {
        playSystemSound('power', settings.soundEnabled);
        setIsLocked(false);
        return true;
      }
      return false;
    },
    [settings.lockPin, settings.soundEnabled]
  );

  const exportBackupJson = useCallback(
    () =>
      serializeBackup({
        settings,
        files,
        downloads,
        tasks,
      }),
    [settings, files, downloads, tasks]
  );

  const importBackupJson = useCallback(
    (rawJson: string) => {
      const parsed = parseBackup(rawJson);
      if (parsed.error || !parsed.payload) {
        return {error: parsed.error ?? 'Backup inválido.'};
      }
      setFiles(ensureSystemFolders(parsed.payload.files));
      setDownloads(parsed.payload.downloads);
      setTasks(parsed.payload.tasks);
      setSettings(parsed.payload.settings);
      playSystemSound('notify', settings.soundEnabled);
      return {};
    },
    [settings.soundEnabled]
  );

  const executeAIAction = useCallback(
    (action: AISystemAction): string => {
      switch (action.type) {
        case 'open_app': {
          const def = OS_APPS.find((a) => a.id === action.appId);
          if (!def) return `Aplicativo "${action.appId}" não encontrado.`;
          openApp(def.id);
          return `Aplicativo ${def.title} aberto.`;
        }
        case 'create_folder': {
          const parentId =
            action.location === 'desktop'
              ? ROOT_FOLDER_IDS.DESKTOP
              : ROOT_FOLDER_IDS.DOCUMENTS;
          const res = createFolderAction(parentId, action.name);
          if (res.error) return res.error;
          return `Pasta "${action.name}" criada em ${
            action.location === 'desktop' ? 'Área de Trabalho' : 'Documentos'
          }.`;
        }
        case 'create_note': {
          const name = action.title.trim().endsWith('.txt')
            ? action.title.trim()
            : `${action.title.trim() || 'Nota_NEXUS'}.txt`;
          const res = createFileAction(ROOT_FOLDER_IDS.DOCUMENTS, name, 'text', {
            content: action.content,
            mimeType: 'text/plain',
          });
          if (res.created) {
            openApp('notepad', {fileId: res.created.id});
            return `Anotação "${res.created.name}" salva e aberta no Bloco de Notas.`;
          }
          return res.error ?? 'Não foi possível criar a anotação.';
        }
        case 'update_appearance': {
          const patch: Partial<OSSettings> = {};
          if (action.theme) patch.theme = action.theme;
          if (action.wallpaperId) patch.wallpaperId = action.wallpaperId;
          if (action.accentPreset) patch.accentPreset = action.accentPreset;
          if (typeof action.brightness === 'number') {
            patch.brightness = Math.max(55, Math.min(115, Math.round(action.brightness)));
          }
          updateSettings(patch);
          return 'Aparência do NEXUS atualizada.';
        }
        case 'add_agenda_task': {
          const due = action.dueDate || new Date().toISOString().slice(0, 10);
          addTask(action.title, due, action.priority ?? 'media');
          return `Tarefa "${action.title}" adicionada à Agenda.`;
        }
        case 'web_search': {
          const targetUrl = buildSearchUrl(action.query, action.url);
          openApp('browser', {url: targetUrl});
          return `Pesquisa aberta no Navegador: "${action.query}".`;
        }
        case 'create_spreadsheet': {
          const safeRows = Array.isArray(action.rows)
            ? action.rows.map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')) : []))
            : [];
          openApp('spreadsheet', {
            sheetData: {
              title: action.title || 'Planilha NEXUS',
              rows: safeRows,
            },
          });
          return `Planilha "${action.title || 'Planilha NEXUS'}" criada no NEXUS Excel.`;
        }
      }
    },
    [openApp, createFolderAction, createFileAction, updateSettings, addTask]
  );

  const runAssistantCommand = useCallback(
    async (
      prompt: string,
      source: AIActivityLog['source'] = 'chat',
      history: Array<{role: 'user' | 'assistant'; text: string}> = []
    ): Promise<{reply: string; executedLogs: string[]}> => {
      const pendingTasksCount = tasks.filter((t) => !t.completed).length;
      const contextPrefix =
        source === 'autopilot'
          ? `[Contexto atual do sistema: ${pendingTasksCount} tarefas pendentes na Agenda, ${files.filter((f) => !f.trashed).length} itens salvos]. `
          : '';

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          message: `${contextPrefix}${prompt}`,
          history,
        }),
      });
      const data = (await res.json()) as {
        reply?: string;
        actions?: AISystemAction[];
        error?: string;
      };
      if (!res.ok || !data.reply) {
        throw new Error(data.error || 'Não foi possível obter resposta do NEXUS AI.');
      }

      const executedLogs: string[] = [];
      if (Array.isArray(data.actions) && data.actions.length > 0) {
        for (const action of data.actions) {
          executedLogs.push(executeAIAction(action));
        }
      }

      const logItem: AIActivityLog = {
        id: `ailog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        source,
        prompt,
        summary: data.reply,
        actions: executedLogs,
        timestamp: Date.now(),
      };
      setActivityLogs((prev) => [logItem, ...prev].slice(0, 30));

      if (executedLogs.length > 0) {
        showToast(executedLogs[0], 'success');
      }

      return {reply: data.reply, executedLogs};
    },
    [tasks, files, executeAIAction, showToast]
  );

  const toggleAutopilot = useCallback(() => {
    setAutopilotEnabled((prev) => {
      const next = !prev;
      showToast(
        next ? 'Assistente 24h (Autopiloto) ativado.' : 'Autopiloto 24h pausado.',
        'info'
      );
      return next;
    });
  }, [showToast]);

  const toggleRoutine = useCallback((id: string) => {
    setRoutines((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              enabled: !r.enabled,
              lastRunAt: !r.enabled && r.lastRunAt === null ? Date.now() : r.lastRunAt,
            }
          : r
      )
    );
  }, []);

  const addRoutine = useCallback(
    (title: string, prompt: string, intervalMinutes: number) => {
      const item: AIRoutine = {
        id: `routine-${Date.now()}`,
        title: title.trim() || 'Rotina NEXUS',
        prompt: prompt.trim(),
        intervalMinutes: Math.max(5, intervalMinutes),
        enabled: true,
        lastRunAt: Date.now(),
      };
      setRoutines((prev) => [item, ...prev]);
      showToast(`Rotina "${item.title}" adicionada ao Autopiloto 24h.`, 'success');
    },
    [showToast]
  );

  const deleteRoutine = useCallback((id: string) => {
    setRoutines((prev) => prev.filter((r) => r.id !== id));
  }, []);

  const runRoutineNow = useCallback(
    async (id: string) => {
      const target = routines.find((r) => r.id === id);
      if (!target || runningRoutineId) return;
      setRunningRoutineId(id);
      try {
        const result = await runAssistantCommand(target.prompt, 'autopilot');
        setRoutines((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  lastRunAt: Date.now(),
                  lastSummary: result.executedLogs[0] ?? result.reply.slice(0, 140),
                }
              : r
          )
        );
        showToast(`Rotina "${target.title}" concluída.`, 'success');
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : `Falha ao executar rotina "${target.title}".`,
          'error'
        );
      } finally {
        setRunningRoutineId(null);
      }
    },
    [routines, runningRoutineId, runAssistantCommand, showToast]
  );

  // Real continuous scheduler while NEXUS is open (checks every 30s)
  useEffect(() => {
    if (!autopilotEnabled) return;
    const timer = window.setInterval(() => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (runningRoutineId) return;
      const now = Date.now();
      const due = routines.find((r) => isRoutineDue(r, now));
      if (due) {
        void runRoutineNow(due.id);
      }
    }, 30000);
    return () => window.clearInterval(timer);
  }, [autopilotEnabled, routines, runningRoutineId, runRoutineNow]);

  const triggerRestart = useCallback(() => {
    playSystemSound('power', settings.soundEnabled);
    setPowerState('restarting');
    window.setTimeout(() => {
      setWindows([]);
      setPowerState('running');
      if (settings.lockPin) setIsLocked(true);
    }, 1500);
  }, [settings.soundEnabled, settings.lockPin]);

  const triggerShutdown = useCallback(() => {
    playSystemSound('close', settings.soundEnabled);
    setWindows([]);
    setPowerState('shutdown');
  }, [settings.soundEnabled]);

  const powerOn = useCallback(() => {
    playSystemSound('power', settings.soundEnabled);
    setPowerState('running');
    if (settings.lockPin) setIsLocked(true);
  }, [settings.soundEnabled, settings.lockPin]);

  const addClipboardItem = useCallback((text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setClipboardHistory((prev) => {
      const existing = prev.find((c) => c.text === trimmed);
      if (existing) {
        return [{...existing, createdAt: Date.now()}, ...prev.filter((c) => c.id !== existing.id)];
      }
      return [
        {
          id: `clip-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          text: trimmed.slice(0, 4000),
          pinned: false,
          createdAt: Date.now(),
        },
        ...prev,
      ].slice(0, 40);
    });
  }, []);

  const togglePinClipboardItem = useCallback((id: string) => {
    setClipboardHistory((prev) =>
      prev.map((item) => (item.id === id ? {...item, pinned: !item.pinned} : item))
    );
  }, []);

  const removeClipboardItem = useCallback((id: string) => {
    setClipboardHistory((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearClipboardHistory = useCallback(() => {
    setClipboardHistory((prev) => prev.filter((item) => item.pinned));
  }, []);

  const focusedWindowId = useMemo(() => getTopFocusedWindowId(windows), [windows]);

  const value: OSContextValue = {
    windows,
    focusedWindowId,
    files,
    downloads,
    tasks,
    settings,
    powerState,
    isLocked,
    viewport,
    toasts,
    openApp,
    focusWin,
    minimizeWin,
    toggleMaximizeWin,
    snapWin,
    resizeWin,
    closeWin,
    moveWin,
    createFolderAction,
    createFileAction,
    updateTextFileAction,
    renameNodeAction,
    moveToTrashAction,
    restoreFromTrashAction,
    deletePermanentlyAction,
    emptyTrashAction,
    addDownload,
    removeDownload,
    addTask,
    toggleTask,
    deleteTask,
    updateSettings,
    resetSettings,
    lockScreen,
    unlockScreen,
    exportBackupJson,
    importBackupJson,
    executeAIAction,
    routines,
    autopilotEnabled,
    activityLogs,
    runningRoutineId,
    toggleAutopilot,
    toggleRoutine,
    addRoutine,
    deleteRoutine,
    runRoutineNow,
    runAssistantCommand,
    triggerRestart,
    triggerShutdown,
    powerOn,
    showToast,
    clipboardHistory,
    addClipboardItem,
    togglePinClipboardItem,
    removeClipboardItem,
    clearClipboardHistory,
  };

  return <OSContext.Provider value={value}>{children}</OSContext.Provider>;
};

export function useOS(): OSContextValue {
  const ctx = useContext(OSContext);
  if (!ctx) throw new Error('useOS must be used within OSProvider');
  return ctx;
}
