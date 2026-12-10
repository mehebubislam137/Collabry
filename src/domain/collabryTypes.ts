export type PlatformRole =
  | 'USER'
  | 'MODERATOR'
  | 'SUPPORT_ADMIN'
  | 'VERIFICATION_REVIEWER'
  | 'ADMIN'
  | 'SUPER_ADMIN';

export type UserClassification =
  | 'STUDENT'
  | 'PROFESSIONAL'
  | 'TEACHER'
  | 'PROFESSOR'
  | 'MENTOR'
  | 'RECRUITER'
  | 'COMPANY_REPRESENTATIVE'
  | 'ORGANIZATION_REPRESENTATIVE';

export type AccountStatus =
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'BANNED'
  | 'PENDING_VERIFICATION'
  | 'DEACTIVATED'
  | 'DELETION_PENDING';

export type SkillProficiency = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'EXPERT';

export type AvailabilityStatus =
  | 'OPEN_TO_COLLABORATION'
  | 'OPEN_TO_INTERNSHIPS'
  | 'OPEN_TO_JOBS'
  | 'LOOKING_FOR_TEAMMATES'
  | 'OPEN_TO_MENTORSHIP'
  | 'NOT_AVAILABLE';

export type VisibilityLevel = 'PUBLIC' | 'REGISTERED_USERS' | 'PRIVATE';
export type PostVisibility = 'PUBLIC' | 'CONNECTIONS' | 'FOLLOWERS' | 'PRIVATE';
export type ProjectVisibility = 'PUBLIC' | 'PRIVATE' | 'UNLISTED';

export type ConnectionStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN' | 'EXPIRED';

export type PostCategory =
  | 'GENERAL'
  | 'KNOWLEDGE_SHARING'
  | 'PROJECT_SHOWCASE'
  | 'PROJECT_COLLABORATION'
  | 'ACHIEVEMENT'
  | 'LEARNING_JOURNEY'
  | 'QUESTION'
  | 'DISCUSSION'
  | 'CAREER_UPDATE'
  | 'JOB_OPPORTUNITY'
  | 'INTERNSHIP_OPPORTUNITY'
  | 'HACKATHON_EVENT';

export type ReactionType = 'LIKE' | 'CELEBRATE' | 'SUPPORT' | 'INSIGHTFUL' | 'INTERESTING';
export type FeedMode = 'RECOMMENDED' | 'FOLLOWING' | 'CONNECTIONS' | 'LATEST';

export type RecruitmentStatus = 'DRAFT' | 'OPEN' | 'PAUSED' | 'CLOSED' | 'EXPIRED' | 'CANCELLED';

export type ApplicationStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'AWAITING_CONFIRMATION'
  | 'CONFIRMED'
  | 'DECLINED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'EXPIRED';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'REVOKED' | 'EXPIRED';

export type ProjectStatus =
  | 'DRAFT'
  | 'PLANNING'
  | 'ACTIVE'
  | 'ON_HOLD'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'ARCHIVED';

export type ProjectRole = 'OWNER' | 'ADMIN' | 'TEAM_LEAD' | 'MEMBER' | 'VIEWER';
export type MembershipStatus = 'ACTIVE' | 'LEFT' | 'REMOVED' | 'SUSPENDED';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TaskStatus = 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'COMPLETED' | 'CANCELLED';

export type ContributionCategory =
  | 'DEVELOPMENT'
  | 'DESIGN'
  | 'RESEARCH'
  | 'TESTING'
  | 'DOCUMENTATION'
  | 'PROJECT_MANAGEMENT'
  | 'PLANNING'
  | 'CONTENT_CREATION'
  | 'OTHER';

export type MessagingPrivacy = 'EVERYONE' | 'CONNECTIONS_ONLY' | 'MESSAGE_REQUESTS' | 'NOBODY';

export type MarketplaceCompensationType =
  | 'PAID'
  | 'UNPAID'
  | 'VOLUNTEER'
  | 'INTERNSHIP'
  | 'CONTRACT'
  | 'EQUITY_BASED';

