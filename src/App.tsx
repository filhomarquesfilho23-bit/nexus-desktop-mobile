import React, {useEffect, useMemo, useRef, useState} from 'react';
import {FileText, FolderClosed} from 'lucide-react';
import {OS_APPS, ROOT_FOLDER_IDS, WALLPAPERS} from './data/apps';
import {OSProvider, useOS} from './context/OSContext';
import {GoogleAuthProviderContext} from './services/googleAuth';
import {FSNode, WindowInstance} from './types/os';
import {getChildren} from './utils/filesystem';
import {AppIcon} from './components/os/AppIcon';
import {DesktopContextMenu} from './components/os/DesktopContextMenu';
import {DesktopWindow} from './components/os/DesktopWindow';
import {GlobalSearchOverlay} from './components/os/GlobalSearchOverlay';
import {LockScreenOverlay} from './components/os/LockScreenOverlay';
import {PowerOverlay} from './components/os/PowerOverlay';
import {SolarSystemBackdrop} from './components/os/SolarSystemBackdrop';
import {StartMenu} from './components/os/StartMenu';
import {Taskbar} from './components/os/Taskbar';
import {AgendaApp} from './components/apps/AgendaApp';
import {BrowserApp} from './components/apps/BrowserApp';
import {CalculatorApp} from './components/apps/CalculatorApp';
import {ClipboardApp} from './components/apps/ClipboardApp';
import {ClockToolsApp} from './components/apps/ClockToolsApp';
import {CyberLabApp} from './components/apps/CyberLabApp';
import {DownloadsApp} from './components/apps/DownloadsApp';
import {FileManagerApp} from './components/apps/FileManagerApp';
import {GalleryApp} from './components/apps/GalleryApp';
import {GoogleSuiteApp} from './components/apps/GoogleSuiteApp';
import {MusicStudioApp} from './components/apps/MusicStudioApp';
import {MyComputerApp} from './components/apps/MyComputerApp';
import {NexusAIApp} from './components/apps/NexusAIApp';
import {NotepadApp} from './components/apps/NotepadApp';
import {PaintApp} from './components/apps/PaintApp';
import {PdfViewerApp} from './components/apps/PdfViewerApp';
import {PresentationsApp} from './components/apps/PresentationsApp';
import {ScreenshotApp} from './components/apps/ScreenshotApp';
import {SettingsApp} from './components/apps/SettingsApp';
import {SpreadsheetApp} from './components/apps/SpreadsheetApp';
import {TaskManagerApp} from './components/apps/TaskManagerApp';
import {TerminalApp} from './components/apps/TerminalApp';
import {TrashApp} from './components/apps/TrashApp';
import {VideoPlayerApp} from './components/apps/VideoPlayerApp';
import {VoiceRecorderApp} from './components/apps/VoiceRecorderApp';
import {WordEditorApp} from './components/apps/WordEditorApp';
import {ZipToolApp} from './components/apps/ZipToolApp';

function renderWindowContent(win: WindowInstance) {
  switch (win.appId) {
    case 'my-computer':
      return <MyComputerApp />;
    case 'file-manager':
      return <FileManagerApp initialFolderId={win.payload?.folderId ?? ROOT_FOLDER_IDS.ROOT} />;
    case 'documents':
      return <FileManagerApp initialFolderId={win.payload?.folderId ?? ROOT_FOLDER_IDS.DOCUMENTS} />;
    case 'browser':
      return <BrowserApp initialUrl={win.payload?.url} />;
    case 'calculator':
      return <CalculatorApp />;
    case 'notepad':
      return <NotepadApp initialFileId={win.payload?.fileId} />;
    case 'gallery':
      return <GalleryApp initialFileId={win.payload?.fileId} />;
    case 'video-player':
      return <VideoPlayerApp initialFileId={win.payload?.fileId} />;
    case 'settings':
      return <SettingsApp />;
    case 'nexus-ai':
      return <NexusAIApp />;
    case 'downloads':
      return <DownloadsApp />;
    case 'trash':
      return <TrashApp />;
    case 'music-studio':
      return <MusicStudioApp />;
    case 'terminal':
      return <TerminalApp />;
    case 'agenda':
      return <AgendaApp />;
    case 'spreadsheet':
      return <SpreadsheetApp initialSheetData={win.payload?.sheetData} />;
    case 'google-suite':
      return <GoogleSuiteApp initialTab={win.payload?.googleTab} />;
    case 'word-editor':
      return <WordEditorApp />;
    case 'presentations':
      return <PresentationsApp />;
    case 'paint':
      return <PaintApp />;
    case 'task-manager':
      return <TaskManagerApp />;
    case 'clock-tools':
      return <ClockToolsApp />;
    case 'voice-recorder':
      return <VoiceRecorderApp />;
    case 'pdf-viewer':
      return <PdfViewerApp />;
    case 'zip-tool':
      return <ZipToolApp />;
    case 'clipboard':
      return <ClipboardApp />;
    case 'screenshot':
      return <ScreenshotApp />;
    case 'cyber-lab':
      return <CyberLabApp />;
  }
}

