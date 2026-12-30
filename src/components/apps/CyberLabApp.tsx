import React, {useEffect, useMemo, useState} from 'react';
import {jsPDF} from 'jspdf';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  FilePlus2,
  KeyRound,
  Link2,
  Network,
  RefreshCw,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {ROOT_FOLDER_IDS} from '../../data/apps';
import {
  analyzePasswordStrength,
  analyzeUrlSafety,
  calculateSubnet,
  decodeBase64,
  encodeBase64,
  generateSecurePassword,
  textToBinary,
  textToHex,
  WINDOWS_LINUX_CHEATSHEET,
} from '../../utils/cyberTools';

type CyberTab = 'password' | 'crypto' | 'subnet' | 'url' | 'commands' | 'report';

export const CyberLabApp: React.FC = () => {
  const {openApp, createFileAction, addDownload, showToast} = useOS();
  const [tab, setTab] = useState<CyberTab>('password');

  // Password Lab
  const [pwdInput, setPwdInput] = useState('');
  const [genLen, setGenLen] = useState(16);
  const [genOpts, setGenOpts] = useState({
    upper: true,
    lower: true,
    digits: true,
    symbols: true,
  });
  const pwdAnalysis = useMemo(() => analyzePasswordStrength(pwdInput), [pwdInput]);

  // Hash & Codec
  const [codecInput, setCodecInput] = useState('Hackers do Bem - NEXUS Lab');
  const [hashes, setHashes] = useState<{sha1: string; sha256: string; sha512: string}>({
    sha1: '',
    sha256: '',
    sha512: '',
  });
  const [codecOutput, setCodecOutput] = useState('');
  const [codecLabel, setCodecLabel] = useState('');

  useEffect(() => {
    let active = true;
    const compute = async () => {
      try {
        if (!crypto?.subtle) return;
        const enc = new TextEncoder().encode(codecInput);
        const toHex = (buf: ArrayBuffer) =>
          Array.from(new Uint8Array(buf))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
        const [h1, h256, h512] = await Promise.all([
          crypto.subtle.digest('SHA-1', enc),
          crypto.subtle.digest('SHA-256', enc),
          crypto.subtle.digest('SHA-512', enc),
        ]);
        if (active) {
          setHashes({sha1: toHex(h1), sha256: toHex(h256), sha512: toHex(h512)});
        }
      } catch {
        // Ignore digest errors
      }
    };
    void compute();
    return () => {
      active = false;
    };
  }, [codecInput]);

  // Subnet CIDR
  const [ipInput, setIpInput] = useState('192.168.1.10');
  const [cidrInput, setCidrInput] = useState(24);
  const subnet = useMemo(() => calculateSubnet(ipInput, cidrInput), [ipInput, cidrInput]);

  // URL Safety Inspector
  const [urlInput, setUrlInput] = useState('https://www.google.com/search?q=ciberseguranca');
  const urlAnalysis = useMemo(() => analyzeUrlSafety(urlInput), [urlInput]);

  // Command Cheatsheet
  const [cmdFilter, setCmdFilter] = useState('');
  const [osFilter, setOsFilter] = useState<'Todos' | 'Windows CMD' | 'PowerShell' | 'Linux'>('Todos');
  const filteredCommands = useMemo(() => {
    const q = cmdFilter.trim().toLowerCase();
    return WINDOWS_LINUX_CHEATSHEET.filter((c) => {
      if (osFilter !== 'Todos' && c.os !== osFilter) return false;
      if (!q) return true;
      return c.command.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q);
    });
  }, [cmdFilter, osFilter]);

  // Coursework Report Builder
  const [repTitle, setRepTitle] = useState('Relatório Prático - Redes e Segurança');
  const [repStudent, setRepStudent] = useState('');
  const [repGoal, setRepGoal] = useState('Documentar os conceitos aprendidos na aula e os testes realizados em ambiente autorizado.');
  const [repSteps, setRepSteps] = useState('1. Verificação de configurações de rede.\n2. Cálculo de sub-rede IPv4/CIDR.\n3. Validação de integridade por hash SHA-256.');
  const [repConclusion, setRepConclusion] = useState('Os objetivos do laboratório foram concluídos com foco em boas práticas defensivas.');

  const copyText = async (text: string, label = 'Copiado') => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(`${label} para a área de transferência.`, 'success');
    } catch {
      showToast('Não foi possível copiar automaticamente.', 'error');
    }
  };

  const buildReportText = () =>
    [
      repTitle || 'Relatório NEXUS',
      `Aluno(a): ${repStudent || 'Não informado'}`,
      `Data: ${new Date().toLocaleDateString('pt-BR')}`,
      '',
      '1. OBJETIVO',
      repGoal,
      '',
      '2. PASSO A PASSO / ATIVIDADES',
      repSteps,
      '',
      '3. CONCLUSÃO',
      repConclusion,
    ].join('\n');

  const handleSaveReportDoc = () => {
    const text = buildReportText();
    const safeName = `${(repTitle || 'Relatorio').replace(/[\\/:*?"<>|]/g, '-').slice(0, 42)}.txt`;
    createFileAction(ROOT_FOLDER_IDS.DOCUMENTS, safeName, 'text', {
      content: text,
      mimeType: 'text/plain',
      sizeBytes: new Blob([text]).size,
    });
    showToast(`Relatório salvo em Documentos como "${safeName}".`, 'success');
  };

  const handleExportReportPdf = () => {
    const doc = new jsPDF({unit: 'pt', format: 'a4'});
    const marginX = 48;
    const maxWidth = doc.internal.pageSize.getWidth() - marginX * 2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(repTitle || 'Relatório NEXUS', marginX, 60, {maxWidth});
    doc.setDrawColor(0, 168, 255);
    doc.line(marginX, 72, doc.internal.pageSize.getWidth() - marginX, 72);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11);
    const lines = doc.splitTextToSize(buildReportText(), maxWidth);
    let y = 98;
    for (const line of lines) {
      if (y > doc.internal.pageSize.getHeight() - 52) {
        doc.addPage();
        y = 54;
      }
      doc.text(line, marginX, y);
      y += 16;
    }
    const filename = `${(repTitle || 'Relatorio').replace(/[\\/:*?"<>|]/g, '-').slice(0, 42)}.pdf`;
    const blob = doc.output('blob');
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
      source: 'Cyber Lab NEXUS',
      mimeType: 'application/pdf',
      sizeBytes: blob.size,
      status: 'completed',
    });
    showToast(`PDF "${filename}" baixado.`, 'success');
  };

  const tabs: Array<{id: CyberTab; label: string; icon: React.ReactNode}> = [
    {id: 'password', label: 'Senhas', icon: <KeyRound size={14} />},
    {id: 'crypto', label: 'Hash & Codec', icon: <ShieldCheck size={14} />},
    {id: 'subnet', label: 'Sub-rede IP', icon: <Network size={14} />},
    {id: 'url', label: 'Analisar URL', icon: <Link2 size={14} />},
    {id: 'commands', label: 'Windows/Linux', icon: <Terminal size={14} />},
    {id: 'report', label: 'Relatório', icon: <FilePlus2 size={14} />},
  ];

  const strengthColor =
    pwdAnalysis.score >= 4
      ? 'bg-emerald-500'
      : pwdAnalysis.score === 3
      ? 'bg-sky-500'
      : pwdAnalysis.score === 2
      ? 'bg-amber-500'
      : 'bg-red-500';

  return (
    <div className="flex-1 flex flex-col bg-slate-50 dark:bg-[#070B14] overflow-hidden">
      {/* Tabs */}
      <div className="flex items-center gap-1.5 px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1220] overflow-x-auto nexus-scroll">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              tab === t.id
                ? 'nexus-accent-bg text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto nexus-scroll p-4 space-y-4">
        {/* Educational Notice */}
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Ferramentas 100% locais para estudo defensivo de cibersegurança, redes e Windows — nenhum dado sai do seu aparelho.
        </p>

        {/* PASSWORD LAB */}
        {tab === 'password' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Analisador e Gerador de Senhas</h3>
                <button
                  type="button"
                  onClick={() => setPwdInput(generateSecurePassword(genLen, genOpts))}
                  className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-semibold nexus-accent-bg text-slate-950"
                >
                  <RefreshCw size={13} />
                  Gerar Senha Forte
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={pwdInput}
                  onChange={(e) => setPwdInput(e.target.value)}
                  placeholder="Digite ou gere uma senha para testar..."
                  aria-label="Senha para análise"
                  className="flex-1 h-10 px-3 rounded-xl font-mono text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  disabled={!pwdInput}
                  onClick={() => void copyText(pwdInput, 'Senha copiada')}
                  className="px-3 h-10 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 disabled:opacity-40"
                  aria-label="Copiar senha"
                >
                  <Copy size={15} />
                </button>
              </div>

              <div className="flex items-center gap-3 flex-wrap text-xs">
                <label className="flex items-center gap-2">
                  <span>Tamanho: <strong className="font-mono">{genLen}</strong></span>
                  <input
                    type="range"
                    min={8}
                    max={40}
                    value={genLen}
                    onChange={(e) => setGenLen(Number(e.target.value))}
                  />
                </label>
                {(
                  [
                    ['upper', 'A-Z'],
                    ['lower', 'a-z'],
                    ['digits', '0-9'],
                    ['symbols', '!@#'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} className="inline-flex items-center gap-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={genOpts[key]}
                      onChange={(e) => setGenOpts((prev) => ({...prev, [key]: e.target.checked}))}
                    />
                    <span className="font-mono text-[11px]">{label}</span>
                  </label>
                ))}
              </div>

              {/* Strength bar */}
              <div className="space-y-1.5 pt-2">
                <div className="flex justify-between text-xs">
                  <span data-testid="password-strength-label" className="font-semibold">
                    Força: {pwdAnalysis.label}
                  </span>
                  <span className="font-mono text-slate-500">
                    Entropia: {pwdAnalysis.entropyBits} bits
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${strengthColor}`}
                    style={{width: `${Math.max(pwdInput ? 12 : 0, (pwdAnalysis.score / 4) * 100)}%`}}
                  />
                </div>
              </div>

              {pwdAnalysis.tips.length > 0 && pwdInput.length > 0 && (
                <ul className="text-[11px] text-slate-500 dark:text-slate-400 list-disc pl-4 space-y-0.5">
                  {pwdAnalysis.tips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* HASH & CODEC */}
        {tab === 'crypto' && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <h3 className="text-sm font-semibold">Hashes (Integridade) e Conversores</h3>
              <textarea
                value={codecInput}
                onChange={(e) => setCodecInput(e.target.value)}
                rows={3}
                placeholder="Digite o texto para gerar hash ou codificar..."
                className="w-full p-3 rounded-xl font-mono text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
              />

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCodecLabel('Base64 (Codificado)');
                    setCodecOutput(encodeBase64(codecInput));
                  }}
                  className="px-3 h-8 rounded-lg text-xs font-medium nexus-accent-soft nexus-accent-text"
                >
                  Base64 ↑
                </button>
                <button
                  type="button"
                  onClick={() => {
                    try {
                      setCodecLabel('Base64 (Decodificado)');
                      setCodecOutput(decodeBase64(codecInput));
                    } catch {
                      showToast('Texto Base64 inválido.', 'error');
                    }
                  }}
                  className="px-3 h-8 rounded-lg text-xs font-medium bg-slate-200 dark:bg-slate-800"
                >
                  Base64 ↓
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCodecLabel('Hexadecimal');
                    setCodecOutput(textToHex(codecInput));
                  }}
                  className="px-3 h-8 rounded-lg text-xs font-medium bg-slate-200 dark:bg-slate-800"
                >
                  Hex
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCodecLabel('Binário (UTF-8)');
                    setCodecOutput(textToBinary(codecInput));
                  }}
                  className="px-3 h-8 rounded-lg text-xs font-medium bg-slate-200 dark:bg-slate-800"
                >
                  Binário
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCodecLabel('URL Encode');
                    setCodecOutput(encodeURIComponent(codecInput));
                  }}
                  className="px-3 h-8 rounded-lg text-xs font-medium bg-slate-200 dark:bg-slate-800"
                >
                  URL
                </button>
              </div>

              {codecOutput && (
                <div className="p-3 rounded-xl bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="flex justify-between items-center text-[11px] text-slate-500">
                    <span>{codecLabel}</span>
                    <button
                      type="button"
                      onClick={() => void copyText(codecOutput, codecLabel)}
                      className="nexus-accent-text font-semibold"
                    >
                      Copiar
                    </button>
                  </div>
                  <p className="font-mono text-[11px] break-all">{codecOutput}</p>
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                {(
                  [
                    ['SHA-256 (Recomendado)', hashes.sha256],
                    ['SHA-512', hashes.sha512],
                    ['SHA-1 (Legado)', hashes.sha1],
                  ] as const
                ).map(([lbl, val]) => (
                  <div
                    key={lbl}
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                      <span className="font-semibold">{lbl}</span>
                      <button
                        type="button"
                        onClick={() => void copyText(val, lbl)}
                        className="nexus-accent-text"
                      >
                        Copiar
                      </button>
                    </div>
                    <p className="font-mono text-[10px] break-all text-slate-700 dark:text-slate-300">
                      {val || 'Calculando...'}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* SUBNET CALCULATOR */}
        {tab === 'subnet' && (
          <div className="rounded-2xl bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800 p-4 space-y-4">
            <h3 className="text-sm font-semibold">Calculadora de Sub-rede IPv4 (CIDR)</h3>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={ipInput}
                onChange={(e) => setIpInput(e.target.value)}
                aria-label="Endereço IPv4"
                placeholder="192.168.1.10"
                className="flex-1 min-w-[160px] h-10 px-3 rounded-xl font-mono text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800"
              />
              <label className="inline-flex items-center gap-2 text-xs">
                <span className="font-mono">/</span>
                <input
                  type="number"
                  min={0}
                  max={32}
                  value={cidrInput}
                  onChange={(e) => setCidrInput(Number(e.target.value))}
                  aria-label="Prefixo CIDR"
                  className="w-20 h-10 px-2.5 rounded-xl font-mono text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800"
                />
              </label>
            </div>

            {!subnet.valid ? (
              <p className="text-xs text-red-500">{subnet.error}</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                {[
                  ['Endereço de Rede', `${subnet.network}/${subnet.cidr}`],
                  ['Broadcast', subnet.broadcast],
                  ['Máscara de Sub-rede', subnet.mask],
                  ['Wildcard Mask', subnet.wildcard],
                  ['Primeiro Host', subnet.firstHost],
                  ['Último Host', subnet.lastHost],
                  ['Hosts Utilizáveis', String(subnet.usableHosts)],
                  ['Classe / Escopo', `${subnet.ipClass} · ${subnet.scope}`],
                ].map(([label, val]) => (
                  <div
                    key={label}
                    className="p-2.5 rounded-xl bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800"
                  >
                    <div className="text-[10px] text-slate-500">{label}</div>
                    <div className="font-mono font-semibold mt-0.5">{val}</div>
                  </div>
                ))}
                <div className="sm:col-span-2 p-2.5 rounded-xl bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800">
                  <div className="text-[10px] text-slate-500">Máscara em Binário</div>
                  <div className="font-mono text-[11px] mt-0.5 break-all">{subnet.binaryMask}</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* URL SAFETY INSPECTOR */}
        {tab === 'url' && (
          <div className="rounded-2xl bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <h3 className="text-sm font-semibold">Inspetor Local de Segurança de URLs</h3>
            <input
              type="text"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="Cole um link suspeito para analisar localmente..."
              aria-label="URL para análise"
              className="w-full h-10 px-3 rounded-xl font-mono text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800"
            />
            {!urlAnalysis.valid ? (
              <p className="text-xs text-red-500">{urlAnalysis.error}</p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#060A13] font-mono">
                    Host: <strong>{urlAnalysis.hostname}</strong>
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#060A13] font-mono">
                    Porta: <strong>{urlAnalysis.port}</strong>
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-lg font-semibold ${
                      urlAnalysis.riskScore >= 40
                        ? 'bg-red-500/15 text-red-500'
                        : urlAnalysis.riskScore > 0
                        ? 'bg-amber-500/15 text-amber-500'
                        : 'bg-emerald-500/15 text-emerald-500'
                    }`}
                  >
                    Risco estrutural: {urlAnalysis.riskScore}/100
                  </span>
                </div>

                <div className="space-y-1.5">
                  {urlAnalysis.findings.map((f, i) => (
                    <div
                      key={i}
                      className="flex items-start gap-2 text-xs p-2.5 rounded-xl bg-slate-100 dark:bg-[#060A13]"
                    >
                      {f.level === 'ok' ? (
                        <CheckCircle2 size={15} className="text-emerald-500 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle
                          size={15}
                          className={`shrink-0 mt-0.5 ${
                            f.level === 'risk' ? 'text-red-500' : 'text-amber-500'
                          }`}
                        />
                      )}
                      <span>{f.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* WINDOWS / LINUX COMMANDS CHEATSHEET */}
        {tab === 'commands' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={cmdFilter}
                onChange={(e) => setCmdFilter(e.target.value)}
                placeholder="Buscar comando (ex: ipconfig, DNS, hash, porta)..."
                className="flex-1 min-w-[200px] h-9 px-3 rounded-xl text-xs bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800"
              />
              {(['Todos', 'Windows CMD', 'PowerShell', 'Linux'] as const).map((os) => (
                <button
                  key={os}
                  type="button"
                  onClick={() => setOsFilter(os)}
                  className={`px-2.5 h-8 rounded-lg text-[11px] font-medium ${
                    osFilter === os
                      ? 'nexus-accent-bg text-slate-950 font-semibold'
                      : 'bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {os}
                </button>
              ))}
            </div>

            <div className="space-y-2">
              {filteredCommands.map((c) => (
                <div
                  key={`${c.os}-${c.command}`}
                  className="p-3 rounded-xl bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-400">
                        {c.os}
                      </span>
                      <code className="text-xs font-mono font-semibold">{c.command}</code>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{c.desc}</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyText(c.command, 'Comando copiado')}
                      className="px-2.5 h-7 rounded-lg text-[11px] bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                    >
                      Copiar
                    </button>
                    {c.runnableInNexus && (
                      <button
                        type="button"
                        onClick={() => {
                          void copyText(c.runnableInNexus!, 'Comando pronto');
                          openApp('terminal');
                        }}
                        className="px-2.5 h-7 rounded-lg text-[11px] font-semibold nexus-accent-soft nexus-accent-text"
                      >
                        Terminal
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* COURSEWORK REPORT BUILDER */}
        {tab === 'report' && (
          <div className="rounded-2xl bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <h3 className="text-sm font-semibold">Modelo de Relatório de Trabalho</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={repTitle}
                onChange={(e) => setRepTitle(e.target.value)}
                placeholder="Título do trabalho"
                className="h-9 px-3 rounded-xl text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800"
              />
              <input
                type="text"
                value={repStudent}
                onChange={(e) => setRepStudent(e.target.value)}
                placeholder="Seu nome / turma"
                className="h-9 px-3 rounded-xl text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800"
              />
            </div>
            <textarea
              value={repGoal}
              onChange={(e) => setRepGoal(e.target.value)}
              rows={2}
              placeholder="Objetivo da atividade..."
              className="w-full p-3 rounded-xl text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800"
            />
            <textarea
              value={repSteps}
              onChange={(e) => setRepSteps(e.target.value)}
              rows={4}
              placeholder="Passo a passo, comandos usados e resultados..."
              className="w-full p-3 rounded-xl text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800"
            />
            <textarea
              value={repConclusion}
              onChange={(e) => setRepConclusion(e.target.value)}
              rows={2}
              placeholder="Conclusão..."
              className="w-full p-3 rounded-xl text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleSaveReportDoc}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-medium bg-slate-200 dark:bg-slate-800"
              >
                <FilePlus2 size={14} />
                Salvar em Documentos
              </button>
              <button
                type="button"
                onClick={handleExportReportPdf}
                className="inline-flex items-center gap-1.5 px-4 h-9 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950"
              >
                <Download size={14} />
                Baixar Relatório .PDF
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
