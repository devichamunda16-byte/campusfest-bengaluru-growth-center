import { useMemo, useState } from 'react';
import { Check, Plus, Trash2, X } from 'lucide-react';
import type {
  CampaignRecord,
  TaskActionType,
  TaskItem,
  TaskPriority,
  TaskStatus,
} from '../types/growth';
import { TEAM_OWNERS } from '../data/bengaluruStrategy';

interface TasksViewProps {
  tasks: TaskItem[];
  campaigns: CampaignRecord[];
  onCreateTask: (input: Partial<TaskItem>) => Promise<void>;
  onUpdateTask: (id: string, patch: Partial<TaskItem>) => Promise<void>;
  onDeleteTask: (id: string) => Promise<void>;
  onAskCopilot: (prompt: string) => void;
}

const STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  blocked: 'Blocked',
  done: 'Done',
};

const ACTION_LABELS: Record<TaskActionType, string> = {
  scale: 'Scale',
  optimize: 'Optimize',
  stop: 'Stop',
  experiment: 'Experiment',
  ops: 'Ops',
};

export function TasksView({
  tasks,
  campaigns,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onAskCopilot,
}: TasksViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [draft, setDraft] = useState({
    title: '',
    description: '',
    campaignId: 'C04',
    ownerName: 'Meera Iyer',
    deadline: '2025-04-06',
    priority: 'high' as TaskPriority,
    actionType: 'scale' as TaskActionType,
    expectedImpact: '',
  });

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (ownerFilter !== 'all' && t.ownerName !== ownerFilter) return false;
      return true;
    });
  }, [tasks, statusFilter, ownerFilter]);

  const counts = useMemo(() => {
    return {
      all: tasks.length,
      todo: tasks.filter((t) => t.status === 'todo').length,
      in_progress: tasks.filter((t) => t.status === 'in_progress').length,
      blocked: tasks.filter((t) => t.status === 'blocked').length,
      done: tasks.filter((t) => t.status === 'done').length,
    };
  }, [tasks]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.title.trim()) return;
    setSaving(true);
    try {
      await onCreateTask({
        ...draft,
        campaignId: draft.campaignId || null,
        status: 'todo',
        createdBy: 'team',
      });
      setShowCreateModal(false);
      setDraft({
        title: '',
        description: '',
        campaignId: 'C04',
        ownerName: 'Meera Iyer',
        deadline: '2025-04-06',
        priority: 'high',
        actionType: 'scale',
        expectedImpact: '',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Execution & Action Tracker
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track campaign tasks, owners, deadlines, and AI Copilot-approved actions with persistent updates.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onAskCopilot(
                'Review our current open tasks and live campaign bottlenecks. What is the single highest-impact missing action item we should execute next? Propose it as an executable task.'
              )
            }
            className="h-9 px-3.5 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            Suggest Next Task
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="h-9 px-4 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            New Task
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit overflow-x-auto"
          role="tablist"
          aria-label="Filter tasks by status"
        >
          {(['all', 'todo', 'in_progress', 'blocked', 'done'] as const).map((st) => (
            <button
              key={st}
              type="button"
              role="tab"
              aria-selected={statusFilter === st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-sm transition-colors whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'all' ? `All (${counts.all})` : `${STATUS_LABELS[st]} (${counts[st]})`}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="task-owner-filter" className="text-xs font-medium text-slate-600">
            Owner
          </label>
          <select
            id="task-owner-filter"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
          >
            <option value="all">All Owners</option>
            {TEAM_OWNERS.map((owner) => (
              <option key={owner} value={owner}>
                {owner}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Task List */}
      <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <p className="text-sm text-slate-500">No tasks match the current filters.</p>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="text-xs font-medium text-blue-700 hover:text-blue-900"
            >
              Create your first action item
            </button>
          </div>
        ) : (
          filtered.map((task) => {
            const isDone = task.status === 'done';
            const priorityColor =
              task.priority === 'high'
                ? 'text-red-700'
                : task.priority === 'medium'
                ? 'text-amber-700'
                : 'text-slate-500';
            const actionColor =
              task.actionType === 'stop'
                ? 'text-red-700'
                : task.actionType === 'scale'
                ? 'text-emerald-700'
                : 'text-blue-700';

            return (
              <div
                key={task.id}
                className="p-4 flex flex-col md:flex-row md:items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <button
                    type="button"
                    aria-label={isDone ? `Mark "${task.title}" as To Do` : `Mark "${task.title}" as Done`}
                    onClick={() =>
                      onUpdateTask(task.id, { status: isDone ? 'todo' : 'done' })
                    }
                    className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                      isDone
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-slate-300 bg-white hover:border-slate-500'
                    }`}
                  >
                    {isDone && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                  </button>

                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
                      <span className="font-mono text-slate-400">{task.id}</span>
                      <span>·</span>
                      <span className={`font-semibold ${actionColor}`}>
                        {ACTION_LABELS[task.actionType]}
                      </span>
                      <span>·</span>
                      <span className={`font-medium ${priorityColor}`}>
                        {task.priority} priority
                      </span>
                      <span>·</span>
                      <span>{task.campaignName}</span>
                      {task.createdBy === 'copilot' && (
                        <>
                          <span>·</span>
                          <span className="text-blue-700 font-medium">Approved from AI Copilot</span>
                        </>
                      )}
                    </div>

                    <h3
                      className={`text-sm font-semibold ${
                        isDone ? 'line-through text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {task.title}
                    </h3>

                    {task.description && (
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {task.description}
                      </p>
                    )}

                    {task.expectedImpact && (
                      <p className="text-xs text-slate-500">
                        Expected impact:{' '}
                        <span className="font-medium text-slate-800">{task.expectedImpact}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0 pl-8 md:pl-0">
                  <div className="text-right text-xs">
                    <div className="font-medium text-slate-800">{task.ownerName}</div>
                    <div className="font-mono tabular-nums text-slate-500">Due {task.deadline}</div>
                  </div>

                  <select
                    aria-label={`Change status for ${task.title}`}
                    value={task.status}
                    onChange={(e) =>
                      onUpdateTask(task.id, { status: e.target.value as TaskStatus })
                    }
                    className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs text-slate-700"
                  >
                    <option value="todo">To Do</option>
                    <option value="in_progress">In Progress</option>
                    <option value="blocked">Blocked</option>
                    <option value="done">Done</option>
                  </select>

                  <button
                    type="button"
                    aria-label={`Delete task ${task.title}`}
                    onClick={() => onDeleteTask(task.id)}
                    className="p-1.5 text-slate-400 hover:text-red-700 rounded-md"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Create Task Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create Execution Task"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-base font-bold text-slate-900">Create Execution Task</h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close new task modal"
                className="p-1 text-slate-400 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="task-title" className="block text-xs font-medium text-slate-700 mb-1">
                  Task Title
                </label>
                <input
                  id="task-title"
                  required
                  placeholder="e.g., Reallocate ₹30k from C03 to Bengaluru College Squads"
                  value={draft.title}
                  onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  className="w-full h-9 px-3 rounded-md border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label htmlFor="task-desc" className="block text-xs font-medium text-slate-700 mb-1">
                  Execution Notes
                </label>
                <textarea
                  id="task-desc"
                  rows={3}
                  placeholder="Concrete steps, verification metric, or threshold rule..."
                  value={draft.description}
                  onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  className="w-full p-2.5 rounded-md border border-slate-300 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="task-camp" className="block text-xs font-medium text-slate-700 mb-1">
                    Linked Campaign
                  </label>
                  <select
                    id="task-camp"
                    value={draft.campaignId}
                    onChange={(e) => setDraft((d) => ({ ...d, campaignId: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white text-xs"
                  >
                    <option value="">All Campaigns</option>
                    {campaigns.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id} · {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="task-owner" className="block text-xs font-medium text-slate-700 mb-1">
                    Owner
                  </label>
                  <select
                    id="task-owner"
                    value={draft.ownerName}
                    onChange={(e) => setDraft((d) => ({ ...d, ownerName: e.target.value }))}
                    className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white text-xs"
                  >
                    {TEAM_OWNERS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label htmlFor="task-action" className="block text-xs font-medium text-slate-700 mb-1">
                    Action Type
                  </label>
                  <select
                    id="task-action"
                    value={draft.actionType}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, actionType: e.target.value as TaskActionType }))
                    }
                    className="w-full h-9 px-2 rounded-md border border-slate-300 bg-white text-xs"
                  >
                    <option value="scale">Scale</option>
                    <option value="optimize">Optimize</option>
                    <option value="stop">Stop</option>
                    <option value="experiment">Experiment</option>
                    <option value="ops">Ops</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="task-priority" className="block text-xs font-medium text-slate-700 mb-1">
                    Priority
                  </label>
                  <select
                    id="task-priority"
                    value={draft.priority}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, priority: e.target.value as TaskPriority }))
                    }
                    className="w-full h-9 px-2 rounded-md border border-slate-300 bg-white text-xs"
                  >
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="task-deadline" className="block text-xs font-medium text-slate-700 mb-1">
                    Deadline
                  </label>
                  <input
                    id="task-deadline"
                    type="date"
                    value={draft.deadline}
                    onChange={(e) => setDraft((d) => ({ ...d, deadline: e.target.value }))}
                    className="w-full h-9 px-2 rounded-md border border-slate-300 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="task-impact" className="block text-xs font-medium text-slate-700 mb-1">
                  Expected Impact
                </label>
                <input
                  id="task-impact"
                  placeholder="e.g., +180 verified external visitors"
                  value={draft.expectedImpact}
                  onChange={(e) => setDraft((d) => ({ ...d, expectedImpact: e.target.value }))}
                  className="w-full h-9 px-3 rounded-md border border-slate-300 text-sm"
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="h-9 px-4 rounded-md border border-slate-300 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-9 px-4 rounded-md bg-slate-900 text-xs font-medium text-white hover:bg-slate-800"
                >
                  {saving ? 'Creating...' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
