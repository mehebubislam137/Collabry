import React, { useMemo, useState } from 'react';
import {
  Building2,
  Compass,
  ExternalLink,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useCollabry } from '../context/CollabryContext';
import type { OpportunityApplicationStatus } from '../domain/collabryTypes';
import {
  Badge,
  Button,
  Card,
  DueDate,
  EmptyState,
  Field,
  Input,
  SearchInput,
  StateBanner,
  Tabs,
  Textarea,
} from '../components/ui';

type EcosystemTab = 'OPPORTUNITIES' | 'COMMUNITIES' | 'ORGANIZATIONS';

export function EcosystemView() {
  const {
    currentUser,
    opportunities,
    communities,
    organizations,
    updateOpportunityStatus,
    toggleCommunityMembership,
    postCommunityDiscussion,
  } = useCollabry();

  const [tab, setTab] = useState<EcosystemTab>('OPPORTUNITIES');
  const [search, setSearch] = useState('');

  // Community discussion state
  const [activeCommunityId, setActiveCommunityId] = useState<string>(communities[0]?.id || '');
  const [discTitle, setDiscTitle] = useState('');
  const [discBody, setDiscBody] = useState('');
  const [discError, setDiscError] = useState<string | null>(null);

  const filteredOpps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return opportunities.filter(
      (o) =>
        !q ||
        o.title.toLowerCase().includes(q) ||
        o.organizationName.toLowerCase().includes(q) ||
        o.requiredSkills.some((s) => s.toLowerCase().includes(q)),
    );
  }, [opportunities, search]);

  const activeCommunity = useMemo(
    () => communities.find((c) => c.id === activeCommunityId) || communities[0],
    [communities, activeCommunityId],
  );

  const handlePostDiscussion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCommunity) return;
    if (!discTitle.trim() || !discBody.trim()) {
      setDiscError('Enter both a topic title and discussion details.');
      return;
    }
    postCommunityDiscussion(activeCommunity.id, discTitle.trim(), discBody.trim());
    setDiscTitle('');
    setDiscBody('');
    setDiscError(null);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="space-y-1">
          <h1 className="text-[24px] font-semibold tracking-tight text-[var(--foreground)]">
            Ecosystem
          </h1>
          <p className="text-[13px] text-[var(--muted-foreground)]">
            Jobs, internships, hackathons, topic communities, and verified partner organizations.
          </p>
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <Tabs<EcosystemTab>
          variant="underline"
          value={tab}
          onChange={setTab}
          items={[
            { id: 'OPPORTUNITIES', label: 'Opportunities', count: opportunities.length },
            { id: 'COMMUNITIES', label: 'Communities', count: communities.length },
            { id: 'ORGANIZATIONS', label: 'Organizations', count: organizations.length },
          ]}
        />

        {tab === 'OPPORTUNITIES' && (
          <div className="w-full md:w-72">
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onClear={() => setSearch('')}
              placeholder="Search roles, orgs, or skills..."
              aria-label="Search opportunities"
            />
          </div>
        )}
      </div>

      {/* OPPORTUNITIES TAB */}
      {tab === 'OPPORTUNITIES' && (
        <>
          {filteredOpps.length === 0 ? (
            <EmptyState
              icon={<Compass className="w-5 h-5" strokeWidth={1.75} />}
              title="No matching opportunities"
              description="Try a different keyword or clear the search input to see all listings."
              actionLabel="Clear search"
              onAction={() => setSearch('')}
            />
          ) : (
            <div className="space-y-3">
              {filteredOpps.map((opp) => {
                const status: OpportunityApplicationStatus | undefined = opp.applicationStatus;
                return (
                  <Card key={opp.id} padding="md" className="space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
                            {opp.title}
                          </h2>
                          <Badge tone="neutral">{opp.category.replace('_', ' ')}</Badge>
                          <Badge tone={opp.isExternal ? 'info' : 'primary'}>
                            {opp.isExternal ? 'External application' : 'Collabry-managed'}
                          </Badge>
                          {status && <Badge tone="success">{status.replace('_', ' ')}</Badge>}
                        </div>
                        <p className="text-[13px] text-[var(--muted-foreground)] flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-[var(--foreground)]">
                            {opp.organizationName}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" strokeWidth={1.75} />
                            {opp.location} {opp.remote ? '(Remote)' : ''}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{opp.compensation}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => updateOpportunityStatus(opp.id, 'SAVED')}
                        >
                          {status === 'SAVED' ? 'Saved' : 'Save'}
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => updateOpportunityStatus(opp.id, 'APPLIED')}
                        >
                          {opp.isExternal && (
                            <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.75} />
                          )}
                          {status === 'APPLIED' ? 'Applied' : 'Apply'}
                        </Button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 flex-wrap pt-2 border-t border-[var(--border)]">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {opp.requiredSkills.map((sk) => (
                          <span
                            key={sk}
                            className="text-[12px] bg-[var(--muted)] text-[var(--foreground)] px-2 py-0.5 rounded-[var(--radius-control)]"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                      <span className="text-[12px] text-[var(--muted-foreground)]">
                        Deadline: <DueDate isoDate={opp.deadline} />
                      </span>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* COMMUNITIES TAB */}
      {tab === 'COMMUNITIES' && (
        <div className="space-y-4">
          <StateBanner
            tone="info"
            title="Community boundary"
            description="Joining a community opens topic discussions only and never grants automatic access to private project workspaces."
          />

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 min-w-0 space-y-3">
              {communities.map((comm) => {
                const isMember = comm.memberIds.includes(currentUser.id);
                const selected = activeCommunity?.id === comm.id;
                return (
                  <Card
                    key={comm.id}
                    padding="md"
                    className={`space-y-2.5 cursor-pointer transition-colors ${
                      selected ? 'border-[var(--primary)]' : 'hover:border-[var(--border-strong)]'
                    }`}
                    onClick={() => setActiveCommunityId(comm.id)}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-[14px] font-semibold text-[var(--foreground)]">
                          {comm.name}
                        </h2>
                        <p className="text-[12px] text-[var(--muted-foreground)] flex items-center gap-1.5 mt-0.5 tabular-nums">
                          <Users className="w-3.5 h-3.5" strokeWidth={1.75} />
                          {comm.memberIds.length} members · {comm.visibility}
                        </p>
                      </div>
                      <Button
                        variant={isMember ? 'secondary' : 'primary'}
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleCommunityMembership(comm.id);
                        }}
                      >
                        {isMember ? 'Leave' : 'Join'}
                      </Button>
                    </div>
                    <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                      {comm.description}
                    </p>
                  </Card>
                );
              })}
            </div>

            {activeCommunity && (
              <Card padding="md" className="lg:col-span-7 space-y-4">
                <div className="pb-3 border-b border-[var(--border)]">
                  <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
                    {activeCommunity.name} — Discussions
                  </h2>
                  <p className="text-[12px] text-[var(--muted-foreground)] mt-0.5">
                    Guidelines: {activeCommunity.rules.join(' · ')}
                  </p>
                </div>

                <div className="space-y-3">
                  {activeCommunity.discussions.map((disc) => (
                    <div
                      key={disc.id}
                      className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--card-subtle)] p-3.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[14px] font-medium text-[var(--foreground)]">
                          {disc.title}
                        </p>
                        <span className="font-mono text-[12px] text-[var(--muted-foreground)] tabular-nums">
                          {new Date(disc.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-[12px] text-[var(--muted-foreground)]">
                        Posted by {disc.authorName}
                      </p>
                      <p className="text-[13px] text-[var(--foreground)] leading-relaxed pt-1">
                        {disc.body}
                      </p>
                    </div>
                  ))}
                </div>

                <form
                  onSubmit={handlePostDiscussion}
                  className="space-y-3 pt-3 border-t border-[var(--border)]"
                  noValidate
                >
                  <Field
                    label="New discussion topic"
                    htmlFor="comm-disc-title"
                    required
                    error={discError || undefined}
                  >
                    <Input
                      id="comm-disc-title"
                      value={discTitle}
                      hasError={Boolean(discError && !discTitle.trim())}
                      onChange={(e) => {
                        setDiscTitle(e.target.value);
                        if (discError) setDiscError(null);
                      }}
                      placeholder="Summarize your question or technical topic"
                    />
                  </Field>
                  <Field label="Details" htmlFor="comm-disc-body" required>
                    <Textarea
                      id="comm-disc-body"
                      rows={3}
                      value={discBody}
                      hasError={Boolean(discError && !discBody.trim())}
                      onChange={(e) => {
                        setDiscBody(e.target.value);
                        if (discError) setDiscError(null);
                      }}
                      placeholder="Provide context so members can respond thoughtfully..."
                    />
                  </Field>
                  <div className="flex justify-end">
                    <Button type="submit" variant="primary" size="sm">
                      <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Post discussion
                    </Button>
                  </div>
                </form>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* ORGANIZATIONS TAB */}
      {tab === 'ORGANIZATIONS' && (
        <div className="grid md:grid-cols-2 gap-4">
          {organizations.map((org) => (
            <Card key={org.id} padding="md" className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-[var(--radius-control)] bg-[var(--muted)] border border-[var(--border)] flex items-center justify-center shrink-0">
                    <Building2 className="w-4 h-4 text-[var(--foreground)]" strokeWidth={1.75} />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-[15px] font-semibold text-[var(--foreground)] truncate">
                        {org.name}
                      </h2>
                      {org.verified && (
                        <ShieldCheck
                          className="w-4 h-4 text-[var(--primary-text)] shrink-0"
                          strokeWidth={1.75}
                          aria-label="Verified organization"
                        />
                      )}
                    </div>
                    <p className="text-[12px] text-[var(--muted-foreground)]">
                      {org.type.replace('_', ' ')} · {org.location}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-[12px] tabular-nums text-[var(--muted-foreground)]">
                  {org.memberCount} members
                </span>
              </div>

              <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                {org.description}
              </p>

              <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-[var(--border)]">
                {org.departments.map((dept) => (
                  <Badge key={dept} tone="neutral">
                    {dept}
                  </Badge>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
