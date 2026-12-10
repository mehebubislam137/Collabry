import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyBlockCascade,
  canAccessProject,
  canAccessWorkspace,
  canCompleteTask,
  canSendPersonalMessage,
  confirmOrDeclineOffer,
  createEvidenceContribution,
  expireStaleOffers,
  filterAndRankFeed,
  hasPlatformAdminAccess,
  isVisibleInPublicPortfolio,
  respondToDirectInvitation,
  reviewRecruitmentApplication,
  sanitizeExternalUrl,
  submitRecruitmentApplication,
  wouldCreateCircularDependency,
} from './collabryRules';
import type {
  BlockRecord,
  ConnectionRecord,
  DirectInvitation,
  FeedPost,
  FollowRecord,
  Project,
  RecruitmentCampaign,
  UserProfile,
  WorkspaceTask,
} from './collabryTypes';

const baseProject: Project = {
  id: 'proj_1',
  slug: 'atlas-mesh',
  title: 'Atlas Distributed Sensor Mesh',
  summary: 'Low-power edge telemetry mesh.',
  category: 'Systems Engineering',
  technologies: ['Rust', 'TypeScript'],
  requiredSkills: ['Rust'],
  visibility: 'PRIVATE',
  status: 'ACTIVE',
  ownerId: 'u_owner',
  members: [
    {
      userId: 'u_owner',
      fullName: 'Maya Chen',
      role: 'OWNER',
      teamName: 'Architecture',
      status: 'ACTIVE',
      joinedAt: '2026-01-01T00:00:00Z',
    },
  ],
  teams: ['Architecture'],
  milestones: [],
  createdAt: '2026-01-01T00:00:00Z',
};

const baseCampaign: RecruitmentCampaign = {
  id: 'camp_1',
  projectId: 'proj_1',
  title: 'Firmware Systems Engineer',
  roleTitle: 'Systems Engineer',
  capacity: 1,
  reservedCount: 0,
  filledCount: 0,
  confirmationWindowHours: 72,
  requiredSkills: ['Rust'],
  customQuestions: ['Describe your embedded systems work'],
  status: 'OPEN',
  isMarketplaceListing: false,
  compensationType: 'PAID',
  deadlineAt: '2027-01-01T00:00:00Z',
};

test('Rule #4: Acceptance requires applicant confirmation before granting active project membership', () => {
  const nowMs = Date.parse('2026-12-01T12:00:00Z');
  const applyRes = submitRecruitmentApplication({
    campaign: baseCampaign,
    project: baseProject,
    applicantId: 'u_applicant',
    applicantName: 'Devon Park',
    answers: { 'Describe your embedded systems work': 'Built STM32 telemetry pipelines in Rust.' },
    existingApplications: [],
    nowIso: new Date(nowMs).toISOString(),
  });
  assert.equal(applyRes.ok, true);
  const app = applyRes.data!;
  assert.equal(app.status, 'SUBMITTED');

  // Rejection without constructive feedback must fail
  const badReject = reviewRecruitmentApplication({
    application: app,
    campaign: baseCampaign,
    project: baseProject,
    reviewerId: 'u_owner',
    decision: 'REJECT',
    feedback: 'no',
    nowMs,
  });
  assert.equal(badReject.ok, false);

  // Accept moves to AWAITING_CONFIRMATION and reserves capacity, but does NOT add membership yet
  const acceptRes = reviewRecruitmentApplication({
    application: app,
    campaign: baseCampaign,
    project: baseProject,
    reviewerId: 'u_owner',
    decision: 'ACCEPT',
    nowMs,
  });
  assert.equal(acceptRes.ok, true);
  assert.equal(acceptRes.data!.application.status, 'AWAITING_CONFIRMATION');
  assert.equal(acceptRes.data!.campaign.reservedCount, 1);
  assert.equal(canAccessWorkspace(baseProject, 'u_applicant'), false);

  // Applicant confirms -> becomes CONFIRMED, filledCount increments, membership becomes ACTIVE
  const confirmRes = confirmOrDeclineOffer({
    application: acceptRes.data!.application,
    campaign: acceptRes.data!.campaign,
    project: baseProject,
    actorId: 'u_applicant',
    action: 'CONFIRM',
    nowMs: nowMs + 1000 * 60 * 60,
  });
  assert.equal(confirmRes.ok, true);
  assert.equal(confirmRes.data!.application.status, 'CONFIRMED');
  assert.equal(confirmRes.data!.campaign.filledCount, 1);
  assert.equal(confirmRes.data!.campaign.reservedCount, 0);
  assert.equal(confirmRes.data!.campaign.status, 'CLOSED');
  assert.equal(canAccessWorkspace(confirmRes.data!.project, 'u_applicant'), true);
});

