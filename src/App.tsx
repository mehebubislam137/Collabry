import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  Compass,
  FolderKanban,
  Home,
  LayoutGrid,
  Lock,
  LogIn,
  LogOut,
  MessageSquare,
  Monitor,
  Moon,
  MoreHorizontal,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  User,
  Users,
} from 'lucide-react';
import { CollabryProvider, useCollabry, type NavSection } from './context/CollabryContext';
import {
  Avatar,
  Badge,
  BottomSheet,
  BrandMark,
  Breadcrumb,
  Button,
  ConfirmDialog,
  Dropdown,
  Modal,
  StateBanner,
  ToastStack,
} from './components/ui';
import { CreatePostModal } from './components/CreatePostModal';
import { LoginView } from './views/LoginView';
import { HomeView } from './views/HomeView';
import { FeedView } from './views/FeedView';
import { NetworkView } from './views/NetworkView';
import { ProjectsRecruitmentView } from './views/ProjectsRecruitmentView';
import { WorkspaceView } from './views/WorkspaceView';
import { CommunicationView } from './views/CommunicationView';
import { EcosystemView } from './views/EcosystemView';
import { CareerView } from './views/CareerView';
import { GovernanceView } from './views/GovernanceView';
import { SettingsView } from './views/SettingsView';

interface NavEntry {
  id: NavSection;
  label: string;
  group: 'Workspace' | 'Community' | 'Account';
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}

const NAV_ITEMS: NavEntry[] = [
  { id: 'home', label: 'Home', group: 'Workspace', icon: Home },
  { id: 'feed', label: 'Feed', group: 'Workspace', icon: Newspaper },
  { id: 'projects', label: 'Projects', group: 'Workspace', icon: FolderKanban },
  { id: 'workspace', label: 'Workspace', group: 'Workspace', icon: LayoutGrid },
  { id: 'ecosystem', label: 'Communities', group: 'Community', icon: Compass },
  { id: 'network', label: 'People', group: 'Community', icon: Users },
  { id: 'messages', label: 'Messages', group: 'Community', icon: MessageSquare },
  { id: 'governance', label: 'Notifications', group: 'Account', icon: Bell },
  { id: 'career', label: 'Profile', group: 'Account', icon: User },
  { id: 'settings', label: 'Settings', group: 'Account', icon: Settings },
];