const NexusDesktopShell: React.FC = () => {
  const {windows, focusedWindowId, files, settings, openApp, lockScreen, toasts} = useOS();
  const [startOpen, setStartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<{x: number; y: number} | null>(null);
  const longPressTimer = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setStartOpen(false);
        setKeyboardOpen(false);
        setSearchOpen((prev) => !prev);
        return;
      }
      if (e.ctrlKey && e.shiftKey && e.key === 'Escape') {
        e.preventDefault();
        openApp('task-manager');
        return;
      }
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const key = e.key.toLowerCase();
      if (key === 'e') {
        e.preventDefault();
        openApp('spreadsheet');
      } else if (key === 'g') {
        e.preventDefault();
        openApp('google-suite');
      } else if (key === 'w') {
        e.preventDefault();
        openApp('word-editor');
      } else if (key === 't') {
        e.preventDefault();
        openApp('terminal');
      } else if (key === 'l') {
        e.preventDefault();
        lockScreen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openApp, lockScreen]);

  const desktopNodes = useMemo(
    () => getChildren(files, ROOT_FOLDER_IDS.DESKTOP),
    [files]
  );

  const activeWallpaper = useMemo(() => {
    if (settings.wallpaperId === 'custom' && settings.customWallpaperUrl) {
      return {imageUrl: settings.customWallpaperUrl, gradientCss: undefined, animated: undefined};
    }
    return WALLPAPERS.find((w) => w.id === settings.wallpaperId) ?? WALLPAPERS[0];
  }, [settings.wallpaperId, settings.customWallpaperUrl]);

  const iconTileConfig = useMemo(() => {
    if (settings.iconSize === 'small') {
      return {iconSize: 'sm' as const, cardWidth: 'w-[82px]', text: 'text-[11px]', box: 'w-8 h-8'};
    }
    if (settings.iconSize === 'large') {
      return {iconSize: 'lg' as const, cardWidth: 'w-[106px]', text: 'text-[13px]', box: 'w-14 h-14'};
    }
    return {iconSize: 'md' as const, cardWidth: 'w-[92px]', text: 'text-xs', box: 'w-11 h-11'};
  }, [settings.iconSize]);

  const handleOpenDesktopNode = (node: FSNode) => {
    setStartOpen(false);
    setContextMenu(null);
    if (node.type === 'folder') {
      openApp('file-manager', {folderId: node.id});
    } else if (node.type === 'text') {
      openApp('notepad', {fileId: node.id});
    } else if (node.type === 'image') {
      openApp('gallery', {fileId: node.id});
    } else if (node.type === 'video') {
      openApp('video-player', {fileId: node.id});
    }
  };

  const handleDesktopContextMenu = (e: React.MouseEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    e.preventDefault();
    setStartOpen(false);
    setContextMenu({x: e.clientX, y: e.clientY});
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const touch = e.touches[0];
    if (!touch) return;
    const cx = touch.clientX;
    const cy = touch.clientY;
    longPressTimer.current = window.setTimeout(() => {
      setStartOpen(false);
      setContextMenu({x: cx, y: cy});
    }, 520);
  };

  const cancelLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  return (
    <div
      className="relative w-full h-dvh overflow-hidden select-none bg-[#05070D]"
      style={{filter: `brightness(${settings.brightness}%)`}}
    >
      {/* Wallpaper Backdrop */}
      <div className="absolute inset-0 z-0" aria-hidden="true">
        {activeWallpaper.animated === 'solar-system' ? (
          <SolarSystemBackdrop />
        ) : activeWallpaper.imageUrl ? (
          <img
            src={activeWallpaper.imageUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full" style={{background: activeWallpaper.gradientCss}} />
        )}
        <div
          className={
            activeWallpaper.animated === 'solar-system'
              ? 'absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/35 pointer-events-none'
              : 'absolute inset-0 bg-gradient-to-b from-black/35 via-black/15 to-black/55 pointer-events-none'
          }
        />
      </div>

      {/* Desktop Icon Workspace */}
      <main
        aria-label="Área de trabalho NEXUS"
        onClick={() => {
          if (startOpen) setStartOpen(false);
          if (contextMenu) setContextMenu(null);
        }}
        onContextMenu={handleDesktopContextMenu}
        onTouchStart={handleTouchStart}
        onTouchEnd={cancelLongPress}
        onTouchMove={cancelLongPress}
        className="relative z-10 w-full h-[calc(100dvh-56px)] overflow-y-auto nexus-scroll p-3 sm:p-5"
      >
        <div className="grid grid-cols-3 sm:flex sm:flex-col sm:flex-wrap sm:content-start sm:max-h-full gap-2 sm:gap-2.5">
          {OS_APPS.filter((a) => a.pinnedOnDesktop).map((app) => (
            <button
              key={app.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setStartOpen(false);
                setContextMenu(null);
                openApp(app.id);
              }}
              aria-label={`Abrir ${app.title}`}
              className={`group flex flex-col items-center justify-start gap-1.5 p-2 rounded-2xl text-center transition-all duration-150 hover:bg-white/10 active:scale-[0.97] nexus-accent-ring ${iconTileConfig.cardWidth} mx-auto sm:mx-0`}
            >
              <div className="shadow-lg shadow-black/40 rounded-xl group-hover:scale-[1.04] transition-transform">
                <AppIcon appId={app.id} size={iconTileConfig.iconSize} />
              </div>
              <span
                className={`${iconTileConfig.text} font-medium leading-tight text-slate-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] line-clamp-2 w-full`}
              >
                {app.shortTitle}
              </span>
            </button>
          ))}

          {/* User-created Desktop Folders & Files */}
          {desktopNodes.map((node) => (
            <button
              key={node.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenDesktopNode(node);
              }}
              aria-label={`Abrir item da área de trabalho ${node.name}`}
              className={`group flex flex-col items-center justify-start gap-1.5 p-2 rounded-2xl text-center transition-all duration-150 hover:bg-white/10 active:scale-[0.97] nexus-accent-ring ${iconTileConfig.cardWidth} mx-auto sm:mx-0`}
            >
              <span
                className={`${iconTileConfig.box} rounded-xl inline-flex items-center justify-center border nexus-accent-border bg-[#0C1829]/90 nexus-accent-text shadow-lg shadow-black/40 group-hover:scale-[1.04] transition-transform`}
                aria-hidden="true"
              >
                {node.type === 'folder' ? <FolderClosed size={21} /> : <FileText size={20} />}
              </span>
              <span
                className={`${iconTileConfig.text} font-medium leading-tight text-slate-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] line-clamp-2 w-full`}
              >
                {node.name}
              </span>
            </button>
          ))}
        </div>
      </main>

      {/* Desktop Context Menu */}
      {contextMenu && (
        <DesktopContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={() => setContextMenu(null)}
        />
      )}

      {/* Open Independent Windows */}
      {windows.map((win) => (
        <DesktopWindow key={win.id} win={win} isFocused={focusedWindowId === win.id}>
          {renderWindowContent(win)}
        </DesktopWindow>
      ))}

      {/* Start Menu */}
      {startOpen && <StartMenu onClose={() => setStartOpen(false)} />}

      {/* Global Search Overlay (Ctrl+K) */}
      {searchOpen && <GlobalSearchOverlay onClose={() => setSearchOpen(false)} />}

      {/* Bottom Taskbar */}
      <Taskbar
        startOpen={startOpen}
        onToggleStart={() => {
          setContextMenu(null);
          setStartOpen((o) => !o);
        }}
        onCloseStart={() => setStartOpen(false)}
        searchOpen={searchOpen}
        onOpenSearch={() => setSearchOpen(true)}
        keyboardOpen={keyboardOpen}
        onToggleKeyboard={() => setKeyboardOpen((k) => !k)}
        onCloseKeyboard={() => setKeyboardOpen(false)}
      />

      {/* Discreet Toast Notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-3 right-3 z-[220] flex flex-col gap-2 max-w-xs pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-medium backdrop-blur-xl border shadow-xl animate-nexus-window ${
                toast.tone === 'error'
                  ? 'bg-red-950/90 border-red-500/40 text-red-100'
                  : toast.tone === 'success'
                  ? 'bg-[#081928]/92 border-sky-400/40 text-sky-100'
                  : 'bg-[#0B1220]/92 border-slate-700/80 text-slate-100'
              }`}
            >
              {toast.text}
            </div>
          ))}
        </div>
      )}

      {/* Lock Screen Overlay */}
      <LockScreenOverlay />

      {/* Restart / Shutdown Power Overlay */}
      <PowerOverlay />
    </div>
  );
};

export default function App() {
  return (
    <GoogleAuthProviderContext>
      <OSProvider>
        <NexusDesktopShell />
      </OSProvider>
    </GoogleAuthProviderContext>
  );
}
