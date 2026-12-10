import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Briefcase,
  Camera,
  FolderKanban,
  Lightbulb,
  LogIn,
  MessageSquare,
  Newspaper,
  PenLine,
  Plus,
  Send,
  Sparkles,
  ThumbsUp,
  Users,
} from 'lucide-react';
import { useCollabry } from '../context/CollabryContext';
import type { PostCategory, PostVisibility, ReactionType } from '../domain/collabryTypes';
import { isPresetBanner, resolveBannerPreset } from '../lib/imageUpload';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  Chip,
  EmptyState,
  Field,
  Input,
  SearchInput,
  Select,
  StateBanner,
  Textarea,
} from '../components/ui';

type FeedSectionTab = 'GENERAL_FEED' | 'PROJECT_COLLAB';

const CATEGORY_LABELS: Record<PostCategory, string> = {
  PROJECT_COLLABORATION: 'Project Collaboration',
  PROJECT_SHOWCASE: 'Project Showcase',
  KNOWLEDGE_SHARING: 'Knowledge Sharing',
  ACHIEVEMENT: 'Achievement',
  LEARNING_JOURNEY: 'Learning Journey',
  CAREER_UPDATE: 'Career Update',
  DISCUSSION: 'Discussion',
  QUESTION: 'Question',
  JOB_OPPORTUNITY: 'Job Opportunity',
  INTERNSHIP_OPPORTUNITY: 'Internship',
  HACKATHON_EVENT: 'Hackathon / Event',
  GENERAL: 'General',
};

const GENERAL_FILTER_CATEGORIES: PostCategory[] = [
  'KNOWLEDGE_SHARING',
  'PROJECT_SHOWCASE',
  'LEARNING_JOURNEY',
  'ACHIEVEMENT',
  'CAREER_UPDATE',
  'DISCUSSION',
];

const REACTIONS: Array<{
  type: ReactionType;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}> = [
  { type: 'LIKE', label: 'Like', icon: ThumbsUp },
  { type: 'INSIGHTFUL', label: 'Insightful', icon: Lightbulb },
  { type: 'CELEBRATE', label: 'Celebrate', icon: Sparkles },
];

