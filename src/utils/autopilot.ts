import {AIRoutine} from '../types/os';

export const DEFAULT_AI_ROUTINES: AIRoutine[] = [
  {
    id: 'routine-briefing',
    title: 'Resumo de Produtividade & Agenda',
    prompt:
      'Revise minhas tarefas pendentes e crie uma anotação curta chamada "Resumo_Diario_NEXUS.txt" com as 3 prioridades recomendadas para hoje.',
    intervalMinutes: 60,
    enabled: true,
    lastRunAt: null,
  },
  {
    id: 'routine-finance-check',
    title: 'Lembrete Financeiro & Planilhas',
    prompt:
      'Adicione uma tarefa na Agenda com prioridade média para revisar o orçamento no NEXUS Planilhas (Excel).',
    intervalMinutes: 1440,
    enabled: false,
    lastRunAt: null,
  },
  {
    id: 'routine-ideas',
    title: 'Gerador Automático de Ideias',
    prompt:
      'Crie uma anotação chamada "Ideias_NEXUS.txt" com 3 sugestões práticas de automação e organização para o meu dia.',
    intervalMinutes: 360,
    enabled: false,
    lastRunAt: null,
  },
];

export function isRoutineDue(routine: AIRoutine, nowMs: number): boolean {
  if (!routine.enabled) return false;
  if (routine.intervalMinutes <= 0) return false;
  if (routine.lastRunAt === null) return false; // Never auto-fire uninitialized routines on page load until user enables/runs or interval elapses
  const intervalMs = routine.intervalMinutes * 60 * 1000;
  return nowMs - routine.lastRunAt >= intervalMs;
}

export function formatRoutineInterval(minutes: number): string {
  if (minutes < 60) return `A cada ${minutes} min`;
  if (minutes === 60) return 'A cada 1 hora';
  if (minutes < 1440) return `A cada ${Math.round(minutes / 60)} horas`;
  return 'Diariamente (24h)';
}

export function buildSearchUrl(query: string, explicitUrl?: string): string {
  if (explicitUrl && /^https?:\/\//i.test(explicitUrl.trim())) {
    return explicitUrl.trim();
  }
  const clean = query.trim();
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://www.google.com/search?q=${encodeURIComponent(clean)}`;
}
