import React from 'react';
import {
  Lock,
  Moon,
  Power,
  RotateCcw,
  Settings,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {ACCENT_PRESETS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {AccentPresetId} from '../../types/os';
import {PWAInstallButton} from './PWAInstallButton';

interface ControlCenterProps {
  onClose: () => void;
}

export const ControlCenter: React.FC<ControlCenterProps> = ({onClose}) => {
  const {
    settings,
    updateSettings,
    openApp,
    lockScreen,
    triggerRestart,
    triggerShutdown,
  } = useOS();

  return (
    <div
      role="dialog"
      aria-label="Central de Controle"
      data-testid="control-center"
      className="fixed bottom-16 right-3 z-[125] w-[312px] max-w-[calc(100vw-24px)] rounded-2xl bg-white dark:bg-[#0A101E] border border-slate-200 dark:border-slate-800 shadow-2xl p-4 text-slate-900 dark:text-slate-100 space-y-4 animate-nexus-window"
    >
      <div className="flex items-center justify-between">
        <span className="text-sm font-display font-semibold">Central de Controle</span>
        <button
          type="button"
          onClick={() => {
            onClose();
            openApp('settings');
          }}
          aria-label="Abrir todas as Configurações"
          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
        >
          <Settings size={15} />
        </button>
      </div>

      {/* Quick Toggles */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() =>
            updateSettings({theme: settings.theme === 'dark' ? 'light' : 'dark'})
          }
          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
            settings.theme === 'dark'
              ? 'nexus-accent-border-strong nexus-accent-soft nexus-accent-text'
              : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-white/5'
          }`}
        >
          {settings.theme === 'dark' ? <Moon size={15} /> : <Sun size={15} />}
          <span>{settings.theme === 'dark' ? 'Escuro OLED' : 'Claro Mineral'}</span>
        </button>

        <button
          type="button"
          onClick={() => updateSettings({soundEnabled: !settings.soundEnabled})}
          className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
            settings.soundEnabled
              ? 'nexus-accent-border-strong nexus-accent-soft nexus-accent-text'
              : 'border-slate-200 dark:border-slate-800 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5'
          }`}
        >
          {settings.soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
          <span>{settings.soundEnabled ? 'Som Ativo' : 'Silenciado'}</span>
        </button>
      </div>

      {/* Brightness Slider */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="cc-brightness" className="text-slate-600 dark:text-slate-300 font-medium">
            Brilho da tela
          </label>
          <span className="font-mono tabular-nums font-semibold nexus-accent-text">
            {settings.brightness}%
          </span>
        </div>
        <input
          id="cc-brightness"
          type="range"
          min={55}
          max={115}
          value={settings.brightness}
          onChange={(e) => updateSettings({brightness: Number(e.target.value)})}
          className="w-full cursor-pointer"
        />
      </div>

      {/* Quick Accent Swatches */}
      <div className="flex items-center justify-between gap-2 pt-1">
        <span className="text-xs text-slate-500 dark:text-slate-400">Cor</span>
        <div className="flex items-center gap-2">
          {(Object.keys(ACCENT_PRESETS) as AccentPresetId[]).map((id) => {
            const preset = ACCENT_PRESETS[id];
            const active = settings.accentPreset === id;
            return (
              <button
                key={id}
                type="button"
                aria-label={`Cor ${preset.label}`}
                onClick={() => updateSettings({accentPreset: id})}
                className={`w-6 h-6 rounded-full transition-transform ${
                  active ? 'scale-110 ring-2 ring-offset-2 ring-offset-[#0A101E] ring-white' : 'opacity-75 hover:opacity-100'
                }`}
                style={{backgroundColor: preset.hex}}
              />
            );
          })}
        </div>
      </div>

      {/* Lock + Power Row */}
      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={() => {
            onClose();
            lockScreen();
          }}
          className="flex-1 h-9 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1.5"
        >
          <Lock size={13} />
          Bloquear
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            triggerRestart();
          }}
          className="flex-1 h-9 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 inline-flex items-center justify-center gap-1.5"
        >
          <RotateCcw size={13} />
          Reiniciar
        </button>
        <button
          type="button"
          onClick={() => {
            onClose();
            triggerShutdown();
          }}
          aria-label="Desligar ambiente"
          className="w-9 h-9 rounded-xl text-xs font-medium bg-red-500/15 text-red-500 hover:bg-red-500/25 inline-flex items-center justify-center shrink-0"
        >
          <Power size={14} />
        </button>
      </div>

      <PWAInstallButton />
    </div>
  );
};