test('Rule #4: Expired offers release reserved capacity cleanly', () => {
  const nowMs = Date.parse('2026-12-01T12:00:00Z');
  const expiredApp = {
    id: 'app_exp',
    campaignId: baseCampaign.id,
    projectId: baseProject.id,
    applicantId: 'u_lazy',
    applicantName: 'Late User',
    roleTitle: 'Systems Engineer',
    status: 'AWAITING_CONFIRMATION' as const,
    answers: {},
    confirmationDeadline: new Date(nowMs - 1000).toISOString(),
    createdAt: new Date(nowMs - 80 * 3600 * 1000).toISOString(),
    updatedAt: new Date(nowMs - 72 * 3600 * 1000).toISOString(),
  };
  const result = expireStaleOffers([expiredApp], [{ ...baseCampaign, reservedCount: 1 }], nowMs);
  assert.equal(result.expiredCount, 1);
  assert.equal(result.applications[0].status, 'EXPIRED');
  assert.equal(result.campaigns[0].reservedCount, 0);
});

test('Rule #3: Direct invitations are separate from applications and grant membership on accept', () => {
  const invite: DirectInvitation = {
    id: 'inv_1',
    projectId: baseProject.id,
    inviterId: 'u_owner',
    inviteeId: 'u_guest',
    inviteeName: 'Nadia Okafor',
    role: 'TEAM_LEAD',
    message: 'Lead the firmware team.',
    status: 'PENDING',
    expiresAt: '2027-01-01T00:00:00Z',
    createdAt: '2026-12-01T00:00:00Z',
  };
  const res = respondToDirectInvitation({
    invitation: invite,
    project: baseProject,
    actorId: 'u_guest',
    accept: true,
    nowIso: '2026-12-02T00:00:00Z',
  });
  assert.equal(res.ok, true);
  assert.equal(res.data!.invitation.status, 'ACCEPTED');
  assert.equal(canAccessWorkspace(res.data!.project, 'u_guest'), true);
});

test('Rules #2 & #11: Blocking cascades to connections, mutual follows, and personal messaging', () => {
  const connections: ConnectionRecord[] = [
    { id: 'c1', requesterId: 'u_a', addresseeId: 'u_b', status: 'ACCEPTED', createdAt: '2026-01-01T00:00:00Z' },
  ];
  const follows: FollowRecord[] = [
    { followerId: 'u_a', followeeId: 'u_b', createdAt: '2026-01-01T00:00:00Z' },
    { followerId: 'u_b', followeeId: 'u_a', createdAt: '2026-01-01T00:00:00Z' },
  ];
  const blocks: BlockRecord[] = [];

  const cascade = applyBlockCascade({
    blockerId: 'u_a',
    blockedId: 'u_b',
    connections,
    follows,
    blocks,
    nowIso: '2026-12-01T00:00:00Z',
  });
  assert.equal(cascade.ok, true);
  assert.equal(cascade.data!.connections.length, 0);
  assert.equal(cascade.data!.follows.length, 0);
  assert.equal(cascade.data!.blocks.length, 1);

  const recipient: UserProfile = {
    id: 'u_b',
    username: 'user_b',
    fullName: 'User B',
    headline: 'Engineer',
    bio: '',
    location: 'Remote',
    platformRole: 'USER',
    classifications: ['PROFESSIONAL'],
    accountStatus: 'ACTIVE',
    availability: 'OPEN_TO_COLLABORATION',
    visibility: 'PUBLIC',
    messagingPrivacy: 'EVERYONE',
    verifiedBadges: [],
    skills: [],
    education: [],
    experience: [],
    portfolioSlug: 'user-b',
    portfolioVisibility: 'PUBLIC',
    profileViews: 10,
  };

  const msgCheck = canSendPersonalMessage({
    senderId: 'u_a',
    recipient,
    connections: cascade.data!.connections,
    blocks: cascade.data!.blocks,
  });
  assert.equal(msgCheck.allowed, false);
  assert.equal(msgCheck.mode, 'DENIED');
});

