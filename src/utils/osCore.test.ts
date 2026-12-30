import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  INITIAL_DOWNLOADS,
  INITIAL_FILES,
  INITIAL_TASKS,
  OS_APPS,
  ROOT_FOLDER_IDS,
} from '../data/apps';
import {
  createFile,
  createFolder,
  deletePermanently,
  emptyTrash,
  formatBytes,
  getBreadcrumbs,
  getChildren,
  getTrashedTopLevelNodes,
  moveToTrash,
  renameNode,
  restoreFromTrash,
  updateTextFileContent,
} from './filesystem';
import {
  closeWindow,
  focusWindow,
  getTopFocusedWindowId,
  minimizeWindow,
  moveWindow,
  openAppWindow,
  resizeWindow,
  snapWindow,
  toggleMaximizeWindow,
} from './windowManager';
import {
  applyPercent,
  clearCalculator,
  evaluateCalculator,
  INITIAL_CALCULATOR_STATE,
  inputDecimal,
  inputDigit,
  inputOperator,
  toggleSign,
} from './calculator';
import {executeTerminalCommand, formatTerminalPath} from './terminal';
import {parseBackup, serializeBackup} from './backup';
import {
  createDefaultBudgetSheet,
  evaluateCell,
  matrixToSheetCells,
  sheetToCsv,
} from './spreadsheet';
import {
  buildSearchUrl,
  DEFAULT_AI_ROUTINES,
  formatRoutineInterval,
  isRoutineDue,
} from './autopilot';
import {evaluateScientificExpression} from './scientificCalc';
import {convertUnitValue} from './unitConverter';
import {
  analyzePasswordStrength,
  analyzeUrlSafety,
  calculateSubnet,
  decodeBase64,
  encodeBase64,
  generateSecurePassword,
} from './cyberTools';

test('filesystem creates folders, rejects duplicates, renames, trashes and restores', () => {
  const res1 = createFolder(INITIAL_FILES, ROOT_FOLDER_IDS.DOCUMENTS, 'Projetos');
  assert.equal(res1.error, undefined);
  assert.ok(res1.created);

  const dup = createFolder(res1.nodes, ROOT_FOLDER_IDS.DOCUMENTS, 'projetos');
  assert.ok(dup.error);

  const fileRes = createFile(res1.nodes, res1.created.id, 'Resumo.txt', 'text', {
    content: 'Conteúdo inicial',
  });
  assert.ok(fileRes.created);

  const renamed = renameNode(fileRes.nodes, fileRes.created.id, 'Resumo Final.txt');
  assert.equal(renamed.error, undefined);
  const children = getChildren(renamed.nodes, res1.created.id);
  assert.equal(children.length, 1);
  assert.equal(children[0].name, 'Resumo Final.txt');

  const updated = updateTextFileContent(renamed.nodes, fileRes.created.id, 'Texto atualizado');
  assert.equal(updated.find((n) => n.id === fileRes.created!.id)?.content, 'Texto atualizado');

  const trashed = moveToTrash(updated, res1.created.id);
  assert.equal(trashed.error, undefined);
  assert.equal(
    getChildren(trashed.nodes, ROOT_FOLDER_IDS.DOCUMENTS).some((n) => n.id === res1.created!.id),
    false
  );
  const topTrash = getTrashedTopLevelNodes(trashed.nodes);
  assert.equal(topTrash.length, 1);
  assert.equal(topTrash[0].id, res1.created.id);

  const restored = restoreFromTrash(trashed.nodes, res1.created.id);
  assert.equal(getChildren(restored, res1.created.id).length, 1);

  const trashedAgain = moveToTrash(restored, res1.created.id);
  const emptied = emptyTrash(trashedAgain.nodes);
  assert.equal(emptied.some((n) => n.id === res1.created!.id), false);
});

test('filesystem protects core system folders and computes breadcrumbs/sizes', () => {
  const renameProtected = renameNode(INITIAL_FILES, ROOT_FOLDER_IDS.DOCUMENTS, 'Outro');
  assert.ok(renameProtected.error);
  const trashProtected = moveToTrash(INITIAL_FILES, ROOT_FOLDER_IDS.DOCUMENTS);
  assert.ok(trashProtected.error);

  const crumbs = getBreadcrumbs(INITIAL_FILES, ROOT_FOLDER_IDS.DOCUMENTS);
  assert.equal(crumbs.length, 2);
  assert.equal(crumbs[1].name, 'Documentos');
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(1536), '1.5 KB');

  const deletedProtected = deletePermanently(INITIAL_FILES, ROOT_FOLDER_IDS.DOCUMENTS);
  assert.equal(deletedProtected.length, INITIAL_FILES.length);
});

