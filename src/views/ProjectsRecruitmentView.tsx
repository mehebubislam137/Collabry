import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  FolderKanban,
  Mail,
  Plus,
  Sparkles,
  Users,
  Video,
} from 'lucide-react';
import { useCollabry } from '../context/CollabryContext';
import type { ProjectStatus, ProjectVisibility } from '../domain/collabryTypes';
import {
  AvatarStack,
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  DueDate,
  EmptyState,
  Field,
  Input,
  Modal,
  SearchInput,
  Select,
  Textarea,
} from '../components/ui';

type ProjectsTab = 'DIRECTORY' | 'RECRUITMENT' | 'APPLICATIONS' | 'INVITATIONS';
type StatusFilter = 'ALL' | 'ACTIVE' | 'PLANNING' | 'COMPLETED';

const COVER_PRESETS = [
  {
    bg: 'linear-gradient(125deg, #2E1065 0%, #6D28D9 60%, #8B5CF6 100%)',
    tileBg: 'bg-[#1A0D3B]/75 text-[#E9D5FF]',
    icon: Sparkles,
  },
  {
    bg: 'linear-gradient(125deg, #065F46 0%, #059669 65%, #34D399 100%)',
    tileBg: 'bg-[#064E3B]/75 text-[#D1FAE5]',
    icon: Check,
  },
  {
    bg: 'linear-gradient(125deg, #EDE9FE 0%, #DDD6FE 55%, #C4B5FD 100%)',
    tileBg: 'bg-[#7C3AED] text-white',
    icon: Users,
  },
];

