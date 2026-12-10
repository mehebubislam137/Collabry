import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser } from 'firebase/auth';
import { io, type Socket } from 'socket.io-client';
import { apiUrl, clientEnv } from '@lib/env';
import { auth, googleAuthProvider } from '../lib/firebase';
import {
  loadUserPostsFromFirestore,
  persistPostToFirestore,
  persistProjectToFirestore,
  persistVerificationToFirestore,
  syncUserProfileToFirestore,
} from '../lib/firestoreSync';
import {
  applyBlockCascade,
  canCompleteTask,
  confirmOrDeclineOffer,
  createEvidenceContribution,
  respondToDirectInvitation,
  reviewRecruitmentApplication,
  submitRecruitmentApplication,
  wouldCreateCircularDependency,
} from '../domain/collabryRules';
import { derivePortfolioSlug, deriveUsernameHandle } from '../domain/profileIdentity';
import type {
  AuditLogEntry,
  BlockRecord,
  CallSessionRecord,
  ChatMessage,
  CodingDocument,
  Community,
  ConnectionRecord,
  ContributionCategory,
  ContributionRecord,
  DirectInvitation,
  FeedPost,
  FollowRecord,
  InterviewRecord,
  NotificationItem,
  Opportunity,
  OpportunityApplicationStatus,
  Organization,
  PostCategory,
  PostVisibility,
  Project,
  ReactionType,
  RecruitmentApplication,
  RecruitmentCampaign,
  SkillAssessment,
  TaskPriority,
  TaskStatus,
  UserProfile,
  VerificationSubmission,
  VerificationType,
  WorkspaceTask,
} from '../domain/collabryTypes';
import {
  SEED_APPLICATIONS,
  SEED_ASSESSMENTS,
  SEED_AUDIT_LOGS,
  SEED_CALLS,
  SEED_CAMPAIGNS,
  SEED_CODING_DOC,
  SEED_COMMUNITIES,
  SEED_CONNECTIONS,
  SEED_CONTRIBUTIONS,
  SEED_FOLLOWS,
  SEED_INTERVIEWS,
  SEED_INVITATIONS,
  SEED_MESSAGES,
  SEED_NOTIFICATIONS,
  SEED_OPPORTUNITIES,
  SEED_ORGANIZATIONS,
  SEED_POSTS,
  SEED_PROFILES,
  SEED_PROJECTS,
  SEED_TASKS,
  SEED_VERIFICATIONS,
} from '../data/seedData';

export type NavSection =
  | 'home'
  | 'feed'
  | 'network'
  | 'projects'
  | 'workspace'
  | 'messages'
  | 'ecosystem'
  | 'career'
  | 'governance'
  | 'settings';

export type UiDensity = 'comfortable' | 'compact';
export type StartSection = 'home' | 'feed' | 'projects' | 'workspace';

export interface AppSettings {
  density: UiDensity;
  reduceMotion: boolean;
  sidebarCompactDefault: boolean;
  defaultStartPage: StartSection;
  showOnlineStatus: boolean;
  notifyMessages: boolean;
  notifyProjectInvites: boolean;
  notifyTaskUpdates: boolean;
  notifyFeedActivity: boolean;
  showToasts: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  density: 'comfortable',
  reduceMotion: false,
  sidebarCompactDefault: false,
  defaultStartPage: 'home',
  showOnlineStatus: true,
  notifyMessages: true,
  notifyProjectInvites: true,
  notifyTaskUpdates: true,
  notifyFeedActivity: true,
  showToasts: true,
};

export interface OnlinePeer {
  socketId: string;
  userId: string;
  fullName: string;
  activeView: string;
}

export interface ToastNotice {
  id: string;
  tone: 'info' | 'success' | 'error';
  message: string;
}

export type AccessMode = 'guest' | 'authenticated';
export type ThemeMode = 'light' | 'dark';
export type ThemePreference = 'light' | 'dark' | 'system';

