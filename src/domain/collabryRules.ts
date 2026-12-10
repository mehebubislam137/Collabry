import type {
  BlockRecord,
  ConnectionRecord,
  ContributionCategory,
  ContributionRecord,
  DirectInvitation,
  FeedMode,
  FeedPost,
  FollowRecord,
  PlatformRole,
  Project,
  ProjectRole,
  RecruitmentApplication,
  RecruitmentCampaign,
  UserProfile,
  WorkspaceTask,
} from './collabryTypes';

export interface RuleResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
}

// ==================== SECURITY & URL SANITIZATION ====================

export function sanitizeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

// ==================== AUTHORIZATION MATRIX (RULES #5, #6, #8, #9, #13) ====================

export function hasPlatformAdminAccess(role: PlatformRole): boolean {
  return role === 'ADMIN' || role === 'SUPER_ADMIN' || role === 'MODERATOR';
}

export function isActiveMemberOfProject(project: Project, userId: string): boolean {
  if (project.ownerId === userId) return true;
  return project.members.some((m) => m.userId === userId && m.status === 'ACTIVE');
}

export function canAccessProject(project: Project, userId: string | null, platformRole: PlatformRole = 'USER'): boolean {
  if (hasPlatformAdminAccess(platformRole)) return true;
  if (project.visibility === 'PUBLIC' || project.visibility === 'UNLISTED') return true;
  if (!userId) return false;
  return isActiveMemberOfProject(project, userId);
}

export function canAccessWorkspace(project: Project, userId: string | null): boolean {
  // Rule #6 & #8: Workspace access strictly follows ACTIVE project membership (community membership never grants access)
  if (!userId) return false;
  return isActiveMemberOfProject(project, userId);
}

export function canManageRecruitment(project: Project, userId: string): boolean {
  if (project.ownerId === userId) return true;
  return project.members.some(
    (m) => m.userId === userId && m.status === 'ACTIVE' && (m.role === 'OWNER' || m.role === 'ADMIN'),
  );
}

export function isVisibleInPublicPortfolio(project: Project): boolean {
  // Rule #9: Portfolios must respect source-resource visibility; private projects cannot leak publicly
  return project.visibility === 'PUBLIC';
}

// ==================== NETWORKING & BLOCKING CASCADE (RULES #2 & #11) ====================

export function isBlockedBetween(blocks: BlockRecord[], userA: string, userB: string): boolean {
  return blocks.some(
    (b) => (b.blockerId === userA && b.blockedId === userB) || (b.blockerId === userB && b.blockedId === userA),
  );
}

export function areConnected(connections: ConnectionRecord[], userA: string, userB: string): boolean {
  return connections.some(
    (c) =>
      c.status === 'ACCEPTED' &&
      ((c.requesterId === userA && c.addresseeId === userB) ||
        (c.requesterId === userB && c.addresseeId === userA)),
  );
}

export function isFollowing(follows: FollowRecord[], followerId: string, followeeId: string): boolean {
  return follows.some((f) => f.followerId === followerId && f.followeeId === followeeId);
}

export function applyBlockCascade(params: {
  blockerId: string;
  blockedId: string;
  reason?: string;
  connections: ConnectionRecord[];
  follows: FollowRecord[];
  blocks: BlockRecord[];
  nowIso: string;
}): RuleResult<{
  connections: ConnectionRecord[];
  follows: FollowRecord[];
  blocks: BlockRecord[];
}> {
  const { blockerId, blockedId, reason, connections, follows, blocks, nowIso } = params;
  if (blockerId === blockedId) {
    return { ok: false, error: 'You cannot block your own account.' };
  }

  const alreadyBlocked = blocks.some((b) => b.blockerId === blockerId && b.blockedId === blockedId);
  const nextBlocks = alreadyBlocked
    ? blocks
    : [...blocks, { blockerId, blockedId, reason, createdAt: nowIso }];

  // Rule #11: Remove existing connections and cancel pending requests in both directions
  const nextConnections = connections.filter(
    (c) =>
      !(
        (c.requesterId === blockerId && c.addresseeId === blockedId) ||
        (c.requesterId === blockedId && c.addresseeId === blockerId)
      ),
  );

  // Rule #11: Remove follows in both directions
  const nextFollows = follows.filter(
    (f) =>
      !(
        (f.followerId === blockerId && f.followeeId === blockedId) ||
        (f.followerId === blockedId && f.followeeId === blockerId)
      ),
  );

  return {
    ok: true,
    data: {
      connections: nextConnections,
      follows: nextFollows,
      blocks: nextBlocks,
    },
  };
}

