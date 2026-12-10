import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Circle,
  Code2,
  ExternalLink,
  Flag,
  GitBranch,
  History,
  Info,
  LayoutGrid,
  List,
  MessageSquare,
  Plus,
  Users,
} from 'lucide-react';
import { useCollabry } from '../context/CollabryContext';
import type {
  ContributionCategory,
  TaskPriority,
  TaskStatus,
  WorkspaceTask,
} from '../domain/collabryTypes';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  Checkbox,
  DataTable,
  DueDate,
  EmptyState,
  Field,
  Input,
  Modal,
  SearchInput,
  Select,
  StateBanner,
  Textarea,
} from '../components/ui';

type WorkspaceTab = 'BOARD' | 'LIST' | 'CONTRIBUTIONS' | 'STUDIO';
type BoardColumnFilter = 'ALL' | TaskStatus;

const STATUS_COLUMNS: Array<{ id: TaskStatus; label: string }> = [
  { id: 'BACKLOG', label: 'Backlog' },
  { id: 'TODO', label: 'To do' },
  { id: 'IN_PROGRESS', label: 'In progress' },
  { id: 'IN_REVIEW', label: 'In review' },
  { id: 'COMPLETED', label: 'Completed' },
];

function getPriorityTone(priority: TaskPriority): 'destructive' | 'warning' | 'neutral' {
  if (priority === 'URGENT') return 'destructive';
  if (priority === 'HIGH') return 'warning';
  return 'neutral';
}

function getStatusLabel(status: TaskStatus): string {
  return STATUS_COLUMNS.find((c) => c.id === status)?.label || status.replace('_', ' ');
}

