import React, {useMemo, useState} from 'react';
import {ArrowLeftRight, Delete, History} from 'lucide-react';
import {
  applyPercent,
  backspaceCalculator,
  clearCalculator,
  evaluateCalculator,
  INITIAL_CALCULATOR_STATE,
  inputDecimal,
  inputDigit,
  inputOperator,
  Operator,
  toggleSign,
} from '../../utils/calculator';
import {AngleMode, evaluateScientificExpression} from '../../utils/scientificCalc';
import {
  CONVERTER_CATEGORIES,
  ConverterCategoryId,
  convertUnitValue,
} from '../../utils/unitConverter';
import {useOS} from '../../context/OSContext';
import {playSystemSound} from '../../utils/sound';

type CalcTab = 'standard' | 'scientific' | 'converter';

export const CalculatorApp: React.FC = () => {
  const {settings} = useOS();
  const [tab, setTab] = useState<CalcTab>('standard');

  // Standard state
  const [state, setState] = useState(INITIAL_CALCULATOR_STATE);
  const [showHistory, setShowHistory] = useState(false);

  // Scientific state
  const [sciExpr, setSciExpr] = useState('');
  const [sciResult, setSciResult] = useState('0');
  const [sciError, setSciError] = useState<string | null>(null);
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');

  // Converter state
  const [convCatId, setConvCatId] = useState<ConverterCategoryId>('length');
  const [convAmount, setConvAmount] = useState('1');
  const [fromUnit, setFromUnit] = useState('km');
  const [toUnit, setToUnit] = useState('m');

  const activeCategory = useMemo(
    () => CONVERTER_CATEGORIES.find((c) => c.id === convCatId) ?? CONVERTER_CATEGORIES[0],
    [convCatId]
  );

  const convertedOutput = useMemo(() => {
    const n = Number(convAmount.replace(',', '.'));
    if (!Number.isFinite(n)) return '0';
    return String(convertUnitValue(convCatId, n, fromUnit, toUnit));
  }, [convCatId, convAmount, fromUnit, toUnit]);

  const tap = (fn: () => void) => {
    playSystemSound('click', settings.soundEnabled);
    fn();
  };

  const keys: Array<{
    label: string;
    aria: string;
    variant?: 'op' | 'fn' | 'eq' | 'num';
    span2?: boolean;
    onClick: () => void;
  }> = [
    {label: 'C', aria: 'Limpar tudo', variant: 'fn', onClick: () => setState(clearCalculator)},
    {label: '±', aria: 'Inverter sinal', variant: 'fn', onClick: () => setState(toggleSign)},
    {label: '%', aria: 'Porcentagem', variant: 'fn', onClick: () => setState(applyPercent)},
    {
      label: '÷',
      aria: 'Dividir',
      variant: 'op',
      onClick: () => setState((s) => inputOperator(s, '÷')),
    },
    {label: '7', aria: '7', onClick: () => setState((s) => inputDigit(s, '7'))},
    {label: '8', aria: '8', onClick: () => setState((s) => inputDigit(s, '8'))},
    {label: '9', aria: '9', onClick: () => setState((s) => inputDigit(s, '9'))},
    {
      label: '×',
      aria: 'Multiplicar',
      variant: 'op',
      onClick: () => setState((s) => inputOperator(s, '×')),
    },
    {label: '4', aria: '4', onClick: () => setState((s) => inputDigit(s, '4'))},
    {label: '5', aria: '5', onClick: () => setState((s) => inputDigit(s, '5'))},
    {label: '6', aria: '6', onClick: () => setState((s) => inputDigit(s, '6'))},
    {
      label: '-',
      aria: 'Subtrair',
      variant: 'op',
      onClick: () => setState((s) => inputOperator(s, '-')),
    },
    {label: '1', aria: '1', onClick: () => setState((s) => inputDigit(s, '1'))},
    {label: '2', aria: '2', onClick: () => setState((s) => inputDigit(s, '2'))},
    {label: '3', aria: '3', onClick: () => setState((s) => inputDigit(s, '3'))},
    {
      label: '+',
      aria: 'Somar',
      variant: 'op',
      onClick: () => setState((s) => inputOperator(s, '+')),
    },
    {label: '0', aria: '0', span2: true, onClick: () => setState((s) => inputDigit(s, '0'))},
    {label: '.', aria: 'Ponto decimal', onClick: () => setState(inputDecimal)},
    {label: '=', aria: 'Calcular resultado', variant: 'eq', onClick: () => setState(evaluateCalculator)},
  ];

  const handleStandardKeyDown = (e: React.KeyboardEvent) => {
    if (tab !== 'standard') return;
    if (e.key >= '0' && e.key <= '9') {
      setState((s) => inputDigit(s, e.key));
    } else if (e.key === '.' || e.key === ',') {
      setState(inputDecimal);
    } else if (e.key === '+' || e.key === '-') {
      setState((s) => inputOperator(s, e.key as Operator));
    } else if (e.key === '*') {
      setState((s) => inputOperator(s, '×'));
    } else if (e.key === '/') {
      e.preventDefault();
      setState((s) => inputOperator(s, '÷'));
    } else if (e.key === 'Enter' || e.key === '=') {
      e.preventDefault();
      setState(evaluateCalculator);
    } else if (e.key === 'Backspace') {
      setState(backspaceCalculator);
    } else if (e.key === 'Escape') {
      setState(clearCalculator);
    }
  };

  const evalSci = () => {
    const res = evaluateScientificExpression(sciExpr, angleMode);
    setSciResult(res.formatted);
    setSciError(res.error ?? null);
  };

  const sciButtons = [
    'sin(', 'cos(', 'tan(', 'log(', 'ln(',
    'sqrt(', '^', '(', ')', '!',
    'π', 'e', '7', '8', '9',
    '÷', '×', '4', '5', '6',
    '-', '+', '1', '2', '3',
    '0', '.', '%', 'C', '=',
  ];

  const handleChangeCategory = (nextCatId: ConverterCategoryId) => {
    setConvCatId(nextCatId);
    const cat = CONVERTER_CATEGORIES.find((c) => c.id === nextCatId);
    if (cat && cat.units.length >= 2) {
      setFromUnit(cat.units[0].id);
      setToUnit(cat.units[1].id);
    }
  };

  return (
    <div
      tabIndex={0}
      onKeyDown={handleStandardKeyDown}
      className="flex-1 flex flex-col p-3 sm:p-4 bg-slate-50 dark:bg-[#070B14] focus:outline-none overflow-hidden gap-3"
    >
      {/* Mode Switcher */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 shrink-0">
        {(
          [
            {id: 'standard', label: 'Padrão'},
            {id: 'scientific', label: 'Científica'},
            {id: 'converter', label: 'Conversor'},
          ] as Array<{id: CalcTab; label: string}>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`h-8 rounded-lg text-xs font-semibold transition-all ${
              tab === t.id
                ? 'nexus-accent-bg text-slate-950'
                : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-white/5'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'standard' && (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="rounded-2xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 p-4 mb-3">
            <div className="flex items-center justify-between gap-2 mb-1">
              <button
                type="button"
                onClick={() => setShowHistory((h) => !h)}
                aria-label="Alternar histórico da calculadora"
                className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-sky-500 transition-colors"
              >
                <History size={14} />
                <span>Histórico ({state.history.length})</span>
              </button>
              <button
                type="button"
                onClick={() => tap(() => setState(backspaceCalculator))}
                aria-label="Apagar último dígito"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <Delete size={15} />
              </button>
            </div>

            <div className="h-5 text-right text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate">
              {state.error ? state.error : state.expression}
            </div>
            <div
              data-testid="calculator-display"
              className="text-right text-3xl sm:text-4xl font-semibold font-mono tabular-nums tracking-tight text-slate-900 dark:text-slate-50 truncate mt-1"
            >
              {state.display}
            </div>
          </div>

          {showHistory ? (
            <div className="flex-1 overflow-y-auto nexus-scroll space-y-2 py-1">
              {state.history.length === 0 ? (
                <p className="text-center text-xs text-slate-500 py-8">
                  Nenhum cálculo registrado nesta sessão.
                </p>
              ) : (
                state.history.map((item, idx) => (
                  <button
                    key={`${item.expression}-${idx}`}
                    type="button"
                    onClick={() => {
                      setState((s) => ({...s, display: item.result, waitingForOperand: false}));
                      setShowHistory(false);
                    }}
                    className="w-full p-3 rounded-xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 text-right hover:border-sky-500/40 transition-colors"
                  >
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {item.expression} =
                    </div>
                    <div className="text-base font-semibold font-mono tabular-nums">
                      {item.result}
                    </div>
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="flex-1 grid grid-cols-4 gap-2">
              {keys.map((key) => {
                const variantStyles =
                  key.variant === 'eq'
                    ? 'nexus-accent-bg text-slate-950 font-bold hover:opacity-90'
                    : key.variant === 'op'
                    ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border border-sky-500/30 font-semibold hover:bg-sky-500/25'
                    : key.variant === 'fn'
                    ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium hover:bg-slate-300/80 dark:hover:bg-slate-700'
                    : 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-800 font-medium hover:bg-slate-100 dark:hover:bg-[#141F36]';

                return (
                  <button
                    key={key.label}
                    type="button"
                    aria-label={key.aria}
                    onClick={() => tap(key.onClick)}
                    className={`min-h-[44px] rounded-xl text-lg font-mono tabular-nums flex items-center justify-center active:scale-[0.97] transition-all ${variantStyles} ${
                      key.span2 ? 'col-span-2' : ''
                    }`}
                  >
                    {key.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'scientific' && (
        <div className="flex-1 flex flex-col gap-2.5 overflow-hidden">
          <div className="rounded-2xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 p-3">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <button
                type="button"
                onClick={() => setAngleMode((m) => (m === 'DEG' ? 'RAD' : 'DEG'))}
                className="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold nexus-accent-soft nexus-accent-text"
              >
                {angleMode}
              </button>
              <button
                type="button"
                aria-label="Apagar caractere"
                onClick={() => setSciExpr((prev) => prev.slice(0, -1))}
                className="p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <Delete size={14} />
              </button>
            </div>
            <input
              type="text"
              value={sciExpr}
              onChange={(e) => setSciExpr(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  evalSci();
                }
              }}
              placeholder="Ex: sin(30) + sqrt(16)"
              aria-label="Expressão científica"
              className="w-full text-right text-sm font-mono bg-transparent focus:outline-none text-slate-700 dark:text-slate-300"
            />
            <div
              data-testid="scientific-result"
              className="text-right text-2xl font-mono font-semibold tabular-nums mt-1 truncate"
            >
              {sciError ? sciError : sciResult}
            </div>
          </div>

          <div className="flex-1 grid grid-cols-5 gap-1.5">
            {sciButtons.map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() =>
                  tap(() => {
                    if (lbl === 'C') {
                      setSciExpr('');
                      setSciResult('0');
                      setSciError(null);
                    } else if (lbl === '=') {
                      evalSci();
                    } else {
                      setSciExpr((prev) => prev + lbl);
                    }
                  })
                }
                className={`rounded-xl text-xs sm:text-sm font-mono font-medium active:scale-[0.96] transition-all flex items-center justify-center min-h-[38px] ${
                  lbl === '='
                    ? 'nexus-accent-bg text-slate-950 font-bold'
                    : lbl === 'C'
                    ? 'bg-red-500/15 text-red-500 font-semibold'
                    : /[0-9.]/.test(lbl)
                    ? 'bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800'
                    : 'bg-sky-500/12 text-sky-600 dark:text-sky-300 border border-sky-500/20'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'converter' && (
        <div className="flex-1 overflow-y-auto nexus-scroll space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {CONVERTER_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleChangeCategory(cat.id)}
                className={`px-2.5 h-8 rounded-lg text-[11px] font-medium transition-colors ${
                  convCatId === cat.id
                    ? 'nexus-accent-bg text-slate-950 font-semibold'
                    : 'bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl bg-white dark:bg-[#0D1424] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
            <div className="space-y-1.5">
              <label className="text-[11px] text-slate-500 block">De</label>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={convAmount}
                  onChange={(e) => setConvAmount(e.target.value)}
                  aria-label="Valor para converter"
                  className="flex-1 h-10 px-3 rounded-xl font-mono text-sm bg-slate-100 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800"
                />
                <select
                  value={fromUnit}
                  onChange={(e) => setFromUnit(e.target.value)}
                  aria-label="Unidade de origem"
                  className="h-10 px-2.5 rounded-xl text-xs bg-slate-100 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800"
                >
                  {activeCategory.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label} ({u.symbol})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-center">
              <button
                type="button"
                aria-label="Inverter unidades"
                onClick={() => {
                  const prevFrom = fromUnit;
                  setFromUnit(toUnit);
                  setToUnit(prevFrom);
                }}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center nexus-accent-text hover:opacity-85"
              >
                <ArrowLeftRight size={14} />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] text-slate-500 block">Para</label>
              <div className="flex gap-2">
                <div
                  data-testid="converter-result"
                  className="flex-1 h-10 px-3 rounded-xl font-mono text-sm font-semibold flex items-center nexus-accent-soft nexus-accent-text truncate"
                >
                  {convertedOutput}
                </div>
                <select
                  value={toUnit}
                  onChange={(e) => setToUnit(e.target.value)}
                  aria-label="Unidade de destino"
                  className="h-10 px-2.5 rounded-xl text-xs bg-slate-100 dark:bg-[#070B14] border border-slate-200 dark:border-slate-800"
                >
                  {activeCategory.units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.label} ({u.symbol})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {activeCategory.note && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                {activeCategory.note}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
