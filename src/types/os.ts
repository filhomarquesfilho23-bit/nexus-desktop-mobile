export type AppId =
  | 'my-computer'
  | 'file-manager'
  | 'documents'
  | 'browser'
  | 'calculator'
  | 'notepad'
  | 'gallery'
  | 'video-player'
  | 'settings'
  | 'nexus-ai'
  | 'downloads'
  | 'trash'
  | 'music-studio'
  | 'terminal'
  | 'agenda'
  | 'spreadsheet'
  | 'google-suite'
  | 'word-editor'
  | 'presentations'
  | 'paint'
  | 'task-manager'
  | 'clock-tools'
  | 'voice-recorder'
  | 'pdf-viewer'
  | 'zip-tool'
  | 'clipboard'
  | 'screenshot'
  | 'cyber-lab';

export type AppCategory =
  | 'Sistema'
  | 'Escritório'
  | 'Google'
  | 'Produtividade'
  | 'Mídia'
  | 'Inteligência Artificial'
  | 'Internet';

export interface AppDefinition {
  id: AppId;
  title: string;
  shortTitle: string;
  description: string;
  category: AppCategory;
  defaultWidth: number;
  defaultHeight: number;
  accentHex: string;
  pinnedOnDesktop: boolean;
}

export interface WindowPayload {
  fileId?: string;
  folderId?: string;
  url?: string;
  initialPrompt?: string;
  googleTab?: string;
  sheetData?: {
    title: string;
    rows: string[][];
    googleSpreadsheetId?: string;
    googleSheetTitle?: string;
  };
}

export type WindowSnapSide = 'none' | 'left' | 'right';

export interface WindowInstance {
  id: string;
  appId: AppId;
  title: string;
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
  minimized: boolean;
  maximized: boolean;
  snap?: WindowSnapSide;
  payload?: WindowPayload;
}

export type FSNodeType = 'folder' | 'text' | 'image' | 'video' | 'audio';

export interface FSNode {
  id: string;
  parentId: string | null;
  name: string;
  type: FSNodeType;
  content?: string;
  mediaUrl?: string;
  mimeType?: string;
  sizeBytes: number;
  createdAt: number;
  updatedAt: number;
  trashed: boolean;
  trashedAt?: number;
  protected?: boolean;
}

export interface DownloadItem {
  id: string;
  filename: string;
  source: string;
  mimeType: string;
  sizeBytes: number;
  downloadedAt: number;
  status: 'completed' | 'failed';
  url?: string;
  fileId?: string;
}

export type TaskPriority = 'baixa' | 'media' | 'alta';

export interface AgendaTask {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  priority: TaskPriority;
  completed: boolean;
  createdAt: number;
}

export type AccentPresetId = 'neon-blue' | 'polar-cyan' | 'electric-indigo' | 'emerald-pulse';
export type IconSizeOption = 'small' | 'medium' | 'large';
export type ThemeMode = 'dark' | 'light';

export interface OSSettings {
  wallpaperId: string;
  customWallpaperUrl?: string;
  brightness: number; // 55..115
  accentPreset: AccentPresetId;
  iconSize: IconSizeOption;
  soundEnabled: boolean;
  theme: ThemeMode;
  lockPin: string | null;
}

export type PowerState = 'running' | 'restarting' | 'shutdown';

export interface WallpaperOption {
  id: string;
  name: string;
  subtitle: string;
  imageUrl?: string;
  gradientCss?: string;
  animated?: 'solar-system';
}

export type AISystemAction =
  | {type: 'open_app'; appId: AppId}
  | {type: 'create_folder'; name: string; location?: 'documents' | 'desktop'}
  | {type: 'create_note'; title: string; content: string}
  | {
      type: 'update_appearance';
      theme?: ThemeMode;
      wallpaperId?: string;
      accentPreset?: AccentPresetId;
      brightness?: number;
    }
  | {type: 'add_agenda_task'; title: string; dueDate?: string; priority?: TaskPriority}
  | {type: 'web_search'; query: string; url?: string}
  | {type: 'create_spreadsheet'; title: string; rows: string[][]};

export interface AIRoutine {
  id: string;
  title: string;
  prompt: string;
  intervalMinutes: number;
  enabled: boolean;
  lastRunAt: number | null;
  lastSummary?: string;
}

export interface AIActivityLog {
  id: string;
  source: 'voice' | 'autopilot' | 'chat';
  prompt: string;
  summary: string;
  actions: string[];
  timestamp: number;
}

export interface ClipboardItem {
  id: string;
  text: string;
  pinned: boolean;
  createdAt: number;
}