test('window manager opens, snaps left/right, resizes, focuses, minimizes, maximizes, drags, and closes', () => {
  const calcDef = OS_APPS.find((a) => a.id === 'calculator')!;
  const notesDef = OS_APPS.find((a) => a.id === 'notepad')!;
  const desktop = {width: 1440, height: 900};

  let wins = openAppWindow([], calcDef, desktop);
  assert.equal(wins.length, 1);
  assert.equal(wins[0].maximized, false);

  wins = openAppWindow(wins, notesDef, desktop);
  assert.equal(wins.length, 2);
  assert.equal(getTopFocusedWindowId(wins), wins[1].id);

  wins = snapWindow(wins, wins[0].id, 'left', desktop);
  assert.equal(wins[0].snap, 'left');
  assert.equal(wins[0].x, 0);
  assert.equal(wins[0].width, 720);

  wins = snapWindow(wins, wins[1].id, 'right', desktop);
  assert.equal(wins[1].snap, 'right');
  assert.equal(wins[1].x, 720);

  wins = resizeWindow(wins, wins[0].id, 520, 440, desktop);
  assert.equal(wins[0].width, 520);
  assert.equal(wins[0].height, 440);
  assert.equal(wins[0].snap, 'none');

  wins = focusWindow(wins, wins[0].id);
  assert.equal(getTopFocusedWindowId(wins), wins[0].id);

  wins = moveWindow(wins, wins[0].id, -5000, -50, desktop);
  assert.equal(wins[0].y, 0);
  assert.ok(wins[0].x >= -wins[0].width + 120);

  wins = minimizeWindow(wins, wins[0].id);
  assert.equal(wins[0].minimized, true);
  assert.equal(getTopFocusedWindowId(wins), wins[1].id);

  wins = toggleMaximizeWindow(wins, wins[0].id);
  assert.equal(wins[0].maximized, true);
  assert.equal(wins[0].minimized, false);

  wins = closeWindow(wins, wins[0].id);
  assert.equal(wins.length, 1);

  const mobileWins = openAppWindow([], calcDef, {width: 390, height: 844});
  assert.equal(mobileWins[0].maximized, true);
});

test('calculator computes chained arithmetic, decimals, percent, sign, and guards division by zero', () => {
  let s = INITIAL_CALCULATOR_STATE;
  s = inputDigit(s, '1');
  s = inputDigit(s, '2');
  s = inputOperator(s, '×');
  s = inputDigit(s, '8');
  s = evaluateCalculator(s);
  assert.equal(s.display, '96');
  assert.equal(s.history.length, 1);

  s = inputOperator(s, '÷');
  s = inputDigit(s, '0');
  s = evaluateCalculator(s);
  assert.equal(s.display, 'Erro');
  assert.equal(s.error, 'Divisão por zero');

  s = clearCalculator(s);
  s = inputDigit(s, '5');
  s = inputDecimal(s);
  s = inputDigit(s, '5');
  s = toggleSign(s);
  assert.equal(s.display, '-5.5');
  s = applyPercent(s);
  assert.equal(s.display, '-0.055');
});

test('terminal parses ls, cd, mkdir, open, theme, and reports unknown commands', () => {
  assert.equal(formatTerminalPath(INITIAL_FILES, ROOT_FOLDER_IDS.ROOT), '/');
  const cdRes = executeTerminalCommand('cd Documentos', INITIAL_FILES, ROOT_FOLDER_IDS.ROOT);
  assert.equal(cdRes.nextFolderId, ROOT_FOLDER_IDS.DOCUMENTS);
  assert.equal(formatTerminalPath(INITIAL_FILES, cdRes.nextFolderId!), '/Documentos');

  const lsRes = executeTerminalCommand('ls', INITIAL_FILES, ROOT_FOLDER_IDS.DOCUMENTS);
  assert.ok(lsRes.output.some((l) => l.includes('Guia Rápido NEXUS.txt')));

  const mkdirRes = executeTerminalCommand('mkdir Faculdade', INITIAL_FILES, ROOT_FOLDER_IDS.DOCUMENTS);
  assert.deepEqual(mkdirRes.action, {
    type: 'mkdir',
    parentId: ROOT_FOLDER_IDS.DOCUMENTS,
    name: 'Faculdade',
  });

  const openRes = executeTerminalCommand('open calculadora', INITIAL_FILES, ROOT_FOLDER_IDS.ROOT);
  assert.deepEqual(openRes.action, {type: 'open', appId: 'calculator'});

  const themeRes = executeTerminalCommand('theme light', INITIAL_FILES, ROOT_FOLDER_IDS.ROOT);
  assert.deepEqual(themeRes.action, {type: 'theme', mode: 'light'});
});

