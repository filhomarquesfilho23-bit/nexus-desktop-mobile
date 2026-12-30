export interface CellStyle {
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  format?: 'general' | 'currency' | 'percent';
}

export interface SheetTab {
  id: string;
  name: string;
  rows: number;
  cols: number;
  cells: Record<string, string>; // key e.g. "A1" -> raw value or formula "=SUM(B2:B5)"
  styles: Record<string, CellStyle>;
}

export function colIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColIndex(letters: string): number {
  let result = 0;
  const upper = letters.toUpperCase();
  for (let i = 0; i < upper.length; i++) {
    result = result * 26 + (upper.charCodeAt(i) - 64);
  }
  return result - 1;
}

export function parseCellRef(ref: string): {col: number; row: number} | null {
  const match = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
  if (!match) return null;
  const col = letterToColIndex(match[1]);
  const row = parseInt(match[2], 10) - 1;
  if (col < 0 || row < 0) return null;
  return {col, row};
}

export function cellKey(col: number, row: number): string {
  return `${colIndexToLetter(col)}${row + 1}`;
}

export function expandRange(startRef: string, endRef: string): string[] {
  const start = parseCellRef(startRef);
  const end = parseCellRef(endRef);
  if (!start || !end) return [];
  const c1 = Math.min(start.col, end.col);
  const c2 = Math.max(start.col, end.col);
  const r1 = Math.min(start.row, end.row);
  const r2 = Math.max(start.row, end.row);
  const keys: string[] = [];
  for (let r = r1; r <= r2; r++) {
    for (let c = c1; c <= c2; c++) {
      keys.push(cellKey(c, r));
    }
  }
  return keys;
}

function toNumber(val: string | number): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  const cleaned = val.trim().replace(/\s+/g, '');
  if (!cleaned) return 0;
  const normalized = cleaned.replace(/^R\$/i, '').replace(/%$/, '').replace(',', '.');
  const num = Number(normalized);
  return Number.isFinite(num) ? num : 0;
}

function safeEvalArithmetic(expr: string): number {
  // Tokenize numbers, operators (+, -, *, /, ^), and parentheses safely without eval()
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        numStr += expr[i++];
      }
      tokens.push(numStr);
      continue;
    }
    throw new Error('Token inválido');
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseFactor();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('DIV0');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parseFactor = (): number => {
    if (peek() === '+') {
      consume();
      return parseFactor();
    }
    if (peek() === '-') {
      consume();
      return -parseFactor();
    }
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (peek() !== ')') throw new Error('Parêntese');
      consume();
      return val;
    }
    const tok = consume();
    if (tok === undefined) throw new Error('Incompleto');
    const n = Number(tok);
    if (!Number.isFinite(n)) throw new Error('NaN');
    return n;
  };

  const value = parseExpression();
  if (pos !== tokens.length) throw new Error('Sintaxe');
  return value;
}

