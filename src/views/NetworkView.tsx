import React, { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  MapPin,
  ShieldCheck,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCollabry } from '../context/CollabryContext';
import type { AvailabilityStatus, MessagingPrivacy, VisibilityLevel } from '../domain/collabryTypes';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  SearchInput,
  Select,
  StatusDot,
  Tabs,
  Textarea,
} from '../components/ui';

type NetworkTab = 'DISCOVER' | 'REQUESTS' | 'PROFILE';

export function NetworkView() {
  const {
    currentUser,
    profiles,
    connections,
    follows,
    blocks,
    sendConnectionRequest,
    respondConnectionRequest,
    toggleFollowUser,
    blockUserAccount,
    unblockUserAccount,
    updateCurrentProfile,
  } = useCollabry();

  const [tab, setTab] = useState<NetworkTab>('DISCOVER');
  const [query, setQuery] = useState('');
  const [skillFilter, setSkillFilter] = useState('ALL');

  // Destructive confirmation state for blocking a user
  const [blockTarget, setBlockTarget] = useState<{ id: string; fullName: string } | null>(null);

  // Profile editor state
  const [headline, setHeadline] = useState(currentUser.headline);
  const [bio, setBio] = useState(currentUser.bio);
  const [location, setLocation] = useState(currentUser.location);
  const [availability, setAvailability] = useState<AvailabilityStatus>(currentUser.availability);
  const [visibility, setVisibility] = useState<VisibilityLevel>(currentUser.visibility);
  const [messagingPrivacy, setMessagingPrivacy] = useState<MessagingPrivacy>(
    currentUser.messagingPrivacy,
  );
  const [profileError, setProfileError] = useState<string | null>(null);

  const blockedIds = useMemo(
    () => new Set(blocks.filter((b) => b.blockerId === currentUser.id).map((b) => b.blockedId)),
    [blocks, currentUser.id],
  );

  const allSkills = useMemo(() => {
    const set = new Set<string>();
    profiles.forEach((p) => p.skills.forEach((s) => set.add(s.name)));
    return Array.from(set).sort().slice(0, 12);
  }, [profiles]);

  const discoverable = useMemo(() => {
    const q = query.trim().toLowerCase();
    return profiles.filter((p) => {
      if (p.id === currentUser.id) return false;
      if (blockedIds.has(p.id)) return false;
      if (skillFilter !== 'ALL' && !p.skills.some((s) => s.name === skillFilter)) return false;
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.headline.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.skills.some((s) => s.name.toLowerCase().includes(q))
      );
    });
  }, [profiles, currentUser.id, blockedIds, skillFilter, query]);

  const incomingRequests = useMemo(
    () =>
      connections.filter(
        (c) => c.addresseeId === currentUser.id && c.status === 'PENDING',
      ),
    [connections, currentUser.id],
  );

  const acceptedConnections = useMemo(
    () =>
      connections.filter(
        (c) =>
          (c.requesterId === currentUser.id || c.addresseeId === currentUser.id) &&
          c.status === 'ACCEPTED',
      ),
    [connections, currentUser.id],
  );

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!headline.trim()) {
      setProfileError('Enter a short professional headline before saving.');
      return;
    }
    setProfileError(null);
    updateCurrentProfile({
      headline: headline.trim(),
      bio: bio.trim(),
      location: location.trim(),
      availability,
      visibility,
      messagingPrivacy,
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="space-y-1">
          <h1 className="text-[24px] font-semibold tracking-tight text-[var(--foreground)]">
            People &amp; network
          </h1>
          <p className="text-[13px] text-[var(--muted-foreground)]">
            Discover collaborators by verified skills, manage connection requests, and configure
            your profile visibility.
          </p>
        </div>
        <div className="flex items-center gap-3 text-[13px] text-[var(--muted-foreground)] tabular-nums">
          <span>{acceptedConnections.length} connections</span>
          <span aria-hidden="true">·</span>
          <span>{follows.filter((f) => f.followerId === currentUser.id).length} following</span>
        </div>
      </div>

      {/* Tabs */}
      <Tabs<NetworkTab>
        variant="underline"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'DISCOVER', label: 'Directory', count: discoverable.length },
          { id: 'REQUESTS', label: 'Requests & blocked', count: incomingRequests.length },
          { id: 'PROFILE', label: 'My profile settings' },
        ]}
      />

      {/* DISCOVER TAB */}
      {tab === 'DISCOVER' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <SearchInput
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onClear={() => setQuery('')}
                placeholder="Search by name, role, location, or skill..."
                aria-label="Search people"
              />
            </div>
            <div className="w-full sm:w-56">
              <label htmlFor="network-skill-filter" className="sr-only">
                Filter by skill
              </label>
              <Select
                id="network-skill-filter"
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
              >
                <option value="ALL">All skills</option>
                {allSkills.map((sk) => (
                  <option key={sk} value={sk}>
                    {sk}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {discoverable.length === 0 ? (
            <EmptyState
              icon={<Users className="w-5 h-5" strokeWidth={1.75} />}
              title="No matching collaborators"
              description="Adjust your search term or clear the skill filter to browse all members."
              actionLabel="Reset filters"
              onAction={() => {
                setQuery('');
                setSkillFilter('ALL');
              }}
            />
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {discoverable.map((person) => {
                const conn = connections.find(
                  (c) =>
                    (c.requesterId === currentUser.id && c.addresseeId === person.id) ||
                    (c.addresseeId === currentUser.id && c.requesterId === person.id),
                );
                const isFollowing = follows.some(
                  (f) => f.followerId === currentUser.id && f.followeeId === person.id,
                );

                return (
                  <Card key={person.id} padding="md" className="flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar name={person.fullName} src={person.avatarUrl} size="lg" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h2 className="text-[14px] font-semibold text-[var(--foreground)] truncate">
                                {person.fullName}
                              </h2>
                              {person.verifiedBadges.length > 0 && (
                                <ShieldCheck
                                  className="w-4 h-4 text-[var(--primary-text)] shrink-0"
                                  strokeWidth={1.75}
                                  aria-label="Verified profile"
                                />
                              )}
                            </div>
                            <p className="text-[12px] text-[var(--muted-foreground)] truncate">
                              {person.headline}
                            </p>
                            <p className="text-[12px] text-[var(--muted-foreground)] flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3 shrink-0" strokeWidth={1.75} />
                              <span className="truncate">{person.location}</span>
                            </p>
                          </div>
                        </div>

                        <StatusDot
                          tone={person.availability === 'NOT_AVAILABLE' ? 'neutral' : 'success'}
                          label={person.availability === 'NOT_AVAILABLE' ? 'Busy' : 'Available'}
                        />
                      </div>

                      <p className="text-[13px] text-[var(--muted-foreground)] line-clamp-2 leading-relaxed">
                        {person.bio}
                      </p>

                      {/* Plain scannable skills */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {person.skills.slice(0, 5).map((sk) => (
                          <span
                            key={sk.name}
                            className="inline-flex items-center gap-1 text-[12px] bg-[var(--muted)] border border-[var(--border)] text-[var(--foreground)] px-2 py-0.5 rounded-[var(--radius-control)]"
                          >
                            <span>{sk.name}</span>
                            <span className="text-[var(--muted-foreground)]">
                              · {sk.proficiency.toLowerCase()}
                            </span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        {conn?.status === 'ACCEPTED' ? (
                          <Badge tone="success">
                            <UserCheck className="w-3.5 h-3.5" strokeWidth={1.75} />
                            Connected
                          </Badge>
                        ) : conn?.status === 'PENDING' ? (
                          <Badge tone="neutral">Pending</Badge>
                        ) : (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => sendConnectionRequest(person.id)}
                          >
                            <UserPlus className="w-3.5 h-3.5" strokeWidth={1.75} />
                            Connect
                          </Button>
                        )}

                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => toggleFollowUser(person.id)}
                        >
                          {isFollowing ? 'Following' : 'Follow'}
                        </Button>
                      </div>

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setBlockTarget({ id: person.id, fullName: person.fullName })
                        }
                        aria-label={`Block ${person.fullName}`}
                      >
                        <Ban className="w-3.5 h-3.5" strokeWidth={1.75} />
                        Block
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* REQUESTS & BLOCKED TAB */}
      {tab === 'REQUESTS' && (
        <div className="grid lg:grid-cols-2 gap-6 items-start">
          <Card padding="md" className="space-y-3">
            <CardHeader
              title="Incoming connection requests"
              description="Accept or decline requests from other Collabry members"
            />
            {incomingRequests.length === 0 ? (
              <p className="text-[13px] text-[var(--muted-foreground)]">
                No pending connection requests.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {incomingRequests.map((req) => {
                  const sender = profiles.find((p) => p.id === req.requesterId);
                  return (
                    <div
                      key={req.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar
                          name={sender?.fullName || 'Member'}
                          src={sender?.avatarUrl}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[var(--foreground)] truncate">
                            {sender?.fullName || req.requesterId}
                          </p>
                          <p className="text-[12px] text-[var(--muted-foreground)] truncate">
                            {req.note || sender?.headline}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => respondConnectionRequest(req.id, true)}
                        >
                          <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                          Accept
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => respondConnectionRequest(req.id, false)}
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

          <Card padding="md" className="space-y-3">
            <CardHeader
              title="Blocked accounts"
              description="Blocking automatically removes connections, follows, and direct messages"
            />
            {blocks.filter((b) => b.blockerId === currentUser.id).length === 0 ? (
              <p className="text-[13px] text-[var(--muted-foreground)]">
                You have not blocked any accounts.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border)]">
                {blocks
                  .filter((b) => b.blockerId === currentUser.id)
                  .map((blk) => {
                    const target = profiles.find((p) => p.id === blk.blockedId);
                    return (
                      <div
                        key={blk.blockedId}
                        className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-[13px] font-medium text-[var(--foreground)]">
                            {target?.fullName || blk.blockedId}
                          </p>
                          <p className="text-[12px] text-[var(--muted-foreground)]">
                            Blocked on{' '}
                            <span className="font-mono tabular-nums">
                              {new Date(blk.createdAt).toLocaleDateString()}
                            </span>
                          </p>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => unblockUserAccount(blk.blockedId)}
                        >
                          Unblock
                        </Button>
                      </div>
                    );
                  })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* MY PROFILE SETTINGS TAB */}
      {tab === 'PROFILE' && (
        <Card padding="lg" className="max-w-2xl">
          <form onSubmit={handleSaveProfile} className="space-y-4" noValidate>
            <CardHeader
              title="Profile & privacy settings"
              description="Changes apply immediately across the directory, feed, and portfolio."
            />

            <Field
              label="Headline"
              htmlFor="prof-headline"
              required
              error={profileError || undefined}
            >
              <Input
                id="prof-headline"
                value={headline}
                hasError={Boolean(profileError)}
                onChange={(e) => {
                  setHeadline(e.target.value);
                  if (profileError) setProfileError(null);
                }}
              />
            </Field>

            <Field label="Bio" htmlFor="prof-bio">
              <Textarea
                id="prof-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
              />
            </Field>

            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Location" htmlFor="prof-loc">
                <Input
                  id="prof-loc"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                />
              </Field>
              <Field label="Availability status" htmlFor="prof-avail">
                <Select
                  id="prof-avail"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                >
                  <option value="OPEN_TO_COLLABORATION">Open to collaboration</option>
                  <option value="LOOKING_FOR_TEAMMATES">Looking for teammates</option>
                  <option value="OPEN_TO_INTERNSHIPS">Open to internships</option>
                  <option value="OPEN_TO_JOBS">Open to jobs</option>
                  <option value="OPEN_TO_MENTORSHIP">Open to mentorship</option>
                  <option value="NOT_AVAILABLE">Not available</option>
                </Select>
              </Field>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <Field label="Profile visibility" htmlFor="prof-vis">
                <Select
                  id="prof-vis"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as VisibilityLevel)}
                >
                  <option value="PUBLIC">Public</option>
                  <option value="REGISTERED_USERS">Registered users only</option>
                  <option value="PRIVATE">Private</option>
                </Select>
              </Field>
              <Field label="Direct messaging privacy" htmlFor="prof-msg">
                <Select
                  id="prof-msg"
                  value={messagingPrivacy}
                  onChange={(e) => setMessagingPrivacy(e.target.value as MessagingPrivacy)}
                >
                  <option value="EVERYONE">Everyone</option>
                  <option value="CONNECTIONS_ONLY">Connections only</option>
                  <option value="MESSAGE_REQUESTS">Message requests</option>
                  <option value="NOBODY">Nobody</option>
                </Select>
              </Field>
            </div>

            <div className="flex justify-end pt-3 border-t border-[var(--border)]">
              <Button type="submit" variant="primary" size="sm">
                Save profile settings
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Mandatory Destructive Confirmation Dialog for Blocking */}
      <ConfirmDialog
        open={Boolean(blockTarget)}
        onClose={() => setBlockTarget(null)}
        onConfirm={() => {
          if (!blockTarget) return;
          blockUserAccount(blockTarget.id, 'Blocked via People directory');
          setBlockTarget(null);
        }}
        title={blockTarget ? `Block ${blockTarget.fullName}?` : 'Block user?'}
        description={
          blockTarget
            ? `Blocking ${blockTarget.fullName} will immediately sever your connection and hide them from your directory.`
            : ''
        }
        consequence="Existing connections and mutual follows will be removed, and direct messaging between both accounts will be disabled until unblocked."
        confirmLabel="Block account"
        destructive
      />
    </div>
  );
}
