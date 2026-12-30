// Pure educational & defensive cybersecurity / networking utilities (client-side only)

export interface SubnetResult {
  valid: boolean;
  error?: string;
  ip?: string;
  cidr?: number;
  network?: string;
  broadcast?: string;
  mask?: string;
  wildcard?: string;
  firstHost?: string;
  lastHost?: string;
  usableHosts?: number;
  totalAddresses?: number;
  ipClass?: string;
  scope?: string;
  binaryMask?: string;
}

function ipToUint32(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const p of parts) {
    if (!/^\d+$/.test(p)) return null;
    const octet = Number(p);
    if (octet < 0 || octet > 255) return null;
    num = ((num << 8) | octet) >>> 0;
  }
  return num;
}

function uint32ToIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join('.');
}

function uint32ToBinaryIp(n: number): string {
  return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]
    .map((o) => o.toString(2).padStart(8, '0'))
    .join('.');
}

export function calculateSubnet(ipStr: string, cidr: number): SubnetResult {
  const ipNum = ipToUint32(ipStr);
  if (ipNum === null) {
    return {valid: false, error: 'Endereço IPv4 inválido (ex: 192.168.1.10).'};
  }
  if (!Number.isInteger(cidr) || cidr < 0 || cidr > 32) {
    return {valid: false, error: 'CIDR deve estar entre /0 e /32.'};
  }

  const maskNum = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  const wildcardNum = (~maskNum) >>> 0;
  const networkNum = (ipNum & maskNum) >>> 0;
  const broadcastNum = (networkNum | wildcardNum) >>> 0;
  const totalAddresses = Math.pow(2, 32 - cidr);
  const usableHosts = cidr >= 31 ? totalAddresses : Math.max(0, totalAddresses - 2);
  const firstHostNum = cidr >= 31 ? networkNum : (networkNum + 1) >>> 0;
  const lastHostNum = cidr >= 31 ? broadcastNum : (broadcastNum - 1) >>> 0;

  const firstOctet = (ipNum >>> 24) & 255;
  const secondOctet = (ipNum >>> 16) & 255;
  const ipClass =
    firstOctet <= 127
      ? 'Classe A'
      : firstOctet <= 191
      ? 'Classe B'
      : firstOctet <= 223
      ? 'Classe C'
      : firstOctet <= 239
      ? 'Classe D (Multicast)'
      : 'Classe E (Reservada)';

  let scope = 'Público / Roteável na Internet';
  if (firstOctet === 10) scope = 'Privado (RFC 1918)';
  else if (firstOctet === 172 && secondOctet >= 16 && secondOctet <= 31)
    scope = 'Privado (RFC 1918)';
  else if (firstOctet === 192 && secondOctet === 168) scope = 'Privado (RFC 1918)';
  else if (firstOctet === 127) scope = 'Loopback local';
  else if (firstOctet === 169 && secondOctet === 254) scope = 'Link-local (APIPA)';

  return {
    valid: true,
    ip: uint32ToIp(ipNum),
    cidr,
    network: uint32ToIp(networkNum),
    broadcast: uint32ToIp(broadcastNum),
    mask: uint32ToIp(maskNum),
    wildcard: uint32ToIp(wildcardNum),
    firstHost: uint32ToIp(firstHostNum),
    lastHost: uint32ToIp(lastHostNum),
    usableHosts,
    totalAddresses,
    ipClass,
    scope,
    binaryMask: uint32ToBinaryIp(maskNum),
  };
}

export interface PasswordAnalysis {
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Muito Fraca' | 'Fraca' | 'Razoável' | 'Forte' | 'Excelente';
  entropyBits: number;
  checks: {
    length12: boolean;
    upper: boolean;
    lower: boolean;
    digit: boolean;
    symbol: boolean;
    noCommonPattern: boolean;
  };
  tips: string[];
}

const COMMON_FRAGMENTS = ['1234', 'senha', 'password', 'qwerty', 'admin', '0000', 'abcd'];