export function canSendPersonalMessage(params: {
  senderId: string;
  recipient: UserProfile;
  connections: ConnectionRecord[];
  blocks: BlockRecord[];
}): { allowed: boolean; mode: 'DIRECT' | 'REQUEST' | 'DENIED'; reason?: string } {
  const { senderId, recipient, connections, blocks } = params;
  if (isBlockedBetween(blocks, senderId, recipient.id)) {
    return { allowed: false, mode: 'DENIED', reason: 'Personal messaging is restricted due to a block relationship.' };
  }
  if (recipient.messagingPrivacy === 'NOBODY') {
    return { allowed: false, mode: 'DENIED', reason: 'This user has disabled personal messages.' };
  }
  const connected = areConnected(connections, senderId, recipient.id);
  if (recipient.messagingPrivacy === 'CONNECTIONS_ONLY' && !connected) {
    return { allowed: false, mode: 'DENIED', reason: 'Only mutual connections can message this user.' };
  }
  if (recipient.messagingPrivacy === 'MESSAGE_REQUESTS' && !connected) {
    return { allowed: true, mode: 'REQUEST' };
  }
  return { allowed: true, mode: 'DIRECT' };
}

// ==================== RECRUITMENT & CONFIRMATION ENGINE (RULES #3 & #4) ====================