function isSafeExternalUrl(url?: string): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function WorkspaceView() {
  const {
    projects,
    activeProjectId,
    setActiveProjectId,
    tasks,
    contributions,
    codingDoc,
    createWorkspaceTask,
    moveWorkspaceTask,
    toggleSubtask,
    logManualContribution,
    openContributionDispute,
    updateCodingContent,
    saveCodingSnapshot,
    addCodeReviewComment,
  } = useCollabry();

  const [tab, setTab] = useState<WorkspaceTab>('BOARD');
  const [taskSearch, setTaskSearch] = useState('');
  const [boardFilter, setBoardFilter] = useState<BoardColumnFilter>('ALL');
  const [showProjectDetails, setShowProjectDetails] = useState(true);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Create task modal
  const [newTaskOpen, setNewTaskOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('MEDIUM');
  const [taskDue, setTaskDue] = useState('2026-12-20');
  const [taskDep, setTaskDep] = useState('');
  const [taskError, setTaskError] = useState<string | null>(null);

  // Manual contribution modal
  const [contribOpen, setContribOpen] = useState(false);
  const [contribCategory, setContribCategory] = useState<ContributionCategory>('DEVELOPMENT');
  const [contribTitle, setContribTitle] = useState('');
  const [contribNote, setContribNote] = useState('');
  const [contribUrl, setContribUrl] = useState('');
  const [contribError, setContribError] = useState<string | null>(null);

  // Dispute modal
  const [disputeId, setDisputeId] = useState<string | null>(null);
  const [disputeReason, setDisputeReason] = useState('');

  // Code studio controls
  const [snapshotNote, setSnapshotNote] = useState('');
  const [reviewLine, setReviewLine] = useState('12');
  const [reviewBody, setReviewBody] = useState('');

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId],
  );

  const allProjectTasks = useMemo(
    () => tasks.filter((t) => t.projectId === activeProject?.id),
    [tasks, activeProject?.id],
  );

  const taskLookup = useMemo(() => {
    const map = new Map<string, WorkspaceTask>();
    for (const t of allProjectTasks) map.set(t.id, t);
    return map;
  }, [allProjectTasks]);

  const projectTasks = useMemo(() => {
    const q = taskSearch.trim().toLowerCase();
    return allProjectTasks.filter(
      (t) =>
        !q ||
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        (t.milestone && t.milestone.toLowerCase().includes(q)) ||
        t.assigneeNames.some((n) => n.toLowerCase().includes(q)),
    );
  }, [allProjectTasks, taskSearch]);

  const projectContributions = useMemo(
    () => contributions.filter((c) => c.projectId === activeProject?.id),
    [contributions, activeProject?.id],
  );

  const selectedTask = useMemo(
    () => (selectedTaskId ? taskLookup.get(selectedTaskId) || null : null),
    [selectedTaskId, taskLookup],
  );

  const completedMilestoneCount = useMemo(
    () => activeProject?.milestones.filter((m) => m.completed).length ?? 0,
    [activeProject],
  );

  const visibleColumns = useMemo(
    () =>
      boardFilter === 'ALL'
        ? STATUS_COLUMNS
        : STATUS_COLUMNS.filter((c) => c.id === boardFilter),
    [boardFilter],
  );

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    if (!taskTitle.trim()) {
      setTaskError('Enter a clear task title.');
      return;
    }
    const res = createWorkspaceTask({
      projectId: activeProject.id,
      title: taskTitle.trim(),
      description: taskDesc.trim() || 'Scoped inside project workspace.',
      priority: taskPriority,
      dueDate: taskDue || undefined,
      dependsOnIds: taskDep ? [taskDep] : [],
    });
    if (!res.ok) {
      setTaskError(res.error || 'Could not create task.');
      return;
    }
    setTaskTitle('');
    setTaskDesc('');
    setTaskDep('');
    setTaskError(null);
    setNewTaskOpen(false);
  };

  const handleLogContribution = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    if (!contribTitle.trim() || !contribNote.trim()) {
      setContribError('Provide both a contribution title and concrete evidence summary.');
      return;
    }
    const res = logManualContribution({
      projectId: activeProject.id,
      category: contribCategory,
      title: contribTitle.trim(),
      evidenceNote: contribNote.trim(),
      evidenceUrl: contribUrl.trim() || undefined,
    });
    if (!res.ok) {
      setContribError(res.error || 'Unable to log contribution.');
      return;
    }
    setContribTitle('');
    setContribNote('');
    setContribUrl('');
    setContribError(null);
    setContribOpen(false);
  };

  if (!activeProject) {
    return (
      <EmptyState
        icon={<LayoutGrid className="w-5 h-5" strokeWidth={1.75} />}
        title="No workspace selected"
        description="Create or join a project to open its task board, evidence ledger, and collaborative code studio."
      />
    );
  }

  const workspaceTabs: Array<{
    id: WorkspaceTab;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    {
      id: 'BOARD',
      label: 'Board',
      icon: <LayoutGrid className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />,
      count: projectTasks.length,
    },
    {
      id: 'LIST',
      label: 'Table',
      icon: <List className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />,
      count: projectTasks.length,
    },
    {
      id: 'CONTRIBUTIONS',
      label: 'Contributions',
      icon: <Award className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />,
      count: projectContributions.length,
    },
    {
      id: 'STUDIO',
      label: 'Code studio',
      icon: <Code2 className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />,
    },
  ];

  const renderDependencyChips = (task: WorkspaceTask) => {
    if (task.dependsOnIds.length === 0) return null;
    return (
      <div className="space-y-1">
        {task.dependsOnIds.map((depId) => {
          const dep = taskLookup.get(depId);
          const satisfied = dep?.status === 'COMPLETED';
          return (
            <p
              key={depId}
              className={`text-[12px] flex items-start gap-1.5 ${
                satisfied ? 'text-[var(--success-text)]' : 'text-[var(--warning-text)]'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span className="break-words">
                Depends on: {dep ? dep.title : depId}
                {dep ? ` (${getStatusLabel(dep.status)})` : ''}
              </span>
            </p>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Header + Project Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-[20px] sm:text-[24px] font-semibold tracking-tight text-[var(--foreground)] break-words">
              {activeProject.title}
            </h1>
            <Badge tone="neutral">{activeProject.visibility}</Badge>
            <Badge tone="success">{activeProject.status}</Badge>
          </div>
          <p className="text-[13px] text-[var(--muted-foreground)]">
            {activeProject.members.length} team members · {allProjectTasks.length} tasks ·{' '}
            {completedMilestoneCount}/{activeProject.milestones.length} milestones ·{' '}
            {projectContributions.length} evidence records
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full lg:w-auto">
          <div className="w-full sm:w-64">
            <label htmlFor="workspace-project-select" className="sr-only">
              Active project workspace
            </label>
            <Select
              id="workspace-project-select"
              value={activeProject.id}
              onChange={(e) => {
                setActiveProjectId(e.target.value);
                setBoardFilter('ALL');
                setSelectedTaskId(null);
              }}
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 sm:flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setContribOpen(true)} className="w-full sm:w-auto">
              <Award className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>Log evidence</span>
            </Button>
            <Button variant="primary" size="sm" onClick={() => setNewTaskOpen(true)} className="w-full sm:w-auto">
              <Plus className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              <span>New task</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Collapsible Workspace Project Details (Summary, Milestones, Team, Stack, Repo) */}
      <Card padding="md" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Info className="w-4 h-4 text-[var(--primary-text)] shrink-0" strokeWidth={1.75} />
            <h2 className="text-[14px] font-semibold text-[var(--foreground)] truncate">
              Project overview &amp; details
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setShowProjectDetails((prev) => !prev)}
            aria-expanded={showProjectDetails}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--primary-text)] hover:underline shrink-0"
          >
            <span>{showProjectDetails ? 'Hide details' : 'Show details'}</span>
            {showProjectDetails ? (
              <ChevronUp className="w-3.5 h-3.5" strokeWidth={1.75} />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {showProjectDetails && (
          <div className="space-y-4 pt-2 border-t border-[var(--border)]">
            <div className="space-y-2">
              <p className="text-[13px] text-[var(--foreground)] leading-relaxed">
                {activeProject.summary}
              </p>
              <div className="flex items-center flex-wrap gap-1.5">
                <Badge tone="primary">{activeProject.category}</Badge>
                {activeProject.compensationDetail && (
                  <Badge tone="neutral">{activeProject.compensationDetail}</Badge>
                )}
                {activeProject.technologies.map((tech) => (
                  <Badge key={tech} tone="neutral">
                    {tech}
                  </Badge>
                ))}
              </div>
              {isSafeExternalUrl(activeProject.repoUrl) && (
                <a
                  href={activeProject.repoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--primary-text)] hover:underline break-all"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                  <span>{activeProject.repoUrl}</span>
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Milestones */}
              <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--card-subtle)] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--foreground)] inline-flex items-center gap-1.5">
                    <Flag className="w-3.5 h-3.5 text-[var(--primary-text)]" strokeWidth={1.75} />
                    Milestones
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--muted-foreground)]">
                    {completedMilestoneCount}/{activeProject.milestones.length} done
                  </span>
                </div>
                {activeProject.milestones.length === 0 ? (
                  <p className="text-[12px] text-[var(--muted-foreground)]">No milestones defined.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {activeProject.milestones.map((ms) => (
                      <li key={ms.id} className="flex items-start justify-between gap-2 text-[12px]">
                        <span className="inline-flex items-start gap-1.5 min-w-0 text-[var(--foreground)]">
                          {ms.completed ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-[var(--success-text)] shrink-0 mt-0.5" strokeWidth={2} />
                          ) : (
                            <Circle className="w-3.5 h-3.5 text-[var(--muted-foreground)] shrink-0 mt-0.5" strokeWidth={1.75} />
                          )}
                          <span className={ms.completed ? 'line-through text-[var(--muted-foreground)]' : ''}>
                            {ms.title}
                          </span>
                        </span>
                        <DueDate isoDate={ms.dueDate} completed={ms.completed} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Team Members */}
              <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--card-subtle)] p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-semibold text-[var(--foreground)] inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[var(--primary-text)]" strokeWidth={1.75} />
                    Workspace team
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[var(--muted-foreground)]">
                    {activeProject.members.length} active
                  </span>
                </div>
                <ul className="space-y-1.5">
                  {activeProject.members.map((member) => (
                    <li
                      key={member.userId}
                      className="flex items-center justify-between gap-2 text-[12px] flex-wrap"
                    >
                      <div className="min-w-0">
                        <span className="font-medium text-[var(--foreground)]">{member.fullName}</span>
                        <span className="text-[var(--muted-foreground)]"> · {member.teamName}</span>
                      </div>
                      <Badge tone={member.role === 'OWNER' ? 'primary' : 'neutral'}>
                        {member.role}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </Card>

      {/* Responsive Workspace Tabs (2x2 Grid on Mobile so NO Tab is Ever Clipped, Inline Underline on >=sm) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Workspace sections"
          className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 sm:gap-1 p-1 sm:p-0 rounded-[var(--radius-container)] sm:rounded-none bg-[var(--muted)] sm:bg-transparent border border-[var(--border)] sm:border-0 sm:border-b sm:border-[var(--border)]"
        >
          {workspaceTabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`relative inline-flex items-center justify-center sm:justify-start gap-1.5 min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3 py-2 rounded-[var(--radius-control)] sm:rounded-none text-[13px] font-medium transition-colors duration-[120ms] ${
                  active
                    ? 'bg-[var(--card)] sm:bg-transparent text-[var(--foreground)] border border-[var(--border)] sm:border-0'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] border border-transparent sm:border-0'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
                {typeof item.count === 'number' && (
                  <span className="text-[11px] tabular-nums px-1.5 py-0.5 rounded-[4px] bg-[var(--muted)] text-[var(--muted-foreground)]">
                    {item.count}
                  </span>
                )}
                {active && (
                  <span
                    aria-hidden="true"
                    className="hidden sm:block absolute left-0 right-0 bottom-0 h-[2px] bg-[var(--primary)]"
                  />
                )}
              </button>
            );
          })}
        </div>

        {(tab === 'BOARD' || tab === 'LIST') && (
          <div className="w-full md:w-64">
            <SearchInput
              value={taskSearch}
              onChange={(e) => setTaskSearch(e.target.value)}
              onClear={() => setTaskSearch('')}
              placeholder="Filter tasks, milestones, assignees..."
              aria-label="Filter workspace tasks"
            />
          </div>
        )}
      </div>

      {/* BOARD TAB */}
      {tab === 'BOARD' && (
        <div className="space-y-4">
          {/* Status column quick-filter chips (especially helpful on mobile to inspect any status cleanly) */}
          <div className="flex items-center flex-wrap gap-1.5" role="group" aria-label="Filter board status columns">
            <button
              type="button"
              onClick={() => setBoardFilter('ALL')}
              aria-pressed={boardFilter === 'ALL'}
              className={`min-h-[30px] px-2.5 py-1 rounded-[var(--radius-control)] text-[12px] font-medium border transition-colors ${
                boardFilter === 'ALL'
                  ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                  : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
              }`}
            >
              All columns ({projectTasks.length})
            </button>
            {STATUS_COLUMNS.map((col) => {
              const count = projectTasks.filter((t) => t.status === col.id).length;
              const active = boardFilter === col.id;
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => setBoardFilter(col.id)}
                  aria-pressed={active}
                  className={`min-h-[30px] px-2.5 py-1 rounded-[var(--radius-control)] text-[12px] font-medium border transition-colors ${
                    active
                      ? 'bg-[var(--primary)] text-white border-[var(--primary)]'
                      : 'bg-[var(--card)] text-[var(--muted-foreground)] border-[var(--border)] hover:text-[var(--foreground)]'
                  }`}
                >
                  {col.label} ({count})
                </button>
              );
            })}
          </div>

          <div
            className={`grid gap-4 items-start ${
              visibleColumns.length === 1
                ? 'grid-cols-1'
                : 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-5'
            }`}
          >
            {visibleColumns.map((col) => {
              const colTasks = projectTasks.filter((t) => t.status === col.id);
              return (
                <section
                  key={col.id}
                  aria-label={`${col.label} column`}
                  className="rounded-[var(--radius-container)] border border-[var(--border)] bg-[var(--card-subtle)] p-3 space-y-2.5 min-w-0"
                >
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-[13px] font-semibold text-[var(--foreground)]">
                      {col.label}
                    </h2>
                    <span className="font-mono text-[12px] tabular-nums text-[var(--muted-foreground)]">
                      {colTasks.length}
                    </span>
                  </div>

                  {colTasks.length === 0 ? (
                    <p className="text-[12px] text-[var(--muted-foreground)] px-1 py-4 text-center">
                      No tasks
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {colTasks.map((task) => {
                        const completedSubs = task.subtasks.filter((s) => s.done).length;
                        return (
                          <Card key={task.id} padding="sm" className="space-y-2.5 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedTaskId(task.id)}
                                className="text-left text-[13px] font-semibold text-[var(--foreground)] hover:text-[var(--primary-text)] leading-snug break-words"
                              >
                                {task.title}
                              </button>
                              <Badge tone={getPriorityTone(task.priority)}>{task.priority}</Badge>
                            </div>

                            <p className="text-[12px] text-[var(--muted-foreground)] leading-relaxed break-words">
                              {task.description}
                            </p>

                            {task.milestone && (
                              <p className="text-[12px] text-[var(--primary-text)] flex items-start gap-1.5">
                                <Flag className="w-3.5 h-3.5 shrink-0 mt-0.5" strokeWidth={1.75} />
                                <span className="break-words">{task.milestone}</span>
                              </p>
                            )}

                            {renderDependencyChips(task)}

                            {task.subtasks.length > 0 && (
                              <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                                <p className="text-[11px] font-medium text-[var(--muted-foreground)]">
                                  Subtasks ({completedSubs}/{task.subtasks.length})
                                </p>
                                {task.subtasks.map((st) => (
                                  <Checkbox
                                    key={st.id}
                                    checked={st.done}
                                    onChange={() => toggleSubtask(task.id, st.id)}
                                    label={st.title}
                                  />
                                ))}
                              </div>
                            )}

                            <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-[var(--border)] text-[12px] text-[var(--muted-foreground)]">
                              <span className="break-words">
                                {task.assigneeNames.join(', ') || 'Unassigned'}
                              </span>
                              <DueDate
                                isoDate={task.dueDate}
                                completed={task.status === 'COMPLETED'}
                              />
                            </div>

                            <div className="flex items-center gap-2">
                              <div className="flex-1 min-w-0">
                                <label htmlFor={`move-${task.id}`} className="sr-only">
                                  Move {task.title} to status
                                </label>
                                <Select
                                  id={`move-${task.id}`}
                                  value={task.status}
                                  onChange={(e) =>
                                    moveWorkspaceTask(task.id, e.target.value as TaskStatus)
                                  }
                                  className="min-h-[32px] py-1 text-[12px]"
                                >
                                  {STATUS_COLUMNS.map((s) => (
                                    <option key={s.id} value={s.id}>
                                      {s.label}
                                    </option>
                                  ))}
                                </Select>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedTaskId(task.id)}
                                className="shrink-0"
                              >
                                Details
                              </Button>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* LIST / TABLE TAB — Mobile Detail Cards (< md) + Full Desktop Table (>= md) */}
      {tab === 'LIST' && (
        <>
          {/* Mobile (<768px) Full-Detail Task List (zero clipped columns) */}
          <div className="md:hidden space-y-3">
            {projectTasks.length === 0 ? (
              <EmptyState
                icon={<CheckSquare className="w-5 h-5" strokeWidth={1.75} />}
                title="No tasks found"
                description="Create a workspace task or clear your search filter."
                actionLabel="New task"
                onAction={() => setNewTaskOpen(true)}
              />
            ) : (
              projectTasks.map((task) => {
                const completedSubs = task.subtasks.filter((s) => s.done).length;
                return (
                  <Card key={task.id} padding="md" className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-[14px] font-semibold text-[var(--foreground)] leading-snug break-words">
                        {task.title}
                      </h3>
                      <Badge tone={getPriorityTone(task.priority)}>{task.priority}</Badge>
                    </div>

                    <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                      {task.description}
                    </p>

                    <div className="flex items-center flex-wrap gap-1.5">
                      <Badge tone={task.status === 'COMPLETED' ? 'success' : 'neutral'}>
                        {getStatusLabel(task.status)}
                      </Badge>
                      {task.milestone && <Badge tone="primary">{task.milestone}</Badge>}
                    </div>

                    {renderDependencyChips(task)}

                    {task.subtasks.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                        <p className="text-[11px] font-medium text-[var(--muted-foreground)]">
                          Subtasks ({completedSubs}/{task.subtasks.length})
                        </p>
                        {task.subtasks.map((st) => (
                          <Checkbox
                            key={st.id}
                            checked={st.done}
                            onChange={() => toggleSubtask(task.id, st.id)}
                            label={st.title}
                          />
                        ))}
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border)] text-[12px]">
                      <div>
                        <p className="text-[11px] text-[var(--muted-foreground)]">Assignees</p>
                        <p className="font-medium text-[var(--foreground)] break-words">
                          {task.assigneeNames.join(', ') || 'Unassigned'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-[var(--muted-foreground)]">Due date</p>
                        <div className="mt-0.5 flex justify-end">
                          <DueDate isoDate={task.dueDate} completed={task.status === 'COMPLETED'} />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <div className="flex-1 min-w-0">
                        <label htmlFor={`mobile-table-status-${task.id}`} className="sr-only">
                          Status for {task.title}
                        </label>
                        <Select
                          id={`mobile-table-status-${task.id}`}
                          value={task.status}
                          onChange={(e) =>
                            moveWorkspaceTask(task.id, e.target.value as TaskStatus)
                          }
                          className="min-h-[34px] py-1 text-[12px]"
                        >
                          {STATUS_COLUMNS.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedTaskId(task.id)}
                      >
                        Details
                      </Button>
                    </div>
                  </Card>
                );
              })
            )}
          </div>

          {/* Desktop (>=768px) Tabular DataTable */}
          <div className="hidden md:block">
            <DataTable
              rows={projectTasks}
              rowKey={(t) => t.id}
              onRowClick={(t) => setSelectedTaskId(t.id)}
              empty={
                <EmptyState
                  icon={<CheckSquare className="w-5 h-5" strokeWidth={1.75} />}
                  title="No tasks found"
                  description="Create a workspace task or clear your search filter."
                  actionLabel="New task"
                  onAction={() => setNewTaskOpen(true)}
                />
              }
              columns={[
                {
                  key: 'title',
                  header: 'Task',
                  render: (t) => (
                    <div className="space-y-0.5">
                      <p className="font-medium text-[var(--foreground)]">{t.title}</p>
                      <p className="text-[12px] text-[var(--muted-foreground)] line-clamp-1">
                        {t.description}
                      </p>
                      {t.milestone && (
                        <p className="text-[11px] text-[var(--primary-text)]">{t.milestone}</p>
                      )}
                    </div>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (t) => (
                    <Badge tone={t.status === 'COMPLETED' ? 'success' : 'neutral'}>
                      {getStatusLabel(t.status)}
                    </Badge>
                  ),
                },
                {
                  key: 'priority',
                  header: 'Priority',
                  render: (t) => (
                    <Badge tone={getPriorityTone(t.priority)}>{t.priority}</Badge>
                  ),
                },
                {
                  key: 'assignees',
                  header: 'Assignees',
                  render: (t) => (
                    <span className="text-[var(--muted-foreground)]">
                      {t.assigneeNames.join(', ') || 'Unassigned'}
                    </span>
                  ),
                },
                {
                  key: 'due',
                  header: 'Due',
                  align: 'right',
                  render: (t) => (
                    <DueDate isoDate={t.dueDate} completed={t.status === 'COMPLETED'} />
                  ),
                },
              ]}
            />
          </div>
        </>
      )}

      {/* CONTRIBUTIONS TAB — Evidence-based ledger with peer feedback & proof links */}
      {tab === 'CONTRIBUTIONS' && (
        <div className="space-y-4">
          <StateBanner
            tone="info"
            title="Evidence-first contribution ledger"
            description="Collabry records concrete deliverables, completed tasks, and peer notes instead of collapsing collaboration into an opaque single score."
          />

          {projectContributions.length === 0 ? (
            <EmptyState
              icon={<Award className="w-5 h-5" strokeWidth={1.75} />}
              title="No contribution records yet"
              description="Complete a workspace task or log manual evidence to build a verifiable record for this project."
              actionLabel="Log contribution"
              onAction={() => setContribOpen(true)}
            />
          ) : (
            <div className="space-y-3">
              {projectContributions.map((item) => (
                <Card key={item.id} padding="md" className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <h3 className="text-[14px] font-semibold text-[var(--foreground)] break-words">
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Badge tone="neutral">{item.category.replace('_', ' ')}</Badge>
                        <Badge tone="info">{item.source.replace('_', ' ')}</Badge>
                        {item.disputeState === 'OPEN' && (
                          <Badge tone="warning">Dispute open</Badge>
                        )}
                      </div>
                      <p className="text-[12px] text-[var(--muted-foreground)]">
                        {item.userName} ·{' '}
                        <span className="font-mono tabular-nums">
                          {new Date(item.createdAt).toLocaleDateString()}
                        </span>
                      </p>
                    </div>

                    {item.disputeState === 'NONE' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setDisputeId(item.id);
                          setDisputeReason('');
                        }}
                        className="self-start shrink-0"
                      >
                        <AlertTriangle className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Flag discrepancy
                      </Button>
                    )}
                  </div>

                  <p className="text-[13px] text-[var(--foreground)] leading-relaxed">
                    {item.evidenceNote}
                  </p>

                  {item.peerFeedback && (
                    <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--card-subtle)] px-3 py-2 text-[12px] text-[var(--muted-foreground)] flex items-start gap-2">
                      <MessageSquare className="w-3.5 h-3.5 text-[var(--primary-text)] shrink-0 mt-0.5" strokeWidth={1.75} />
                      <span className="leading-relaxed">
                        <strong className="text-[var(--foreground)] font-medium">Peer note: </strong>
                        {item.peerFeedback}
                      </span>
                    </div>
                  )}

                  {isSafeExternalUrl(item.evidenceUrl) && (
                    <a
                      href={item.evidenceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--primary-text)] hover:underline break-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                      <span>{item.evidenceUrl}</span>
                    </a>
                  )}

                  {item.disputeReason && (
                    <p className="text-[12px] text-[var(--warning-text)] bg-[var(--warning-subtle)] px-3 py-2 rounded-[var(--radius-control)]">
                      Dispute note: {item.disputeReason}
                    </p>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* COLLABORATIVE CODE STUDIO TAB */}
      {tab === 'STUDIO' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 min-w-0 space-y-3">
            <Card padding="md" className="space-y-3">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="min-w-0">
                  <h2 className="text-[15px] sm:text-[16px] font-semibold text-[var(--foreground)] break-all">
                    {codingDoc.title}
                  </h2>
                  <p className="text-[12px] text-[var(--muted-foreground)] font-mono break-words">
                    {codingDoc.language} · v{codingDoc.version} · Sandboxed browser editor
                  </p>
                </div>
                <Badge tone="neutral">Live Socket.IO sync</Badge>
              </div>

              <label htmlFor="studio-editor" className="sr-only">
                Collaborative source code editor
              </label>
              <textarea
                id="studio-editor"
                value={codingDoc.content}
                onChange={(e) => updateCodingContent(e.target.value)}
                rows={14}
                wrap="off"
                spellCheck={false}
                className="w-full rounded-[var(--radius-control)] border border-[var(--input)] bg-[var(--card-subtle)] text-[var(--foreground)] font-mono text-[12px] sm:text-[13px] leading-relaxed p-3 overflow-x-auto focus:outline-none focus:border-[var(--ring)]"
              />

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveCodingSnapshot(snapshotNote.trim() || 'Checkpoint snapshot');
                  setSnapshotNote('');
                }}
                className="flex flex-col sm:flex-row sm:items-end gap-2 pt-2 border-t border-[var(--border)]"
              >
                <Field label="Snapshot note" htmlFor="studio-snap-note" className="flex-1">
                  <Input
                    id="studio-snap-note"
                    value={snapshotNote}
                    onChange={(e) => setSnapshotNote(e.target.value)}
                    placeholder="e.g. Guard circular task dependencies"
                  />
                </Field>
                <Button type="submit" variant="primary" size="md" className="w-full sm:w-auto">
                  <History className="w-4 h-4" strokeWidth={1.75} />
                  Save snapshot
                </Button>
              </form>
            </Card>
          </div>

          <aside className="lg:col-span-4 min-w-0 space-y-4">
            <Card padding="md" className="space-y-3">
              <CardHeader
                title="Snapshots"
                description={`${codingDoc.snapshots.length} saved versions`}
              />
              <div className="divide-y divide-[var(--border)]">
                {codingDoc.snapshots.map((snap) => (
                  <div key={snap.version} className="py-2 first:pt-0 last:pb-0 text-[12px]">
                    <p className="font-medium text-[var(--foreground)] break-words">
                      <span className="font-mono">v{snap.version}</span> · {snap.note}
                    </p>
                    <p className="text-[var(--muted-foreground)] mt-0.5">
                      {snap.author} ·{' '}
                      <span className="font-mono tabular-nums">
                        {new Date(snap.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            </Card>

            <Card padding="md" className="space-y-3">
              <CardHeader title="Line review notes" />
              <div className="space-y-2">
                {codingDoc.reviewComments.map((rc) => (
                  <div
                    key={rc.id}
                    className="rounded-[var(--radius-control)] bg-[var(--card-subtle)] border border-[var(--border)] p-2.5 text-[12px]"
                  >
                    <p className="font-medium text-[var(--foreground)]">
                      <span className="font-mono">L{rc.line}</span> · {rc.author}
                    </p>
                    <p className="text-[var(--muted-foreground)] mt-0.5 break-words">{rc.body}</p>
                  </div>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const ln = Number(reviewLine);
                  if (!reviewBody.trim() || !Number.isFinite(ln) || ln < 1) return;
                  addCodeReviewComment(ln, reviewBody.trim());
                  setReviewBody('');
                }}
                className="space-y-2.5 pt-2 border-t border-[var(--border)]"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <Field label="Line" htmlFor="review-line">
                    <Input
                      id="review-line"
                      type="number"
                      min={1}
                      value={reviewLine}
                      onChange={(e) => setReviewLine(e.target.value)}
                    />
                  </Field>
                  <Field label="Comment" htmlFor="review-body" className="sm:col-span-2">
                    <Input
                      id="review-body"
                      value={reviewBody}
                      onChange={(e) => setReviewBody(e.target.value)}
                      placeholder="Review note..."
                    />
                  </Field>
                </div>
                <Button type="submit" variant="secondary" size="sm" fullWidth>
                  Add review comment
                </Button>
              </form>
            </Card>
          </aside>
        </div>
      )}

      {/* Task Detail Inspection Modal (full details on any screen size) */}
      <Modal
        open={Boolean(selectedTask)}
        onClose={() => setSelectedTaskId(null)}
        title={selectedTask?.title || 'Task details'}
        description={
          selectedTask
            ? `${selectedTask.boardName} · Created ${new Date(selectedTask.createdAt).toLocaleDateString()}`
            : undefined
        }
      >
        {selectedTask && (
          <div className="space-y-4">
            <div className="flex items-center flex-wrap gap-2">
              <Badge tone={selectedTask.status === 'COMPLETED' ? 'success' : 'neutral'}>
                {getStatusLabel(selectedTask.status)}
              </Badge>
              <Badge tone={getPriorityTone(selectedTask.priority)}>{selectedTask.priority}</Badge>
              {selectedTask.milestone && <Badge tone="primary">{selectedTask.milestone}</Badge>}
            </div>

            <div className="space-y-1">
              <p className="text-[12px] font-medium text-[var(--muted-foreground)]">Description</p>
              <p className="text-[13px] text-[var(--foreground)] leading-relaxed">
                {selectedTask.description}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--card-subtle)] p-3 text-[12px]">
              <div>
                <p className="text-[var(--muted-foreground)]">Assignees</p>
                <p className="font-medium text-[var(--foreground)] mt-0.5">
                  {selectedTask.assigneeNames.join(', ') || 'Unassigned'}
                </p>
              </div>
              <div>
                <p className="text-[var(--muted-foreground)]">Due date</p>
                <div className="mt-0.5">
                  <DueDate
                    isoDate={selectedTask.dueDate}
                    completed={selectedTask.status === 'COMPLETED'}
                  />
                </div>
              </div>
            </div>

            {selectedTask.dependsOnIds.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[12px] font-medium text-[var(--muted-foreground)]">
                  Prerequisite dependencies
                </p>
                {renderDependencyChips(selectedTask)}
              </div>
            )}

            {selectedTask.subtasks.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[var(--border)]">
                <p className="text-[12px] font-medium text-[var(--muted-foreground)]">
                  Subtasks ({selectedTask.subtasks.filter((s) => s.done).length}/
                  {selectedTask.subtasks.length})
                </p>
                {selectedTask.subtasks.map((st) => (
                  <Checkbox
                    key={st.id}
                    checked={st.done}
                    onChange={() => toggleSubtask(selectedTask.id, st.id)}
                    label={st.title}
                  />
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[var(--border)] space-y-2">
              <Field label="Update task status" htmlFor="modal-task-status">
                <Select
                  id="modal-task-status"
                  value={selectedTask.status}
                  onChange={(e) =>
                    moveWorkspaceTask(selectedTask.id, e.target.value as TaskStatus)
                  }
                >
                  {STATUS_COLUMNS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          </div>
        )}
      </Modal>

      {/* New Task Modal */}
      <Modal
        open={newTaskOpen}
        onClose={() => setNewTaskOpen(false)}
        title="Create workspace task"
        description={`Adding to ${activeProject.title}.`}
      >
        <form onSubmit={handleCreateTask} className="space-y-4" noValidate>
          <Field label="Task title" htmlFor="task-title" required error={taskError || undefined}>
            <Input
              id="task-title"
              value={taskTitle}
              hasError={Boolean(taskError)}
              onChange={(e) => {
                setTaskTitle(e.target.value);
                if (taskError) setTaskError(null);
              }}
              placeholder="e.g. Implement role guard middleware"
            />
          </Field>
          <Field label="Description" htmlFor="task-desc">
            <Textarea
              id="task-desc"
              rows={3}
              value={taskDesc}
              onChange={(e) => setTaskDesc(e.target.value)}
              placeholder="Acceptance criteria and links..."
            />
          </Field>
          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Priority" htmlFor="task-priority">
              <Select
                id="task-priority"
                value={taskPriority}
                onChange={(e) => setTaskPriority(e.target.value as TaskPriority)}
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </Select>
            </Field>
            <Field label="Due date" htmlFor="task-due">
              <Input
                id="task-due"
                type="date"
                value={taskDue}
                onChange={(e) => setTaskDue(e.target.value)}
              />
            </Field>
          </div>
          <Field label="Depends on task (optional)" htmlFor="task-dep">
            <Select
              id="task-dep"
              value={taskDep}
              onChange={(e) => setTaskDep(e.target.value)}
            >
              <option value="">No prerequisite</option>
              {allProjectTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setNewTaskOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Create task
            </Button>
          </div>
        </form>
      </Modal>

      {/* Log Manual Contribution Modal */}
      <Modal
        open={contribOpen}
        onClose={() => setContribOpen(false)}
        title="Log contribution evidence"
        description="Attach concrete evidence of work completed for this project."
      >
        <form onSubmit={handleLogContribution} className="space-y-4" noValidate>
          <Field label="Category" htmlFor="contrib-cat">
            <Select
              id="contrib-cat"
              value={contribCategory}
              onChange={(e) => setContribCategory(e.target.value as ContributionCategory)}
            >
              <option value="DEVELOPMENT">Development</option>
              <option value="DESIGN">Design</option>
              <option value="RESEARCH">Research</option>
              <option value="TESTING">Testing</option>
              <option value="DOCUMENTATION">Documentation</option>
              <option value="PROJECT_MANAGEMENT">Project management</option>
            </Select>
          </Field>
          <Field label="Contribution title" htmlFor="contrib-title" required>
            <Input
              id="contrib-title"
              value={contribTitle}
              onChange={(e) => {
                setContribTitle(e.target.value);
                if (contribError) setContribError(null);
              }}
              placeholder="e.g. Authored accessibility audit checklist"
            />
          </Field>
          <Field
            label="Evidence summary"
            htmlFor="contrib-note"
            required
            error={contribError || undefined}
          >
            <Textarea
              id="contrib-note"
              rows={3}
              value={contribNote}
              hasError={Boolean(contribError)}
              onChange={(e) => {
                setContribNote(e.target.value);
                if (contribError) setContribError(null);
              }}
              placeholder="Summarize deliverables, PR numbers, or verified outcomes..."
            />
          </Field>
          <Field label="Reference URL (optional)" htmlFor="contrib-url">
            <Input
              id="contrib-url"
              type="url"
              value={contribUrl}
              onChange={(e) => setContribUrl(e.target.value)}
              placeholder="https://github.com/..."
            />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setContribOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Record evidence
            </Button>
          </div>
        </form>
      </Modal>

      {/* Flag Discrepancy Modal */}
      <Modal
        open={Boolean(disputeId)}
        onClose={() => setDisputeId(null)}
        title="Flag contribution discrepancy"
        description="Provide factual context for project leads to review this evidence entry."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!disputeId || !disputeReason.trim()) return;
            openContributionDispute(disputeId, disputeReason.trim());
            setDisputeId(null);
          }}
          className="space-y-4"
        >
          <Field label="Reason for review" htmlFor="dispute-reason" required>
            <Textarea
              id="dispute-reason"
              rows={3}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Explain what needs correction or additional verification..."
            />
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button type="button" variant="secondary" size="sm" onClick={() => setDisputeId(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm" disabled={!disputeReason.trim()}>
              Submit flag
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
