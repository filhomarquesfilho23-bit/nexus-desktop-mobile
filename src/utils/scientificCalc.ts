// Safe recursive-descent scientific calculator (no eval / new Function)

export type AngleMode = 'DEG' | 'RAD';

type Token =
  | {type: 'number'; value: number}
  | {type: 'ident'; value: string}
  | {type: 'op'; value: string}
  | {type: 'lparen'}
  | {type: 'rparen'};

function tokenize(expr: string): Token[] {
  const normalized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/,/g, '.');

  const tokens: Token[] = [];
  let i = 0;

  while (i < normalized.length) {
    const ch = normalized[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      let dotCount = 0;
      while (i < normalized.length && /[0-9.]/.test(normalized[i])) {
        if (normalized[i] === '.') dotCount++;
        if (dotCount > 1) throw new Error('Número inválido');
        numStr += normalized[i++];
      }
      const value = Number(numStr);
      if (!Number.isFinite(value)) throw new Error('Número inválido');
      tokens.push({type: 'number', value});
      continue;
    }
    if (/[a-zA-Z]/.test(ch)) {
      let ident = '';
      while (i < normalized.length && /[a-zA-Z]/.test(normalized[i])) {
        ident += normalized[i++].toLowerCase();
      }
      tokens.push({type: 'ident', value: ident});
      continue;
    }
    if (ch === '(') {
      tokens.push({type: 'lparen'});
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({type: 'rparen'});
      i++;
      continue;
    }
    if ('+-*/^!%'.includes(ch)) {
      tokens.push({type: 'op', value: ch});
      i++;
      continue;
    }
    throw new Error(`Símbolo não suportado: "${ch}"`);
  }

  return tokens;
}

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || Math.floor(n) !== n) {
    throw new Error('Fatorial requer inteiro ≥ 0');
  }
  if (n > 170) throw new Error('Valor muito grande');
  let res = 1;
  for (let i = 2; i <= n; i++) res *= i;
  return res;
}

export function evaluateScientificExpression(
  expression: string,
  angleMode: AngleMode = 'DEG'
): {value?: number; formatted: string; error?: string} {
  const clean = expression.trim();
  if (!clean) return {formatted: '0'};

  try {
    const tokens = tokenize(clean);
    let pos = 0;

    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const toRad = (v: number) => (angleMode === 'DEG' ? (v * Math.PI) / 180 : v);
    const fromRad = (v: number) => (angleMode === 'DEG' ? (v * 180) / Math.PI : v);

    const parseExpression = (): number => {
      let left = parseTerm();
      while (peek()?.type === 'op' && (peek() as {type: 'op'; value: string}).value.match(/^[+-]$/)) {
        const op = (consume() as {type: 'op'; value: string}).value;
        const right = parseTerm();
        left = op === '+' ? left + right : left - right;
      }
      return left;
    };

    const parseTerm = (): number => {
      let left = parsePower();
      while (peek()?.type === 'op' && (peek() as {type: 'op'; value: string}).value.match(/^[*/]$/)) {
        const op = (consume() as {type: 'op'; value: string}).value;
        const right = parsePower();
        if (op === '*') {
          left *= right;
        } else {
          if (right === 0) throw new Error('Divisão por zero');
          left /= right;
        }
      }
      return left;
    };

    const parsePower = (): number => {
      const base = parseUnary();
      if (peek()?.type === 'op' && (peek() as {type: 'op'; value: string}).value === '^') {
        consume();
        const exponent = parsePower();
        return Math.pow(base, exponent);
      }
      return base;
    };

    const parseUnary = (): number => {
      if (peek()?.type === 'op') {
        const op = (peek() as {type: 'op'; value: string}).value;
        if (op === '-') {
          consume();
          return -parseUnary();
        }
        if (op === '+') {
          consume();
          return parseUnary();
        }
      }
      return parsePostfix();
    };

    const parsePostfix = (): number => {
      let value = parsePrimary();
      while (peek()?.type === 'op') {
        const op = (peek() as {type: 'op'; value: string}).value;
        if (op === '!') {
          consume();
          value = factorial(value);
        } else if (op === '%') {
          consume();
          value /= 100;
        } else {
          break;
        }
      }
      return value;
    };

    const parsePrimary = (): number => {
      const tok = peek();
      if (!tok) throw new Error('Expressão incompleta');

      if (tok.type === 'number') {
        consume();
        return tok.value;
      }

      if (tok.type === 'lparen') {
        consume();
        const val = parseExpression();
        if (peek()?.type !== 'rparen') throw new Error('Parênteses não fechado');
        consume();
        return val;
      }

      if (tok.type === 'ident') {
        consume();
        if (tok.value === 'pi') return Math.PI;
        if (tok.value === 'e') return Math.E;

        // Function call
        let arg: number;
        if (peek()?.type === 'lparen') {
          consume();
          arg = parseExpression();
          if (peek()?.type !== 'rparen') throw new Error('Parênteses não fechado');
          consume();
        } else {
          arg = parsePrimary();
        }

        switch (tok.value) {
          case 'sin':
          case 'sen':
            return Math.sin(toRad(arg));
          case 'cos':
            return Math.cos(toRad(arg));
          case 'tan':
          case 'tg':
            return Math.tan(toRad(arg));
          case 'asin':
          case 'asen':
            return fromRad(Math.asin(arg));
          case 'acos':
            return fromRad(Math.acos(arg));
          case 'atan':
          case 'atg':
            return fromRad(Math.atan(arg));
          case 'sqrt':
          case 'raiz':
            if (arg < 0) throw new Error('Raiz de número negativo');
            return Math.sqrt(arg);
          case 'cbrt':
            return Math.cbrt(arg);
          case 'log':
            if (arg <= 0) throw new Error('Logaritmo inválido');
            return Math.log10(arg);
          case 'ln':
            if (arg <= 0) throw new Error('Logaritmo inválido');
            return Math.log(arg);
          case 'abs':
            return Math.abs(arg);
          case 'exp':
            return Math.exp(arg);
          default:
            throw new Error(`Função desconhecida: ${tok.value}`);
        }
      }

      throw new Error('Expressão inválida');
    };

    const result = parseExpression();
    if (pos < tokens.length) throw new Error('Sintaxe inválida');
    if (!Number.isFinite(result)) throw new Error('Resultado indefinido');

    const rounded = Math.abs(result) < 1e-12 ? 0 : Number(result.toPrecision(12));
    return {
      value: rounded,
      formatted: String(rounded),
    };
  } catch (err) {
    return {
      formatted: 'Erro',
      error: err instanceof Error ? err.message : 'Expressão inválida',
    };
  }
}
