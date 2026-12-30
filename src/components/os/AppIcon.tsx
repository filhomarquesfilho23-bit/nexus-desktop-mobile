import React from 'react';
import {
  Activity,
  Bot,
  Calculator,
  CalendarCheck2,
  Camera,
  ClipboardList,
  Clock,
  Download,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Film,
  FolderClosed,
  FolderOpen,
  Globe,
  Image,
  LayoutGrid,
  Mic,
  Monitor,
  Music2,
  Palette,
  Presentation,
  Settings,
  ShieldCheck,
  Terminal,
  Trash2,
  Type,
} from 'lucide-react';
import {AppId} from '../../types/os';

interface AppIconProps {
  appId: AppId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  xs: {box: 'w-6 h-6 rounded-md', icon: 14},
  sm: {box: 'w-8 h-8 rounded-lg', icon: 17},
  md: {box: 'w-11 h-11 rounded-xl', icon: 22},
  lg: {box: 'w-14 h-14 rounded-2xl', icon: 28},
};

export const AppIcon: React.FC<AppIconProps> = ({appId, size = 'md'}) => {
  const {box, icon} = SIZE_MAP[size];

  const renderGlyph = () => {
    switch (appId) {
      case 'my-computer':
        return <Monitor size={icon} strokeWidth={1.8} />;
      case 'file-manager':
        return <FolderOpen size={icon} strokeWidth={1.8} />;
      case 'documents':
        return <FolderClosed size={icon} strokeWidth={1.8} />;
      case 'browser':
        return <Globe size={icon} strokeWidth={1.8} />;
      case 'calculator':
        return <Calculator size={icon} strokeWidth={1.8} />;
      case 'notepad':
        return <FileText size={icon} strokeWidth={1.8} />;
      case 'gallery':
        return <Image size={icon} strokeWidth={1.8} />;
      case 'video-player':
        return <Film size={icon} strokeWidth={1.8} />;
      case 'settings':
        return <Settings size={icon} strokeWidth={1.8} />;
      case 'nexus-ai':
        return <Bot size={icon} strokeWidth={1.8} />;
      case 'downloads':
        return <Download size={icon} strokeWidth={1.8} />;
      case 'trash':
        return <Trash2 size={icon} strokeWidth={1.8} />;
      case 'music-studio':
        return <Music2 size={icon} strokeWidth={1.8} />;
      case 'terminal':
        return <Terminal size={icon} strokeWidth={1.8} />;
      case 'agenda':
        return <CalendarCheck2 size={icon} strokeWidth={1.8} />;
      case 'spreadsheet':
        return <FileSpreadsheet size={icon} strokeWidth={1.8} />;
      case 'google-suite':
        return <LayoutGrid size={icon} strokeWidth={1.8} />;
      case 'word-editor':
        return <Type size={icon} strokeWidth={1.8} />;
      case 'presentations':
        return <Presentation size={icon} strokeWidth={1.8} />;
      case 'paint':
        return <Palette size={icon} strokeWidth={1.8} />;
      case 'task-manager':
        return <Activity size={icon} strokeWidth={1.8} />;
      case 'clock-tools':
        return <Clock size={icon} strokeWidth={1.8} />;
      case 'voice-recorder':
        return <Mic size={icon} strokeWidth={1.8} />;
      case 'pdf-viewer':
        return <FileText size={icon} strokeWidth={1.8} />;
      case 'zip-tool':
        return <FileArchive size={icon} strokeWidth={1.8} />;
      case 'clipboard':
        return <ClipboardList size={icon} strokeWidth={1.8} />;
      case 'screenshot':
        return <Camera size={icon} strokeWidth={1.8} />;
      case 'cyber-lab':
        return <ShieldCheck size={icon} strokeWidth={1.8} />;
    }
  };

  const tintClasses: Record<AppId, string> = {
    'my-computer': 'bg-sky-500/15 text-sky-400 border-sky-400/25 dark:bg-[#0D1A2D] dark:text-sky-400',
    'file-manager': 'bg-cyan-500/15 text-cyan-400 border-cyan-400/25 dark:bg-[#0B1B26] dark:text-cyan-400',
    documents: 'bg-blue-500/15 text-blue-400 border-blue-400/25 dark:bg-[#0E182E] dark:text-blue-400',
    browser: 'bg-sky-500/15 text-sky-400 border-sky-400/25 dark:bg-[#0A1929] dark:text-sky-300',
    calculator: 'bg-slate-500/15 text-sky-300 border-sky-400/20 dark:bg-[#111827] dark:text-sky-300',
    notepad: 'bg-indigo-500/15 text-indigo-400 border-indigo-400/25 dark:bg-[#13172B] dark:text-indigo-300',
    gallery: 'bg-teal-500/15 text-teal-400 border-teal-400/25 dark:bg-[#0B1D22] dark:text-teal-300',
    'video-player': 'bg-blue-500/15 text-blue-400 border-blue-400/25 dark:bg-[#0E162B] dark:text-blue-300',
    settings: 'bg-slate-500/15 text-slate-300 border-slate-400/25 dark:bg-[#121926] dark:text-slate-200',
    'nexus-ai': 'bg-sky-500/20 text-sky-300 border-sky-400/40 dark:bg-[#091D34] dark:text-sky-300',
    downloads: 'bg-emerald-500/15 text-emerald-400 border-emerald-400/25 dark:bg-[#0A1E1C] dark:text-emerald-300',
    trash: 'bg-slate-500/15 text-slate-400 border-slate-500/25 dark:bg-[#131720] dark:text-slate-300',
    'music-studio': 'bg-violet-500/15 text-violet-400 border-violet-400/30 dark:bg-[#17122B] dark:text-violet-300',
    terminal: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30 dark:bg-[#0A1B18] dark:text-emerald-300',
    agenda: 'bg-sky-500/15 text-sky-300 border-sky-400/30 dark:bg-[#0D1A2B] dark:text-sky-300',
    spreadsheet: 'bg-emerald-500/20 text-emerald-400 border-emerald-400/35 dark:bg-[#081F1A] dark:text-emerald-300',
    'google-suite': 'bg-sky-500/20 text-sky-400 border-sky-400/40 dark:bg-[#091B30] dark:text-sky-300',
    'word-editor': 'bg-blue-500/20 text-blue-400 border-blue-400/35 dark:bg-[#0C1933] dark:text-blue-300',
    presentations: 'bg-amber-500/20 text-amber-400 border-amber-400/35 dark:bg-[#221A0A] dark:text-amber-300',
    paint: 'bg-purple-500/20 text-purple-400 border-purple-400/35 dark:bg-[#1C122B] dark:text-purple-300',
    'task-manager': 'bg-cyan-500/20 text-cyan-400 border-cyan-400/35 dark:bg-[#091E26] dark:text-cyan-300',
    'clock-tools': 'bg-sky-500/15 text-sky-300 border-sky-400/25 dark:bg-[#0D192B] dark:text-sky-300',
    'voice-recorder': 'bg-red-500/15 text-red-400 border-red-400/30 dark:bg-[#241016] dark:text-red-300',
    'pdf-viewer': 'bg-rose-500/15 text-rose-400 border-rose-400/30 dark:bg-[#261018] dark:text-rose-300',
    'zip-tool': 'bg-amber-500/15 text-amber-400 border-amber-400/30 dark:bg-[#241B0B] dark:text-amber-300',
    clipboard: 'bg-sky-500/15 text-sky-400 border-sky-400/30 dark:bg-[#0B1C2B] dark:text-sky-300',
    screenshot: 'bg-cyan-500/15 text-cyan-400 border-cyan-400/30 dark:bg-[#081F26] dark:text-cyan-300',
    'cyber-lab': 'bg-emerald-500/15 text-emerald-400 border-emerald-400/35 dark:bg-[#081F1C] dark:text-emerald-300',
  };

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 border transition-colors ${box} ${tintClasses[appId]}`}
      aria-hidden="true"
    >
      {renderGlyph()}
    </span>
  );
};