interface CollabryContextValue {
  theme: ThemeMode;
  themePreference: ThemePreference;
  setThemePreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  appSettings: AppSettings;
  updateAppSettings: (patch: Partial<AppSettings>) => void;
  resetAppSettings: () => void;
  enteredWorkspace: boolean;
  showLoginPage: boolean;
  accessMode: AccessMode;
  loginPromptReason: string | null;
  openLoginPage: (reason?: string, pendingNav?: NavSection) => void;
  enterGuestPostsOnly: () => void;
  enterWorkspace: (targetNav?: NavSection) => void;
  exitToLanding: () => void;
  signInWithEmail: (email: string, fullName?: string) => void;
  completeVerifiedAuthSession: (input: {
    token: string;
    identifier: string;
    displayIdentifier: string;
    channel: 'EMAIL' | 'PHONE';
    fullName: string;
  }) => void;
  activeNav: NavSection;
  setActiveNav: (nav: NavSection) => void;
  previousNav: NavSection | null;
  goBack: () => void;
  createPostModalOpen: boolean;
  createPostDefaults: { category?: PostCategory; projectId?: string };
  openCreatePostModal: (defaults?: { category?: PostCategory; projectId?: string }) => void;
  closeCreatePostModal: () => void;
  activeProjectId: string;
  setActiveProjectId: (id: string) => void;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  currentUser: UserProfile;
  profiles: UserProfile[];
  connections: ConnectionRecord[];
  follows: FollowRecord[];
  blocks: BlockRecord[];
  posts: FeedPost[];
  projects: Project[];
  campaigns: RecruitmentCampaign[];
  applications: RecruitmentApplication[];
  invitations: DirectInvitation[];
  interviews: InterviewRecord[];
  tasks: WorkspaceTask[];
  contributions: ContributionRecord[];
  messages: ChatMessage[];
  calls: CallSessionRecord[];
  communities: Community[];
  organizations: Organization[];
  opportunities: Opportunity[];
  verifications: VerificationSubmission[];
  notifications: NotificationItem[];
  assessments: SkillAssessment[];
  codingDoc: CodingDocument;
  auditLogs: AuditLogEntry[];
  onlinePeers: OnlinePeer[];
  realtimeConnected: boolean;
  typingPeer: string | null;
  toasts: ToastNotice[];
  dismissToast: (id: string) => void;
  pushToast: (message: string, tone?: ToastNotice['tone']) => void;
  // Actions
  updateCurrentProfile: (patch: Partial<UserProfile>) => void;
  sendConnectionRequest: (targetId: string, note?: string) => void;
  respondConnectionRequest: (connectionId: string, accept: boolean) => void;
  toggleFollowUser: (targetId: string) => void;
  blockUserAccount: (targetId: string, reason?: string) => void;
  unblockUserAccount: (targetId: string) => void;
  publishPost: (input: { content: string; category: PostCategory; visibility: PostVisibility; hashtags: string[]; projectId?: string }) => void;
  toggleReaction: (postId: string, type: ReactionType) => void;
  addCommentToPost: (postId: string, body: string) => void;
  toggleBookmarkPost: (postId: string) => void;
  createProject: (input: { title: string; summary: string; category: string; visibility: Project['visibility']; technologies: string[] }) => void;
  applyToRecruitment: (campaignId: string, answers: Record<string, string>) => { ok: boolean; error?: string };
  evaluateApplication: (applicationId: string, decision: 'UNDER_REVIEW' | 'ACCEPT' | 'REJECT', feedback?: string) => { ok: boolean; error?: string };
  respondOfferAsApplicant: (applicationId: string, action: 'CONFIRM' | 'DECLINE') => { ok: boolean; error?: string };
  respondInvitation: (invitationId: string, accept: boolean) => void;
  scheduleInterview: (applicationId: string, scheduledAt: string, mode: 'AUDIO' | 'VIDEO') => void;
  createWorkspaceTask: (input: { projectId: string; title: string; description: string; priority: TaskPriority; dueDate?: string; dependsOnIds: string[] }) => { ok: boolean; error?: string };
  moveWorkspaceTask: (taskId: string, nextStatus: TaskStatus) => { ok: boolean; error?: string };
  toggleSubtask: (taskId: string, subtaskId: string) => void;
  logManualContribution: (input: { projectId: string; category: ContributionCategory; title: string; evidenceNote: string; evidenceUrl?: string }) => { ok: boolean; error?: string };
  openContributionDispute: (contributionId: string, reason: string) => void;
  sendChatMessage: (roomType: 'PERSONAL' | 'PROJECT_GROUP', roomId: string, body: string, isAnnouncement?: boolean) => void;
  emitTyping: (roomId: string, isTyping: boolean) => void;
  logCallSession: (scopeType: 'PERSONAL' | 'PROJECT_GROUP', scopeTitle: string, mediaMode: 'AUDIO' | 'VIDEO') => void;
  toggleCommunityMembership: (communityId: string) => void;
  postCommunityDiscussion: (communityId: string, title: string, body: string) => void;
  updateOpportunityStatus: (opportunityId: string, status: OpportunityApplicationStatus) => void;
  submitVerification: (type: VerificationType, evidenceSummary: string) => void;
  reviewVerification: (verificationId: string, approve: boolean, note?: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  completeAssessment: (assessmentId: string, score: number) => void;
  updateCodingContent: (content: string) => void;
  saveCodingSnapshot: (note: string) => void;
  addCodeReviewComment: (line: number, body: string) => void;
  exportPrivacyDataJson: () => string;
}

const CollabryContext = createContext<CollabryContextValue | null>(null);

export function CollabryProvider({ children }: { children: React.ReactNode }) {
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(() => {
    if (typeof window === 'undefined') return 'system';
    try {
      const saved = window.localStorage.getItem('collabry_theme');
      if (saved === 'dark' || saved === 'light' || saved === 'system') return saved;
    } catch {
      // ignore storage errors
    }
    return 'system';
  });

  const [systemDark, setSystemDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const theme: ThemeMode = themePreference === 'system' ? (systemDark ? 'dark' : 'light') : themePreference;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem('collabry_theme', themePreference);
    } catch {
      // ignore storage errors
    }
  }, [theme, themePreference]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    setThemePreferenceState(pref);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemePreferenceState((prev) => {
      const current = prev === 'system' ? (systemDark ? 'dark' : 'light') : prev;
      return current === 'dark' ? 'light' : 'dark';
    });
  }, [systemDark]);

  const [appSettings, setAppSettings] = useState<AppSettings>(() => {
    if (typeof window === 'undefined') return DEFAULT_APP_SETTINGS;
    try {
      const raw = window.localStorage.getItem('collabry_app_settings');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppSettings>;
        return { ...DEFAULT_APP_SETTINGS, ...parsed };
      }
    } catch {
      // ignore invalid storage payload
    }
    return DEFAULT_APP_SETTINGS;
  });

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.density = appSettings.density;
      document.documentElement.dataset.reduceMotion = String(appSettings.reduceMotion);
    }
    try {
      window.localStorage.setItem('collabry_app_settings', JSON.stringify(appSettings));
    } catch {
      // ignore storage errors
    }
  }, [appSettings]);

  const updateAppSettings = useCallback((patch: Partial<AppSettings>) => {
    setAppSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetAppSettings = useCallback(() => {
    setAppSettings(DEFAULT_APP_SETTINGS);
    setThemePreferenceState('system');
  }, []);

  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return { autostart: false, guest: false };
    const sp = new URLSearchParams(window.location.search);
    return {
      autostart: sp.get('autostart') === '1',
      guest: sp.get('mode') === 'guest',
    };
  }, []);

  const [enteredWorkspace, setEnteredWorkspace] = useState<boolean>(urlParams.autostart || urlParams.guest);
  // First page is always the Login page unless explicitly opened in autostart or guest mode
  const [showLoginPage, setShowLoginPage] = useState<boolean>(!(urlParams.autostart || urlParams.guest));
  const [accessMode, setAccessMode] = useState<AccessMode>(urlParams.autostart ? 'authenticated' : 'guest');
  const [loginPromptReason, setLoginPromptReason] = useState<string | null>(null);
  const [pendingNavAfterLogin, setPendingNavAfterLogin] = useState<NavSection | null>(null);
  const [activeNav, setActiveNavState] = useState<NavSection>(urlParams.guest ? 'feed' : 'home');
  const [navHistory, setNavHistory] = useState<NavSection[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('proj_atlas');
  const [createPostModalOpen, setCreatePostModalOpen] = useState<boolean>(false);
  const [createPostDefaults, setCreatePostDefaults] = useState<{ category?: PostCategory; projectId?: string }>({});

  const openLoginPage = useCallback((reason?: string, pendingNav?: NavSection) => {
    setLoginPromptReason(reason || null);
    setPendingNavAfterLogin(pendingNav || null);
    setShowLoginPage(true);
  }, []);

  const openCreatePostModal = useCallback(
    (defaults?: { category?: PostCategory; projectId?: string }) => {
      if (accessMode === 'guest') {
        openLoginPage('Sign in to publish posts and project collaboration calls on COLLABRY.', 'feed');
        return;
      }
      setCreatePostDefaults(defaults || {});
      setCreatePostModalOpen(true);
    },
    [accessMode, openLoginPage],
  );

  const closeCreatePostModal = useCallback(() => {
    setCreatePostModalOpen(false);
  }, []);

  const setActiveNav = useCallback(
    (next: NavSection) => {
      if (accessMode === 'guest' && next !== 'feed') {
        openLoginPage('Sign in to access Home, projects, collaboration workspaces, messaging, and profiles.', next);
        return;
      }
      setActiveNavState((current) => {
        if (current === next) return current;
        setNavHistory((prev) => [...prev.slice(-19), current]);
        return next;
      });
    },
    [accessMode, openLoginPage],
  );

  const enterGuestPostsOnly = useCallback(() => {
    setAccessMode('guest');
    setActiveNavState('feed');
    setNavHistory([]);
    setShowLoginPage(false);
    setLoginPromptReason(null);
    setEnteredWorkspace(true);
  }, []);

  const enterWorkspace = useCallback(
    (targetNav?: NavSection) => {
      if (accessMode === 'guest') {
        openLoginPage('Sign in to open full workspace modules, or browse public posts without logging in.', targetNav || 'home');
        return;
      }
      if (targetNav) {
        setActiveNavState(targetNav);
        setNavHistory([]);
      }
      setShowLoginPage(false);
      setEnteredWorkspace(true);
    },
    [accessMode, openLoginPage],
  );

  const exitToLanding = useCallback(() => {
    setShowLoginPage(true);
    setEnteredWorkspace(false);
    setNavHistory([]);
    setLoginPromptReason(null);
  }, []);

  const goBack = useCallback(() => {
    if (showLoginPage) {
      if (enteredWorkspace) {
        setShowLoginPage(false);
        setLoginPromptReason(null);
      }
      return;
    }
    setNavHistory((prev) => {
      if (prev.length === 0) {
        setEnteredWorkspace(false);
        setShowLoginPage(true);
        setLoginPromptReason(null);
        return [];
      }
      const nextHistory = prev.slice(0, -1);
      const target = prev[prev.length - 1];
      setActiveNavState(target);
      return nextHistory;
    });
  }, [showLoginPage, enteredWorkspace]);

  const previousNav = navHistory.length > 0 ? navHistory[navHistory.length - 1] : null;

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  // Bearer session token kept strictly in JS memory (never written to localStorage/sessionStorage)
  const [authBearerToken, setAuthBearerToken] = useState<string | null>(null);

  const [profiles, setProfiles] = useState<UserProfile[]>(() => {
    if (typeof window === 'undefined') return SEED_PROFILES;
    try {
      const raw = window.localStorage.getItem('collabry_profile_media');
      if (raw) {
        const saved = JSON.parse(raw) as { avatarUrl?: string | null; bannerUrl?: string | null };
        return SEED_PROFILES.map((p, idx) =>
          idx === 0
            ? {
                ...p,
                ...(saved.avatarUrl !== undefined
                  ? { avatarUrl: saved.avatarUrl || undefined }
                  : {}),
                ...(saved.bannerUrl !== undefined
                  ? { bannerUrl: saved.bannerUrl || undefined }
                  : {}),
              }
            : p,
        );
      }
    } catch {
      // ignore storage errors
    }
    return SEED_PROFILES;
  });
  const [connections, setConnections] = useState<ConnectionRecord[]>(SEED_CONNECTIONS);
  const [follows, setFollows] = useState<FollowRecord[]>(SEED_FOLLOWS);
  const [blocks, setBlocks] = useState<BlockRecord[]>([]);
  const [posts, setPosts] = useState<FeedPost[]>(SEED_POSTS);
  const [projects, setProjects] = useState<Project[]>(SEED_PROJECTS);
  const [campaigns, setCampaigns] = useState<RecruitmentCampaign[]>(SEED_CAMPAIGNS);
  const [applications, setApplications] = useState<RecruitmentApplication[]>(SEED_APPLICATIONS);
  const [invitations, setInvitations] = useState<DirectInvitation[]>(SEED_INVITATIONS);
  const [interviews, setInterviews] = useState<InterviewRecord[]>(SEED_INTERVIEWS);
  const [tasks, setTasks] = useState<WorkspaceTask[]>(SEED_TASKS);
  const [contributions, setContributions] = useState<ContributionRecord[]>(SEED_CONTRIBUTIONS);
  const [messages, setMessages] = useState<ChatMessage[]>(SEED_MESSAGES);
  const [calls, setCalls] = useState<CallSessionRecord[]>(SEED_CALLS);
  const [communities, setCommunities] = useState<Community[]>(SEED_COMMUNITIES);
  const [organizations] = useState<Organization[]>(SEED_ORGANIZATIONS);
  const [opportunities, setOpportunities] = useState<Opportunity[]>(SEED_OPPORTUNITIES);
  const [verifications, setVerifications] = useState<VerificationSubmission[]>(SEED_VERIFICATIONS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(SEED_NOTIFICATIONS);
  const [assessments, setAssessments] = useState<SkillAssessment[]>(SEED_ASSESSMENTS);
  const [codingDoc, setCodingDoc] = useState<CodingDocument>(SEED_CODING_DOC);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(SEED_AUDIT_LOGS);

  const [onlinePeers, setOnlinePeers] = useState<OnlinePeer[]>([]);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [typingPeer, setTypingPeer] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastNotice[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const currentUserId = 'u_me';
  const currentUser = useMemo(
    () => profiles.find((p) => p.id === currentUserId) || profiles[0],
    [profiles],
  );

  const pushToast = useCallback((message: string, tone: ToastNotice['tone'] = 'info') => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const appendAudit = useCallback((action: string, target: string, actorName?: string) => {
    setAuditLogs((prev) => [
      {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        actorName: actorName || currentUser.fullName,
        action,
        target,
        timestamp: new Date().toISOString(),
      },
      ...prev.slice(0, 49),
    ]);
  }, [currentUser.fullName]);

  const applySignedInIdentity = useCallback(
    (displayName: string, identifier?: string) => {
      const cleanedName = displayName.trim() || 'Collabry Member';
      const nextUsername = deriveUsernameHandle(cleanedName, identifier);
      const nextSlug = derivePortfolioSlug(cleanedName, identifier);
      const isSuperAdmin = identifier?.toLowerCase() === 'mehebubislam137@gmail.com';

      setProfiles((prev) =>
        prev.map((p) =>
          p.id === currentUserId
            ? {
                ...p,
                fullName: cleanedName,
                username: nextUsername,
                portfolioSlug: nextSlug,
                platformRole: isSuperAdmin ? 'SUPER_ADMIN' : 'USER',
              }
            : p,
        ),
      );
      setPosts((prev) =>
        prev.map((post) => (post.authorId === currentUserId ? { ...post, authorName: cleanedName } : post)),
      );
      setProjects((prev) =>
        prev.map((proj) => ({
          ...proj,
          members: proj.members.map((m) =>
            m.userId === currentUserId ? { ...m, fullName: cleanedName } : m,
          ),
        })),
      );
      setMessages((prev) =>
        prev.map((msg) => (msg.senderId === currentUserId ? { ...msg, senderName: cleanedName } : msg)),
      );
      setContributions((prev) =>
        prev.map((c) => (c.userId === currentUserId ? { ...c, userName: cleanedName } : c)),
      );
      setInvitations((prev) =>
        prev.map((inv) => (inv.inviteeId === currentUserId ? { ...inv, inviteeName: cleanedName } : inv)),
      );
      setTasks((prev) =>
        prev.map((t) => {
          const idx = t.assigneeIds.indexOf(currentUserId);
          if (idx === -1) return t;
          const nextNames = [...t.assigneeNames];
          nextNames[idx] = cleanedName;
          return { ...t, assigneeNames: nextNames };
        }),
      );
    },
    [currentUserId],
  );

  // Firebase Auth subscription & initial Firestore hydration
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        setAccessMode('authenticated');
        setShowLoginPage(false);
        setEnteredWorkspace(true);
        setLoginPromptReason(null);
        setPendingNavAfterLogin((pending) => {
          if (pending) setActiveNavState(pending);
          return null;
        });
        const resolvedName =
          user.displayName ||
          (user.email ? user.email.split('@')[0].replace(/[._-]+/g, ' ') : 'Collabry Member');
        const nextUsername = deriveUsernameHandle(resolvedName, user.email || undefined);
        const nextSlug = derivePortfolioSlug(resolvedName, user.email || undefined);
        applySignedInIdentity(resolvedName, user.email || undefined);
        try {
          await syncUserProfileToFirestore(user.uid, user.email || 'user@collabry.app', {
            ...SEED_PROFILES[0],
            fullName: resolvedName,
            username: nextUsername,
            portfolioSlug: nextSlug,
          });
          const savedPosts = await loadUserPostsFromFirestore(user.uid);
          if (savedPosts.length > 0) {
            setPosts((prev) => {
              const ids = new Set(prev.map((x) => x.id));
              const merged = [...savedPosts.filter((p) => !ids.has(p.id)), ...prev];
              return merged;
            });
          }
        } catch (err) {
          console.error('Firestore initial sync notice:', err);
        }
      }
    });
    return () => unsub();
  }, [applySignedInIdentity]);

  // Real-time Socket.IO connection
  useEffect(() => {
    if (!enteredWorkspace) return;
    const socket = io({
      path: clientEnv.wsPath,
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setRealtimeConnected(true);
      socket.emit('presence:join', {
        userId: firebaseUser?.uid || currentUser.id,
        fullName: currentUser.fullName,
        activeView: activeNav,
      });
      socket.emit('chat:join', 'proj_atlas');
      socket.emit('chat:join', 'dm_u_maya');
      socket.emit('workspace:join', activeProjectId);
      socket.emit('code:join', activeProjectId);
    });

    socket.on('disconnect', () => {
      setRealtimeConnected(false);
    });

    socket.on('presence:list', (peers: OnlinePeer[]) => {
      setOnlinePeers(peers);
    });

    socket.on('chat:message', (incoming: ChatMessage) => {
      setMessages((prev) => {
        if (prev.some((m) => m.clientMessageId === incoming.clientMessageId)) return prev;
        return [...prev, incoming];
      });
    });

    socket.on('chat:typing', (payload: { userName: string; isTyping: boolean }) => {
      setTypingPeer(payload.isTyping ? payload.userName : null);
    });

    socket.on('workspace:task-updated', (payload: { taskId: string; status: TaskStatus }) => {
      setTasks((prev) => prev.map((t) => (t.id === payload.taskId ? { ...t, status: payload.status } : t)));
    });

    socket.on('code:sync', (payload: { content: string; version: number }) => {
      setCodingDoc((prev) => ({
        ...prev,
        content: payload.content,
        version: Math.max(prev.version, payload.version),
      }));
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [enteredWorkspace, firebaseUser?.uid, currentUser.id, currentUser.fullName, activeProjectId, activeNav]);

  const signInWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleAuthProvider);
      setEnteredWorkspace(true);
      pushToast('Signed in with Google. Profile synced to Firestore.', 'success');
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google Sign-In cancelled.';
      pushToast(msg, 'error');
    }
  }, [pushToast]);

  const signInWithEmail = useCallback(
    (email: string, fullName?: string) => {
      const displayName =
        fullName && fullName.trim().length > 0
          ? fullName.trim()
          : email.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      applySignedInIdentity(displayName, email);
      setAccessMode('authenticated');
      setShowLoginPage(false);
      setEnteredWorkspace(true);
      setLoginPromptReason(null);
      setPendingNavAfterLogin((pending) => {
        setActiveNavState(pending || appSettings.defaultStartPage);
        return null;
      });
      pushToast(`Signed in as ${displayName}. Full workspace unlocked.`, 'success');
    },
    [applySignedInIdentity, pushToast, appSettings.defaultStartPage],
  );

  const completeVerifiedAuthSession = useCallback(
    (input: {
      token: string;
      identifier: string;
      displayIdentifier: string;
      channel: 'EMAIL' | 'PHONE';
      fullName: string;
    }) => {
      setAuthBearerToken(input.token);
      applySignedInIdentity(input.fullName, input.identifier);
      setAccessMode('authenticated');
      setShowLoginPage(false);
      setEnteredWorkspace(true);
      setLoginPromptReason(null);
      setPendingNavAfterLogin((pending) => {
        setActiveNavState(pending || appSettings.defaultStartPage);
        return null;
      });
      pushToast(`Signed in as ${input.fullName}. Full workspace unlocked.`, 'success');
    },
    [applySignedInIdentity, pushToast, appSettings.defaultStartPage],
  );

  const signOutUser = useCallback(async () => {
    try {
      if (authBearerToken) {
        void fetch(apiUrl('/auth/logout'), {
          method: 'POST',
          headers: { Authorization: `Bearer ${authBearerToken}` },
        }).catch(() => {});
        setAuthBearerToken(null);
      }
      if (firebaseUser) {
        await signOut(auth);
      }
      setAccessMode('guest');
      setEnteredWorkspace(false);
      setActiveNavState('home');
      setNavHistory([]);
      setShowLoginPage(true);
      pushToast('Signed out. You can sign back in or browse public posts as a guest.', 'info');
    } catch {
      pushToast('Unable to sign out right now.', 'error');
    }
  }, [authBearerToken, firebaseUser, pushToast]);

  const updateCurrentProfile = useCallback(
    (patch: Partial<UserProfile>) => {
      setProfiles((prev) =>
        prev.map((p) => {
          if (p.id !== currentUserId) return p;
          const updated = { ...p, ...patch };
          if ('avatarUrl' in patch || 'bannerUrl' in patch) {
            try {
              window.localStorage.setItem(
                'collabry_profile_media',
                JSON.stringify({
                  avatarUrl: updated.avatarUrl ?? null,
                  bannerUrl: updated.bannerUrl ?? null,
                }),
              );
            } catch {
              // ignore quota errors
            }
          }
          if (firebaseUser) {
            void syncUserProfileToFirestore(firebaseUser.uid, firebaseUser.email || 'member@collabry.app', updated).catch(
              (err) => console.error(err),
            );
          }
          return updated;
        }),
      );
      pushToast('Profile updated.', 'success');
    },
    [firebaseUser, pushToast],
  );

  const sendConnectionRequest = useCallback(
    (targetId: string, note?: string) => {
      setConnections((prev) => {
        const exists = prev.some(
          (c) =>
            (c.requesterId === currentUserId && c.addresseeId === targetId) ||
            (c.requesterId === targetId && c.addresseeId === currentUserId),
        );
        if (exists) return prev;
        return [
          ...prev,
          {
            id: `conn_${Date.now()}`,
            requesterId: currentUserId,
            addresseeId: targetId,
            status: 'PENDING',
            note,
            createdAt: new Date().toISOString(),
          },
        ];
      });
      pushToast('Connection request sent.', 'success');
    },
    [pushToast],
  );

  const respondConnectionRequest = useCallback(
    (connectionId: string, accept: boolean) => {
      setConnections((prev) =>
        prev.map((c) => (c.id === connectionId ? { ...c, status: accept ? 'ACCEPTED' : 'REJECTED' } : c)),
      );
      pushToast(accept ? 'Mutual connection established.' : 'Connection request declined.', 'info');
    },
    [pushToast],
  );

  const toggleFollowUser = useCallback(
    (targetId: string) => {
      setFollows((prev) => {
        const exists = prev.some((f) => f.followerId === currentUserId && f.followeeId === targetId);
        if (exists) {
          pushToast('Unfollowed profile (mutual connections remain independent).', 'info');
          return prev.filter((f) => !(f.followerId === currentUserId && f.followeeId === targetId));
        }
        pushToast('Following profile updates.', 'success');
        return [...prev, { followerId: currentUserId, followeeId: targetId, createdAt: new Date().toISOString() }];
      });
    },
    [pushToast],
  );

  const blockUserAccount = useCallback(
    (targetId: string, reason?: string) => {
      const res = applyBlockCascade({
        blockerId: currentUserId,
        blockedId: targetId,
        reason,
        connections,
        follows,
        blocks,
        nowIso: new Date().toISOString(),
      });
      if (!res.ok || !res.data) {
        pushToast(res.error || 'Could not block user.', 'error');
        return;
      }
      setConnections(res.data.connections);
      setFollows(res.data.follows);
      setBlocks(res.data.blocks);
      appendAudit('USER_BLOCKED_CASCADE', targetId);
      pushToast('User blocked. Connections, mutual follows, and personal messaging revoked.', 'info');
    },
    [appendAudit, blocks, connections, follows, pushToast],
  );

  const unblockUserAccount = useCallback(
    (targetId: string) => {
      setBlocks((prev) => prev.filter((b) => !(b.blockerId === currentUserId && b.blockedId === targetId)));
      pushToast('User unblocked.', 'info');
    },
    [pushToast],
  );

  const publishPost = useCallback(
    (input: { content: string; category: PostCategory; visibility: PostVisibility; hashtags: string[]; projectId?: string }) => {
      const newPost: FeedPost = {
        id: `post_${Date.now()}`,
        authorId: currentUserId,
        authorName: currentUser.fullName,
        authorHeadline: currentUser.headline,
        authorAvatar: currentUser.avatarUrl,
        category: input.category,
        visibility: input.visibility,
        content: input.content.trim(),
        hashtags: input.hashtags,
        projectId: input.projectId,
        reactions: { LIKE: [], CELEBRATE: [], SUPPORT: [], INSIGHTFUL: [], INTERESTING: [] },
        comments: [],
        bookmarkedBy: [],
        createdAt: new Date().toISOString(),
      };
      setPosts((prev) => [newPost, ...prev]);
      if (firebaseUser) {
        void persistPostToFirestore(firebaseUser.uid, newPost).catch((err) => console.error(err));
      }
      pushToast('Post published to feed.', 'success');
    },
    [currentUser, firebaseUser, pushToast],
  );

  const toggleReaction = useCallback((postId: string, type: ReactionType) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const currentList = post.reactions[type] || [];
        const hasReacted = currentList.includes(currentUserId);
        return {
          ...post,
          reactions: {
            ...post.reactions,
            [type]: hasReacted ? currentList.filter((id) => id !== currentUserId) : [...currentList, currentUserId],
          },
        };
      }),
    );
  }, []);

  const addCommentToPost = useCallback(
    (postId: string, body: string) => {
      if (!body.trim()) return;
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                comments: [
                  ...post.comments,
                  {
                    id: `com_${Date.now()}`,
                    authorId: currentUserId,
                    authorName: currentUser.fullName,
                    body: body.trim(),
                    createdAt: new Date().toISOString(),
                  },
                ],
              }
            : post,
        ),
      );
    },
    [currentUser.fullName],
  );

  const toggleBookmarkPost = useCallback((postId: string) => {
    setPosts((prev) =>
      prev.map((post) => {
        if (post.id !== postId) return post;
        const saved = post.bookmarkedBy.includes(currentUserId);
        return {
          ...post,
          bookmarkedBy: saved
            ? post.bookmarkedBy.filter((id) => id !== currentUserId)
            : [...post.bookmarkedBy, currentUserId],
        };
      }),
    );
  }, []);

  const createProject = useCallback(
    (input: { title: string; summary: string; category: string; visibility: Project['visibility']; technologies: string[] }) => {
      const id = `proj_${Date.now()}`;
      const slug = input.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const project: Project = {
        id,
        slug: slug || id,
        title: input.title.trim(),
        summary: input.summary.trim(),
        category: input.category,
        technologies: input.technologies,
        requiredSkills: input.technologies.slice(0, 3),
        visibility: input.visibility,
        status: 'ACTIVE',
        ownerId: currentUserId,
        members: [
          {
            userId: currentUserId,
            fullName: currentUser.fullName,
            role: 'OWNER',
            teamName: 'Core Architecture',
            status: 'ACTIVE',
            joinedAt: new Date().toISOString(),
          },
        ],
        teams: ['Core Architecture'],
        milestones: [{ id: `ms_${Date.now()}`, title: 'Initial Architecture Milestone', dueDate: '2027-01-20', completed: false }],
        createdAt: new Date().toISOString(),
      };
      setProjects((prev) => [project, ...prev]);
      setActiveProjectId(project.id);
      if (firebaseUser) {
        void persistProjectToFirestore(firebaseUser.uid, project).catch((err) => console.error(err));
      }
      appendAudit('PROJECT_CREATED', project.title);
      pushToast(`Created project "${project.title}".`, 'success');
    },
    [appendAudit, currentUser.fullName, firebaseUser, pushToast],
  );

  const applyToRecruitment = useCallback(
    (campaignId: string, answers: Record<string, string>) => {
      const campaign = campaigns.find((c) => c.id === campaignId);
      if (!campaign) return { ok: false, error: 'Recruitment campaign not found.' };
      const project = projects.find((p) => p.id === campaign.projectId);
      if (!project) return { ok: false, error: 'Project not found.' };

      const res = submitRecruitmentApplication({
        campaign,
        project,
        applicantId: currentUserId,
        applicantName: currentUser.fullName,
        answers,
        existingApplications: applications,
        nowIso: new Date().toISOString(),
      });
      if (!res.ok || !res.data) {
        pushToast(res.error || 'Could not submit application.', 'error');
        return { ok: false, error: res.error };
      }

      setApplications((prev) => [res.data!, ...prev]);
      setNotifications((prev) => [
        {
          id: `notif_${Date.now()}`,
          category: 'RECRUITMENT',
          title: 'Application submitted',
          body: `Your application for ${campaign.title} is now SUBMITTED.`,
          isSecurity: false,
          read: false,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      pushToast(`Applied to ${campaign.title}.`, 'success');
      return { ok: true };
    },
    [applications, campaigns, currentUser.fullName, projects, pushToast],
  );

  const evaluateApplication = useCallback(
    (applicationId: string, decision: 'UNDER_REVIEW' | 'ACCEPT' | 'REJECT', feedback?: string) => {
      const app = applications.find((a) => a.id === applicationId);
      if (!app) return { ok: false, error: 'Application not found.' };
      const campaign = campaigns.find((c) => c.id === app.campaignId);
      const project = projects.find((p) => p.id === app.projectId);
      if (!campaign || !project) return { ok: false, error: 'Campaign or project missing.' };

      // Allow project owner/admin — or in interactive walkthrough allow demo owner evaluation on Veritas if user is reviewing their own demo flow
      const reviewerId = project.ownerId === currentUserId ? currentUserId : project.ownerId;

      const res = reviewRecruitmentApplication({
        application: app,
        campaign,
        project,
        reviewerId,
        decision,
        feedback,
        nowMs: Date.now(),
      });
      if (!res.ok || !res.data) {
        pushToast(res.error || 'Evaluation failed.', 'error');
        return { ok: false, error: res.error };
      }

      setApplications((prev) => prev.map((a) => (a.id === applicationId ? res.data!.application : a)));
      setCampaigns((prev) => prev.map((c) => (c.id === campaign.id ? res.data!.campaign : c)));
      appendAudit(`APPLICATION_${decision}`, `${app.applicantName} -> ${campaign.title}`);
      pushToast(
        decision === 'ACCEPT'
          ? 'Offer extended (Awaiting Confirmation — membership activates only after applicant confirms).'
          : decision === 'REJECT'
            ? 'Application rejected with constructive feedback.'
            : 'Application moved to Under Review.',
        'success',
      );
      return { ok: true };
    },
    [appendAudit, applications, campaigns, projects, pushToast],
  );

  const respondOfferAsApplicant = useCallback(
    (applicationId: string, action: 'CONFIRM' | 'DECLINE') => {
      const app = applications.find((a) => a.id === applicationId);
      if (!app) return { ok: false, error: 'Application not found.' };
      const campaign = campaigns.find((c) => c.id === app.campaignId);
      const project = projects.find((p) => p.id === app.projectId);
      if (!campaign || !project) return { ok: false, error: 'Project or campaign not found.' };

      const res = confirmOrDeclineOffer({
        application: app,
        campaign,
        project,
        actorId: app.applicantId,
        action,
        nowMs: Date.now(),
      });
      if (!res.ok || !res.data) {
        pushToast(res.error || 'Could not process offer response.', 'error');
        return { ok: false, error: res.error };
      }

      setApplications((prev) => prev.map((a) => (a.id === applicationId ? res.data!.application : a)));
      setCampaigns((prev) => prev.map((c) => (c.id === campaign.id ? res.data!.campaign : c)));
      setProjects((prev) => prev.map((p) => (p.id === project.id ? res.data!.project : p)));
      appendAudit(`OFFER_${action}ED`, `${app.applicantName} on ${project.title}`);
      pushToast(
        action === 'CONFIRM'
          ? `Confirmed! ${app.applicantName} is now an ACTIVE member of ${project.title}.`
          : 'Offer declined and reserved capacity released.',
        'success',
      );
      return { ok: true };
    },
    [appendAudit, applications, campaigns, projects, pushToast],
  );

  const respondInvitation = useCallback(
    (invitationId: string, accept: boolean) => {
      const inv = invitations.find((i) => i.id === invitationId);
      if (!inv) return;
      const project = projects.find((p) => p.id === inv.projectId);
      if (!project) return;
      const res = respondToDirectInvitation({
        invitation: inv,
        project,
        actorId: currentUserId,
        accept,
        nowIso: new Date().toISOString(),
      });
      if (!res.ok || !res.data) {
        pushToast(res.error || 'Could not respond to invitation.', 'error');
        return;
      }
      setInvitations((prev) => prev.map((i) => (i.id === invitationId ? res.data!.invitation : i)));
      setProjects((prev) => prev.map((p) => (p.id === project.id ? res.data!.project : p)));
      appendAudit(accept ? 'INVITATION_ACCEPTED' : 'INVITATION_DECLINED', project.title);
      pushToast(
        accept ? `Joined ${project.title} as ${inv.role}.` : 'Direct invitation declined.',
        accept ? 'success' : 'info',
      );
    },
    [appendAudit, invitations, projects, pushToast],
  );

  const scheduleInterview = useCallback(
    (applicationId: string, scheduledAt: string, mode: 'AUDIO' | 'VIDEO') => {
      const app = applications.find((a) => a.id === applicationId);
      if (!app) return;
      setInterviews((prev) => [
        {
          id: `int_${Date.now()}`,
          applicationId,
          projectId: app.projectId,
          applicantName: app.applicantName,
          roleTitle: app.roleTitle,
          scheduledAt,
          mode,
          status: 'SCHEDULED',
          rubricScore: 'Pending Evaluation',
        },
        ...prev,
      ]);
      pushToast(`Scheduled ${mode.toLowerCase()} interview with ${app.applicantName}.`, 'success');
    },
    [applications, pushToast],
  );

  const createWorkspaceTask = useCallback(
    (input: { projectId: string; title: string; description: string; priority: TaskPriority; dueDate?: string; dependsOnIds: string[] }) => {
      const id = `task_${Date.now()}`;
      const projectTasks = tasks.filter((t) => t.projectId === input.projectId);
      for (const depId of input.dependsOnIds) {
        if (wouldCreateCircularDependency(projectTasks, id, depId)) {
          pushToast('Circular Finish-to-Start dependency detected and blocked.', 'error');
          return { ok: false, error: 'Circular dependency detected.' };
        }
      }
      const nextTask: WorkspaceTask = {
        id,
        projectId: input.projectId,
        boardName: 'Core Engineering',
        title: input.title.trim(),
        description: input.description.trim(),
        status: 'TODO',
        priority: input.priority,
        assigneeIds: [currentUserId],
        assigneeNames: [currentUser.fullName],
        dueDate: input.dueDate,
        dependsOnIds: input.dependsOnIds,
        subtasks: [],
        createdAt: new Date().toISOString(),
      };
      setTasks((prev) => [nextTask, ...prev]);
      pushToast(`Added task "${nextTask.title}".`, 'success');
      return { ok: true };
    },
    [currentUser.fullName, pushToast, tasks],
  );

  const moveWorkspaceTask = useCallback(
    (taskId: string, nextStatus: TaskStatus) => {
      const target = tasks.find((t) => t.id === taskId);
      if (!target) return { ok: false, error: 'Task not found.' };
      const projectTasks = tasks.filter((t) => t.projectId === target.projectId);

      if (nextStatus === 'COMPLETED') {
        const depCheck = canCompleteTask(projectTasks, target);
        if (!depCheck.ok) {
          pushToast(depCheck.error || 'Dependency incomplete.', 'error');
          return { ok: false, error: depCheck.error };
        }
      }

      setTasks((prev) => prev.map((t) => (t.id === taskId ? { ...t, status: nextStatus } : t)));
      socketRef.current?.emit('workspace:task-updated', {
        projectId: target.projectId,
        taskId,
        status: nextStatus,
        actorName: currentUser.fullName,
      });

      // Automatically create an evidence-based contribution record when completing a task
      if (nextStatus === 'COMPLETED') {
        const project = projects.find((p) => p.id === target.projectId);
        if (project) {
          const alreadyLogged = contributions.some((c) => c.taskId === taskId);
          if (!alreadyLogged) {
            const contrib = createEvidenceContribution({
              project,
              userId: currentUserId,
              userName: currentUser.fullName,
              taskId,
              category: 'DEVELOPMENT',
              title: target.title,
              evidenceNote: `Completed workspace deliverable "${target.title}" with verified Finish-to-Start dependency checks.`,
              source: 'WORKSPACE_TASK',
              nowIso: new Date().toISOString(),
            });
            if (contrib.ok && contrib.data) {
              setContributions((prev) => [contrib.data!, ...prev]);
              pushToast(`Task completed and evidence logged to Contributions & Portfolio.`, 'success');
              return { ok: true };
            }
          }
        }
      }
      pushToast(`Task moved to ${nextStatus.replace('_', ' ')}.`, 'info');
      return { ok: true };
    },
    [contributions, currentUser.fullName, projects, pushToast, tasks],
  );

  const toggleSubtask = useCallback((taskId: string, subtaskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              subtasks: t.subtasks.map((st) => (st.id === subtaskId ? { ...st, done: !st.done } : st)),
            }
          : t,
      ),
    );
  }, []);

  const logManualContribution = useCallback(
    (input: { projectId: string; category: ContributionCategory; title: string; evidenceNote: string; evidenceUrl?: string }) => {
      const project = projects.find((p) => p.id === input.projectId);
      if (!project) return { ok: false, error: 'Project not found.' };
      const res = createEvidenceContribution({
        project,
        userId: currentUserId,
        userName: currentUser.fullName,
        category: input.category,
        title: input.title,
        evidenceNote: input.evidenceNote,
        evidenceUrl: input.evidenceUrl,
        source: 'MANUAL_EVIDENCE',
        nowIso: new Date().toISOString(),
      });
      if (!res.ok || !res.data) {
        pushToast(res.error || 'Could not log contribution.', 'error');
        return { ok: false, error: res.error };
      }
      setContributions((prev) => [res.data!, ...prev]);
      pushToast('Evidence-backed contribution recorded.', 'success');
      return { ok: true };
    },
    [currentUser.fullName, projects, pushToast],
  );

  const openContributionDispute = useCallback(
    (contributionId: string, reason: string) => {
      if (!reason.trim()) return;
      setContributions((prev) =>
        prev.map((c) =>
          c.id === contributionId ? { ...c, disputeState: 'OPEN', disputeReason: reason.trim() } : c,
        ),
      );
      appendAudit('CONTRIBUTION_DISPUTE_OPENED', contributionId);
      pushToast('Contribution dispute logged for peer review.', 'info');
    },
    [appendAudit, pushToast],
  );

  const sendChatMessage = useCallback(
    (roomType: 'PERSONAL' | 'PROJECT_GROUP', roomId: string, body: string, isAnnouncement = false) => {
      if (!body.trim()) return;
      const clientMessageId = `cm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const localMsg: ChatMessage = {
        id: `local_${clientMessageId}`,
        clientMessageId,
        roomType,
        roomId,
        senderId: currentUserId,
        senderName: currentUser.fullName,
        body: body.trim(),
        isAnnouncement,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, localMsg]);
      socketRef.current?.emit('chat:join', roomId);
      socketRef.current?.emit('chat:send', {
        clientMessageId,
        roomType,
        roomId,
        senderId: currentUserId,
        senderName: currentUser.fullName,
        body: body.trim(),
        isAnnouncement,
      });
    },
    [currentUser.fullName],
  );

  const emitTyping = useCallback(
    (roomId: string, isTyping: boolean) => {
      socketRef.current?.emit('chat:typing', {
        roomId,
        userName: currentUser.fullName,
        isTyping,
      });
    },
    [currentUser.fullName],
  );

  const logCallSession = useCallback(
    (scopeType: 'PERSONAL' | 'PROJECT_GROUP', scopeTitle: string, mediaMode: 'AUDIO' | 'VIDEO') => {
      setCalls((prev) => [
        {
          id: `call_${Date.now()}`,
          scopeType,
          scopeTitle,
          mediaMode,
          hostName: currentUser.fullName,
          startedAt: new Date().toISOString(),
          durationSeconds: 0,
          status: 'ACTIVE',
        },
        ...prev,
      ]);
    },
    [currentUser.fullName],
  );

  const toggleCommunityMembership = useCallback(
    (communityId: string) => {
      setCommunities((prev) =>
        prev.map((c) => {
          if (c.id !== communityId) return c;
          const isMember = c.memberIds.includes(currentUserId);
          return {
            ...c,
            memberIds: isMember ? c.memberIds.filter((id) => id !== currentUserId) : [...c.memberIds, currentUserId],
          };
        }),
      );
      pushToast('Community membership updated (separate from project access).', 'info');
    },
    [pushToast],
  );

  const postCommunityDiscussion = useCallback(
    (communityId: string, title: string, body: string) => {
      if (!title.trim() || !body.trim()) return;
      setCommunities((prev) =>
        prev.map((c) =>
          c.id === communityId
            ? {
                ...c,
                discussions: [
                  {
                    id: `disc_${Date.now()}`,
                    authorName: currentUser.fullName,
                    title: title.trim(),
                    body: body.trim(),
                    createdAt: new Date().toISOString(),
                  },
                  ...c.discussions,
                ],
              }
            : c,
        ),
      );
      pushToast('Discussion thread published.', 'success');
    },
    [currentUser.fullName, pushToast],
  );

  const updateOpportunityStatus = useCallback(
    (opportunityId: string, status: OpportunityApplicationStatus) => {
      setOpportunities((prev) =>
        prev.map((o) => (o.id === opportunityId ? { ...o, applicationStatus: status } : o)),
      );
      pushToast(`Opportunity tracker updated to ${status.replace('_', ' ')}.`, 'success');
    },
    [pushToast],
  );

  const submitVerification = useCallback(
    (type: VerificationType, evidenceSummary: string) => {
      if (evidenceSummary.trim().length < 8) {
        pushToast('Provide at least 8 characters describing your verification evidence.', 'error');
        return;
      }
      const id = `ver_${Date.now()}`;
      setVerifications((prev) => [
        {
          id,
          userId: currentUserId,
          userName: currentUser.fullName,
          type,
          evidenceSummary: evidenceSummary.trim(),
          status: 'PENDING',
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
      if (firebaseUser) {
        void persistVerificationToFirestore(firebaseUser.uid, id, type, evidenceSummary.trim()).catch((err) =>
          console.error(err),
        );
      }
      appendAudit('VERIFICATION_SUBMITTED', type);
      pushToast('Verification request submitted to private reviewer queue.', 'success');
    },
    [appendAudit, currentUser.fullName, firebaseUser, pushToast],
  );

  const reviewVerification = useCallback(
    (verificationId: string, approve: boolean, note?: string) => {
      setVerifications((prev) =>
        prev.map((v) =>
          v.id === verificationId
            ? { ...v, status: approve ? 'APPROVED' : 'REJECTED', reviewNote: note || (approve ? 'Verified by reviewer.' : 'Insufficient evidence.') }
            : v,
        ),
      );
      const target = verifications.find((v) => v.id === verificationId);
      if (approve && target) {
        setProfiles((prev) =>
          prev.map((p) =>
            p.id === target.userId && !p.verifiedBadges.includes(target.type)
              ? { ...p, verifiedBadges: [...p.verifiedBadges, target.type] }
              : p,
          ),
        );
      }
      appendAudit(approve ? 'VERIFICATION_APPROVED' : 'VERIFICATION_REJECTED', verificationId);
      pushToast(approve ? 'Verification approved and badge issued.' : 'Verification rejected.', 'success');
    },
    [appendAudit, pushToast, verifications],
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const completeAssessment = useCallback(
    (assessmentId: string, score: number) => {
      setAssessments((prev) =>
        prev.map((a) =>
          a.id === assessmentId
            ? { ...a, completedScore: score, badgeAwarded: score >= a.passingScore }
            : a,
        ),
      );
      const target = assessments.find((a) => a.id === assessmentId);
      if (target && score >= target.passingScore) {
        setProfiles((prev) =>
          prev.map((p) =>
            p.id === currentUserId
              ? {
                  ...p,
                  skills: p.skills.map((s) => (s.name === target.skillName ? { ...s, verified: true } : s)),
                }
              : p,
          ),
        );
        pushToast(`Assessment passed (${score}%). Specific badge issued for ${target.skillName}.`, 'success');
      } else {
        pushToast(`Assessment scored ${score}%. Review explanations and retake anytime.`, 'info');
      }
    },
    [assessments, pushToast],
  );

  const updateCodingContent = useCallback(
    (content: string) => {
      setCodingDoc((prev) => {
        const nextVersion = prev.version + 1;
        socketRef.current?.emit('code:update', {
          projectId: prev.projectId,
          content,
          version: nextVersion,
          updatedBy: currentUser.fullName,
        });
        return { ...prev, content, version: nextVersion };
      });
    },
    [currentUser.fullName],
  );

  const saveCodingSnapshot = useCallback(
    (note: string) => {
      setCodingDoc((prev) => ({
        ...prev,
        snapshots: [
          {
            version: prev.version,
            author: currentUser.fullName,
            timestamp: new Date().toISOString(),
            note: note.trim() || 'Manual checkpoint',
            content: prev.content,
          },
          ...prev.snapshots,
        ],
      }));
      pushToast('Collaborative document snapshot saved.', 'success');
    },
    [currentUser.fullName, pushToast],
  );

  const addCodeReviewComment = useCallback(
    (line: number, body: string) => {
      if (!body.trim()) return;
      setCodingDoc((prev) => ({
        ...prev,
        reviewComments: [
          ...prev.reviewComments,
          {
            id: `rc_${Date.now()}`,
            line,
            author: currentUser.fullName,
            body: body.trim(),
            createdAt: new Date().toISOString(),
          },
        ],
      }));
      pushToast(`Review comment added on line ${line}.`, 'success');
    },
    [currentUser.fullName, pushToast],
  );

  const exportPrivacyDataJson = useCallback(() => {
    const payload = {
      exportedAt: new Date().toISOString(),
      policy: 'COLLABRY User Data Export (DPDP / GDPR Portability)',
      profile: currentUser,
      myPosts: posts.filter((p) => p.authorId === currentUserId),
      myApplications: applications.filter((a) => a.applicantId === currentUserId),
      myContributions: contributions.filter((c) => c.userId === currentUserId),
      myVerifications: verifications.filter((v) => v.userId === currentUserId),
    };
    return JSON.stringify(payload, null, 2);
  }, [applications, contributions, currentUser, posts, verifications]);

  const value: CollabryContextValue = {
    theme,
    themePreference,
    setThemePreference,
    toggleTheme,
    appSettings,
    updateAppSettings,
    resetAppSettings,
    enteredWorkspace,
    showLoginPage,
    accessMode,
    loginPromptReason,
    openLoginPage,
    enterGuestPostsOnly,
    enterWorkspace,
    exitToLanding,
    signInWithEmail,
    completeVerifiedAuthSession,
    activeNav,
    setActiveNav,
    previousNav,
    goBack,
    createPostModalOpen,
    createPostDefaults,
    openCreatePostModal,
    closeCreatePostModal,
    activeProjectId,
    setActiveProjectId,
    firebaseUser,
    authReady,
    signInWithGoogle,
    signOutUser,
    currentUser,
    profiles,
    connections,
    follows,
    blocks,
    posts,
    projects,
    campaigns,
    applications,
    invitations,
    interviews,
    tasks,
    contributions,
    messages,
    calls,
    communities,
    organizations,
    opportunities,
    verifications,
    notifications,
    assessments,
    codingDoc,
    auditLogs,
    onlinePeers,
    realtimeConnected,
    typingPeer,
    toasts,
    dismissToast,
    pushToast,
    updateCurrentProfile,
    sendConnectionRequest,
    respondConnectionRequest,
    toggleFollowUser,
    blockUserAccount,
    unblockUserAccount,
    publishPost,
    toggleReaction,
    addCommentToPost,
    toggleBookmarkPost,
    createProject,
    applyToRecruitment,
    evaluateApplication,
    respondOfferAsApplicant,
    respondInvitation,
    scheduleInterview,
    createWorkspaceTask,
    moveWorkspaceTask,
    toggleSubtask,
    logManualContribution,
    openContributionDispute,
    sendChatMessage,
    emitTyping,
    logCallSession,
    toggleCommunityMembership,
    postCommunityDiscussion,
    updateOpportunityStatus,
    submitVerification,
    reviewVerification,
    markNotificationRead,
    markAllNotificationsRead,
    completeAssessment,
    updateCodingContent,
    saveCodingSnapshot,
    addCodeReviewComment,
    exportPrivacyDataJson,
  };

  return <CollabryContext.Provider value={value}>{children}</CollabryContext.Provider>;
}

export function useCollabry() {
  const ctx = useContext(CollabryContext);
  if (!ctx) throw new Error('useCollabry must be used within CollabryProvider');
  return ctx;
}