export type VerificationType =
  | 'STUDENT_VERIFIED'
  | 'COMPANY_VERIFIED'
  | 'ORGANIZATION_VERIFIED'
  | 'RECRUITER_VERIFIED'
  | 'SKILL_VERIFIED';

export type OpportunityCategory =
  | 'JOB'
  | 'INTERNSHIP'
  | 'HACKATHON'
  | 'EVENT'
  | 'WORKSHOP'
  | 'SCHOLARSHIP'
  | 'RESEARCH'
  | 'OPEN_SOURCE';

export type OpportunityApplicationStatus =
  | 'SAVED'
  | 'APPLIED'
  | 'UNDER_REVIEW'
  | 'SHORTLISTED'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN';

export interface UserSkill {
  name: string;
  proficiency: SkillProficiency;
  verified?: boolean;
}

export interface EducationEntry {
  id: string;
  institution: string;
  degree: string;
  field: string;
  period: string;
}

export interface ExperienceEntry {
  id: string;
  organization: string;
  role: string;
  period: string;
  summary: string;
}

export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  headline: string;
  bio: string;
  location: string;
  avatarUrl?: string;
  bannerUrl?: string;
  platformRole: PlatformRole;
  classifications: UserClassification[];
  accountStatus: AccountStatus;
  availability: AvailabilityStatus;
  visibility: VisibilityLevel;
  messagingPrivacy: MessagingPrivacy;
  verifiedBadges: VerificationType[];
  skills: UserSkill[];
  education: EducationEntry[];
  experience: ExperienceEntry[];
  portfolioSlug: string;
  portfolioVisibility: VisibilityLevel;
  profileViews: number;
}

export interface ConnectionRecord {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: ConnectionStatus;
  note?: string;
  createdAt: string;
}

export interface FollowRecord {
  followerId: string;
  followeeId: string;
  createdAt: string;
}

export interface BlockRecord {
  blockerId: string;
  blockedId: string;
  reason?: string;
  createdAt: string;
}

export interface PostComment {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  parentId?: string;
}

export interface FeedPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHeadline: string;
  authorAvatar?: string;
  category: PostCategory;
  visibility: PostVisibility;
  content: string;
  hashtags: string[];
  projectId?: string;
  reactions: Record<ReactionType, string[]>;
  comments: PostComment[];
  bookmarkedBy: string[];
  createdAt: string;
}

export interface ProjectMember {
  userId: string;
  fullName: string;
  role: ProjectRole;
  teamName: string;
  status: MembershipStatus;
  joinedAt: string;
  endedAt?: string;
}

export interface Project {
  id: string;
  slug: string;
  title: string;
  summary: string;
  category: string;
  technologies: string[];
  requiredSkills: string[];
  visibility: ProjectVisibility;
  status: ProjectStatus;
  ownerId: string;
  coverImage?: string;
  repoUrl?: string;
  compensationType?: MarketplaceCompensationType;
  compensationDetail?: string;
  members: ProjectMember[];
  teams: string[];
  milestones: { id: string; title: string; dueDate: string; completed: boolean }[];
  createdAt: string;
}

export interface RecruitmentCampaign {
  id: string;
  projectId: string;
  title: string;
  roleTitle: string;
  capacity: number;
  reservedCount: number;
  filledCount: number;
  confirmationWindowHours: number;
  requiredSkills: string[];
  customQuestions: string[];
  status: RecruitmentStatus;
  isMarketplaceListing: boolean;
  compensationType: MarketplaceCompensationType;
  compensationNote?: string;
  deadlineAt: string;
}