test('Domain 7: Circular FINISH_TO_START task dependencies are detected and blocked', () => {
  const tasks: WorkspaceTask[] = [
    {
      id: 't1',
      projectId: 'proj_1',
      boardName: 'General',
      title: 'Design Schema',
      description: '',
      status: 'IN_PROGRESS',
      priority: 'HIGH',
      assigneeIds: ['u_owner'],
      assigneeNames: ['Maya Chen'],
      dependsOnIds: [],
      subtasks: [],
      createdAt: '2026-12-01T00:00:00Z',
    },
    {
      id: 't2',
      projectId: 'proj_1',
      boardName: 'General',
      title: 'Implement API',
      description: '',
      status: 'TODO',
      priority: 'HIGH',
      assigneeIds: ['u_owner'],
      assigneeNames: ['Maya Chen'],
      dependsOnIds: ['t1'],
      subtasks: [],
      createdAt: '2026-12-01T00:00:00Z',
    },
  ];

  // Making t1 depend on t2 creates t1 -> t2 -> t1 cycle
  assert.equal(wouldCreateCircularDependency(tasks, 't1', 't2'), true);
  assert.equal(wouldCreateCircularDependency(tasks, 't2', 't2'), true);
  // Cannot complete t2 while t1 is still IN_PROGRESS
  assert.equal(canCompleteTask(tasks, tasks[1]).ok, false);
});

test('Rules #5, #8, #9, #10, #13: Privacy, Portfolio visibility, RBAC, Evidence, and URL safety', () => {
  assert.equal(canAccessProject(baseProject, 'u_outsider'), false);
  assert.equal(isVisibleInPublicPortfolio(baseProject), false);
  assert.equal(hasPlatformAdminAccess('USER'), false);
  assert.equal(hasPlatformAdminAccess('ADMIN'), true);

  assert.equal(sanitizeExternalUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeExternalUrl('https://github.com/collabry/atlas'), 'https://github.com/collabry/atlas');

  const weakContribution = createEvidenceContribution({
    project: baseProject,
    userId: 'u_owner',
    userName: 'Maya Chen',
    category: 'DEVELOPMENT',
    title: 'Merged PR',
    evidenceNote: 'done',
    source: 'WORKSPACE_TASK',
    nowIso: '2026-12-01T00:00:00Z',
  });
  assert.equal(weakContribution.ok, false);
});

test('Domain 4: Feed privacy & block filtering hides blocked authors and private posts', () => {
  const posts: FeedPost[] = [
    {
      id: 'p1',
      authorId: 'u_blocked',
      authorName: 'Blocked Author',
      authorHeadline: 'Dev',
      category: 'GENERAL',
      visibility: 'PUBLIC',
      content: 'Should not show',
      hashtags: [],
      reactions: { LIKE: [], CELEBRATE: [], SUPPORT: [], INSIGHTFUL: [], INTERESTING: [] },
      comments: [],
      bookmarkedBy: [],
      createdAt: '2026-12-01T10:00:00Z',
    },
    {
      id: 'p2',
      authorId: 'u_friend',
      authorName: 'Friend',
      authorHeadline: 'Architect',
      category: 'PROJECT_SHOWCASE',
      visibility: 'PUBLIC',
      content: 'Visible showcase',
      hashtags: ['systems'],
      reactions: { LIKE: ['u_me'], CELEBRATE: [], SUPPORT: [], INSIGHTFUL: [], INTERESTING: [] },
      comments: [],
      bookmarkedBy: [],
      createdAt: '2026-12-01T11:00:00Z',
    },
  ];

  const ranked = filterAndRankFeed({
    posts,
    mode: 'RECOMMENDED',
    viewerId: 'u_me',
    connections: [],
    follows: [],
    blocks: [{ blockerId: 'u_me', blockedId: 'u_blocked', createdAt: '2026-12-01T00:00:00Z' }],
  });

  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].id, 'p2');
});