test('backup serialization roundtrips valid OS state and rejects invalid JSON payloads', () => {
  const raw = serializeBackup({
    settings: {...DEFAULT_SETTINGS, lockPin: '2580'},
    files: INITIAL_FILES,
    downloads: INITIAL_DOWNLOADS,
    tasks: INITIAL_TASKS,
  });

  const parsed = parseBackup(raw);
  assert.equal(parsed.error, undefined);
  assert.equal(parsed.payload?.settings.lockPin, '2580');
  assert.equal(parsed.payload?.tasks.length, INITIAL_TASKS.length);

  const badFormat = parseBackup('{"format":"other"}');
  assert.ok(badFormat.error);

  const badJson = parseBackup('{broken');
  assert.ok(badJson.error);
});

test('spreadsheet evaluates SOMA, MEDIA, MIN, MAX, CONT, SE, arithmetic, cycle and division guards', () => {
  const sheet = createDefaultBudgetSheet();
  assert.equal(evaluateCell(sheet.cells, 'B7'), 3780);
  assert.equal(evaluateCell(sheet.cells, 'C7'), 3620);
  assert.equal(evaluateCell(sheet.cells, 'D7'), 160);
  assert.equal(evaluateCell(sheet.cells, 'B8'), 756);

  const customCells: Record<string, string> = {
    A1: '10',
    A2: '20',
    A3: '30',
    B1: '=MIN(A1:A3)',
    B2: '=MAX(A1:A3)',
    B3: '=CONT(A1:A3)',
    B4: '=SE(A3>25; "Alto"; "Baixo")',
    B5: '=(A1+A2)*2',
    C1: '=A1/0',
    D1: '=D2',
    D2: '=D1',
  };
  assert.equal(evaluateCell(customCells, 'B1'), 10);
  assert.equal(evaluateCell(customCells, 'B2'), 30);
  assert.equal(evaluateCell(customCells, 'B3'), 3);
  assert.equal(evaluateCell(customCells, 'B4'), 'Alto');
  assert.equal(evaluateCell(customCells, 'B5'), 60);
  assert.equal(evaluateCell(customCells, 'C1'), '#DIV/0!');
  assert.equal(evaluateCell(customCells, 'D1'), '#CICLO!');

  const csv = sheetToCsv(sheet);
  assert.ok(csv.includes('Categoria,Previsto,Realizado,Diferença'));
  assert.ok(csv.includes('TOTAL,3780,3620,160'));

  const converted = matrixToSheetCells([
    ['Item', 'Valor'],
    ['Café', '15'],
  ]);
  assert.equal(converted.cells.A1, 'Item');
  assert.equal(converted.cells.B2, '15');
});

test('autopilot evaluates routine schedules, formats intervals, and builds safe search URLs', () => {
  assert.ok(DEFAULT_AI_ROUTINES.length >= 3);
  const now = 1_700_000_000_000;

  assert.equal(
    isRoutineDue({...DEFAULT_AI_ROUTINES[0], enabled: false, lastRunAt: now - 120 * 60_000}, now),
    false
  );
  assert.equal(
    isRoutineDue({...DEFAULT_AI_ROUTINES[0], enabled: true, lastRunAt: null}, now),
    false
  );
  assert.equal(
    isRoutineDue({...DEFAULT_AI_ROUTINES[0], enabled: true, intervalMinutes: 60, lastRunAt: now - 30 * 60_000}, now),
    false
  );
  assert.equal(
    isRoutineDue({...DEFAULT_AI_ROUTINES[0], enabled: true, intervalMinutes: 60, lastRunAt: now - 60 * 60_000}, now),
    true
  );

  assert.equal(formatRoutineInterval(15), 'A cada 15 min');
  assert.equal(formatRoutineInterval(60), 'A cada 1 hora');
  assert.equal(formatRoutineInterval(360), 'A cada 6 horas');
  assert.equal(formatRoutineInterval(1440), 'Diariamente (24h)');

  assert.equal(
    buildSearchUrl('clima em São Paulo'),
    'https://www.google.com/search?q=clima%20em%20S%C3%A3o%20Paulo'
  );
  assert.equal(buildSearchUrl('https://wikipedia.org'), 'https://wikipedia.org');
  assert.equal(buildSearchUrl('buscar', 'https://news.google.com'), 'https://news.google.com');
});

