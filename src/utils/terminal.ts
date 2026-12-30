import {OS_APPS, ROOT_FOLDER_IDS} from '../data/apps';
import {AppId, FSNode, ThemeMode} from '../types/os';
import {getBreadcrumbs, getChildren} from './filesystem';

export interface TerminalCommandResult {
  output: string[];
  nextFolderId?: string;
  clear?: boolean;
  action?:
    | {type: 'mkdir'; parentId: string; name: string}
    | {type: 'touch'; parentId: string; name: string}
    | {type: 'rm'; nodeId: string; name: string}
    | {type: 'open'; appId: AppId}
    | {type: 'theme'; mode: ThemeMode};
}

export function formatTerminalPath(nodes: FSNode[], folderId: string): string {
  const crumbs = getBreadcrumbs(nodes, folderId);
  if (crumbs.length <= 1) return '/';
  return '/' + crumbs.slice(1).map((c) => c.name).join('/');
}

export function executeTerminalCommand(
  rawInput: string,
  nodes: FSNode[],
  currentFolderId: string
): TerminalCommandResult {
  const trimmed = rawInput.trim();
  if (!trimmed) return {output: []};

  const parts = trimmed.match(/(?:[^\s"]+|"[^"]*")+/g) ?? [];
  const cmd = (parts[0] ?? '').toLowerCase();
  const args = parts.slice(1).map((a) => a.replace(/^"|"$/g, ''));
  const joinedArgs = args.join(' ').trim();

  switch (cmd) {
    case 'help':
      return {
        output: [
          'Comandos disponíveis no Terminal NEXUS (Linux + Windows CMD):',
          '  ls / dir            Lista arquivos e pastas do diretório atual',
          '  pwd                 Mostra o caminho atual',
          '  cd <pasta | .. | /> Navega entre pastas',
          '  mkdir / md <nome>   Cria uma nova pasta',
          '  touch <arquivo>     Cria um novo documento de texto',
          '  cat / type <arq>    Exibe o conteúdo de um arquivo de texto',
          '  rm / del <nome>     Move arquivo ou pasta para a Lixeira',
          '  open <app>          Abre um aplicativo (ex: open cyber-lab)',
          '  theme <dark|light>  Alterna o tema da interface',
          '  ipconfig            Mostra informações de rede disponíveis no navegador',
          '  systeminfo          Exibe resumo real do aparelho/navegador',
          '  tasklist            Abre o Gerenciador de Tarefas',
          '  calc / notepad      Atalhos rápidos estilo Windows',
          '  ver / winver        Versão do ambiente virtual NEXUS',
          '  date / time         Exibe data e hora atuais',
          '  whoami              Exibe o usuário atual do ambiente',
          '  clear / cls         Limpa a tela do terminal',
        ],
      };

    case 'clear':
    case 'cls':
      return {output: [], clear: true};

    case 'pwd':
      return {output: [formatTerminalPath(nodes, currentFolderId)]};

    case 'whoami':
      return {output: ['usuario@nexus-desktop-mobile']};

    case 'ver':
    case 'winver':
      return {
        output: [
          'NEXUS DESKTOP MOBILE [Versão Educacional Web/PWA 2.0]',
          'Compatível com comandos básicos estilo Windows CMD e Linux.',
        ],
      };

    case 'date':
      return {output: [new Date().toLocaleDateString('pt-BR')]};

    case 'time':
      return {output: [new Date().toLocaleTimeString('pt-BR')]};

    case 'ipconfig': {
      const online = typeof navigator !== 'undefined' ? navigator.onLine : true;
      return {
        output: [
          'Configuração de Rede NEXUS (visão limitada do navegador):',
          `  Status da Conexão . . . . . : ${online ? 'Conectado' : 'Offline'}`,
          '  Nota: Por segurança do Android/navegador, o IP local privado',
          '  e tabela ARP não ficam expostos para sites/PWAs.',
          '  Dica: Use o app "Cyber Lab" para praticar sub-redes IPv4/CIDR.',
        ],
      };
    }

    case 'systeminfo': {
      const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 'N/D' : 'N/D';
      const lang = typeof navigator !== 'undefined' ? navigator.language : 'pt-BR';
      const online = typeof navigator !== 'undefined' ? (navigator.onLine ? 'Online' : 'Offline') : 'N/D';
      return {
        output: [
          'Nome do Sistema . . . . . . : NEXUS DESKTOP MOBILE (PWA)',
          `Núcleos Lógicos (CPU) . . . : ${cores}`,
          `Idioma do Ambiente  . . . . : ${lang}`,
          `Estado da Rede  . . . . . . : ${online}`,
          'Compatibilidade . . . . . . : Android / Web Desktop Virtual',
        ],
      };
    }

    case 'calc':
      return {output: ['Abrindo Calculadora Científica...'], action: {type: 'open', appId: 'calculator'}};

    case 'notepad':
      return {output: ['Abrindo Bloco de Notas...'], action: {type: 'open', appId: 'notepad'}};

    case 'mspaint':
    case 'paint':
      return {output: ['Abrindo NEXUS Paint...'], action: {type: 'open', appId: 'paint'}};

    case 'taskmgr':
    case 'tasklist':
      return {output: ['Abrindo Gerenciador de Tarefas...'], action: {type: 'open', appId: 'task-manager'}};

    case 'explorer':
      return {output: ['Abrindo Gerenciador de Arquivos...'], action: {type: 'open', appId: 'file-manager'}};

    case 'echo':
      return {output: [joinedArgs]};

    case 'ls':
    case 'dir': {
      const children = getChildren(nodes, currentFolderId);
      if (children.length === 0) return {output: ['(pasta vazia)']};
      return {
        output: children.map((c) => (c.type === 'folder' ? `[DIR]  ${c.name}/` : `[ARQ]  ${c.name}`)),
      };
    }

    case 'cd': {
      if (!joinedArgs || joinedArgs === '/' || joinedArgs === '~' || joinedArgs === '\\') {
        return {output: [], nextFolderId: ROOT_FOLDER_IDS.ROOT};
      }
      if (joinedArgs === '..') {
        const cur = nodes.find((n) => n.id === currentFolderId);
        return {output: [], nextFolderId: cur?.parentId ?? ROOT_FOLDER_IDS.ROOT};
      }
      const children = getChildren(nodes, currentFolderId);
      const target = children.find(
        (c) => c.type === 'folder' && c.name.toLowerCase() === joinedArgs.toLowerCase()
      );
      if (!target) {
        return {output: [`cd: pasta "${joinedArgs}" não encontrada.`]};
      }
      return {output: [], nextFolderId: target.id};
    }

    case 'mkdir':
    case 'md': {
      if (!joinedArgs) return {output: ['Uso: mkdir <nome-da-pasta>']};
      return {
        output: [`Criando pasta "${joinedArgs}"...`],
        action: {type: 'mkdir', parentId: currentFolderId, name: joinedArgs},
      };
    }

    case 'touch': {
      if (!joinedArgs) return {output: ['Uso: touch <nome-do-arquivo.txt>']};
      const fileName = joinedArgs.includes('.') ? joinedArgs : `${joinedArgs}.txt`;
      return {
        output: [`Criando documento "${fileName}"...`],
        action: {type: 'touch', parentId: currentFolderId, name: fileName},
      };
    }

    case 'cat':
    case 'type': {
      if (!joinedArgs) return {output: ['Uso: cat <nome-do-arquivo>']};
      const children = getChildren(nodes, currentFolderId);
      const target = children.find((c) => c.name.toLowerCase() === joinedArgs.toLowerCase());
      if (!target) return {output: [`${cmd}: "${joinedArgs}" não encontrado.`]};
      if (target.type !== 'text') return {output: [`${cmd}: "${target.name}" não é um arquivo de texto.`]};
      return {output: (target.content || '(arquivo vazio)').split('\n')};
    }

    case 'rm':
    case 'del': {
      if (!joinedArgs) return {output: ['Uso: rm <nome-do-item>']};
      const children = getChildren(nodes, currentFolderId);
      const target = children.find((c) => c.name.toLowerCase() === joinedArgs.toLowerCase());
      if (!target) return {output: [`${cmd}: "${joinedArgs}" não encontrado.`]};
      if (target.protected) return {output: [`${cmd}: "${target.name}" é protegido pelo sistema.`]};
      return {
        output: [`Movendo "${target.name}" para a Lixeira...`],
        action: {type: 'rm', nodeId: target.id, name: target.name},
      };
    }

    case 'open': {
      if (!joinedArgs) {
        return {
          output: [
            'Uso: open <nome-do-app>',
            'Apps: ' + OS_APPS.map((a) => a.id).join(', '),
          ],
        };
      }
      const q = joinedArgs.toLowerCase();
      const matched = OS_APPS.find(
        (a) =>
          a.id === q ||
          a.shortTitle.toLowerCase() === q ||
          a.title.toLowerCase().includes(q)
      );
      if (!matched) {
        return {output: [`open: aplicativo "${joinedArgs}" não encontrado.`]};
      }
      return {
        output: [`Abrindo ${matched.title}...`],
        action: {type: 'open', appId: matched.id},
      };
    }

    case 'theme': {
      const m = joinedArgs.toLowerCase();
      if (m === 'dark' || m === 'escuro') {
        return {output: ['Tema alterado para Escuro OLED.'], action: {type: 'theme', mode: 'dark'}};
      }
      if (m === 'light' || m === 'claro') {
        return {output: ['Tema alterado para Claro Mineral.'], action: {type: 'theme', mode: 'light'}};
      }
      return {output: ['Uso: theme dark | theme light']};
    }

    default:
      return {output: [`Comando desconhecido: "${cmd}". Digite "help" para ver a lista de comandos.`]};
  }
}
