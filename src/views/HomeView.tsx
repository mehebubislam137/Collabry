import { useMemo } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Code2,
  FolderKanban,
  GraduationCap,
  Mail,
  Plus,
} from 'lucide-react';
import { useCollabry } from '../context/CollabryContext';
import {
  Avatar,
  AvatarStack,
  Badge,
  BrandMark,
  Button,
  Card,
  CardHeader,
  DueDate,
  EmptyState,
  ProgressBar,
} from '../components/ui';

export function HomeView() {
  const {
    currentUser,
    profiles,
    projects,
    tasks,
    posts,
    invitations,
    campaigns,
    opportunities,
    communities,
    setActiveNav,
    setActiveProjectId,
    respondInvitation,
    openCreatePostModal,
  } = useCollabry();

  const myProjects = useMemo(
    () => projects.filter((p) => p.members.some((m) => m.userId === currentUser.id)).slice(0, 4),
    [projects, currentUser.id],
  );

  const upcomingTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED')
        .sort((a, b) => {
          const order = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
          return order[a.priority] - order[b.priority];
        })
        .slice(0, 5),
    [tasks],
  );

  const pendingInvites = useMemo(
    () => invitations.filter((inv) => inv.inviteeId === currentUser.id && inv.status === 'PENDING'),
    [invitations, currentUser.id],
  );

  const openCampaigns = useMemo(
    () => campaigns.filter((c) => c.status === 'OPEN').slice(0, 3),
    [campaigns],
  );

  const featuredProject = projects[0];
  const featuredOpportunity = opportunities[0];
  const featuredCommunity = communities[0];
  const networkNodes = profiles.slice(0, 5);
  const recentFeed = useMemo(() => posts.slice(0, 3), [posts]);

  return (
    <div className="space-y-7">
      {/* Hero Banner Card — Matches COLLABRY Purple Design System Board */}
      <section
        aria-label="Collabry welcome banner"
        className="relative overflow-hidden rounded-[var(--radius-container)] border border-[#3B256B] px-6 py-7 sm:px-8 sm:py-9 text-[#F8FAFC]"
        style={{
          background:
            'linear-gradient(125deg, #160F2E 0%, #2B185C 52%, #4C1D95 100%)',
        }}
      >
        <div className="relative z-10 grid lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 min-w-0 space-y-3.5">
            <h1 className="text-[24px] sm:text-[30px] font-semibold tracking-tight text-white leading-tight">
              Connect. Collaborate. Grow.
            </h1>
            <p className="text-[14px] text-[#E9D5FF]/90 leading-relaxed max-w-lg">
              Build your professional network, find opportunities, and work on meaningful projects
              with verified teams across Collabry.
            </p>
            <div className="flex items-center gap-3 pt-1 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveNav('projects')}
                className="inline-flex items-center gap-2 min-h-[38px] px-4 rounded-[var(--radius-control)] bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-[13px] font-semibold transition-colors"
              >
                <span>Explore More</span>
                <ArrowRight className="w-4 h-4" strokeWidth={2} />
              </button>
              <button
                type="button"
                onClick={() => openCreatePostModal({ category: 'PROJECT_COLLABORATION' })}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-[var(--radius-control)] border border-[#C4B5FD]/35 bg-white/10 hover:bg-white/15 text-white text-[13px] font-medium transition-colors"
              >
                <Plus className="w-4 h-4" strokeWidth={1.75} />
                <span>Post collaboration call</span>
              </button>
            </div>
          </div>

          {/* Connected Collaborator Graph Illustration (matches Board right side) */}
          <div className="hidden lg:flex lg:col-span-5 items-center justify-center relative h-[156px]">
            <svg
              viewBox="0 0 280 156"
              className="w-full h-full max-w-[280px]"
              aria-hidden="true"
            >
              <g stroke="#C4B5FD" strokeOpacity="0.32" strokeWidth="1.2">
                <line x1="140" y1="78" x2="62" y2="34" />
                <line x1="140" y1="78" x2="220" y2="32" />
                <line x1="140" y1="78" x2="40" y2="96" />
                <line x1="140" y1="78" x2="236" y2="108" />
                <line x1="140" y1="78" x2="112" y2="132" />
                <line x1="62" y1="34" x2="220" y2="32" />
                <line x1="40" y1="96" x2="112" y2="132" />
                <line x1="220" y1="32" x2="236" y2="108" />
              </g>
            </svg>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-14 h-14 rounded-2xl bg-[#160F2E]/85 border border-[#C4B5FD]/35 flex items-center justify-center">
                <BrandMark size={34} />
              </div>
            </div>
            {networkNodes[0] && (
              <div className="absolute top-2 left-10">
                <Avatar name={networkNodes[0].fullName} src={networkNodes[0].avatarUrl} size="sm" ring />
              </div>
            )}
            {networkNodes[1] && (
              <div className="absolute top-2 right-10">
                <Avatar name={networkNodes[1].fullName} src={networkNodes[1].avatarUrl} size="sm" ring />
              </div>
            )}
            {networkNodes[2] && (
              <div className="absolute bottom-8 left-4">
                <Avatar name={networkNodes[2].fullName} src={networkNodes[2].avatarUrl} size="sm" ring />
              </div>
            )}
            {networkNodes[3] && (
              <div className="absolute bottom-3 right-8">
                <Avatar name={networkNodes[3].fullName} src={networkNodes[3].avatarUrl} size="sm" ring />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recommended For You — 3-Column Feature Strip Matching Design Board */}
      <section aria-labelledby="recommended-heading" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="recommended-heading"
            className="text-[16px] font-semibold text-[var(--foreground)]"
          >
            Recommended for you
          </h2>
          <button
            type="button"
            onClick={() => setActiveNav('projects')}
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--primary-text)] hover:underline"
          >
            See all
            <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
          </button>
        </div>

        <div className="grid md:grid-cols-3 gap-4">
          {featuredProject && (
            <button
              type="button"
              onClick={() => {
                setActiveProjectId(featuredProject.id);
                setActiveNav('projects');
              }}
              className="text-left rounded-[var(--radius-container)] border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]/50 p-4 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-2.5">
                <span className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--primary)] text-white inline-flex items-center justify-center">
                  <Code2 className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <div>
                  <h3 className="text-[14px] font-semibold text-[var(--foreground)]">
                    {featuredProject.title}
                  </h3>
                  <p className="text-[12px] text-[var(--muted-foreground)] line-clamp-2 mt-1 leading-relaxed">
                    {featuredProject.summary}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                <div className="flex items-center gap-2">
                  <AvatarStack
                    people={featuredProject.members.map((m) => ({
                      id: m.userId,
                      name: m.fullName,
                      src: profiles.find((p) => p.id === m.userId)?.avatarUrl,
                    }))}
                    max={3}
                    size="xs"
                  />
                  <span className="text-[12px] text-[var(--muted-foreground)] tabular-nums">
                    {featuredProject.members.length} members
                  </span>
                </div>
                <Badge tone="primary">Project</Badge>
              </div>
            </button>
          )}

          {featuredOpportunity && (
            <button
              type="button"
              onClick={() => setActiveNav('ecosystem')}
              className="text-left rounded-[var(--radius-container)] border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]/50 p-4 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-2.5">
                <span className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--accent)] text-[var(--accent-foreground)] inline-flex items-center justify-center">
                  <Briefcase className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <div>
                  <h3 className="text-[14px] font-semibold text-[var(--foreground)]">
                    {featuredOpportunity.title}
                  </h3>
                  <p className="text-[12px] text-[var(--muted-foreground)] line-clamp-2 mt-1 leading-relaxed">
                    {featuredOpportunity.organizationName} · {featuredOpportunity.location} ·{' '}
                    {featuredOpportunity.compensation}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                <DueDate isoDate={featuredOpportunity.deadline} />
                <Badge tone="primary">{featuredOpportunity.category.replace('_', ' ')}</Badge>
              </div>
            </button>
          )}

          {featuredCommunity && (
            <button
              type="button"
              onClick={() => setActiveNav('ecosystem')}
              className="text-left rounded-[var(--radius-container)] border border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]/50 p-4 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-2.5">
                <span className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--accent)] text-[var(--accent-foreground)] inline-flex items-center justify-center">
                  <GraduationCap className="w-4 h-4" strokeWidth={1.75} />
                </span>
                <div>
                  <h3 className="text-[14px] font-semibold text-[var(--foreground)]">
                    {featuredCommunity.name}
                  </h3>
                  <p className="text-[12px] text-[var(--muted-foreground)] line-clamp-2 mt-1 leading-relaxed">
                    {featuredCommunity.description}
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                <span className="text-[12px] text-[var(--muted-foreground)] tabular-nums">
                  {featuredCommunity.memberIds.length} members
                </span>
                <Badge tone="primary">Community</Badge>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* 12-Column Workspace Details + Right Contextual Panel */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0 space-y-6">
          {/* Active Projects */}
          <section aria-labelledby="home-projects-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="home-projects-heading"
                className="text-[16px] font-semibold text-[var(--foreground)]"
              >
                Your active workspaces
              </h2>
              <button
                type="button"
                onClick={() => setActiveNav('workspace')}
                className="inline-flex items-center gap-1 text-[13px] font-medium text-[var(--primary-text)] hover:underline"
              >
                Open board
                <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.75} />
              </button>
            </div>

            {myProjects.length === 0 ? (
              <EmptyState
                icon={<FolderKanban className="w-5 h-5" strokeWidth={1.75} />}
                title="No active projects yet"
                description="Create a project or apply to an open recruitment campaign to start tracking tasks and contributions."
                actionLabel="Explore projects"
                onAction={() => setActiveNav('projects')}
              />
            ) : (
              <div className="grid sm:grid-cols-2 gap-3.5">
                {myProjects.map((project) => {
                  const projectTasks = tasks.filter((t) => t.projectId === project.id);
                  const doneCount = projectTasks.filter((t) => t.status === 'COMPLETED').length;
                  const pct =
                    projectTasks.length > 0
                      ? Math.round((doneCount / projectTasks.length) * 100)
                      : 0;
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
                      padding="md"
                      className="flex flex-col justify-between gap-4 hover:border-[var(--border-strong)] transition-colors"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-[14px] font-semibold text-[var(--foreground)] leading-snug">
                            {project.title}
                          </h3>
                          <Badge tone={project.status === 'ACTIVE' ? 'success' : 'primary'}>
                            {project.status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <p className="text-[13px] text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                          {project.summary}
                        </p>
                      </div>

                      <div className="space-y-3">
                        <ProgressBar
                          value={pct}
                          label={`${doneCount} of ${projectTasks.length} tasks done`}
                        />

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                          <AvatarStack people={memberAvatars} max={4} size="xs" />
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => {
                              setActiveProjectId(project.id);
                              setActiveNav('workspace');
                            }}
                          >
                            Open workspace
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Up Next Priority Tasks */}
          <section aria-labelledby="home-tasks-heading">
            <Card padding="none">
              <div className="px-4 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
                <div>
                  <h2
                    id="home-tasks-heading"
                    className="text-[16px] font-semibold text-[var(--foreground)]"
                  >
                    Up next
                  </h2>
                  <p className="text-[12px] text-[var(--muted-foreground)]">
                    Priority tasks across your project workspaces
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setActiveNav('workspace')}>
                  View all
                </Button>
              </div>

              {upcomingTasks.length === 0 ? (
                <div className="p-6 text-center text-[13px] text-[var(--muted-foreground)]">
                  All workspace tasks are completed.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border)]">
                  {upcomingTasks.map((task) => {
                    const project = projects.find((p) => p.id === task.projectId);
                    const priorityTone =
                      task.priority === 'URGENT'
                        ? 'destructive'
                        : task.priority === 'HIGH'
                          ? 'warning'
                          : 'neutral';

                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveProjectId(task.projectId);
                            setActiveNav('workspace');
                          }}
                          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-[var(--card-subtle)] transition-colors"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-[14px] font-medium text-[var(--foreground)] truncate">
                              {task.title}
                            </p>
                            <div className="flex items-center gap-2 text-[12px] text-[var(--muted-foreground)] flex-wrap">
                              <span>{project?.title || 'Workspace'}</span>
                              <span aria-hidden="true">·</span>
                              <span>{task.status.replace('_', ' ')}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <DueDate isoDate={task.dueDate} />
                            <Badge tone={priorityTone}>{task.priority}</Badge>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          </section>

          {/* Recent Feed Updates */}
          <section aria-labelledby="home-feed-heading">
            <Card padding="none">
              <div className="px-4 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2">
                <div>
                  <h2
                    id="home-feed-heading"
                    className="text-[16px] font-semibold text-[var(--foreground)]"
                  >
                    Recent feed activity
                  </h2>
                  <p className="text-[12px] text-[var(--muted-foreground)]">
                    Latest updates and collaboration calls
                  </p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setActiveNav('feed')}>
                  Open feed
                </Button>
              </div>
              <ul className="divide-y divide-[var(--border)]">
                {recentFeed.map((post) => {
                  const author = profiles.find((p) => p.id === post.authorId);
                  return (
                    <li key={post.id} className="px-4 py-3.5 flex items-start gap-3">
                      <Avatar
                        name={author?.fullName || post.authorName}
                        src={author?.avatarUrl || post.authorAvatar}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-[13px] font-semibold text-[var(--foreground)]">
                            {author?.fullName || post.authorName}
                          </span>
                          <Badge
                            tone={
                              post.category === 'PROJECT_COLLABORATION' ? 'primary' : 'neutral'
                            }
                          >
                            {post.category.replace(/_/g, ' ')}
                          </Badge>
                        </div>
                        <p className="text-[13px] text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                          {post.content}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </section>
        </div>

        {/* Right 4 Columns: Invitations & Open Recruitment */}
        <aside className="lg:col-span-4 min-w-0 space-y-5">
          {/* Pending Direct Invitations */}
          <Card padding="md" className="space-y-3">
            <CardHeader
              title="Project invitations"
              description="Direct invites from project leads"
              action={
                pendingInvites.length > 0 ? (
                  <Badge tone="primary">{pendingInvites.length}</Badge>
                ) : undefined
              }
            />
            {pendingInvites.length === 0 ? (
              <p className="text-[13px] text-[var(--muted-foreground)] flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[var(--success)]" strokeWidth={1.75} />
                No pending invitations.
              </p>
            ) : (
              <div className="space-y-3">
                {pendingInvites.map((inv) => {
                  const project = projects.find((p) => p.id === inv.projectId);
                  return (
                    <div
                      key={inv.id}
                      className="pt-3 border-t border-[var(--border)] space-y-2 first:pt-0 first:border-t-0"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] font-semibold text-[var(--foreground)]">
                          {project?.title || 'Project'}
                        </p>
                        <Badge tone="primary">{inv.role}</Badge>
                      </div>
                      <p className="text-[12px] text-[var(--muted-foreground)] leading-relaxed">
                        {inv.message}
                      </p>
                      <div className="flex items-center gap-2">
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
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Open Recruitment Calls */}
          <Card padding="md" className="space-y-3">
            <CardHeader
              title="Open recruitment"
              description="Active role openings across projects"
              action={
                <Button variant="ghost" size="sm" onClick={() => setActiveNav('projects')}>
                  View all
                </Button>
              }
            />
            <div className="divide-y divide-[var(--border)]">
              {openCampaigns.map((camp) => {
                const project = projects.find((p) => p.id === camp.projectId);
                const remaining = Math.max(0, camp.capacity - camp.filledCount - camp.reservedCount);
                return (
                  <div key={camp.id} className="py-2.5 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-semibold text-[var(--foreground)]">
                        {camp.roleTitle}
                      </p>
                      <span className="font-mono text-[12px] tabular-nums text-[var(--primary-text)] shrink-0">
                        {remaining}/{camp.capacity} open
                      </span>
                    </div>
                    <p className="text-[12px] text-[var(--muted-foreground)]">
                      {project?.title} · {camp.compensationType.replace('_', ' ')}
                    </p>
                    <p className="text-[12px] text-[var(--muted-foreground)]">
                      {camp.requiredSkills.slice(0, 3).join(' · ')}
                    </p>
                  </div>
                );
              })}
            </div>
            <div className="pt-2 border-t border-[var(--border)] flex items-center gap-2 text-[12px] text-[var(--muted-foreground)]">
              <Mail className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              <span>Accepted offers include a 72-hour confirmation window.</span>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
