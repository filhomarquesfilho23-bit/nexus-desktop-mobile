import React, {useMemo, useState} from 'react';
import {Calendar, CheckCircle2, Circle, Plus, Trash2} from 'lucide-react';
import {useOS} from '../../context/OSContext';
import {TaskPriority} from '../../types/os';

type TaskFilter = 'all' | 'pending' | 'done';

const PRIORITY_LABEL: Record<TaskPriority, string> = {
  baixa: 'Baixa',
  media: 'Média',
  alta: 'Alta',
};

export const AgendaApp: React.FC = () => {
  const {tasks, addTask, toggleTask, deleteTask, showToast} = useOS();
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<TaskPriority>('media');
  const [filter, setFilter] = useState<TaskFilter>('all');

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === 'pending') return !t.completed;
      if (filter === 'done') return t.completed;
      return true;
    });
  }, [tasks, filter]);

  const pendingCount = tasks.filter((t) => !t.completed).length;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    addTask(title, dueDate, priority);
    setTitle('');
    showToast('Tarefa adicionada à Agenda.', 'success');
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Add Task Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0B1220] space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-display font-semibold">Agenda e Tarefas</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {pendingCount} {pendingCount === 1 ? 'tarefa pendente' : 'tarefas pendentes'} ·{' '}
              {tasks.length} no total
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800">
            {(
              [
                {id: 'all', label: 'Todas'},
                {id: 'pending', label: 'Pendentes'},
                {id: 'done', label: 'Concluídas'},
              ] as Array<{id: TaskFilter; label: string}>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'nexus-accent-bg text-slate-950 font-semibold'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="flex-1 min-w-[180px]">
            <span className="sr-only">Descrição da tarefa</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nova tarefa ou compromisso..."
              className="w-full h-10 px-3.5 rounded-xl text-sm bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
            />
          </label>
          <label>
            <span className="sr-only">Data da tarefa</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="h-10 px-3 rounded-xl text-xs font-mono bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
            />
          </label>
          <label>
            <span className="sr-only">Prioridade</span>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="h-10 px-3 rounded-xl text-xs bg-slate-100 dark:bg-[#060A13] border border-slate-200 dark:border-slate-800 focus:outline-none focus:border-sky-400"
            >
              <option value="baixa">Prioridade Baixa</option>
              <option value="media">Prioridade Média</option>
              <option value="alta">Prioridade Alta</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={!title.trim()}
            className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl text-xs font-semibold nexus-accent-bg text-slate-950 disabled:opacity-45 whitespace-nowrap"
          >
            <Plus size={15} />
            Adicionar
          </button>
        </div>
      </form>

      {/* Task List */}
      <div className="flex-1 overflow-y-auto nexus-scroll p-4 space-y-2">
        {filteredTasks.length === 0 ? (
          <div className="py-12 text-center space-y-1.5">
            <Calendar size={28} className="mx-auto text-slate-400" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Nenhuma tarefa nesta visualização
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adicione um novo compromisso acima ou peça ao NEXUS AI para criar tarefas para você.
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-white dark:bg-[#0C1322] border border-slate-200 dark:border-slate-800"
            >
              <button
                type="button"
                onClick={() => toggleTask(task.id)}
                aria-label={
                  task.completed
                    ? `Marcar "${task.title}" como pendente`
                    : `Concluir "${task.title}"`
                }
                className="flex items-start gap-3 flex-1 min-w-0 text-left"
              >
                {task.completed ? (
                  <CheckCircle2 size={18} className="nexus-accent-text shrink-0 mt-0.5" />
                ) : (
                  <Circle size={18} className="text-slate-400 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div
                    className={`text-sm font-medium ${
                      task.completed
                        ? 'line-through text-slate-400 dark:text-slate-500'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {task.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                    Prazo: {task.dueDate} · Prioridade {PRIORITY_LABEL[task.priority]}
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => deleteTask(task.id)}
                aria-label={`Excluir tarefa "${task.title}"`}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-500/10 shrink-0"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