export function FeedView() {
  const {
    accessMode,
    openLoginPage,
    currentUser,
    profiles,
    posts,
    projects,
    campaigns,
    publishPost,
    toggleReaction,
    addCommentToPost,
    toggleBookmarkPost,
    setActiveNav,
    setActiveProjectId,
    openCreatePostModal,
  } = useCollabry();

  const isGuest = accessMode === 'guest';

  const [sectionTab, setSectionTab] = useState<FeedSectionTab>('GENERAL_FEED');
  const [categoryFilter, setCategoryFilter] = useState<PostCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Inline LinkedIn-style composer state
  const [composerOpen, setComposerOpen] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [draftCategory, setDraftCategory] = useState<PostCategory>('KNOWLEDGE_SHARING');
  const [draftVisibility, setDraftVisibility] = useState<PostVisibility>('PUBLIC');
  const [draftProjectId, setDraftProjectId] = useState<string>('');
  const [draftTags, setDraftTags] = useState('');
  const [composerError, setComposerError] = useState<string | null>(null);

  // Per-post comment drafts
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});

  const generalFeedCount = useMemo(
    () =>
      posts.filter(
        (p) =>
          (!isGuest || p.visibility === 'PUBLIC') && p.category !== 'PROJECT_COLLABORATION',
      ).length,
    [posts, isGuest],
  );

  // Strictly project collaboration posts only
  const collaborationCount = useMemo(
    () =>
      posts.filter(
        (p) =>
          (!isGuest || p.visibility === 'PUBLIC') && p.category === 'PROJECT_COLLABORATION',
      ).length,
    [posts, isGuest],
  );

  const visiblePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (isGuest && post.visibility !== 'PUBLIC') return false;

      if (sectionTab === 'PROJECT_COLLAB') {
        // Strictly show ONLY project collaboration posts
        if (post.category !== 'PROJECT_COLLABORATION') return false;
      } else {
        // General LinkedIn-style feed: general professional updates, insights, showcases, career, learning
        if (post.category === 'PROJECT_COLLABORATION') return false;
        if (categoryFilter !== 'ALL' && post.category !== categoryFilter) return false;
      }

      if (!q) return true;
      const author = profiles.find((p) => p.id === post.authorId);
      const project = projects.find((p) => p.id === post.projectId);
      return (
        post.content.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q) ||
        (author?.fullName.toLowerCase().includes(q) ?? false) ||
        (project?.title.toLowerCase().includes(q) ?? false) ||
        post.hashtags.some((h) => h.toLowerCase().includes(q))
      );
    });
  }, [posts, isGuest, sectionTab, categoryFilter, searchQuery, profiles, projects]);

  const openCampaigns = useMemo(
    () => campaigns.filter((c) => c.status === 'OPEN'),
    [campaigns],
  );

  const openInlineComposer = (presetCategory?: PostCategory) => {
    if (isGuest) {
      openLoginPage('Sign in to publish posts on Collabry.');
      return;
    }
    if (presetCategory === 'PROJECT_COLLABORATION') {
      setSectionTab('PROJECT_COLLAB');
      setDraftCategory('PROJECT_COLLABORATION');
      setDraftProjectId(projects[0]?.id || '');
    } else {
      setDraftCategory(
        presetCategory ||
          (sectionTab === 'PROJECT_COLLAB' ? 'PROJECT_COLLABORATION' : 'KNOWLEDGE_SHARING'),
      );
      setDraftProjectId(sectionTab === 'PROJECT_COLLAB' ? projects[0]?.id || '' : '');
    }
    setComposerError(null);
    setComposerOpen(true);
  };

  const handlePublishInline = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftContent.trim();
    if (!trimmed) {
      setComposerError('Write your update or project collaboration details before publishing.');
      return;
    }
    if (trimmed.length < 12) {
      setComposerError('Add at least 12 characters so readers have enough context.');
      return;
    }
    const hashtags = draftTags
      .split(/[\s,]+/)
      .map((t) => t.replace(/^#/, '').trim())
      .filter(Boolean);

    const effectiveCategory: PostCategory =
      sectionTab === 'PROJECT_COLLAB' ? 'PROJECT_COLLABORATION' : draftCategory;

    publishPost({
      content: trimmed,
      category: effectiveCategory,
      visibility: draftVisibility,
      hashtags: hashtags.length > 0 ? hashtags : ['Collabry'],
      projectId: draftProjectId || undefined,
    });
    setDraftContent('');
    setDraftTags('');
    setComposerError(null);
    setComposerOpen(false);
  };

  const handleCommentSubmit = (postId: string, e: React.FormEvent) => {
    e.preventDefault();
    if (isGuest) {
      openLoginPage('Sign in to comment on posts.');
      return;
    }
    const body = (commentDrafts[postId] || '').trim();
    if (!body) return;
    addCommentToPost(postId, body);
    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setExpandedComments((prev) => ({ ...prev, [postId]: true }));
  };

  const miniBannerPreset = resolveBannerPreset(currentUser.bannerUrl);
  const miniBannerImage =
    currentUser.bannerUrl && !isPresetBanner(currentUser.bannerUrl) ? currentUser.bannerUrl : null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-[24px] font-semibold tracking-tight text-[var(--foreground)]">
            Feed
          </h1>
          <p className="text-[13px] text-[var(--muted-foreground)]">
            Switch between your general professional feed and dedicated project collaboration posts.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {!isGuest ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                openCreatePostModal({
                  category:
                    sectionTab === 'PROJECT_COLLAB'
                      ? 'PROJECT_COLLABORATION'
                      : 'KNOWLEDGE_SHARING',
                })
              }
            >
              <Plus className="w-4 h-4" strokeWidth={1.75} />
              {sectionTab === 'PROJECT_COLLAB' ? 'Post Project Collab' : 'Create Post'}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="sm"
              onClick={() =>
                openLoginPage('Sign in to create posts, react, comment, or apply to projects.')
              }
            >
              <LogIn className="w-4 h-4" strokeWidth={1.75} />
              Sign in to participate
            </Button>
          )}
        </div>
      </div>

      {isGuest && (
        <StateBanner
          tone="restricted"
          title="Guest preview — public feed posts only"
          description="You can read public posts in both General Feed and Project Collab without an account. Sign in to publish posts, react, comment, or join projects."
          action={
            <Button
              variant="primary"
              size="sm"
              onClick={() => openLoginPage('Sign in to access the full Collabry workspace.')}
            >
              Sign in
            </Button>
          }
        />
      )}

      {/* Two Clear Sections inside Feed: General Feed (LinkedIn-style) vs Project Collab (Project Collaboration Posts Only) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[var(--border)]">
        <div
          role="tablist"
          aria-label="Feed sections"
          className="inline-flex items-center p-1 rounded-[12px] bg-[var(--muted)] border border-[var(--border)] self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={sectionTab === 'GENERAL_FEED'}
            onClick={() => {
              setSectionTab('GENERAL_FEED');
              setCategoryFilter('ALL');
            }}
            className={`inline-flex items-center gap-2 px-4 min-h-[36px] rounded-[9px] text-[13px] font-medium transition-colors ${
              sectionTab === 'GENERAL_FEED'
                ? 'bg-[var(--primary)] text-white'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            <Newspaper className="w-4 h-4" strokeWidth={1.75} />
            <span>General Feed</span>
            <span
              className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                sectionTab === 'GENERAL_FEED'
                  ? 'bg-white/20 text-white'
                  : 'bg-[var(--card)] text-[var(--muted-foreground)]'
              }`}
            >
              {generalFeedCount}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sectionTab === 'PROJECT_COLLAB'}
            onClick={() => setSectionTab('PROJECT_COLLAB')}
            className={`inline-flex items-center gap-2 px-4 min-h-[36px] rounded-[9px] text-[13px] font-medium transition-colors ${
              sectionTab === 'PROJECT_COLLAB'
                ? 'bg-[var(--primary)] text-white'
                : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
            }`}
          >
            <Users className="w-4 h-4" strokeWidth={1.75} />
            <span>Project Collab</span>
            <span
              className={`text-[11px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
                sectionTab === 'PROJECT_COLLAB'
                  ? 'bg-white/20 text-white'
                  : 'bg-[var(--card)] text-[var(--muted-foreground)]'
              }`}
            >
              {collaborationCount}
            </span>
          </button>
        </div>

        <div className="w-full md:w-72">
          <SearchInput
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onClear={() => setSearchQuery('')}
            placeholder="Search posts or topics..."
            aria-label="Filter feed posts"
          />
        </div>
      </div>

      {/* Main 12-Column Split: LinkedIn-style Stream (8 cols) + Profile & Collaboration Sidebar (4 cols) */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 min-w-0 space-y-4">
          {/* LinkedIn-Style "Start a post" Composer Card */}
          {!isGuest && !composerOpen && (
            <Card padding="md" className="space-y-3">
              <div className="flex items-center gap-3">
                <Avatar name={currentUser.fullName} src={currentUser.avatarUrl} size="md" />
                <button
                  type="button"
                  onClick={() =>
                    openInlineComposer(
                      sectionTab === 'PROJECT_COLLAB'
                        ? 'PROJECT_COLLABORATION'
                        : 'KNOWLEDGE_SHARING',
                    )
                  }
                  className="flex-1 h-11 px-4 rounded-full border border-[var(--border)] bg-[var(--card-subtle)] hover:border-[var(--border-strong)] text-left text-[13px] text-[var(--muted-foreground)] transition-colors"
                >
                  {sectionTab === 'PROJECT_COLLAB'
                    ? 'Start a project collaboration post (roles, stack, timeline)...'
                    : 'Start a post — share an insight, milestone, or career update...'}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)] flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => openInlineComposer('KNOWLEDGE_SHARING')}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[32px] rounded-[var(--radius-control)] text-[12px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
                  >
                    <PenLine className="w-3.5 h-3.5 text-[var(--primary-text)]" strokeWidth={1.75} />
                    Write update
                  </button>
                  <button
                    type="button"
                    onClick={() => openInlineComposer('PROJECT_SHOWCASE')}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[32px] rounded-[var(--radius-control)] text-[12px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[var(--primary-text)]" strokeWidth={1.75} />
                    Project showcase
                  </button>
                  <button
                    type="button"
                    onClick={() => openInlineComposer('PROJECT_COLLABORATION')}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[32px] rounded-[var(--radius-control)] text-[12px] font-medium text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
                  >
                    <Users className="w-3.5 h-3.5 text-[var(--primary-text)]" strokeWidth={1.75} />
                    Project collab
                  </button>
                </div>
              </div>
            </Card>
          )}

          {/* Section Context Bar */}
          {sectionTab === 'GENERAL_FEED' ? (
            <div
              className="flex items-center gap-1.5 flex-wrap"
              role="group"
              aria-label="Filter general feed by category"
            >
              <Chip active={categoryFilter === 'ALL'} onClick={() => setCategoryFilter('ALL')}>
                All general posts
              </Chip>
              {GENERAL_FILTER_CATEGORIES.map((cat) => (
                <Chip
                  key={cat}
                  active={categoryFilter === cat}
                  onClick={() => setCategoryFilter(cat)}
                >
                  {CATEGORY_LABELS[cat]}
                </Chip>
              ))}
            </div>
          ) : (
            <Card
              subtle
              padding="md"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <h2 className="text-[14px] font-semibold text-[var(--foreground)]">
                    Project Collaboration Posts Only
                  </h2>
                  <Badge tone="primary">{collaborationCount} active</Badge>
                </div>
                <p className="text-[13px] text-[var(--muted-foreground)]">
                  Dedicated stream for open collaborator calls, team formation, and project scope
                  handoffs. General updates are hidden here.
                </p>
              </div>
              {!isGuest && (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => openInlineComposer('PROJECT_COLLABORATION')}
                  className="shrink-0"
                >
                  Post Project Collab
                </Button>
              )}
            </Card>
          )}

          {/* Inline Post Composer (Authenticated Only) */}
          {!isGuest && composerOpen && (
            <Card padding="md">
              <form onSubmit={handlePublishInline} className="space-y-3.5" noValidate>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={currentUser.fullName} src={currentUser.avatarUrl} size="sm" />
                    <span className="text-[13px] font-semibold text-[var(--foreground)]">
                      {currentUser.fullName}
                    </span>
                  </div>
                  <Badge tone="primary">
                    {sectionTab === 'PROJECT_COLLAB' ? 'Project Collab Only' : 'General Feed'}
                  </Badge>
                </div>

                <div className="grid sm:grid-cols-3 gap-3">
                  <Field label="Category" htmlFor="inline-post-category">
                    <Select
                      id="inline-post-category"
                      value={
                        sectionTab === 'PROJECT_COLLAB' ? 'PROJECT_COLLABORATION' : draftCategory
                      }
                      disabled={sectionTab === 'PROJECT_COLLAB'}
                      onChange={(e) => setDraftCategory(e.target.value as PostCategory)}
                    >
                      {(sectionTab === 'PROJECT_COLLAB'
                        ? (['PROJECT_COLLABORATION'] as PostCategory[])
                        : (Object.keys(CATEGORY_LABELS) as PostCategory[]).filter(
                            (c) => c !== 'PROJECT_COLLABORATION',
                          )
                      ).map((cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <Field label="Linked project" htmlFor="inline-post-project">
                    <Select
                      id="inline-post-project"
                      value={draftProjectId}
                      onChange={(e) => setDraftProjectId(e.target.value)}
                    >
                      <option value="">None</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </Select>
                  </Field>

                  <Field label="Visibility" htmlFor="inline-post-visibility">
                    <Select
                      id="inline-post-visibility"
                      value={draftVisibility}
                      onChange={(e) => setDraftVisibility(e.target.value as PostVisibility)}
                    >
                      <option value="PUBLIC">Public</option>
                      <option value="CONNECTIONS">Connections</option>
                      <option value="FOLLOWERS">Followers</option>
                      <option value="PRIVATE">Private</option>
                    </Select>
                  </Field>
                </div>

                <Field
                  label={
                    sectionTab === 'PROJECT_COLLAB'
                      ? 'Project collaboration details'
                      : 'What do you want to share?'
                  }
                  htmlFor="inline-post-body"
                  required
                  error={composerError || undefined}
                >
                  <Textarea
                    id="inline-post-body"
                    rows={3}
                    value={draftContent}
                    hasError={Boolean(composerError)}
                    onChange={(e) => {
                      setDraftContent(e.target.value);
                      if (composerError) setComposerError(null);
                    }}
                    placeholder={
                      sectionTab === 'PROJECT_COLLAB'
                        ? 'Describe the open role, required skills, expected timeline, and project goals...'
                        : 'Share an engineering insight, learning update, or career milestone...'
                    }
                  />
                </Field>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <Field label="Topics" htmlFor="inline-post-tags" className="flex-1">
                    <Input
                      id="inline-post-tags"
                      value={draftTags}
                      onChange={(e) => setDraftTags(e.target.value)}
                      placeholder="React, Systems, Design"
                    />
                  </Field>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setComposerOpen(false);
                        setComposerError(null);
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" variant="primary" size="sm">
                      Publish
                    </Button>
                  </div>
                </div>
              </form>
            </Card>
          )}

          {/* Post Stream */}
          {visiblePosts.length === 0 ? (
            <EmptyState
              icon={<FolderKanban className="w-5 h-5" strokeWidth={1.75} />}
              title={
                sectionTab === 'PROJECT_COLLAB'
                  ? 'No project collaboration posts match'
                  : 'No matching posts in General Feed'
              }
              description={
                sectionTab === 'PROJECT_COLLAB'
                  ? 'Clear your search filter or publish a new project collaboration call.'
                  : 'Try clearing your search query or switching categories, or share a new update.'
              }
              actionLabel={searchQuery || categoryFilter !== 'ALL' ? 'Reset filters' : undefined}
              onAction={
                searchQuery || categoryFilter !== 'ALL'
                  ? () => {
                      setSearchQuery('');
                      setCategoryFilter('ALL');
                    }
                  : undefined
              }
            />
          ) : (
            <div className="space-y-4">
              {visiblePosts.map((post) => {
                const author = profiles.find((p) => p.id === post.authorId);
                const linkedProject = post.projectId
                  ? projects.find((p) => p.id === post.projectId)
                  : undefined;
                const linkedCampaigns = linkedProject
                  ? campaigns.filter(
                      (c) => c.projectId === linkedProject.id && c.status === 'OPEN',
                    )
                  : [];
                const openRoleSlots = linkedCampaigns.reduce(
                  (sum, c) => sum + Math.max(0, c.capacity - c.filledCount - c.reservedCount),
                  0,
                );
                const isBookmarked = post.bookmarkedBy.includes(currentUser.id);
                const showComments = expandedComments[post.id] || post.comments.length > 0;

                return (
                  <Card key={post.id} padding="md" className="space-y-3.5">
                    {/* Post Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          name={author?.fullName || post.authorName}
                          src={author?.avatarUrl || post.authorAvatar}
                          size="md"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[14px] font-semibold text-[var(--foreground)] truncate">
                              {author?.fullName || post.authorName}
                            </span>
                            <span className="font-mono text-[12px] text-[var(--muted-foreground)] tabular-nums">
                              {new Date(post.createdAt).toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          </div>
                          <p className="text-[12px] text-[var(--muted-foreground)] truncate">
                            {author?.headline || post.authorHeadline}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Badge
                          tone={
                            post.category === 'PROJECT_COLLABORATION' ? 'primary' : 'neutral'
                          }
                        >
                          {CATEGORY_LABELS[post.category]}
                        </Badge>
                        {post.visibility !== 'PUBLIC' && (
                          <Badge tone="neutral">{post.visibility}</Badge>
                        )}
                      </div>
                    </div>

                    {/* Post Body */}
                    <p className="text-[14px] text-[var(--foreground)] leading-relaxed prose-measure whitespace-pre-line break-words">
                      {post.content}
                    </p>

                    {/* Linked Project Context Strip */}
                    {linkedProject && (
                      <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--card-subtle)] px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[13px] font-semibold text-[var(--foreground)]">
                              {linkedProject.title}
                            </span>
                            <Badge tone="neutral">{linkedProject.category}</Badge>
                            {openRoleSlots > 0 && (
                              <Badge tone="success">{openRoleSlots} open roles</Badge>
                            )}
                          </div>
                          <p className="text-[12px] text-[var(--muted-foreground)] truncate">
                            Stack: {linkedProject.technologies.join(' · ')}
                          </p>
                        </div>

                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            if (isGuest) {
                              openLoginPage('Sign in to view project details and apply for roles.');
                              return;
                            }
                            setActiveProjectId(linkedProject.id);
                            setActiveNav('projects');
                          }}
                          className="shrink-0"
                        >
                          <Briefcase className="w-3.5 h-3.5" strokeWidth={1.75} />
                          View project
                        </Button>
                      </div>
                    )}

                    {/* Topics */}
                    {post.hashtags.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {post.hashtags.map((tag) => (
                          <span
                            key={tag}
                            className="text-[12px] text-[var(--primary-text)] bg-[var(--accent)] px-2.5 py-0.5 rounded-full font-medium"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Action Bar */}
                    <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1 flex-wrap">
                        {REACTIONS.map((reaction) => {
                          const Icon = reaction.icon;
                          const usersForReaction = post.reactions[reaction.type] || [];
                          const count = usersForReaction.length;
                          const reacted = usersForReaction.includes(currentUser.id);
                          return (
                            <button
                              key={reaction.type}
                              type="button"
                              onClick={() => {
                                if (isGuest) {
                                  openLoginPage('Sign in to react to community posts.');
                                  return;
                                }
                                toggleReaction(post.id, reaction.type);
                              }}
                              aria-pressed={reacted}
                              className={`inline-flex items-center gap-1.5 px-2.5 min-h-[32px] rounded-[var(--radius-control)] text-[12px] font-medium transition-colors ${
                                reacted
                                  ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                                  : 'text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]'
                              }`}
                            >
                              <Icon className="w-3.5 h-3.5" strokeWidth={1.75} />
                              <span>{reaction.label}</span>
                              {count > 0 && <span className="tabular-nums">{count}</span>}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedComments((prev) => ({
                              ...prev,
                              [post.id]: !prev[post.id],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 px-2.5 min-h-[32px] rounded-[var(--radius-control)] text-[12px] font-medium text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)] transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
                          <span>Comments</span>
                          {post.comments.length > 0 && (
                            <span className="tabular-nums">{post.comments.length}</span>
                          )}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (isGuest) {
                            openLoginPage('Sign in to bookmark posts.');
                            return;
                          }
                          toggleBookmarkPost(post.id);
                        }}
                        aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark post'}
                        aria-pressed={isBookmarked}
                        className={`inline-flex items-center gap-1.5 px-2.5 min-h-[32px] rounded-[var(--radius-control)] text-[12px] font-medium transition-colors ${
                          isBookmarked
                            ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                            : 'text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]'
                        }`}
                      >
                        <Bookmark className="w-3.5 h-3.5" strokeWidth={1.75} />
                        <span>{isBookmarked ? 'Saved' : 'Save'}</span>
                      </button>
                    </div>

                    {/* Comments Thread */}
                    {showComments && (
                      <div className="pt-3 border-t border-[var(--border)] space-y-3">
                        {post.comments.length > 0 && (
                          <ul className="space-y-2.5">
                            {post.comments.map((comment) => {
                              const commenter = profiles.find((p) => p.id === comment.authorId);
                              return (
                                <li key={comment.id} className="flex items-start gap-2.5">
                                  <Avatar
                                    name={commenter?.fullName || comment.authorName}
                                    src={commenter?.avatarUrl}
                                    size="xs"
                                  />
                                  <div className="flex-1 min-w-0 rounded-[var(--radius-control)] bg-[var(--card-subtle)] border border-[var(--border)] px-3 py-2">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[12px] font-medium text-[var(--foreground)]">
                                        {commenter?.fullName || comment.authorName}
                                      </span>
                                      <span className="font-mono text-[12px] text-[var(--muted-foreground)] tabular-nums">
                                        {new Date(comment.createdAt).toLocaleDateString(undefined, {
                                          month: 'short',
                                          day: 'numeric',
                                        })}
                                      </span>
                                    </div>
                                    <p className="text-[13px] text-[var(--foreground)] mt-0.5 leading-snug">
                                      {comment.body}
                                    </p>
                                  </div>
                                </li>
                              );
                            })}
                          </ul>
                        )}

                        {!isGuest && (
                          <form
                            onSubmit={(e) => handleCommentSubmit(post.id, e)}
                            className="flex items-end gap-2"
                          >
                            <div className="flex-1">
                              <label
                                htmlFor={`comment-${post.id}`}
                                className="block text-[12px] font-medium text-[var(--muted-foreground)] mb-1"
                              >
                                Add a comment
                              </label>
                              <Input
                                id={`comment-${post.id}`}
                                value={commentDrafts[post.id] || ''}
                                onChange={(e) =>
                                  setCommentDrafts((prev) => ({
                                    ...prev,
                                    [post.id]: e.target.value,
                                  }))
                                }
                                placeholder="Write a thoughtful reply..."
                              />
                            </div>
                            <Button
                              type="submit"
                              variant="secondary"
                              size="md"
                              disabled={!(commentDrafts[post.id] || '').trim()}
                            >
                              <Send className="w-3.5 h-3.5" strokeWidth={1.75} />
                              Reply
                            </Button>
                          </form>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Right 4 Columns: LinkedIn-Style Mini Profile Card + Collaboration Calls */}
        <aside className="lg:col-span-4 min-w-0 space-y-5">
          {!isGuest && (
            <div className="rounded-[var(--radius-container)] border border-[var(--border)] bg-[var(--card)] overflow-hidden">
              <div
                className="h-16 w-full relative overflow-hidden"
                style={{
                  background:
                    miniBannerPreset ||
                    'linear-gradient(125deg, #3B0764 0%, #5B21B6 42%, #7C3AED 78%, #8B5CF6 100%)',
                }}
              >
                {miniBannerImage && (
                  <img
                    src={miniBannerImage}
                    alt={`${currentUser.fullName} cover banner`}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
              <div className="px-4 pb-4">
                <div className="-mt-7 mb-2 relative z-10 inline-block rounded-full p-0.5 bg-[var(--card)] ring-2 ring-[var(--border)]">
                  <Avatar name={currentUser.fullName} src={currentUser.avatarUrl} size="lg" />
                </div>
                <h2 className="text-[15px] font-semibold text-[var(--foreground)]">
                  {currentUser.fullName}
                </h2>
                <p className="text-[12px] text-[var(--muted-foreground)] line-clamp-2 mt-0.5">
                  {currentUser.headline}
                </p>
                <div className="pt-3 mt-3 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => setActiveNav('career')}
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--primary-text)] hover:underline"
                  >
                    <Camera className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Update profile photo &amp; banner →
                  </button>
                </div>
              </div>
            </div>
          )}

          <Card padding="md" className="space-y-3">
            <CardHeader
              title="Active collaboration calls"
              description="Open project roles currently accepting applications"
            />
            <div className="divide-y divide-[var(--border)]">
              {openCampaigns.map((camp) => {
                const project = projects.find((p) => p.id === camp.projectId);
                const openSlots = Math.max(0, camp.capacity - camp.filledCount - camp.reservedCount);
                return (
                  <div key={camp.id} className="py-3 first:pt-0 last:pb-0 space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[13px] font-semibold text-[var(--foreground)]">
                        {camp.roleTitle}
                      </p>
                      <Badge tone="primary">{openSlots} open</Badge>
                    </div>
                    <p className="text-[12px] text-[var(--muted-foreground)]">
                      {project?.title} · {camp.compensationType.replace('_', ' ')}
                    </p>
                    <p className="text-[12px] text-[var(--muted-foreground)]">
                      {camp.requiredSkills.join(' · ')}
                    </p>
                    <div className="pt-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          if (isGuest) {
                            openLoginPage('Sign in to apply for project collaboration roles.');
                            return;
                          }
                          if (project) setActiveProjectId(project.id);
                          setActiveNav('projects');
                        }}
                      >
                        Review role
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
