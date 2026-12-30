export type Operator = '+' | '-' | '×' | '÷';

export interface CalculatorState {
  display: string;
  previousValue: number | null;
  operator: Operator | null;
  waitingForOperand: boolean;
  expression: string;
  history: Array<{expression: string; result: string}>;
  error: string | null;
}

export const INITIAL_CALCULATOR_STATE: CalculatorState = {
  display: '0',
  previousValue: null,
  operator: null,
  waitingForOperand: false,
  expression: '',
  history: [],
  error: null,
};

function formatResult(num: number): string {
  if (!Number.isFinite(num)) return 'Erro';
  const rounded = Math.round(num * 1e10) / 1e10;
  return String(rounded);
}

function compute(left: number, right: number, op: Operator): number | null {
  switch (op) {
    case '+':
      return left + right;
    case '-':
      return left - right;
    case '×':
      return left * right;
    case '÷':
      if (right === 0) return null;
      return left / right;
  }
}

export function inputDigit(state: CalculatorState, digit: string): CalculatorState {
  if (state.error) {
    return {...INITIAL_CALCULATOR_STATE, display: digit, history: state.history};
  }
  if (state.waitingForOperand) {
    return {
      ...state,
      display: digit,
      waitingForOperand: false,
    };
  }
  if (state.display.replace('-', '').length >= 14) {
    return state;
  }
  return {
    ...state,
    display: state.display === '0' ? digit : state.display + digit,
  };
}

export function inputDecimal(state: CalculatorState): CalculatorState {
  if (state.error) {
    return {...INITIAL_CALCULATOR_STATE, display: '0.', history: state.history};
  }
  if (state.waitingForOperand) {
    return {...state, display: '0.', waitingForOperand: false};
  }
  if (state.display.includes('.')) return state;
  return {...state, display: state.display + '.'};
}

export function inputOperator(state: CalculatorState, nextOp: Operator): CalculatorState {
  if (state.error) return state;
  const inputValue = parseFloat(state.display);

  if (state.previousValue === null) {
    return {
      ...state,
      previousValue: inputValue,
      operator: nextOp,
      waitingForOperand: true,
      expression: `${formatResult(inputValue)} ${nextOp}`,
    };
  }

  if (state.waitingForOperand) {
    return {
      ...state,
      operator: nextOp,
      expression: `${formatResult(state.previousValue)} ${nextOp}`,
    };
  }

  if (state.operator) {
    const result = compute(state.previousValue, inputValue, state.operator);
    if (result === null) {
      return {
        ...INITIAL_CALCULATOR_STATE,
        display: 'Erro',
        error: 'Divisão por zero',
        history: state.history,
      };
    }
    const formatted = formatResult(result);
    return {
      ...state,
      display: formatted,
      previousValue: result,
      operator: nextOp,
      waitingForOperand: true,
      expression: `${formatted} ${nextOp}`,
    };
  }

  return state;
}

export function evaluateCalculator(state: CalculatorState): CalculatorState {
  if (state.error || state.operator === null || state.previousValue === null) {
    return state;
  }
  const right = parseFloat(state.display);
  const result = compute(state.previousValue, right, state.operator);
  if (result === null) {
    return {
      ...INITIAL_CALCULATOR_STATE,
      display: 'Erro',
      error: 'Divisão por zero',
      history: state.history,
    };
  }
  const formatted = formatResult(result);
  const expr = `${formatResult(state.previousValue)} ${state.operator} ${formatResult(right)}`;
  return {
    display: formatted,
    previousValue: null,
    operator: null,
    waitingForOperand: true,
    expression: `${expr} =`,
    history: [{expression: expr, result: formatted}, ...state.history].slice(0, 12),
    error: null,
  };
}

export function applyPercent(state: CalculatorState): CalculatorState {
  if (state.error) return state;
  const val = parseFloat(state.display) / 100;
  return {...state, display: formatResult(val)};
}

export function toggleSign(state: CalculatorState): CalculatorState {
  if (state.error || state.display === '0') return state;
  return {
    ...state,
    display: state.display.startsWith('-') ? state.display.slice(1) : `-${state.display}`,
  };
}

export function backspaceCalculator(state: CalculatorState): CalculatorState {
  if (state.error || state.waitingForOperand) return state;
  if (state.display.length <= 1 || (state.display.length === 2 && state.display.startsWith('-'))) {
    return {...state, display: '0'};
  }
  return {...state, display: state.display.slice(0, -1)};
}

export function clearCalculator(state: CalculatorState): CalculatorState {
  return {...INITIAL_CALCULATOR_STATE, history: state.history};
}