export function analyzePasswordStrength(password: string): PasswordAnalysis {
  const lowerVal = password.toLowerCase();
  const checks = {
    length12: password.length >= 12,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
    noCommonPattern: !COMMON_FRAGMENTS.some((frag) => lowerVal.includes(frag)),
  };

  let poolSize = 0;
  if (checks.lower) poolSize += 26;
  if (checks.upper) poolSize += 26;
  if (checks.digit) poolSize += 10;
  if (checks.symbol) poolSize += 32;

  const entropyBits =
    password.length > 0 && poolSize > 0
      ? Math.round(password.length * Math.log2(poolSize))
      : 0;

  let score: 0 | 1 | 2 | 3 | 4 = 0;
  if (entropyBits >= 80 && checks.noCommonPattern) score = 4;
  else if (entropyBits >= 60 && checks.noCommonPattern) score = 3;
  else if (entropyBits >= 42) score = 2;
  else if (password.length > 0) score = 1;

  const labels: PasswordAnalysis['label'][] = [
    'Muito Fraca',
    'Fraca',
    'Razoável',
    'Forte',
    'Excelente',
  ];

  const tips: string[] = [];
  if (!checks.length12) tips.push('Use pelo menos 12 caracteres (idealmente 16+).');
  if (!checks.upper || !checks.lower) tips.push('Misture letras maiúsculas e minúsculas.');
  if (!checks.digit) tips.push('Inclua números.');
  if (!checks.symbol) tips.push('Adicione símbolos (!@#$%&*).');
  if (!checks.noCommonPattern) tips.push('Evite sequências ou palavras comuns (1234, senha, admin).');

  return {
    score,
    label: labels[score],
    entropyBits,
    checks,
    tips,
  };
}

export function generateSecurePassword(
  length = 16,
  options = {upper: true, lower: true, digits: true, symbols: true}
): string {
  let alphabet = '';
  if (options.lower) alphabet += 'abcdefghijkmnopqrstuvwxyz';
  if (options.upper) alphabet += 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  if (options.digits) alphabet += '23456789';
  if (options.symbols) alphabet += '!@#$%^&*()-_=+[]?';
  if (!alphabet) alphabet = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

  const safeLen = Math.max(8, Math.min(64, length));
  const bytes = new Uint32Array(safeLen);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < safeLen; i++) {
    out += alphabet[bytes[i] % alphabet.length];
  }
  return out;
}

export interface UrlCheckFinding {
  level: 'ok' | 'warn' | 'risk';
  message: string;
}

export interface UrlAnalysis {
  valid: boolean;
  error?: string;
  hostname?: string;
  protocol?: string;
  port?: string;
  path?: string;
  params?: Array<[string, string]>;
  findings: UrlCheckFinding[];
  riskScore: number; // 0..100
}

export function analyzeUrlSafety(rawUrl: string): UrlAnalysis {
  const input = rawUrl.trim();
  if (!input) {
    return {valid: false, error: 'Informe uma URL para analisar.', findings: [], riskScore: 0};
  }
  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    return {valid: false, error: 'Formato de URL inválido.', findings: [], riskScore: 0};
  }

  const findings: UrlCheckFinding[] = [];
  let riskScore = 0;

  if (parsed.protocol === 'https:') {
    findings.push({level: 'ok', message: 'Usa HTTPS (conexão criptografada).'});
  } else {
    riskScore += 30;
    findings.push({level: 'warn', message: `Usa ${parsed.protocol} sem criptografia TLS.`});
  }

  if (parsed.username || input.includes('@')) {
    riskScore += 35;
    findings.push({
      level: 'risk',
      message: 'Contém "@" na URL — técnica clássica usada para mascarar o domínio real.',
    });
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(parsed.hostname)) {
    riskScore += 28;
    findings.push({
      level: 'risk',
      message: 'Usa endereço IP direto em vez de nome de domínio registrado.',
    });
  }

  if (parsed.hostname.includes('xn--')) {
    riskScore += 30;
    findings.push({
      level: 'risk',
      message: 'Contém punycode (xn--) — possível ataque homógrafo com caracteres parecidos.',
    });
  }

  const parts = parsed.hostname.split('.');
  if (parts.length >= 4) {
    riskScore += 18;
    findings.push({
      level: 'warn',
      message: `Muitos subdomínios (${parts.length} níveis) — confira o domínio principal no final.`,
    });
  }

  if (parsed.port && !['80', '443'].includes(parsed.port)) {
    riskScore += 12;
    findings.push({
      level: 'warn',
      message: `Porta incomum especificada (:${parsed.port}).`,
    });
  }

  if (input.length > 100) {
    riskScore += 10;
    findings.push({level: 'warn', message: 'URL muito longa (pode esconder redirecionamentos).'});
  }

  if (riskScore === 0) {
    findings.push({
      level: 'ok',
      message: 'Nenhum sinal estrutural óbvio de phishing detectado localmente.',
    });
  }

  return {
    valid: true,
    hostname: parsed.hostname,
    protocol: parsed.protocol,
    port: parsed.port || (parsed.protocol === 'https:' ? '443' : '80'),
    path: parsed.pathname,
    params: Array.from(parsed.searchParams.entries()),
    findings,
    riskScore: Math.min(100, riskScore),
  };
}