function CommandPalette({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: (nav: NavSection) => void;
}) {
  const { projects, profiles, posts, setActiveProjectId, openCreatePostModal, accessMode } =
    useCollabry();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const q = query.trim().toLowerCase();

  const matchingNav = useMemo(
    () =>
      NAV_ITEMS.filter(
        (n) =>
          (accessMode === 'authenticated' || n.id === 'feed') &&
          (!q || n.label.toLowerCase().includes(q)),
      ),
    [q, accessMode],
  );

  const matchingProjects = useMemo(
    () =>
      accessMode === 'authenticated'
        ? projects
            .filter(
              (p) =>
                !q ||
                p.title.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q) ||
                p.technologies.some((t) => t.toLowerCase().includes(q)),
            )
            .slice(0, 4)
        : [],
    [projects, q, accessMode],
  );

  const matchingPeople = useMemo(
    () =>
      accessMode === 'authenticated'
        ? profiles
            .filter(
              (u) =>
                !q ||
                u.fullName.toLowerCase().includes(q) ||
                u.headline.toLowerCase().includes(q),
            )
            .slice(0, 4)
        : [],
    [profiles, q, accessMode],
  );

  const matchingPosts = useMemo(
    () => posts.filter((p) => !q || p.content.toLowerCase().includes(q)).slice(0, 3),
    [posts, q],
  );

  return (
    <Modal open={open} onClose={onClose} title="Search and jump" maxWidth="max-w-xl">
      <div className="space-y-4">
        <div className="relative">
          <Search
            className="w-4 h-4 text-[var(--muted-foreground)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search people, projects, or skills..."
            aria-label="Global search"
            className="w-full min-h-[40px] pl-9 pr-3 py-2 rounded-[var(--radius-control)] border border-[var(--input)] bg-[var(--card)] text-[14px] text-[var(--foreground)] placeholder:text-[var(--muted-foreground)] focus:outline-none focus:border-[var(--ring)]"
          />
        </div>

        <div className="space-y-4 max-h-[55vh] overflow-y-auto">
          {accessMode === 'authenticated' && (
            <div>
              <p className="text-[12px] font-medium text-[var(--muted-foreground)] px-2 mb-1">
                Quick action
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  openCreatePostModal();
                }}
                className="w-full flex items-center justify-between px-2.5 py-2 rounded-[var(--radius-control)] text-[13px] font-medium text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
              >
                <span className="inline-flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[var(--primary-text)]" strokeWidth={1.75} />
                  Create a new feed post or project collaboration call
                </span>
                <kbd className="font-mono text-[12px] text-[var(--muted-foreground)]">Enter</kbd>
              </button>
            </div>
          )}

          {matchingNav.length > 0 && (
            <div>
              <p className="text-[12px] font-medium text-[var(--muted-foreground)] px-2 mb-1">
                Navigation
              </p>
              <div className="space-y-0.5">
                {matchingNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        onNavigate(item.id);
                        onClose();
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-control)] text-[13px] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors text-left"
                    >
                      <Icon className="w-4 h-4 text-[var(--muted-foreground)]" strokeWidth={1.75} />
                      <span className="font-medium">{item.label}</span>
                      <span className="ml-auto text-[12px] text-[var(--muted-foreground)]">
                        {item.group}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {matchingProjects.length > 0 && (
            <div>
              <p className="text-[12px] font-medium text-[var(--muted-foreground)] px-2 mb-1">
                Projects
              </p>
              <div className="space-y-0.5">
                {matchingProjects.map((project) => (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => {
                      setActiveProjectId(project.id);
                      onNavigate('workspace');
                      onClose();
                    }}
                    className="w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-[var(--radius-control)] text-[13px] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors text-left"
                  >
                    <span className="truncate font-medium">{project.title}</span>
                    <span className="text-[12px] text-[var(--muted-foreground)] shrink-0">
                      {project.category}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingPeople.length > 0 && (
            <div>
              <p className="text-[12px] font-medium text-[var(--muted-foreground)] px-2 mb-1">
                People
              </p>
              <div className="space-y-0.5">
                {matchingPeople.map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => {
                      onNavigate('network');
                      onClose();
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[var(--radius-control)] text-[13px] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors text-left"
                  >
                    <Avatar name={person.fullName} src={person.avatarUrl} size="xs" />
                    <div className="min-w-0">
                      <p className="font-medium truncate">{person.fullName}</p>
                      <p className="text-[12px] text-[var(--muted-foreground)] truncate">
                        {person.headline}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingPosts.length > 0 && (
            <div>
              <p className="text-[12px] font-medium text-[var(--muted-foreground)] px-2 mb-1">
                Feed posts
              </p>
              <div className="space-y-0.5">
                {matchingPosts.map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => {
                      onNavigate('feed');
                      onClose();
                    }}
                    className="w-full px-2.5 py-2 rounded-[var(--radius-control)] text-[13px] text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors text-left truncate"
                  >
                    {post.content}
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchingNav.length === 0 &&
            matchingProjects.length === 0 &&
            matchingPeople.length === 0 &&
            matchingPosts.length === 0 && (
              <p className="text-[13px] text-[var(--muted-foreground)] text-center py-6">
                No matches for &ldquo;{query}&rdquo;.
              </p>
            )}
        </div>
      </div>
    </Modal>
  );
}

function CollabryShell() {
  const {
    theme,
    themePreference,
    setThemePreference,
    appSettings,
    showLoginPage,
    accessMode,
    openLoginPage,
    activeNav,
    setActiveNav,
    previousNav,
    goBack,
    currentUser,
    notifications,
    messages,
    toasts,
    dismissToast,
    signOutUser,
    openCreatePostModal,
    firebaseUser,
  } = useCollabry();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(appSettings.sidebarCompactDefault);

  useEffect(() => {
    setSidebarCollapsed(appSettings.sidebarCompactDefault);
  }, [appSettings.sidebarCompactDefault]);
  const [commandOpen, setCommandOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [signOutDialogOpen, setSignOutDialogOpen] = useState(false);
  const [sampleNoticeDismissed, setSampleNoticeDismissed] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  const isGuest = accessMode === 'guest';
  const unreadCount = notifications.filter((n) => !n.read).length;
  const messageCount = messages.length;

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (showLoginPage) {
    return (
      <>
        <LoginView />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const handleNav = (id: NavSection) => {
    if (isGuest && id !== 'feed') {
      openLoginPage('Sign in to access projects, workspaces, messaging, and your profile.', id);
      return;
    }
    setActiveNav(id);
    setMobileMoreOpen(false);
  };

  const activeNavEntry = NAV_ITEMS.find((n) => n.id === activeNav) || NAV_ITEMS[0];

  const profileMenuEntries = [
    ...(isGuest
      ? [
          {
            id: 'signin',
            label: 'Sign in to Collabry',
            icon: <LogIn className="w-4 h-4" strokeWidth={1.75} />,
            onSelect: () => openLoginPage('Sign in to unlock full collaboration features.'),
          },
        ]
      : [
          {
            id: 'profile',
            label: 'Profile & portfolio',
            icon: <User className="w-4 h-4" strokeWidth={1.75} />,
            onSelect: () => handleNav('career'),
          },
          {
            id: 'governance',
            label: 'Notifications & safety',
            icon: <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />,
            onSelect: () => handleNav('governance'),
          },
          {
            id: 'settings',
            label: 'Settings',
            icon: <Settings className="w-4 h-4" strokeWidth={1.75} />,
            onSelect: () => handleNav('settings'),
          },
        ]),
    {
      id: 'theme-light',
      label: 'Theme: Light',
      icon:
        themePreference === 'light' ? (
          <Check className="w-4 h-4" strokeWidth={1.75} />
        ) : (
          <Sun className="w-4 h-4" strokeWidth={1.75} />
        ),
      active: themePreference === 'light',
      dividerBefore: true,
      onSelect: () => setThemePreference('light'),
    },
    {
      id: 'theme-dark',
      label: 'Theme: Dark',
      icon:
        themePreference === 'dark' ? (
          <Check className="w-4 h-4" strokeWidth={1.75} />
        ) : (
          <Moon className="w-4 h-4" strokeWidth={1.75} />
        ),
      active: themePreference === 'dark',
      onSelect: () => setThemePreference('dark'),
    },
    {
      id: 'theme-system',
      label: 'Theme: System',
      icon:
        themePreference === 'system' ? (
          <Check className="w-4 h-4" strokeWidth={1.75} />
        ) : (
          <Monitor className="w-4 h-4" strokeWidth={1.75} />
        ),
      active: themePreference === 'system',
      onSelect: () => setThemePreference('system'),
    },
    ...(!isGuest
      ? [
          {
            id: 'signout',
            label: 'Sign out',
            icon: <LogOut className="w-4 h-4" strokeWidth={1.75} />,
            danger: true,
            dividerBefore: true,
            onSelect: () => setSignOutDialogOpen(true),
          },
        ]
      : []),
  ];

  const mobileTabs: Array<{
    id: NavSection | 'more';
    label: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'feed', label: 'Feed', icon: Newspaper },
    { id: 'projects', label: 'Projects', icon: FolderKanban },
    { id: 'messages', label: 'Messages', icon: MessageSquare },
    { id: 'more', label: 'More', icon: MoreHorizontal },
  ];

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex">
      {/* Desktop (>=1024px) & Tablet (640-1023px) Left Navigation — Signature --sidebar tone */}
      <aside
        aria-label="Primary navigation"
        className={`hidden sm:flex flex-col shrink-0 border-r border-[var(--border)] bg-[var(--sidebar)] sticky top-0 h-screen z-20 transition-[width] duration-[160ms] no-print ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[72px] lg:w-[244px]'
        }`}
      >
        {/* Brand row */}
        <div className="h-16 px-4 flex items-center justify-between">
          <button
            type="button"
            onClick={() => handleNav(isGuest ? 'feed' : 'home')}
            className="flex items-center gap-2.5 min-w-0 rounded-[var(--radius-control)]"
          >
            <BrandMark size={28} />
            {!sidebarCollapsed && (
              <span className="hidden lg:inline font-semibold text-[16px] tracking-tight text-[var(--foreground)] truncate">
                COLLABRY
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-[var(--radius-control)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--card)]/60"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.75} />
            ) : (
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.75} />
            )}
          </button>
        </div>

        {/* Navigation Links matching Purple Design System Board */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          {NAV_ITEMS.map((entry) => {
            const Icon = entry.icon;
            const active = activeNav === entry.id;
            const locked = isGuest && entry.id !== 'feed';
            const badgeCount =
              !isGuest && entry.id === 'governance' && unreadCount > 0
                ? unreadCount
                : !isGuest && entry.id === 'messages' && messageCount > 0
                  ? messageCount
                  : 0;

            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => handleNav(entry.id)}
                title={entry.label}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 px-3 min-h-[40px] rounded-[var(--radius-control)] text-[14px] transition-colors duration-[120ms] ${
                  sidebarCollapsed ? 'justify-center' : 'justify-center lg:justify-start'
                } ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-foreground)] font-semibold'
                    : locked
                      ? 'text-[var(--muted-foreground)]/55 hover:bg-[var(--card)]/50'
                      : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--card)]/60'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" strokeWidth={1.75} />
                {!sidebarCollapsed && (
                  <span className="hidden lg:inline truncate flex-1 text-left">{entry.label}</span>
                )}
                {!sidebarCollapsed && locked && (
                  <Lock className="hidden lg:inline w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
                )}
                {!sidebarCollapsed && badgeCount > 0 && (
                  <span className="hidden lg:inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] text-[11px] font-semibold tabular-nums">
                    {badgeCount > 9 ? '9+' : badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Primary CTA ("Create Post") + Profile Card — matches Board */}
        <div className="p-3 space-y-3 border-t border-[var(--border)]">
          {!isGuest ? (
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={() => openCreatePostModal()}
              className={sidebarCollapsed ? 'px-0' : ''}
            >
              <PenLine className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              {!sidebarCollapsed && <span className="hidden lg:inline">Create Post</span>}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={() => openLoginPage('Sign in to access full collaboration tools.')}
              className={sidebarCollapsed ? 'px-0' : ''}
            >
              <LogIn className="w-4 h-4 shrink-0" strokeWidth={1.75} />
              {!sidebarCollapsed && <span className="hidden lg:inline">Sign in</span>}
            </Button>
          )}

          {!isGuest && (
            <button
              type="button"
              onClick={() => handleNav('career')}
              className={`w-full flex items-center gap-2.5 p-1.5 rounded-[var(--radius-control)] hover:bg-[var(--card)]/70 transition-colors ${
                sidebarCollapsed ? 'justify-center' : 'justify-center lg:justify-start'
              }`}
            >
              <Avatar name={currentUser.fullName} src={currentUser.avatarUrl} size="sm" />
              {!sidebarCollapsed && (
                <div className="hidden lg:block min-w-0 text-left">
                  <p className="text-[13px] font-semibold text-[var(--foreground)] truncate">
                    {currentUser.fullName}
                  </p>
                  <p className="text-[12px] text-[var(--muted-foreground)] truncate">
                    @{currentUser.username}
                  </p>
                </div>
              )}
            </button>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Application Header */}
        <header className="sticky top-0 z-30 h-16 bg-[var(--background)] border-b border-[var(--border)] px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => handleNav(isGuest ? 'feed' : 'home')}
              className="sm:hidden inline-flex items-center gap-2 shrink-0"
              aria-label="Collabry Home"
            >
              <BrandMark size={26} />
              <span className="font-semibold text-[15px] tracking-tight text-[var(--foreground)]">
                COLLABRY
              </span>
            </button>

            {previousNav && (
              <Button
                variant="ghost"
                size="icon"
                onClick={goBack}
                aria-label="Go back"
                title="Back"
                className="shrink-0"
              >
                <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
              </Button>
            )}

            <div className="hidden lg:flex items-center min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setCommandOpen(true)}
                className="w-[360px] h-10 px-3.5 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--card)] text-[13px] text-[var(--muted-foreground)] hover:border-[var(--border-strong)] transition-colors flex items-center justify-between gap-2"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Search className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                  <span>Search people, projects, or skills...</span>
                </span>
                <kbd className="font-mono text-[11px] text-[var(--muted-foreground)] bg-[var(--muted)] border border-[var(--border)] px-1.5 py-0.5 rounded-[4px]">
                  ⌘K
                </kbd>
              </button>
            </div>

            <div className="hidden sm:flex lg:hidden items-center min-w-0">
              <Breadcrumb items={[{ label: activeNavEntry.label }]} />
            </div>
          </div>

          {/* Right Header Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCommandOpen(true)}
              aria-label="Search"
              className="lg:hidden"
            >
              <Search className="w-4 h-4" strokeWidth={1.75} />
            </Button>

            {isGuest && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => openLoginPage('Sign in to publish posts and join projects.')}
              >
                <LogIn className="w-4 h-4" strokeWidth={1.75} />
                <span>Sign in</span>
              </Button>
            )}

            <button
              type="button"
              onClick={() => setThemePreference(theme === 'dark' ? 'light' : 'dark')}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-control)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-[18px] h-[18px]" strokeWidth={1.75} />
              ) : (
                <Moon className="w-[18px] h-[18px]" strokeWidth={1.75} />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav('governance')}
              aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
              className="relative h-9 w-9 inline-flex items-center justify-center rounded-[var(--radius-control)] text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--muted)] transition-colors"
            >
              <Bell className="w-[18px] h-[18px]" strokeWidth={1.75} />
              {!isGuest && unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[var(--destructive)]" />
              )}
            </button>

            <Dropdown
              entries={profileMenuEntries}
              trigger={() => (
                <button
                  type="button"
                  aria-label="Account and theme menu"
                  className="inline-flex items-center gap-2 p-1 rounded-full hover:bg-[var(--muted)] transition-colors"
                >
                  <Avatar
                    name={isGuest ? 'Guest' : currentUser.fullName}
                    src={isGuest ? undefined : currentUser.avatarUrl}
                    size="sm"
                  />
                </button>
              )}
            />
          </div>
        </header>

        {/* System Status & Honest Sample-Data Notices */}
        <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-4 space-y-2.5 no-print empty:hidden">
          {!isOnline && (
            <StateBanner
              tone="offline"
              title="You are currently offline"
              description="Local workspace views remain readable. Changes will not sync until your connection is restored."
            />
          )}

          {!sampleNoticeDismissed && !firebaseUser && (
            <StateBanner
              tone="info"
              title="Sample workspace records loaded"
              description="Pre-populated projects, profiles, and feed posts are shown locally so you can explore every workflow. Sign in with Google to sync your own data to Firestore."
              onDismiss={() => setSampleNoticeDismissed(true)}
            />
          )}
        </div>

        {/* Main View Area */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 sm:pb-10">
          {isGuest ? (
            <FeedView />
          ) : (
            <>
              {activeNav === 'home' && <HomeView />}
              {activeNav === 'feed' && <FeedView />}
              {activeNav === 'network' && <NetworkView />}
              {activeNav === 'projects' && <ProjectsRecruitmentView />}
              {activeNav === 'workspace' && <WorkspaceView />}
              {activeNav === 'messages' && <CommunicationView />}
              {activeNav === 'ecosystem' && <EcosystemView />}
              {activeNav === 'career' && <CareerView />}
              {activeNav === 'governance' && <GovernanceView />}
              {activeNav === 'settings' && <SettingsView />}
            </>
          )}
        </main>
      </div>

      {/* Mobile (<640px) Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[var(--sidebar)] border-t border-[var(--border)] px-1 py-1 grid grid-cols-5 no-print"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const isMore = tab.id === 'more';
          const active = isMore
            ? ['workspace', 'ecosystem', 'network', 'career', 'governance', 'settings'].includes(activeNav)
            : activeNav === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => (isMore ? setMobileMoreOpen(true) : handleNav(tab.id as NavSection))}
              aria-current={active && !isMore ? 'page' : undefined}
              className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-[var(--radius-control)] transition-colors ${
                active
                  ? 'text-[var(--primary)] font-semibold'
                  : 'text-[var(--muted-foreground)]'
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={1.75} />
              <span className="text-[11px] leading-none">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Mobile More Bottom Sheet */}
      <BottomSheet open={mobileMoreOpen} onClose={() => setMobileMoreOpen(false)} title="All sections">
        <div className="space-y-1.5">
          {!isGuest && (
            <div className="pb-2 mb-2 border-b border-[var(--border)]">
              <Button
                variant="primary"
                size="md"
                fullWidth
                onClick={() => {
                  setMobileMoreOpen(false);
                  openCreatePostModal();
                }}
              >
                <PenLine className="w-4 h-4" strokeWidth={1.75} />
                Create Post
              </Button>
            </div>
          )}
          {NAV_ITEMS.filter((item) =>
            ['workspace', 'ecosystem', 'network', 'career', 'governance', 'settings'].includes(item.id),
          ).map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNav(item.id)}
                className={`w-full min-h-[44px] flex items-center justify-between gap-3 px-3 rounded-[var(--radius-control)] text-[14px] ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-foreground)] font-semibold'
                    : 'text-[var(--foreground)] hover:bg-[var(--muted)]'
                }`}
              >
                <span className="inline-flex items-center gap-3">
                  <Icon className="w-4 h-4" strokeWidth={1.75} />
                  {item.label}
                </span>
                {item.id === 'governance' && unreadCount > 0 && (
                  <Badge tone="primary">{unreadCount}</Badge>
                )}
              </button>
            );
          })}
        </div>
      </BottomSheet>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={handleNav}
      />

      <CreatePostModal />

      <ConfirmDialog
        open={signOutDialogOpen}
        onClose={() => setSignOutDialogOpen(false)}
        onConfirm={async () => {
          setSignOutDialogOpen(false);
          await signOutUser();
        }}
        title="Sign out of Collabry?"
        description="You will be returned to the sign-in screen. You can continue reading public posts as a guest or sign back in at any time."
        confirmLabel="Sign out"
        destructive
      />

      {appSettings.showToasts && <ToastStack toasts={toasts} onDismiss={dismissToast} />}
    </div>
  );
}

export function App() {
  return (
    <CollabryProvider>
      <CollabryShell />
    </CollabryProvider>
  );
}

export default App;