export function evaluateCell(
  cells: Record<string, string>,
  key: string,
  visited: Set<string> = new Set()
): string | number {
  const upperKey = key.toUpperCase();
  const raw = cells[upperKey];
  if (raw === undefined || raw === '') return '';
  if (!raw.startsWith('=')) {
    const trimmed = raw.trim();
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
    return raw;
  }

  if (visited.has(upperKey)) return '#CICLO!';
  const nextVisited = new Set(visited);
  nextVisited.add(upperKey);

  const formula = raw.slice(1).trim();
  if (!formula) return '';

  try {
    // Handle IF / SE(cond, trueVal, falseVal)
    const ifMatch = /^(?:IF|SE)\((.+)\)$/i.exec(formula);
    if (ifMatch) {
      const parts = ifMatch[1].split(/[;,]/).map((p) => p.trim());
      if (parts.length === 3) {
        const condMatch = /^(.+?)(>=|<=|<>|!=|=|>|<)(.+)$/.exec(parts[0]);
        if (condMatch) {
          const resolveOperand = (op: string) => {
            const cleaned = op.trim().replace(/^"|"$/g, '');
            if (/^[A-Z]+\d+$/i.test(cleaned)) {
              return evaluateCell(cells, cleaned, nextVisited);
            }
            return /^-?\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : cleaned;
          };
          const a = resolveOperand(condMatch[1]);
          const b = resolveOperand(condMatch[3]);
          const op = condMatch[2];
          const na = toNumber(a);
          const nb = toNumber(b);
          let pass = false;
          if (op === '>') pass = na > nb;
          else if (op === '<') pass = na < nb;
          else if (op === '>=') pass = na >= nb;
          else if (op === '<=') pass = na <= nb;
          else if (op === '=') pass = String(a) === String(b) || na === nb;
          else if (op === '<>' || op === '!=') pass = String(a) !== String(b);
          const chosen = (pass ? parts[1] : parts[2]).replace(/^"|"$/g, '');
          return /^-?\d+(\.\d+)?$/.test(chosen) ? Number(chosen) : chosen;
        }
      }
    }

    // Replace aggregate functions SUM/SOMA, AVERAGE/MEDIA, MIN, MAX, COUNT/CONT
    const expanded = formula.replace(
      /\b(SUM|SOMA|AVERAGE|MEDIA|MÉDIA|MIN|MAX|COUNT|CONT)\(([^)]+)\)/gi,
      (_match, fnName: string, argsStr: string) => {
        const nums: number[] = [];
        const nonEmptyCount: number[] = [];
        const args = argsStr.split(/[;,]/).map((a) => a.trim());
        for (const arg of args) {
          if (arg.includes(':')) {
            const [s, e] = arg.split(':');
            for (const ref of expandRange(s, e)) {
              const v = evaluateCell(cells, ref, nextVisited);
              if (v !== '') {
                nonEmptyCount.push(1);
                nums.push(toNumber(v));
              }
            }
          } else if (/^[A-Z]+\d+$/i.test(arg)) {
            const v = evaluateCell(cells, arg, nextVisited);
            if (v !== '') {
              nonEmptyCount.push(1);
              nums.push(toNumber(v));
            }
          } else if (arg !== '') {
            nonEmptyCount.push(1);
            nums.push(toNumber(arg));
          }
        }

        const fn = fnName.toUpperCase();
        if (fn === 'SUM' || fn === 'SOMA') {
          return String(nums.reduce((acc, n) => acc + n, 0));
        }
        if (fn === 'AVERAGE' || fn === 'MEDIA' || fn === 'MÉDIA') {
          return nums.length === 0
            ? '0'
            : String(nums.reduce((acc, n) => acc + n, 0) / nums.length);
        }
        if (fn === 'MIN') {
          return nums.length === 0 ? '0' : String(Math.min(...nums));
        }
        if (fn === 'MAX') {
          return nums.length === 0 ? '0' : String(Math.max(...nums));
        }
        if (fn === 'COUNT' || fn === 'CONT') {
          return String(nonEmptyCount.length);
        }
        return '0';
      }
    );

    // Replace individual cell references like A1, B12
    const withValues = expanded.replace(/\b([A-Z]+\d+)\b/gi, (ref) => {
      const v = evaluateCell(cells, ref, nextVisited);
      if (v === '#CICLO!') throw new Error('CYCLE');
      if (v === '#DIV/0!') throw new Error('DIV0');
      if (v === '#ERRO!') throw new Error('ERR');
      return String(toNumber(v));
    });

    const result = safeEvalArithmetic(withValues);
    return Math.round(result * 1000000) / 1000000;
  } catch (err) {
    if (err instanceof Error && err.message === 'CYCLE') return '#CICLO!';
    if (err instanceof Error && err.message === 'DIV0') return '#DIV/0!';
    return '#ERRO!';
  }
}

export function formatCellDisplay(value: string | number, style?: CellStyle): string {
  if (value === '') return '';
  if (typeof value === 'number') {
    if (style?.format === 'currency') {
      return value.toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
    }
    if (style?.format === 'percent') {
      return `${(value * 100).toFixed(1)}%`;
    }
    return Number.isInteger(value) ? String(value) : value.toLocaleString('pt-BR', {maximumFractionDigits: 2});
  }
  return value;
}