export interface RecruitmentApplication {
  id: string;
  campaignId: string;
  projectId: string;
  applicantId: string;
  applicantName: string;
  roleTitle: string;
  status: ApplicationStatus;
  answers: Record<string, string>;
  reviewerFeedback?: string;
  confirmationDeadline?: string;
  confirmedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DirectInvitation {
  id: string;
  projectId: string;
  inviterId: string;
  inviteeId: string;
  inviteeName: string;
  role: ProjectRole;
  message: string;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
}

export interface InterviewRecord {
  id: string;
  applicationId: string;
  projectId: string;
  applicantName: string;
  roleTitle: string;
  scheduledAt: string;
  mode: 'AUDIO' | 'VIDEO';
  status: 'SCHEDULED' | 'COMPLETED' | 'RESCHEDULED';
  rubricScore?: string;
  evaluationNote?: string;
}

export interface WorkspaceTask {
  id: string;
  projectId: string;
  boardName: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeIds: string[];
  assigneeNames: string[];
  milestone?: string;
  dueDate?: string;
  dependsOnIds: string[];
  subtasks: { id: string; title: string; done: boolean }[];
  createdAt: string;
}

export interface ContributionRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  userId: string;
  userName: string;
  taskId?: string;
  category: ContributionCategory;
  title: string;
  evidenceNote: string;
  evidenceUrl?: string;
  peerFeedback?: string;
  source: 'WORKSPACE_TASK' | 'MANUAL_EVIDENCE' | 'GITHUB_SYNC';
  disputeState: 'NONE' | 'OPEN' | 'RESOLVED';
  disputeReason?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  clientMessageId: string;
  roomType: 'PERSONAL' | 'PROJECT_GROUP';
  roomId: string;
  senderId: string;
  senderName: string;
  body: string;
  isPinned?: boolean;
  isAnnouncement?: boolean;
  createdAt: string;
}

export interface CallSessionRecord {
  id: string;
  scopeType: 'PERSONAL' | 'PROJECT_GROUP';
  scopeTitle: string;
  mediaMode: 'AUDIO' | 'VIDEO';
  hostName: string;
  startedAt: string;
  durationSeconds: number;
  status: 'ACTIVE' | 'ENDED';
}

export interface Community {
  id: string;
  slug: string;
  name: string;
  description: string;
  visibility: 'PUBLIC' | 'PRIVATE' | 'RESTRICTED';
  memberIds: string[];
  rules: string[];
  discussions: { id: string; authorName: string; title: string; body: string; createdAt: string }[];
}

export interface Organization {
  id: string;
  slug: string;
  name: string;
  type: 'COMPANY' | 'STARTUP' | 'UNIVERSITY' | 'COLLEGE' | 'NON_PROFIT' | 'RESEARCH_INSTITUTE' | 'OTHER';
  verified: boolean;
  location: string;
  description: string;
  departments: string[];
  memberCount: number;
}

export interface Opportunity {
  id: string;
  organizationId: string;
  organizationName: string;
  title: string;
  category: OpportunityCategory;
  location: string;
  remote: boolean;
  compensation: string;
  requiredSkills: string[];
  deadline: string;
  isExternal: boolean;
  externalApplyUrl?: string;
  applicationStatus?: OpportunityApplicationStatus;
}

export interface VerificationSubmission {
  id: string;
  userId: string;
  userName: string;
  type: VerificationType;
  evidenceSummary: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewNote?: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  category: string;
  title: string;
  body: string;
  isSecurity: boolean;
  read: boolean;
  createdAt: string;
}

export interface SkillAssessment {
  id: string;
  title: string;
  skillName: string;
  mode: 'MCQ' | 'PRACTICAL' | 'CODING';
  durationMinutes: number;
  passingScore: number;
  questions: {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
  completedScore?: number;
  badgeAwarded?: boolean;
}

export interface CodingDocument {
  projectId: string;
  title: string;
  language: string;
  content: string;
  version: number;
  snapshots: { version: number; author: string; timestamp: string; note: string; content: string }[];
  reviewComments: { id: string; line: number; author: string; body: string; createdAt: string }[];
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  action: string;
  target: string;
  timestamp: string;
}

export interface DomainStatusItem {
  number: number;
  name: string;
  phase: number;
  status: 'VERIFIED' | 'IMPLEMENTED' | 'REQUIRES CONFIGURATION' | 'PLANNED';
  notes: string;
}
