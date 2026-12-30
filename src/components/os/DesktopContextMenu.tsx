import React, {useEffect, useRef, useState} from 'react';
import {FilePlus2, FolderPlus, Image as ImageIcon, Lock, Settings, Terminal} from 'lucide-react';
import {ROOT_FOLDER_IDS, WALLPAPERS} from '../../data/apps';
import {useOS} from '../../context/OSContext';

interface DesktopContextMenuProps {
  x: number;
  y: number;
  onClose: () => void;
}

export const DesktopContextMenu: React.FC<DesktopContextMenuProps> = ({x, y, onClose}) => {
  const {
    settings,
    updateSettings,
    createFolderAction,
    openApp,
    lockScreen,
    showToast,
    viewport,
  } = useOS();
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [folderName, setFolderName] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  const menuWidth = 236;
  const menuHeight = 280;
  const clampedX = Math.max(10, Math.min(viewport.width - menuWidth - 10, x));
  const clampedY = Math.max(10, Math.min(viewport.height - menuHeight - 66, y));

  const cycleWallpaper = () => {
    const idx = WALLPAPERS.findIndex((w) => w.id === settings.wallpaperId);
    const next = WALLPAPERS[(idx + 1) % WALLPAPERS.length];
    updateSettings({wallpaperId: next.id});
    showToast(`Papel de parede: ${next.name}.`, 'info');
    onClose();
  };

  const handleCreateDesktopFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const res = createFolderAction(ROOT_FOLDER_IDS.DESKTOP, folderName);
    if (res.error) {
      showToast(res.error, 'error');
      return;
    }
    showToast(`Pasta "${folderName.trim()}" criada na Área de Trabalho.`, 'success');
    onClose();
  };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Menu da área de trabalho"
      data-testid="desktop-context-menu"
      style={{left: clampedX, top: clampedY, width: menuWidth}}
      onClick={(e) => e.stopPropagation()}
      className="fixed z-[140] rounded-2xl bg-white dark:bg-[#0B1221] border border-slate-200 dark:border-slate-800 shadow-2xl p-1.5 text-slate-900 dark:text-slate-100 animate-nexus-window"
    >
      {creatingFolder ? (
        <form onSubmit={handleCreateDesktopFolder} className="p-2 space-y-2">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300 block">
            Nome da nova pasta
          </label>
          <input
            type="text"
            value={folderName}
            onChange={(e) => setFolderName(e.target.value)}
            placeholder="Ex: Projetos"
            autoFocus
            className="w-full h-9 px-2.5 rounded-lg text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-300 dark:border-slate-700 focus:outline-none focus:border-sky-400"
          />
          <div className="flex items-center gap-1.5">
            <button
              type="submit"
              className="flex-1 h-8 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950"
            >
              Criar
            </button>
            <button
              type="button"
              onClick={() => setCreatingFolder(false)}
              className="px-2.5 h-8 rounded-lg text-xs text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
            >
              Voltar
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-0.5">
          <button
            type="button"
            role="menuitem"
            onClick={() => setCreatingFolder(true)}
            className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/[0.07] flex items-center gap-2.5"
          >
            <FolderPlus size={15} className="nexus-accent-text" />
            Nova Pasta na Área de Trabalho
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              openApp('notepad');
              onClose();
            }}
            className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/[0.07] flex items-center gap-2.5"
          >
            <FilePlus2 size={15} className="nexus-accent-text" />
            Nova Anotação
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              openApp('terminal');
              onClose();
            }}
            className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/[0.07] flex items-center gap-2.5"
          >
            <Terminal size={15} className="nexus-accent-text" />
            Abrir Terminal NEXUS
          </button>
          <div className="my-1 border-t border-slate-200 dark:border-slate-800" />
          <button
            type="button"
            role="menuitem"
            onClick={cycleWallpaper}
            className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/[0.07] flex items-center gap-2.5"
          >
            <ImageIcon size={15} className="nexus-accent-text" />
            Próximo Papel de Parede
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              openApp('settings');
              onClose();
            }}
            className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/[0.07] flex items-center gap-2.5"
          >
            <Settings size={15} className="nexus-accent-text" />
            Personalizar Sistema
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              lockScreen();
              onClose();
            }}
            className="w-full px-3 py-2.5 rounded-xl text-left text-xs font-medium hover:bg-slate-100 dark:hover:bg-white/[0.07] flex items-center gap-2.5"
          >
            <Lock size={15} className="nexus-accent-text" />
            Bloquear Tela
          </button>
        </div>
      )}
    </div>
  );
};