export function sheetToMatrix(sheet: SheetTab, evaluated = false): string[][] {
  const matrix: string[][] = [];
  for (let r = 0; r < sheet.rows; r++) {
    const row: string[] = [];
    for (let c = 0; c < sheet.cols; c++) {
      const key = cellKey(c, r);
      if (evaluated) {
        const val = evaluateCell(sheet.cells, key);
        row.push(String(val));
      } else {
        row.push(sheet.cells[key] ?? '');
      }
    }
    matrix.push(row);
  }
  // Trim trailing empty rows
  while (matrix.length > 1 && matrix[matrix.length - 1].every((cell) => cell === '')) {
    matrix.pop();
  }
  return matrix;
}

export function matrixToSheetCells(rows: string[][]): {
  rows: number;
  cols: number;
  cells: Record<string, string>;
} {
  const maxCols = Math.max(8, ...rows.map((r) => r.length));
  const maxRows = Math.max(16, rows.length + 4);
  const cells: Record<string, string> = {};
  rows.forEach((row, r) => {
    row.forEach((val, c) => {
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        cells[cellKey(c, r)] = String(val);
      }
    });
  });
  return {rows: maxRows, cols: maxCols, cells};
}

export function sheetToCsv(sheet: SheetTab): string {
  const matrix = sheetToMatrix(sheet, true);
  return matrix
    .map((row) =>
      row
        .map((cell) => {
          const s = String(cell ?? '');
          return s.includes(',') || s.includes('"') || s.includes('\n')
            ? `"${s.replace(/"/g, '""')}"`
            : s;
        })
        .join(',')
    )
    .join('\n');
}

export function createDefaultBudgetSheet(): SheetTab {
  return {
    id: 'sheet-1',
    name: 'Orçamento',
    rows: 18,
    cols: 8,
    cells: {
      A1: 'Categoria',
      B1: 'Previsto',
      C1: 'Realizado',
      D1: 'Diferença',
      A2: 'Moradia',
      B2: '1800',
      C2: '1800',
      D2: '=B2-C2',
      A3: 'Alimentação',
      B3: '950',
      C3: '890',
      D3: '=B3-C3',
      A4: 'Transporte',
      B4: '420',
      C4: '380',
      D4: '=B4-C4',
      A5: 'Internet & Tech',
      B5: '260',
      C5: '260',
      D5: '=B5-C5',
      A6: 'Lazer',
      B6: '350',
      C6: '290',
      D6: '=B6-C6',
      A7: 'TOTAL',
      B7: '=SOMA(B2:B6)',
      C7: '=SOMA(C2:C6)',
      D7: '=SOMA(D2:D6)',
      A8: 'MÉDIA',
      B8: '=MEDIA(B2:B6)',
      C8: '=MEDIA(C2:C6)',
      D8: '=MEDIA(D2:D6)',
    },
    styles: {
      A1: {bold: true},
      B1: {bold: true, align: 'right'},
      C1: {bold: true, align: 'right'},
      D1: {bold: true, align: 'right'},
      B2: {format: 'currency', align: 'right'},
      C2: {format: 'currency', align: 'right'},
      D2: {format: 'currency', align: 'right'},
      B3: {format: 'currency', align: 'right'},
      C3: {format: 'currency', align: 'right'},
      D3: {format: 'currency', align: 'right'},
      B4: {format: 'currency', align: 'right'},
      C4: {format: 'currency', align: 'right'},
      D4: {format: 'currency', align: 'right'},
      B5: {format: 'currency', align: 'right'},
      C5: {format: 'currency', align: 'right'},
      D5: {format: 'currency', align: 'right'},
      B6: {format: 'currency', align: 'right'},
      C6: {format: 'currency', align: 'right'},
      D6: {format: 'currency', align: 'right'},
      A7: {bold: true},
      B7: {bold: true, format: 'currency', align: 'right'},
      C7: {bold: true, format: 'currency', align: 'right'},
      D7: {bold: true, format: 'currency', align: 'right'},
      A8: {italic: true},
      B8: {format: 'currency', align: 'right'},
      C8: {format: 'currency', align: 'right'},
      D8: {format: 'currency', align: 'right'},
    },
  };
}