test('scientific calculator evaluates trig, roots, logs, powers, factorial, and guards errors', () => {
  assert.equal(evaluateScientificExpression('sin(30)', 'DEG').value, 0.5);
  assert.equal(evaluateScientificExpression('sqrt(16) + 2^3', 'DEG').value, 12);
  assert.equal(evaluateScientificExpression('log(100)', 'DEG').value, 2);
  assert.equal(evaluateScientificExpression('5!', 'DEG').value, 120);
  assert.equal(evaluateScientificExpression('cos(0) * 4', 'RAD').value, 4);
  assert.equal(evaluateScientificExpression('(10 + 5) * 2', 'DEG').value, 30);
  assert.equal(evaluateScientificExpression('1/0', 'DEG').formatted, 'Erro');
  assert.equal(evaluateScientificExpression('sqrt(-4)', 'DEG').formatted, 'Erro');
});

test('unit converter converts length, mass, temperature, data, time, and currency', () => {
  assert.equal(convertUnitValue('length', 2, 'km', 'm'), 2000);
  assert.equal(convertUnitValue('mass', 1, 'kg', 'g'), 1000);
  assert.equal(convertUnitValue('temperature', 0, 'c', 'f'), 32);
  assert.equal(convertUnitValue('temperature', 100, 'c', 'k'), 373.15);
  assert.equal(convertUnitValue('data', 1, 'gb', 'mb'), 1024);
  assert.equal(convertUnitValue('time', 2, 'h', 'min'), 120);
  assert.equal(convertUnitValue('currency', 10, 'usd', 'brl'), 58);
});

test('cyberTools computes IPv4 subnets, password strength, URL risk, Base64, and Windows CMD aliases', () => {
  const sub = calculateSubnet('192.168.1.10', 24);
  assert.equal(sub.valid, true);
  assert.equal(sub.network, '192.168.1.0');
  assert.equal(sub.broadcast, '192.168.1.255');
  assert.equal(sub.usableHosts, 254);
  assert.equal(sub.mask, '255.255.255.0');
  assert.equal(sub.scope, 'Privado (RFC 1918)');

  const badSub = calculateSubnet('999.1.1.1', 24);
  assert.equal(badSub.valid, false);
  assert.ok(badSub.error);

  const weak = analyzePasswordStrength('1234senha');
  assert.ok(weak.score <= 2);
  assert.equal(weak.checks.noCommonPattern, false);

  const strongPass = generateSecurePassword(18);
  assert.equal(strongPass.length, 18);
  const strong = analyzePasswordStrength(strongPass);
  assert.ok(strong.score >= 3);

  const safeUrl = analyzeUrlSafety('https://hackersdobem.org.br/cursos');
  assert.equal(safeUrl.valid, true);
  assert.equal(safeUrl.riskScore, 0);

  const riskyUrl = analyzeUrlSafety('http://192.168.0.10@evil.test/login');
  assert.equal(riskyUrl.valid, true);
  assert.ok(riskyUrl.riskScore >= 60);

  const b64 = encodeBase64('Olá NEXUS Segurança!');
  assert.equal(decodeBase64(b64), 'Olá NEXUS Segurança!');

  assert.equal(executeTerminalCommand('cls', INITIAL_FILES, ROOT_FOLDER_IDS.ROOT).clear, true);
  assert.ok(
    executeTerminalCommand('dir', INITIAL_FILES, ROOT_FOLDER_IDS.DOCUMENTS).output.some((l) =>
      l.includes('Guia Rápido NEXUS.txt')
    )
  );
  assert.ok(
    executeTerminalCommand('ver', INITIAL_FILES, ROOT_FOLDER_IDS.ROOT).output.some((l) =>
      l.includes('Windows CMD')
    )
  );
  assert.ok(
    executeTerminalCommand('ipconfig', INITIAL_FILES, ROOT_FOLDER_IDS.ROOT).output.some((l) =>
      l.includes('Cyber Lab')
    )
  );
  assert.deepEqual(
    executeTerminalCommand('calc', INITIAL_FILES, ROOT_FOLDER_IDS.ROOT).action,
    {type: 'open', appId: 'calculator'}
  );
});
