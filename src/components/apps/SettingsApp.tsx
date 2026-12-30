import React, {useRef, useState} from 'react';
import {
  Check,
  Download,
  Lock,
  Monitor,
  Moon,
  Palette,
  Power,
  RotateCcw,
  Shield,
  Sun,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {ACCENT_PRESETS, WALLPAPERS} from '../../data/apps';
import {useOS} from '../../context/OSContext';
import {AccentPresetId, IconSizeOption} from '../../types/os';
import {playSystemSound} from '../../utils/sound';
import {PWAInstallButton} from '../os/PWAInstallButton';

export const SettingsApp: React.FC = () => {
  const {
    settings,
    updateSettings,
    resetSettings,
    lockScreen,
    exportBackupJson,
    importBackupJson,
    addDownload,
    triggerRestart,
    triggerShutdown,
    showToast,
  } = useOS();

  const customWallRef = useRef<HTMLInputElement | null>(null);
  const backupInputRef = useRef<HTMLInputElement | null>(null);
  const [pinDraft, setPinDraft] = useState('');
  const [pinFeedback, setPinFeedback] = useState<string | null>(null);

  const handleCustomWallpaper = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateSettings({
        wallpaperId: 'custom',
        customWallpaperUrl: String(reader.result),
      });
      showToast('Papel de parede personalizado aplicado.', 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSavePin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = pinDraft.replace(/\D/g, '');
    if (cleaned.length !== 4) {
      setPinFeedback('Informe exatamente 4 números para definir o PIN.');
      return;
    }
    updateSettings({lockPin: cleaned});
    setPinDraft('');
    setPinFeedback(null);
    showToast('PIN de bloqueio de 4 dígitos ativado.', 'success');
  };

  const handleExportBackup = () => {
    const json = exportBackupJson();
    const filename = `nexus-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);

    addDownload({
      filename,
      source: 'Backup do Sistema NEXUS',
      mimeType: 'application/json',
      sizeBytes: blob.size,
      status: 'completed',
    });
    showToast(`Backup "${filename}" exportado com sucesso.`, 'success');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importBackupJson(text);
    e.target.value = '';
    if (res.error) {
      showToast(res.error, 'error');
    } else {
      showToast('Backup restaurado com sucesso.', 'success');
    }
  };

  return (
    <div className="flex-1 overflow-y-auto nexus-scroll p-4 sm:p-6 space-y-6">
      {/* Theme & Brightness */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] p-4 sm:p-5 space-y-5">
        <div>
          <h3 className="text-base font-display font-semibold">Aparência e Tema</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Personalize o tema, cores de destaque e brilho visual do ambiente.
          </p>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 block">
            Tema da interface
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => updateSettings({theme: 'dark'})}
              className={`flex items-center justify-center gap-2 h-11 rounded-xl border text-xs font-semibold transition-all ${
                settings.theme === 'dark'
                  ? 'nexus-accent-border-strong nexus-accent-soft nexus-accent-text'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              <Moon size={15} />
              Escuro OLED
            </button>
            <button
              type="button"
              onClick={() => updateSettings({theme: 'light'})}
              className={`flex items-center justify-center gap-2 h-11 rounded-xl border text-xs font-semibold transition-all ${
                settings.theme === 'light'
                  ? 'nexus-accent-border-strong nexus-accent-soft nexus-accent-text'
                  : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              <Sun size={15} />
              Claro Mineral
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Palette size={14} className="nexus-accent-text" />
            Cor de destaque
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(Object.keys(ACCENT_PRESETS) as AccentPresetId[]).map((presetKey) => {
              const preset = ACCENT_PRESETS[presetKey];
              const active = settings.accentPreset === presetKey;
              return (
                <button
                  key={presetKey}
                  type="button"
                  onClick={() => updateSettings({accentPreset: presetKey})}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-xs font-medium transition-all ${
                    active
                      ? 'nexus-accent-border-strong nexus-accent-soft'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}
                >
                  <span
                    className="w-4 h-4 rounded-full shrink-0 flex items-center justify-center"
                    style={{backgroundColor: preset.hex}}
                  >
                    {active && <Check size={11} className="text-slate-950" strokeWidth={3} />}
                  </span>
                  <span className="truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="brightness-slider" className="font-medium text-slate-600 dark:text-slate-300">
              Brilho visual da interface
            </label>
            <span className="font-mono tabular-nums font-semibold nexus-accent-text">
              {settings.brightness}%
            </span>
          </div>
          <input
            id="brightness-slider"
            type="range"
            min={55}
            max={115}
            value={settings.brightness}
            onChange={(e) => updateSettings({brightness: Number(e.target.value)})}
            className="w-full cursor-pointer"
          />
        </div>
      </section>

      {/* Wallpapers */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-display font-semibold">Papel de Parede</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Escolha um fundo oficial do NEXUS ou carregue uma imagem do aparelho.
            </p>
          </div>
          <button
            type="button"
            onClick={() => customWallRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Upload size={14} className="nexus-accent-text" />
            Imagem Local
          </button>
          <input
            ref={customWallRef}
            type="file"
            accept="image/*"
            onChange={handleCustomWallpaper}
            className="hidden"
            aria-label="Selecionar papel de parede personalizado"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {WALLPAPERS.map((wp) => {
            const active = settings.wallpaperId === wp.id;
            return (
              <button
                key={wp.id}
                type="button"
                onClick={() => updateSettings({wallpaperId: wp.id})}
                className={`group rounded-xl overflow-hidden border-2 text-left transition-all ${
                  active
                    ? 'nexus-accent-border-strong shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400'
                }`}
              >
                <div className="aspect-video w-full relative bg-[#03060f] overflow-hidden">
                  {wp.animated === 'solar-system' ? (
                    <svg
                      viewBox="0 0 160 90"
                      className="w-full h-full block"
                      aria-hidden="true"
                    >
                      <defs>
                        <radialGradient id="ss-bg" cx="55%" cy="50%" r="65%">
                          <stop offset="0%" stopColor="#071022" />
                          <stop offset="100%" stopColor="#010205" />
                        </radialGradient>
                        <radialGradient id="ss-sun" cx="50%" cy="50%" r="50%">
                          <stop offset="0%" stopColor="#fffdf0" />
                          <stop offset="40%" stopColor="#ffaa32" />
                          <stop offset="100%" stopColor="rgba(255,120,20,0)" />
                        </radialGradient>
                      </defs>
                      <rect width="160" height="90" fill="url(#ss-bg)" />
                      <circle cx="20" cy="18" r="0.9" fill="#e0f2fe" opacity="0.8" />
                      <circle cx="138" cy="14" r="0.8" fill="#ffffff" opacity="0.7" />
                      <circle cx="34" cy="74" r="0.7" fill="#bae6fd" opacity="0.65" />
                      <circle cx="145" cy="70" r="1" fill="#fef3c7" opacity="0.75" />
                      <ellipse cx="82" cy="45" rx="22" ry="11" fill="none" stroke="rgba(148,163,184,0.28)" strokeWidth="0.7" />
                      <ellipse cx="82" cy="45" rx="35" ry="18" fill="none" stroke="rgba(56,189,248,0.34)" strokeWidth="0.8" />
                      <ellipse cx="82" cy="45" rx="52" ry="26" fill="none" stroke="rgba(148,163,184,0.24)" strokeWidth="0.7" />
                      <ellipse cx="82" cy="45" rx="68" ry="34" fill="none" stroke="rgba(148,163,184,0.2)" strokeWidth="0.7" />
                      <circle cx="82" cy="45" r="20" fill="url(#ss-sun)" opacity="0.65" />
                      <circle cx="82" cy="45" r="7.5" fill="#ffd970" />
                      <circle cx="103" cy="42" r="2" fill="#94a3b8" />
                      <circle cx="52" cy="54" r="3.1" fill="#38bdf8" />
                      <circle cx="127" cy="31" r="4.6" fill="#d49662" />
                      <ellipse cx="32" cy="28" rx="7.5" ry="2" fill="none" stroke="#e8d098" strokeWidth="1" transform="rotate(-18 32 28)" />
                      <circle cx="32" cy="28" r="3.8" fill="#e6cf99" />
                    </svg>
                  ) : wp.imageUrl ? (
                    <img
                      src={wp.imageUrl}
                      alt={wp.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full" style={{background: wp.gradientCss}} />
                  )}
                </div>
                <div className="p-2 bg-white dark:bg-[#090F1B]">
                  <div className="text-xs font-semibold truncate">{wp.name}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {wp.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Security (PIN Lock) & Backup */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] p-4 sm:p-5 space-y-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Shield size={17} className="nexus-accent-text" />
            <div>
              <h3 className="text-base font-display font-semibold">Segurança e Backup</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Proteja o acesso com PIN de 4 dígitos e exporte ou restaure seus dados.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={lockScreen}
            className="inline-flex items-center gap-1.5 px-3 h-9 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
          >
            <Lock size={13} className="nexus-accent-text" />
            Bloquear Agora
          </button>
        </div>

        {/* PIN Config */}
        <form onSubmit={handleSavePin} className="flex flex-wrap items-center gap-2">
          <label className="flex-1 min-w-[160px]">
            <span className="sr-only">PIN de 4 dígitos</span>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={pinDraft}
              onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder={
                settings.lockPin
                  ? 'PIN ativo (digite novo PIN de 4 dígitos)'
                  : 'Definir PIN de 4 dígitos (opcional)'
              }
              className="w-full h-10 px-3.5 rounded-xl text-xs font-mono bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
            />
          </label>
          <button
            type="submit"
            className="px-4 h-10 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 whitespace-nowrap"
          >
            {settings.lockPin ? 'Atualizar PIN' : 'Ativar PIN'}
          </button>
          {settings.lockPin && (
            <button
              type="button"
              onClick={() => {
                updateSettings({lockPin: null});
                showToast('Bloqueio por PIN removido.', 'info');
              }}
              className="px-3.5 h-10 rounded-xl text-xs font-medium text-red-500 bg-red-500/10 hover:bg-red-500/20 whitespace-nowrap"
            >
              Remover PIN
            </button>
          )}
        </form>
        {pinFeedback && <p className="text-xs text-red-500">{pinFeedback}</p>}

        {/* Backup Export/Import */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-slate-600 dark:text-slate-300">
            Backup completo (documentos, pastas, agenda e ajustes)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportBackup}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 whitespace-nowrap"
            >
              <Download size={14} />
              Exportar Backup
            </button>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 h-9 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 whitespace-nowrap"
            >
              <Upload size={14} className="nexus-accent-text" />
              Restaurar Backup
            </button>
            <input
              ref={backupInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => void handleImportBackup(e)}
              className="hidden"
              aria-label="Restaurar arquivo de backup JSON"
            />
          </div>
        </div>
      </section>

      {/* Icons & System Sound */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] p-4 sm:p-5 space-y-5">
        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Monitor size={14} className="nexus-accent-text" />
            Tamanho dos ícones na área de trabalho
          </span>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                {id: 'small', label: 'Pequeno'},
                {id: 'medium', label: 'Médio'},
                {id: 'large', label: 'Grande'},
              ] as Array<{id: IconSizeOption; label: string}>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateSettings({iconSize: opt.id})}
                className={`h-10 rounded-xl border text-xs font-semibold transition-all ${
                  settings.iconSize === opt.id
                    ? 'nexus-accent-border-strong nexus-accent-soft nexus-accent-text'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200 dark:border-slate-800/80">
          <div className="flex items-center gap-3">
            {settings.soundEnabled ? (
              <Volume2 size={18} className="nexus-accent-text" />
            ) : (
              <VolumeX size={18} className="text-slate-400" />
            )}
            <div>
              <div className="text-sm font-medium">Sons da interface</div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Retorno sonoro sutil ao abrir janelas e interagir.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => playSystemSound('notify', true)}
              className="px-3 h-9 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              Testar
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={settings.soundEnabled}
              aria-label="Alternar sons da interface"
              onClick={() => updateSettings({soundEnabled: !settings.soundEnabled})}
              className={`px-3.5 h-9 rounded-lg text-xs font-semibold transition-colors ${
                settings.soundEnabled
                  ? 'nexus-accent-bg text-slate-950'
                  : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {settings.soundEnabled ? 'Ativado' : 'Desativado'}
            </button>
          </div>
        </div>
      </section>

      {/* PWA Install, Reset & Power */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0C1322] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <PWAInstallButton />
          <button
            type="button"
            onClick={() => {
              resetSettings();
              showToast('Configurações restauradas para o padrão.', 'info');
            }}
            className="px-4 h-10 rounded-xl text-xs font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-white/5"
          >
            Restaurar Padrão
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={triggerRestart}
            className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl text-xs font-medium bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            <RotateCcw size={14} />
            Reiniciar
          </button>
          <button
            type="button"
            onClick={triggerShutdown}
            className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-xl text-xs font-semibold bg-red-500/15 text-red-600 dark:text-red-400 hover:bg-red-500/25"
          >
            <Power size={14} />
            Desligar
          </button>
        </div>
      </section>
    </div>
  );
};