export function ProjectsRecruitmentView() {
  const {
    currentUser,
    profiles,
    projects,
    campaigns,
    applications,
    invitations,
    interviews,
    createProject,
    applyToRecruitment,
    evaluateApplication,
    respondOfferAsApplicant,
    respondInvitation,
    scheduleInterview,
    setActiveProjectId,
    setActiveNav,
  } = useCollabry();

  const [tab, setTab] = useState<ProjectsTab>('DIRECTORY');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [search, setSearch] = useState('');

  // Create project modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newCategory, setNewCategory] = useState('Web Platform');
  const [newVisibility, setNewVisibility] = useState<ProjectVisibility>('PUBLIC');
  const [newTech, setNewTech] = useState('TypeScript, React, PostgreSQL');
  const [createError, setCreateError] = useState<string | null>(null);

  // Apply modal
  const [applyCampaignId, setApplyCampaignId] = useState<string | null>(null);
  const [applyAnswers, setApplyAnswers] = useState<Record<string, string>>({});
  const [applyError, setApplyError] = useState<string | null>(null);

  // Reject confirmation dialog
  const [rejectTarget, setRejectTarget] = useState<{
    id: string;
    applicantName: string;
    roleTitle: string;
  } | null>(null);
  const [rejectFeedback, setRejectFeedback] = useState('');

  // Schedule interview modal
  const [interviewAppId, setInterviewAppId] = useState<string | null>(null);
  const [interviewDate, setInterviewDate] = useState('2026-06-15T15:00');
  const [interviewMode, setInterviewMode] = useState<'AUDIO' | 'VIDEO'>('VIDEO');

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (statusFilter !== 'ALL' && p.status !== (statusFilter as ProjectStatus)) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.technologies.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [projects, statusFilter, search]);

  const activeApplyCampaign = useMemo(
    () => campaigns.find((c) => c.id === applyCampaignId) || null,
    [campaigns, applyCampaignId],
  );

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSummary.trim()) {
      setCreateError('Enter both a project title and a clear scope summary.');
      return;
    }
    const techList = newTech
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    createProject({
      title: newTitle.trim(),
      summary: newSummary.trim(),
      category: newCategory.trim() || 'Engineering',
      visibility: newVisibility,
      technologies: techList.length > 0 ? techList : ['TypeScript'],
    });
    setNewTitle('');
    setNewSummary('');
    setCreateError(null);
    setCreateOpen(false);
  };

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeApplyCampaign) return;
    const missing = activeApplyCampaign.customQuestions.some(
      (q) => !(applyAnswers[q] || '').trim(),
    );
    if (missing) {
      setApplyError('Answer every screening question before submitting your application.');
      return;
    }
    const res = applyToRecruitment(activeApplyCampaign.id, applyAnswers);
    if (!res.ok) {
      setApplyError(res.error || 'Could not submit application.');
      return;
    }
    setApplyCampaignId(null);
    setApplyAnswers({});
    setApplyError(null);
    setTab('APPLICATIONS');
  };

  const handleConfirmReject = () => {
    if (!rejectTarget) return;
    evaluateApplication(
      rejectTarget.id,
      'REJECT',
      rejectFeedback.trim() || 'Role requirements did not align for this milestone.',
    );
    setRejectTarget(null);
    setRejectFeedback('');
  };

  const pillTabs: Array<{ id: ProjectsTab; label: string; count?: number }> = [
    { id: 'DIRECTORY', label: 'All Projects', count: projects.length },
    {
      id: 'RECRUITMENT',
      label: 'Looking for Team',
      count: campaigns.filter((c) => c.status === 'OPEN').length,
    },
    { id: 'APPLICATIONS', label: 'Applications', count: applications.length },
    {
      id: 'INVITATIONS',
      label: 'Invitations',
      count: invitations.filter((i) => i.status === 'PENDING').length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header matching Purple Design Board */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[24px] font-semibold tracking-tight text-[var(--foreground)]">
            Projects
          </h1>
          <p className="text-[13px] text-[var(--muted-foreground)]">
            Explore, contribute, and collaborate on amazing projects.
          </p>
        </div>

        <Button variant="primary" size="md" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" strokeWidth={1.75} />
          Create Project
        </Button>
      </div>

      {/* Pill Filter Bar + Search matching Board */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap" role="tablist">
          {pillTabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 min-h-[34px] px-3.5 rounded-full text-[13px] font-medium transition-colors ${
                  active
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                    : 'bg-transparent text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)]'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-[12px] tabular-nums ${
                      active ? 'text-white/85' : 'text-[var(--muted-foreground)]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {tab === 'DIRECTORY' && (
          <div className="flex items-center gap-2 flex-wrap">
            <div className="w-full sm:w-60">
              <SearchInput
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onClear={() => setSearch('')}
                placeholder="Search projects..."
                aria-label="Search projects"
              />
            </div>
            <div className="w-36">
              <label htmlFor="proj-status-filter" className="sr-only">
                Status filter
              </label>
              <Select
                id="proj-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
              >
                <option value="ALL">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="PLANNING">Planning</option>
                <option value="COMPLETED">Completed</option>
              </Select>
            </div>
          </div>
        )}
      </div>

      {/* DIRECTORY TAB — 3-Column Visual Header Cards Matching Board */}
      {tab === 'DIRECTORY' && (
        <>
          {filteredProjects.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="w-5 h-5" strokeWidth={1.75} />}
              title="No projects match your filter"
              description="Try clearing the search query or creating a new project workspace."
              actionLabel="Reset filters"
              onAction={() => {
                setSearch('');
                setStatusFilter('ALL');
              }}
            />
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProjects.map((project, idx) => {
                const preset = COVER_PRESETS[idx % COVER_PRESETS.length];
                const CoverIcon = preset.icon;
                const projectCampaigns = campaigns.filter(
                  (c) => c.projectId === project.id && c.status === 'OPEN',
                );
                const openSlots = projectCampaigns.reduce(
                  (sum, c) => sum + Math.max(0, c.capacity - c.filledCount - c.reservedCount),
                  0,
                );
                const memberAvatars = project.members.map((m) => {
                  const prof = profiles.find((p) => p.id === m.userId);
                  return {
                    id: m.userId,
                    name: prof?.fullName || m.fullName,
                    src: prof?.avatarUrl,
                  };
                });

                return (
                  <Card
                    key={project.id}
                    padding="none"
                    className="overflow-hidden flex flex-col justify-between hover:border-[var(--primary)]/50 transition-colors"
                  >
                    <div>
                      {/* Visual Card Cover Banner (matches ASTRIX / TaskFlow / TeamConnect cards) */}
                      <div
                        className="h-28 px-4 py-4 flex items-center justify-between relative"
                        style={{ background: preset.bg }}
                      >
                        <div
                          className={`w-11 h-11 rounded-[10px] flex items-center justify-center ${preset.tileBg}`}
                        >
                          <CoverIcon className="w-5 h-5" strokeWidth={2} />
                        </div>
                        <span className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-black/25 text-white backdrop-blur-[2px]">
                          {project.category}
                        </span>
                      </div>

                      <div className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <h2 className="text-[15px] font-semibold text-[var(--foreground)] leading-snug">
                            {project.title}
                          </h2>
                          <Badge tone={project.status === 'ACTIVE' ? 'success' : 'primary'}>
                            {project.status === 'ACTIVE' ? 'Active' : project.status.replace('_', ' ')}
                          </Badge>
                        </div>

                        <p className="text-[13px] text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                          {project.summary}
                        </p>

                        <div className="flex items-center gap-1.5 flex-wrap pt-1">
                          {project.technologies.slice(0, 4).map((tech) => (
                            <span
                              key={tech}
                              className="text-[11px] font-medium text-[var(--accent-foreground)] bg-[var(--accent)] px-2 py-0.5 rounded-[var(--radius-control)]"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarStack people={memberAvatars} max={3} size="xs" />
                        <span className="text-[12px] text-[var(--muted-foreground)] tabular-nums truncate">
                          {project.members.length}
                          {openSlots > 0 ? ` · ${openSlots} open` : ''}
                        </span>
                      </div>

                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setActiveProjectId(project.id);
                          setActiveNav('workspace');
                        }}
                      >
                        Open
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* RECRUITMENT & MARKETPLACE TAB */}
      {tab === 'RECRUITMENT' && (
        <div className="space-y-3">
          {campaigns.map((camp) => {
            const project = projects.find((p) => p.id === camp.projectId);
            const remaining = Math.max(0, camp.capacity - camp.filledCount - camp.reservedCount);
            const alreadyApplied = applications.some(
              (a) => a.campaignId === camp.id && a.applicantId === currentUser.id,
            );

            return (
              <Card key={camp.id} padding="md" className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
                        {camp.roleTitle}
                      </h2>
                      <Badge tone={camp.status === 'OPEN' ? 'success' : 'neutral'}>
                        {camp.status}
                      </Badge>
                      <Badge tone="primary">{camp.compensationType.replace('_', ' ')}</Badge>
                    </div>
                    <p className="text-[13px] text-[var(--muted-foreground)]">
                      {project?.title || 'Project'} · {camp.title}
                      {camp.compensationNote ? ` · ${camp.compensationNote}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right text-[12px] text-[var(--muted-foreground)]">
                      <p className="font-mono tabular-nums text-[var(--foreground)] font-medium">
                        {remaining} of {camp.capacity} slots open
                      </p>
                      <p className="tabular-nums">
                        {camp.reservedCount} reserved · {camp.confirmationWindowHours}h confirm
                      </p>
                    </div>
                    <Button
                      variant={alreadyApplied ? 'secondary' : 'primary'}
                      size="sm"
                      disabled={camp.status !== 'OPEN' || remaining === 0 || alreadyApplied}
                      onClick={() => {
                        setApplyCampaignId(camp.id);
                        setApplyAnswers({});
                        setApplyError(null);
                      }}
                    >
                      {alreadyApplied ? 'Applied' : 'Apply'}
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-[var(--border)]">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {camp.requiredSkills.map((skill) => (
                      <span
                        key={skill}
                        className="text-[12px] text-[var(--accent-foreground)] bg-[var(--accent)] px-2 py-0.5 rounded-[var(--radius-control)]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 text-[12px] text-[var(--muted-foreground)]">
                    <Clock className="w-3.5 h-3.5" strokeWidth={1.75} />
                    <span>Deadline:</span>
                    <DueDate isoDate={camp.deadlineAt} />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* APPLICATIONS & INTERVIEWS TAB */}
      {tab === 'APPLICATIONS' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 min-w-0 space-y-3">
            <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
              Recruitment pipeline
            </h2>
            {applications.length === 0 ? (
              <EmptyState
                icon={<Users className="w-5 h-5" strokeWidth={1.75} />}
                title="No applications yet"
                description="Applications submitted to open project roles will appear here along with review decisions and 72-hour confirmation timers."
                actionLabel="Browse open roles"
                onAction={() => setTab('RECRUITMENT')}
              />
            ) : (
              applications.map((app) => {
                const project = projects.find((p) => p.id === app.projectId);
                const isApplicant = app.applicantId === currentUser.id;
                const statusTone =
                  app.status === 'CONFIRMED'
                    ? 'success'
                    : app.status === 'AWAITING_CONFIRMATION'
                      ? 'primary'
                      : app.status === 'REJECTED' || app.status === 'DECLINED'
                        ? 'destructive'
                        : 'neutral';

                return (
                  <Card key={app.id} padding="md" className="space-y-3">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-[14px] font-semibold text-[var(--foreground)]">
                            {app.applicantName} — {app.roleTitle}
                          </h3>
                          <Badge tone={statusTone}>{app.status.replace(/_/g, ' ')}</Badge>
                        </div>
                        <p className="text-[12px] text-[var(--muted-foreground)] mt-0.5">
                          {project?.title || 'Project'} · Applied{' '}
                          <span className="font-mono tabular-nums">
                            {new Date(app.createdAt).toLocaleDateString()}
                          </span>
                        </p>
                      </div>

                      {app.status === 'AWAITING_CONFIRMATION' && app.confirmationDeadline && (
                        <span className="text-[12px] font-medium text-[var(--accent-foreground)] bg-[var(--accent)] px-2.5 py-1 rounded-[var(--radius-control)]">
                          Confirm by{' '}
                          <span className="font-mono tabular-nums">
                            {new Date(app.confirmationDeadline).toLocaleDateString()}
                          </span>
                        </span>
                      )}
                    </div>

                    {Object.keys(app.answers).length > 0 && (
                      <div className="rounded-[var(--radius-control)] bg-[var(--card-subtle)] border border-[var(--border)] p-3 space-y-2 text-[13px]">
                        {Object.entries(app.answers).map(([q, a]) => (
                          <div key={q}>
                            <p className="text-[12px] font-medium text-[var(--muted-foreground)]">
                              {q}
                            </p>
                            <p className="text-[var(--foreground)] mt-0.5">{a}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {app.reviewerFeedback && (
                      <p className="text-[12px] text-[var(--muted-foreground)]">
                        Reviewer note: {app.reviewerFeedback}
                      </p>
                    )}

                    <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--border)]">
                      {(app.status === 'SUBMITTED' || app.status === 'UNDER_REVIEW') && (
                        <>
                          {app.status === 'SUBMITTED' && (
                            <Button
                              variant="secondary"
                              size="sm"
                              onClick={() => evaluateApplication(app.id, 'UNDER_REVIEW')}
                            >
                              Mark under review
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => setInterviewAppId(app.id)}
                          >
                            <Calendar className="w-3.5 h-3.5" strokeWidth={1.75} />
                            Schedule interview
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => evaluateApplication(app.id, 'ACCEPT')}
                          >
                            Send offer (72h hold)
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setRejectTarget({
                                id: app.id,
                                applicantName: app.applicantName,
                                roleTitle: app.roleTitle,
                              });
                              setRejectFeedback('');
                            }}
                          >
                            Reject
                          </Button>
                        </>
                      )}

                      {app.status === 'AWAITING_CONFIRMATION' && (
                        <>
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => respondOfferAsApplicant(app.id, 'CONFIRM')}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                            {isApplicant ? 'Confirm offer & join team' : 'Confirm seat'}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => respondOfferAsApplicant(app.id, 'DECLINE')}
                          >
                            Decline offer
                          </Button>
                        </>
                      )}
                    </div>
                  </Card>
                );
              })
            )}
          </div>

          <aside className="lg:col-span-4 min-w-0 space-y-3">
            <Card padding="md" className="space-y-3">
              <CardHeader
                title="Scheduled interviews"
                description="Audio and video sessions tied to applications"
              />
              {interviews.length === 0 ? (
                <p className="text-[13px] text-[var(--muted-foreground)]">
                  No interviews scheduled yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border)]">
                  {interviews.map((iv) => (
                    <div key={iv.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-medium text-[var(--foreground)]">
                          {iv.applicantName}
                        </p>
                        <Badge tone="primary">{iv.mode}</Badge>
                      </div>
                      <p className="text-[12px] text-[var(--muted-foreground)]">{iv.roleTitle}</p>
                      <p className="font-mono text-[12px] tabular-nums text-[var(--muted-foreground)] flex items-center gap-1.5">
                        <Video className="w-3.5 h-3.5" strokeWidth={1.75} />
                        {new Date(iv.scheduledAt).toLocaleString(undefined, {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </aside>
        </div>
      )}

      {/* INVITATIONS TAB */}
      {tab === 'INVITATIONS' && (
        <div className="space-y-3">
          {invitations.length === 0 ? (
            <EmptyState
              icon={<Mail className="w-5 h-5" strokeWidth={1.75} />}
              title="No project invitations"
              description="Direct team invitations from project owners and leads will appear here."
            />
          ) : (
            invitations.map((inv) => {
              const project = projects.find((p) => p.id === inv.projectId);
              return (
                <Card
                  key={inv.id}
                  padding="md"
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-[14px] font-semibold text-[var(--foreground)]">
                        {project?.title || 'Project'}
                      </h2>
                      <Badge tone="primary">{inv.role}</Badge>
                      <Badge
                        tone={
                          inv.status === 'ACCEPTED'
                            ? 'success'
                            : inv.status === 'PENDING'
                              ? 'primary'
                              : 'neutral'
                        }
                      >
                        {inv.status}
                      </Badge>
                    </div>
                    <p className="text-[13px] text-[var(--muted-foreground)]">{inv.message}</p>
                    <p className="text-[12px] text-[var(--muted-foreground)]">
                      Invitee: {inv.inviteeName} · Expires <DueDate isoDate={inv.expiresAt} />
                    </p>
                  </div>

                  {inv.status === 'PENDING' && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => respondInvitation(inv.id, true)}
                      >
                        Accept
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => respondInvitation(inv.id, false)}
                      >
                        Decline
                      </Button>
                    </div>
                  )}
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create project"
        description="Start a structured project with team roles, tasks, and contribution tracking."
      >
        <form onSubmit={handleCreateProject} className="space-y-4" noValidate>
          <Field
            label="Project title"
            htmlFor="new-proj-title"
            required
            error={createError || undefined}
          >
            <Input
              id="new-proj-title"
              value={newTitle}
              hasError={Boolean(createError && !newTitle.trim())}
              onChange={(e) => {
                setNewTitle(e.target.value);
                if (createError) setCreateError(null);
              }}
              placeholder="e.g. Open Clinical Triage Engine"
            />
          </Field>

          <Field label="Scope summary" htmlFor="new-proj-summary" required>
            <Textarea
              id="new-proj-summary"
              rows={3}
              value={newSummary}
              hasError={Boolean(createError && !newSummary.trim())}
              onChange={(e) => {
                setNewSummary(e.target.value);
                if (createError) setCreateError(null);
              }}
              placeholder="Describe the problem, milestones, and collaborator expectations..."
            />
          </Field>

          <div className="grid sm:grid-cols-2 gap-3">
            <Field label="Category" htmlFor="new-proj-cat">
              <Input
                id="new-proj-cat"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
              />
            </Field>
            <Field label="Visibility" htmlFor="new-proj-vis">
              <Select
                id="new-proj-vis"
                value={newVisibility}
                onChange={(e) => setNewVisibility(e.target.value as ProjectVisibility)}
              >
                <option value="PUBLIC">Public (eligible for portfolio)</option>
                <option value="UNLISTED">Unlisted (link only)</option>
                <option value="PRIVATE">Private (excluded from public portfolio)</option>
              </Select>
            </Field>
          </div>

          <Field
            label="Technologies"
            htmlFor="new-proj-tech"
            hint="Comma-separated list of core technologies."
          >
            <Input
              id="new-proj-tech"
              value={newTech}
              onChange={(e) => setNewTech(e.target.value)}
            />
          </Field>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Create project
            </Button>
          </div>
        </form>
      </Modal>

      {/* Apply to Role Modal */}
      <Modal
        open={Boolean(activeApplyCampaign)}
        onClose={() => setApplyCampaignId(null)}
        title={activeApplyCampaign ? `Apply: ${activeApplyCampaign.roleTitle}` : 'Apply'}
        description="Accepted applicants receive a 72-hour confirmation window before the slot is released."
      >
        {activeApplyCampaign && (
          <form onSubmit={handleApplySubmit} className="space-y-4" noValidate>
            {activeApplyCampaign.customQuestions.map((question, idx) => (
              <Field key={question} label={question} htmlFor={`apply-q-${idx}`} required>
                <Textarea
                  id={`apply-q-${idx}`}
                  rows={2}
                  value={applyAnswers[question] || ''}
                  onChange={(e) => {
                    setApplyAnswers((prev) => ({ ...prev, [question]: e.target.value }));
                    if (applyError) setApplyError(null);
                  }}
                  placeholder="Provide concrete experience or links..."
                />
              </Field>
            ))}
            {applyError && (
              <p role="alert" className="text-[12px] text-[var(--destructive-text)]">
                {applyError}
              </p>
            )}
            <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setApplyCampaignId(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Submit application
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Schedule Interview Modal */}
      <Modal
        open={Boolean(interviewAppId)}
        onClose={() => setInterviewAppId(null)}
        title="Schedule interview"
        description="Select a date, time, and call format for this candidate."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!interviewAppId) return;
            scheduleInterview(interviewAppId, interviewDate, interviewMode);
            setInterviewAppId(null);
          }}
          className="space-y-4"
        >
          <Field label="Date and time" htmlFor="iv-datetime" required>
            <Input
              id="iv-datetime"
              type="datetime-local"
              value={interviewDate}
              onChange={(e) => setInterviewDate(e.target.value)}
            />
          </Field>
          <Field label="Session format" htmlFor="iv-mode">
            <Select
              id="iv-mode"
              value={interviewMode}
              onChange={(e) => setInterviewMode(e.target.value as 'AUDIO' | 'VIDEO')}
            >
              <option value="VIDEO">Video call</option>
              <option value="AUDIO">Audio call</option>
            </Select>
          </Field>
          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setInterviewAppId(null)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Confirm schedule
            </Button>
          </div>
        </form>
      </Modal>

      {/* Destructive Confirmation: Reject Application */}
      <ConfirmDialog
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        onConfirm={handleConfirmReject}
        title={
          rejectTarget
            ? `Reject ${rejectTarget.applicantName}'s application?`
            : 'Reject application?'
        }
        description={
          rejectTarget
            ? `This closes ${rejectTarget.applicantName}'s application for ${rejectTarget.roleTitle} and notifies the applicant.`
            : ''
        }
        consequence="The applicant will not be added to the project workspace and cannot confirm this role without re-applying."
        confirmLabel="Reject application"
        destructive
      />
    </div>
  );
}