export function submitRecruitmentApplication(params: {
  campaign: RecruitmentCampaign;
  project: Project;
  applicantId: string;
  applicantName: string;
  answers: Record<string, string>;
  existingApplications: RecruitmentApplication[];
  nowIso: string;
}): RuleResult<RecruitmentApplication> {
  const { campaign, project, applicantId, applicantName, answers, existingApplications, nowIso } = params;

  if (campaign.status !== 'OPEN') {
    return { ok: false, error: 'This recruitment campaign is not currently accepting applications.' };
  }

  if (isActiveMemberOfProject(project, applicantId)) {
    return { ok: false, error: 'Active project members cannot apply to the same project.' };
  }

  const remainingCapacity = campaign.capacity - (campaign.filledCount + campaign.reservedCount);
  if (remainingCapacity <= 0) {
    return { ok: false, error: 'All positions for this recruitment campaign are currently allocated.' };
  }

  const hasActiveApplication = existingApplications.some(
    (app) =>
      app.campaignId === campaign.id &&
      app.applicantId === applicantId &&
      ['SUBMITTED', 'UNDER_REVIEW', 'AWAITING_CONFIRMATION', 'CONFIRMED'].includes(app.status),
  );
  if (hasActiveApplication) {
    return { ok: false, error: 'You already have an active application for this recruitment campaign.' };
  }

  const missingQuestion = campaign.customQuestions.find((q) => !answers[q] || !answers[q].trim());
  if (missingQuestion) {
    return { ok: false, error: `Please answer the required application question: "${missingQuestion}"` };
  }

  const created: RecruitmentApplication = {
    id: `app_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    campaignId: campaign.id,
    projectId: project.id,
    applicantId,
    applicantName,
    roleTitle: campaign.roleTitle,
    status: 'SUBMITTED',
    answers,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  return { ok: true, data: created };
}

export function reviewRecruitmentApplication(params: {
  application: RecruitmentApplication;
  campaign: RecruitmentCampaign;
  project: Project;
  reviewerId: string;
  decision: 'UNDER_REVIEW' | 'ACCEPT' | 'REJECT';
  feedback?: string;
  nowMs: number;
}): RuleResult<{ application: RecruitmentApplication; campaign: RecruitmentCampaign }> {
  const { application, campaign, project, reviewerId, decision, feedback, nowMs } = params;

  if (!canManageRecruitment(project, reviewerId)) {
    return { ok: false, error: 'Only project owners or admins can evaluate recruitment applications.' };
  }

  if (['CONFIRMED', 'DECLINED', 'REJECTED', 'WITHDRAWN', 'EXPIRED'].includes(application.status)) {
    return { ok: false, error: 'This application has already reached a terminal state.' };
  }

  const nowIso = new Date(nowMs).toISOString();

  if (decision === 'UNDER_REVIEW') {
    return {
      ok: true,
      data: {
        application: { ...application, status: 'UNDER_REVIEW', updatedAt: nowIso },
        campaign,
      },
    };
  }

  if (decision === 'REJECT') {
    if (!feedback || feedback.trim().length < 8) {
      return { ok: false, error: 'Rejecting an application requires constructive feedback (at least 8 characters).' };
    }
    const releaseReserved = application.status === 'AWAITING_CONFIRMATION' ? 1 : 0;
    return {
      ok: true,
      data: {
        application: {
          ...application,
          status: 'REJECTED',
          reviewerFeedback: feedback.trim(),
          updatedAt: nowIso,
        },
        campaign: {
          ...campaign,
          reservedCount: Math.max(0, campaign.reservedCount - releaseReserved),
        },
      },
    };
  }

  // ACCEPT -> AWAITING_CONFIRMATION (Rule #4: Acceptance does NOT equal membership until applicant confirms!)
  const remaining = campaign.capacity - (campaign.filledCount + campaign.reservedCount);
  if (remaining <= 0) {
    return { ok: false, error: 'Cannot extend offer: no remaining capacity in this campaign.' };
  }

  const deadlineMs = nowMs + campaign.confirmationWindowHours * 60 * 60 * 1000;
  return {
    ok: true,
    data: {
      application: {
        ...application,
        status: 'AWAITING_CONFIRMATION',
        reviewerFeedback: feedback?.trim() || 'Offer extended — please confirm within the confirmation window.',
        confirmationDeadline: new Date(deadlineMs).toISOString(),
        updatedAt: nowIso,
      },
      campaign: {
        ...campaign,
        reservedCount: campaign.reservedCount + 1,
      },
    },
  };
}

export function confirmOrDeclineOffer(params: {
  application: RecruitmentApplication;
  campaign: RecruitmentCampaign;
  project: Project;
  actorId: string;
  action: 'CONFIRM' | 'DECLINE';
  nowMs: number;
}): RuleResult<{
  application: RecruitmentApplication;
  campaign: RecruitmentCampaign;
  project: Project;
}> {
  const { application, campaign, project, actorId, action, nowMs } = params;

  if (application.applicantId !== actorId) {
    return { ok: false, error: 'Only the applicant may confirm or decline an offer.' };
  }

  if (application.status !== 'AWAITING_CONFIRMATION') {
    return { ok: false, error: 'Only offers awaiting confirmation can be confirmed or declined.' };
  }

  const nowIso = new Date(nowMs).toISOString();

  // Check expiration
  if (application.confirmationDeadline && Date.parse(application.confirmationDeadline) < nowMs) {
    return {
      ok: false,
      error: 'The confirmation deadline has expired and the reserved slot has been released.',
    };
  }

  if (action === 'DECLINE') {
    return {
      ok: true,
      data: {
        application: { ...application, status: 'DECLINED', updatedAt: nowIso },
        campaign: { ...campaign, reservedCount: Math.max(0, campaign.reservedCount - 1) },
        project,
      },
    };
  }

  // CONFIRM -> Transactional promotion to ACTIVE member
  const alreadyActive = isActiveMemberOfProject(project, actorId);
  const nextMembers = alreadyActive
    ? project.members
    : [
        ...project.members,
        {
          userId: actorId,
          fullName: application.applicantName,
          role: 'MEMBER' as ProjectRole,
          teamName: 'Core Contributors',
          status: 'ACTIVE' as const,
          joinedAt: nowIso,
        },
      ];

  const nextFilled = campaign.filledCount + 1;
  const nextReserved = Math.max(0, campaign.reservedCount - 1);
  const nextCampaignStatus = nextFilled >= campaign.capacity ? 'CLOSED' : campaign.status;

  return {
    ok: true,
    data: {
      application: {
        ...application,
        status: 'CONFIRMED',
        confirmedAt: nowIso,
        updatedAt: nowIso,
      },
      campaign: {
        ...campaign,
        filledCount: nextFilled,
        reservedCount: nextReserved,
        status: nextCampaignStatus,
      },
      project: {
        ...project,
        members: nextMembers,
      },
    },
  };
}

export function expireStaleOffers(
  applications: RecruitmentApplication[],
  campaigns: RecruitmentCampaign[],
  nowMs: number,
): { applications: RecruitmentApplication[]; campaigns: RecruitmentCampaign[]; expiredCount: number } {
  const releasedByCampaign: Record<string, number> = {};
  let expiredCount = 0;

  const nextApps = applications.map((app) => {
    if (
      app.status === 'AWAITING_CONFIRMATION' &&
      app.confirmationDeadline &&
      Date.parse(app.confirmationDeadline) < nowMs
    ) {
      expiredCount += 1;
      releasedByCampaign[app.campaignId] = (releasedByCampaign[app.campaignId] || 0) + 1;
      return { ...app, status: 'EXPIRED' as const, updatedAt: new Date(nowMs).toISOString() };
    }
    return app;
  });

  const nextCampaigns = campaigns.map((c) => {
    const released = releasedByCampaign[c.id] || 0;
    return released > 0 ? { ...c, reservedCount: Math.max(0, c.reservedCount - released) } : c;
  });

  return { applications: nextApps, campaigns: nextCampaigns, expiredCount };
}

// Rule #3: Direct Invitations remain separate from applications
export function respondToDirectInvitation(params: {
  invitation: DirectInvitation;
  project: Project;
  actorId: string;
  accept: boolean;
  nowIso: string;
}): RuleResult<{ invitation: DirectInvitation; project: Project }> {
  const { invitation, project, actorId, accept, nowIso } = params;
  if (invitation.inviteeId !== actorId) {
    return { ok: false, error: 'Only the invited collaborator can respond to this invitation.' };
  }
  if (invitation.status !== 'PENDING') {
    return { ok: false, error: 'This invitation is no longer pending.' };
  }

  if (!accept) {
    return {
      ok: true,
      data: {
        invitation: { ...invitation, status: 'DECLINED' },
        project,
      },
    };
  }

  const nextMembers = isActiveMemberOfProject(project, actorId)
    ? project.members
    : [
        ...project.members,
        {
          userId: actorId,
          fullName: invitation.inviteeName,
          role: invitation.role,
          teamName: 'Invited Specialists',
          status: 'ACTIVE' as const,
          joinedAt: nowIso,
        },
      ];

  return {
    ok: true,
    data: {
      invitation: { ...invitation, status: 'ACCEPTED' },
      project: { ...project, members: nextMembers },
    },
  };
}

// ==================== WORKSPACE TASK DEPENDENCY CYCLE PREVENTION (DOMAIN 7) ====================

export function wouldCreateCircularDependency(
  tasks: WorkspaceTask[],
  taskId: string,
  dependsOnId: string,
): boolean {
  if (taskId === dependsOnId) return true;
  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  const visited = new Set<string>();
  const stack = [dependsOnId];

  while (stack.length > 0) {
    const currentId = stack.pop()!;
    if (currentId === taskId) return true;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    const current = taskMap.get(currentId);
    if (current) {
      for (const dep of current.dependsOnIds) {
        stack.push(dep);
      }
    }
  }
  return false;
}

export function canCompleteTask(tasks: WorkspaceTask[], task: WorkspaceTask): RuleResult<true> {
  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  for (const depId of task.dependsOnIds) {
    const dep = taskMap.get(depId);
    if (dep && dep.status !== 'COMPLETED') {
      return {
        ok: false,
        error: `Finish-to-Start dependency blocked: complete "${dep.title}" first.`,
      };
    }
  }
  return { ok: true, data: true };
}

// Rule #16: Board column and task status must remain synchronized in both directions
export function isColumnMappedToTaskStatus(
  columnStatus: WorkspaceTask['status'],
  taskStatus: WorkspaceTask['status'],
): boolean {
  return columnStatus === taskStatus;
}

// Rule #17: Deleting a user who owns active projects requires ownership transfer or project archival first
export function canDeleteUserAccount(params: {
  userId: string;
  projects: Project[];
}): RuleResult<true> {
  const activeOwned = params.projects.filter(
    (p) => p.ownerId === params.userId && p.status !== 'ARCHIVED' && p.status !== 'COMPLETED',
  );
  if (activeOwned.length > 0) {
    return {
      ok: false,
      error: `Account deletion blocked: transfer ownership or archive ${activeOwned.length} active project(s) first.`,
    };
  }
  return { ok: true, data: true };
}

// ==================== CONTRIBUTION EVIDENCE & DISPUTES (RULE #10) ====================

export function createEvidenceContribution(params: {
  project: Project;
  userId: string;
  userName: string;
  taskId?: string;
  category: ContributionCategory;
  title: string;
  evidenceNote: string;
  evidenceUrl?: string;
  source: ContributionRecord['source'];
  nowIso: string;
}): RuleResult<ContributionRecord> {
  const { project, userId, userName, taskId, category, title, evidenceNote, evidenceUrl, source, nowIso } = params;
  if (!isActiveMemberOfProject(project, userId)) {
    return { ok: false, error: 'Only active project members can record contributions.' };
  }
  if (evidenceNote.trim().length < 10) {
    return {
      ok: false,
      error: 'Contributions must include meaningful evidence notes (minimum 10 characters), not bare task counts.',
    };
  }
  const safeUrl = evidenceUrl ? sanitizeExternalUrl(evidenceUrl) : null;
  if (evidenceUrl && !safeUrl) {
    return { ok: false, error: 'Evidence URL must use http:// or https://.' };
  }

  return {
    ok: true,
    data: {
      id: `contrib_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      projectId: project.id,
      projectTitle: project.title,
      userId,
      userName,
      taskId,
      category,
      title: title.trim(),
      evidenceNote: evidenceNote.trim(),
      evidenceUrl: safeUrl ?? undefined,
      source,
      disputeState: 'NONE',
      createdAt: nowIso,
    },
  };
}