export function encodeBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function decodeBase64(b64: string): string {
  const binary = atob(b64.trim());
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function textToHex(text: string): string {
  return Array.from(new TextEncoder().encode(text))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join(' ');
}

export function textToBinary(text: string): string {
  return Array.from(new TextEncoder().encode(text))
    .map((b) => b.toString(2).padStart(8, '0'))
    .join(' ');
}

export interface CommandCheat {
  os: 'Windows CMD' | 'PowerShell' | 'Linux';
  command: string;
  desc: string;
  runnableInNexus?: string;
}

export const WINDOWS_LINUX_CHEATSHEET: CommandCheat[] = [
  {os: 'Windows CMD', command: 'ipconfig /all', desc: 'Mostra IP, máscara, gateway e DNS das placas de rede.', runnableInNexus: 'ipconfig'},
  {os: 'Windows CMD', command: 'dir', desc: 'Lista arquivos e pastas do diretório atual.', runnableInNexus: 'dir'},
  {os: 'Windows CMD', command: 'cls', desc: 'Limpa a tela do Prompt de Comando.', runnableInNexus: 'cls'},
  {os: 'Windows CMD', command: 'systeminfo', desc: 'Exibe resumo do sistema operacional, memória e CPU.', runnableInNexus: 'systeminfo'},
  {os: 'Windows CMD', command: 'tracert exemplo.com', desc: 'Rastreia o caminho de roteadores até um destino.'},
  {os: 'Windows CMD', command: 'nslookup exemplo.com', desc: 'Consulta registros DNS de um domínio.'},
  {os: 'Windows CMD', command: 'netstat -ano', desc: 'Lista portas abertas e conexões ativas com PID.'},
  {os: 'Windows CMD', command: 'sfc /scannow', desc: 'Verifica e repara arquivos protegidos do Windows.'},
  {os: 'PowerShell', command: 'Get-Process', desc: 'Lista processos em execução (similar ao Gerenciador de Tarefas).', runnableInNexus: 'tasklist'},
  {os: 'PowerShell', command: 'Get-NetTCPConnection -State Listen', desc: 'Mostra portas TCP em escuta para auditoria local.'},
  {os: 'PowerShell', command: 'Test-NetConnection google.com -Port 443', desc: 'Testa conectividade TCP em uma porta específica.'},
  {os: 'PowerShell', command: 'Get-FileHash arquivo.zip -Algorithm SHA256', desc: 'Calcula o hash SHA-256 para verificar integridade.'},
  {os: 'Linux', command: 'ip a', desc: 'Lista interfaces e endereços IP do sistema.'},
  {os: 'Linux', command: 'ss -tuln', desc: 'Mostra portas TCP/UDP abertas no Linux.'},
  {os: 'Linux', command: 'dig exemplo.com', desc: 'Consulta detalhada de DNS.'},
  {os: 'Linux', command: 'sha256sum arquivo.zip', desc: 'Gera hash SHA-256 para checar integridade de arquivos.'},
  {os: 'Linux', command: 'chmod 600 chave.pem', desc: 'Restringe permissões apenas ao dono do arquivo.'},
  {os: 'Linux', command: 'grep -rn "texto" ./pasta', desc: 'Busca texto dentro de arquivos de forma rápida.'},
];
