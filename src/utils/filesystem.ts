import {FSNode, FSNodeType} from '../types/os';

export function getChildren(nodes: FSNode[], parentId: string, includeTrashed = false): FSNode[] {
  return nodes
    .filter((node) => node.parentId === parentId && (includeTrashed || !node.trashed))
    .sort((a, b) => {
      if (a.type === 'folder' && b.type !== 'folder') return -1;
      if (a.type !== 'folder' && b.type === 'folder') return 1;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
}

export function getBreadcrumbs(nodes: FSNode[], folderId: string): FSNode[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const chain: FSNode[] = [];
  let current = byId.get(folderId);
  const visited = new Set<string>();
  while (current && !visited.has(current.id)) {
    visited.add(current.id);
    chain.unshift(current);
    current = current.parentId ? byId.get(current.parentId) : undefined;
  }
  return chain;
}

export function createFolder(
  nodes: FSNode[],
  parentId: string,
  rawName: string,
  now = Date.now()
): {nodes: FSNode[]; created?: FSNode; error?: string} {
  const name = rawName.trim();
  if (!name) {
    return {nodes, error: 'Informe um nome para a pasta.'};
  }
  const duplicate = nodes.some(
    (n) => !n.trashed && n.parentId === parentId && n.name.toLowerCase() === name.toLowerCase()
  );
  if (duplicate) {
    return {nodes, error: `Já existe um item chamado "${name}" nesta pasta.`};
  }
  const created: FSNode = {
    id: `folder-${now}-${Math.random().toString(36).slice(2, 7)}`,
    parentId,
    name,
    type: 'folder',
    sizeBytes: 0,
    createdAt: now,
    updatedAt: now,
    trashed: false,
  };
  return {nodes: [...nodes, created], created};
}

export function createFile(
  nodes: FSNode[],
  parentId: string,
  rawName: string,
  type: Exclude<FSNodeType, 'folder'>,
  options: {
    content?: string;
    mediaUrl?: string;
    mimeType?: string;
    sizeBytes?: number;
  } = {},
  now = Date.now()
): {nodes: FSNode[]; created?: FSNode; error?: string} {
  const name = rawName.trim();
  if (!name) {
    return {nodes, error: 'Informe um nome válido para o arquivo.'};
  }
  const sizeBytes =
    options.sizeBytes ??
    (options.content ? new TextEncoder().encode(options.content).length : 0);

  const created: FSNode = {
    id: `file-${now}-${Math.random().toString(36).slice(2, 7)}`,
    parentId,
    name,
    type,
    content: options.content,
    mediaUrl: options.mediaUrl,
    mimeType: options.mimeType,
    sizeBytes,
    createdAt: now,
    updatedAt: now,
    trashed: false,
  };
  return {nodes: [...nodes, created], created};
}

export function updateTextFileContent(
  nodes: FSNode[],
  fileId: string,
  content: string,
  now = Date.now()
): FSNode[] {
  const sizeBytes = new TextEncoder().encode(content).length;
  return nodes.map((node) =>
    node.id === fileId
      ? {
          ...node,
          content,
          sizeBytes,
          updatedAt: now,
        }
      : node
  );
}

export function renameNode(
  nodes: FSNode[],
  id: string,
  rawNewName: string,
  now = Date.now()
): {nodes: FSNode[]; error?: string} {
  const newName = rawNewName.trim();
  if (!newName) {
    return {nodes, error: 'O nome não pode ficar vazio.'};
  }
  const target = nodes.find((n) => n.id === id);
  if (!target) {
    return {nodes, error: 'Item não encontrado.'};
  }
  if (target.protected) {
    return {nodes, error: 'Pastas principais do sistema não podem ser renomeadas.'};
  }
  const conflict = nodes.some(
    (n) =>
      n.id !== id &&
      !n.trashed &&
      n.parentId === target.parentId &&
      n.name.toLowerCase() === newName.toLowerCase()
  );
  if (conflict) {
    return {nodes, error: `Já existe um item chamado "${newName}" nesta pasta.`};
  }
  return {
    nodes: nodes.map((n) =>
      n.id === id ? {...n, name: newName, updatedAt: now} : n
    ),
  };
}

function collectDescendantIds(nodes: FSNode[], rootId: string): Set<string> {
  const result = new Set<string>([rootId]);
  let added = true;
  while (added) {
    added = false;
    for (const node of nodes) {
      if (node.parentId && result.has(node.parentId) && !result.has(node.id)) {
        result.add(node.id);
        added = true;
      }
    }
  }
  return result;
}

export function moveToTrash(
  nodes: FSNode[],
  id: string,
  now = Date.now()
): {nodes: FSNode[]; error?: string} {
  const target = nodes.find((n) => n.id === id);
  if (!target) {
    return {nodes, error: 'Item não encontrado.'};
  }
  if (target.protected) {
    return {nodes, error: 'Pastas principais do sistema não podem ser movidas para a Lixeira.'};
  }
  const affected = collectDescendantIds(nodes, id);
  return {
    nodes: nodes.map((n) =>
      affected.has(n.id) ? {...n, trashed: true, trashedAt: now} : n
    ),
  };
}

export function restoreFromTrash(nodes: FSNode[], id: string): FSNode[] {
  const target = nodes.find((n) => n.id === id);
  if (!target) return nodes;
  const affected = collectDescendantIds(nodes, id);
  // Also ensure ancestor chain is restored if needed
  const byId = new Map(nodes.map((n) => [n.id, n]));
  let parent = target.parentId ? byId.get(target.parentId) : undefined;
  while (parent) {
    affected.add(parent.id);
    parent = parent.parentId ? byId.get(parent.parentId) : undefined;
  }
  return nodes.map((n) =>
    affected.has(n.id) ? {...n, trashed: false, trashedAt: undefined} : n
  );
}

export function deletePermanently(nodes: FSNode[], id: string): FSNode[] {
  const target = nodes.find((n) => n.id === id);
  if (!target || target.protected) return nodes;
  const affected = collectDescendantIds(nodes, id);
  return nodes.filter((n) => !affected.has(n.id));
}

export function emptyTrash(nodes: FSNode[]): FSNode[] {
  return nodes.filter((n) => !n.trashed || n.protected);
}

export function getTrashedTopLevelNodes(nodes: FSNode[]): FSNode[] {
  const trashedIds = new Set(nodes.filter((n) => n.trashed).map((n) => n.id));
  return nodes
    .filter((n) => n.trashed && (!n.parentId || !trashedIds.has(n.parentId)))
    .sort((a, b) => (b.trashedAt ?? 0) - (a.trashedAt ?? 0));
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const val = bytes / Math.pow(1024, i);
  return `${val >= 100 || i === 0 ? Math.round(val) : val.toFixed(1)} ${units[i]}`;
}

export function getStorageStats(nodes: FSNode[]) {
  let activeFiles = 0;
  let activeFolders = 0;
  let trashedItems = 0;
  let totalBytes = 0;

  for (const node of nodes) {
    if (node.trashed) {
      trashedItems++;
      continue;
    }
    if (node.type === 'folder') {
      if (node.parentId !== null) activeFolders++;
    } else {
      activeFiles++;
      totalBytes += node.sizeBytes;
    }
  }

  return {activeFiles, activeFolders, trashedItems, totalBytes};
}