// ==================== RULE-BASED FEED RANKING & PRIVACY FILTER (DOMAIN 4) ====================

export function filterAndRankFeed(params: {
  posts: FeedPost[];
  mode: FeedMode;
  viewerId: string;
  connections: ConnectionRecord[];
  follows: FollowRecord[];
  blocks: BlockRecord[];
}): FeedPost[] {
  const { posts, mode, viewerId, connections, follows, blocks } = params;

  const visible = posts.filter((post) => {
    if (isBlockedBetween(blocks, viewerId, post.authorId)) return false;
    if (post.authorId === viewerId) return true;
    if (post.visibility === 'PRIVATE') return false;
    if (post.visibility === 'CONNECTIONS') return areConnected(connections, viewerId, post.authorId);
    if (post.visibility === 'FOLLOWERS') {
      return isFollowing(follows, viewerId, post.authorId) || areConnected(connections, viewerId, post.authorId);
    }
    return true;
  });

  const modeFiltered = visible.filter((post) => {
    if (mode === 'CONNECTIONS') {
      return post.authorId === viewerId || areConnected(connections, viewerId, post.authorId);
    }
    if (mode === 'FOLLOWING') {
      return post.authorId === viewerId || isFollowing(follows, viewerId, post.authorId);
    }
    return true;
  });

  if (mode === 'LATEST') {
    return [...modeFiltered].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  // Rule-based Recommended score: project/collaboration boost + network affinity + engagement + recency
  return [...modeFiltered].sort((a, b) => {
    const score = (p: FeedPost) => {
      const reactionsTotal = Object.values(p.reactions).reduce((sum, list) => sum + list.length, 0);
      const collabBonus =
        p.category === 'PROJECT_COLLABORATION' || p.category === 'PROJECT_SHOWCASE' ? 12 : 0;
      const networkBonus = areConnected(connections, viewerId, p.authorId)
        ? 10
        : isFollowing(follows, viewerId, p.authorId)
          ? 6
          : 0;
      const recencyBonus = Math.max(0, 20 - (Date.now() - Date.parse(p.createdAt)) / (1000 * 60 * 60 * 6));
      return reactionsTotal * 2 + p.comments.length * 3 + collabBonus + networkBonus + recencyBonus;
    };
    return score(b) - score(a);
  });
}
