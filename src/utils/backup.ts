import {AgendaTask, DownloadItem, FSNode, OSSettings} from '../types/os';
import {DEFAULT_SETTINGS} from '../data/apps';

export interface NexusBackupPayload {
  format: 'nexus-desktop-mobile-backup';
  version: 1;
  exportedAt: number;
  settings: OSSettings;
  files: FSNode[];
  downloads: DownloadItem[];
  tasks: AgendaTask[];
}

export function serializeBackup(data: {
  settings: OSSettings;
  files: FSNode[];
  downloads: DownloadItem[];
  tasks: AgendaTask[];
}): string {
  const cleanFiles = data.files.map((f) =>
    f.mediaUrl?.startsWith('blob:') ? {...f, mediaUrl: undefined} : f
  );
  const payload: NexusBackupPayload = {
    format: 'nexus-desktop-mobile-backup',
    version: 1,
    exportedAt: Date.now(),
    settings: data.settings,
    files: cleanFiles,
    downloads: data.downloads,
    tasks: data.tasks,
  };
  return JSON.stringify(payload, null, 2);
}

export function parseBackup(
  rawJson: string
): {payload?: NexusBackupPayload; error?: string} {
  try {
    const parsed = JSON.parse(rawJson) as Partial<NexusBackupPayload>;
    if (!parsed || typeof parsed !== 'object') {
      return {error: 'Arquivo JSON inválido.'};
    }
    if (parsed.format !== 'nexus-desktop-mobile-backup' || parsed.version !== 1) {
      return {error: 'Este arquivo não é um backup compatível do NEXUS DESKTOP MOBILE.'};
    }
    if (!Array.isArray(parsed.files)) {
      return {error: 'Backup incompleto: lista de arquivos ausente.'};
    }
    const settings: OSSettings = {
      ...DEFAULT_SETTINGS,
      ...(parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {}),
    };
    const downloads: DownloadItem[] = Array.isArray(parsed.downloads) ? parsed.downloads : [];
    const tasks: AgendaTask[] = Array.isArray(parsed.tasks) ? parsed.tasks : [];

    return {
      payload: {
        format: 'nexus-desktop-mobile-backup',
        version: 1,
        exportedAt: typeof parsed.exportedAt === 'number' ? parsed.exportedAt : Date.now(),
        settings,
        files: parsed.files,
        downloads,
        tasks,
      },
    };
  } catch {
    return {error: 'Não foi possível ler o arquivo de backup. Verifique se o JSON está íntegro.'};
  }
}
