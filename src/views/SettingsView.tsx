import React, { useRef, useState } from 'react';
import {
  Bell,
  Camera,
  Check,
  Download,
  Image as ImageIcon,
  Lock,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Shield,
  Sliders,
  Sun,
  User,
} from 'lucide-react';
import {
  useCollabry,
  type StartSection,
  type ThemePreference,
  type UiDensity,
} from '../context/CollabryContext';
import { readAndResizeImageFile } from '../lib/imageUpload';
import type {
  AvailabilityStatus,
  MessagingPrivacy,
  VisibilityLevel,
} from '../domain/collabryTypes';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Select,
  Textarea,
} from '../components/ui';

type SettingsTab = 'APPEARANCE' | 'ACCOUNT' | 'PRIVACY' | 'NOTIFICATIONS' | 'DATA';

function ToggleRow({
  id,
  title,
  description,
  checked,
  onChange,
}: {
  id: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3.5 first:pt-0 last:pb-0">
      <div className="space-y-0.5 min-w-0">
        <label htmlFor={id} className="text-[14px] font-medium text-[var(--foreground)] cursor-pointer">
          {title}
        </label>
        <p className="text-[12px] text-[var(--muted-foreground)] leading-relaxed">{description}</p>
      </div>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? 'bg-[var(--primary)] border-[var(--primary)]'
            : 'bg-[var(--muted)] border-[var(--border-strong)]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

export function SettingsView() {
  const {
    themePreference,
    setThemePreference,
    appSettings,
    updateAppSettings,
    resetAppSettings,
    currentUser,
    updateCurrentProfile,
    exportPrivacyDataJson,
    pushToast,
    setActiveNav,
  } = useCollabry();

  const [activeTab, setActiveTab] = useState<SettingsTab>('APPEARANCE');
  const avatarUploadRef = useRef<HTMLInputElement | null>(null);
  const bannerUploadRef = useRef<HTMLInputElement | null>(null);

  const handleQuickAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const resized = await readAndResizeImageFile(file, 400, 400, 0.88);
      updateCurrentProfile({ avatarUrl: resized });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to upload photo.', 'error');
    }
  };

  const handleQuickBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const resized = await readAndResizeImageFile(file, 1400, 420, 0.85);
      updateCurrentProfile({ bannerUrl: resized });
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Unable to upload banner.', 'error');
    }
  };

  // Account & Profile drafts
  const [fullName, setFullName] = useState(currentUser.fullName);
  const [username, setUsername] = useState(currentUser.username);
  const [headline, setHeadline] = useState(currentUser.headline);
  const [location, setLocation] = useState(currentUser.location);
  const [bio, setBio] = useState(currentUser.bio);
  const [availability, setAvailability] = useState<AvailabilityStatus>(currentUser.availability);

  // Privacy drafts
  const [profileVisibility, setProfileVisibility] = useState<VisibilityLevel>(
    currentUser.visibility,
  );
  const [portfolioVisibility, setPortfolioVisibility] = useState<VisibilityLevel>(
    currentUser.portfolioVisibility,
  );
  const [portfolioSlug, setPortfolioSlug] = useState(currentUser.portfolioSlug);
  const [messagingPrivacy, setMessagingPrivacy] = useState<MessagingPrivacy>(
    currentUser.messagingPrivacy,
  );

  React.useEffect(() => {
    setFullName(currentUser.fullName);
    setUsername(currentUser.username);
    setHeadline(currentUser.headline);
    setLocation(currentUser.location);
    setBio(currentUser.bio);
    setAvailability(currentUser.availability);
    setProfileVisibility(currentUser.visibility);
    setPortfolioVisibility(currentUser.portfolioVisibility);
    setPortfolioSlug(currentUser.portfolioSlug);
    setMessagingPrivacy(currentUser.messagingPrivacy);
  }, [
    currentUser.fullName,
    currentUser.username,
    currentUser.headline,
    currentUser.location,
    currentUser.bio,
    currentUser.availability,
    currentUser.visibility,
    currentUser.portfolioVisibility,
    currentUser.portfolioSlug,
    currentUser.messagingPrivacy,
  ]);

  const navTabs: Array<{
    id: SettingsTab;
    label: string;
    description: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }> = [
    {
      id: 'APPEARANCE',
      label: 'Appearance & layout',
      description: 'Theme, density, motion, and workspace start view',
      icon: Palette,
    },
    {
      id: 'ACCOUNT',
      label: 'Profile & account',
      description: 'Identity, headline, location, and availability',
      icon: User,
    },
    {
      id: 'PRIVACY',
      label: 'Privacy & messaging',
      description: 'Profile visibility, portfolio rules, and DM permissions',
      icon: Lock,
    },
    {
      id: 'NOTIFICATIONS',
      label: 'Notifications',
      description: 'Choose which activity updates and toasts you receive',
      icon: Bell,
    },
    {
      id: 'DATA',
      label: 'App data & reset',
      description: 'Export your local records or restore default preferences',
      icon: Sliders,
    },
  ];

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentProfile({
      fullName: fullName.trim() || currentUser.fullName,
      username: username.trim().replace(/^@+/, '') || currentUser.username,
      headline: headline.trim() || currentUser.headline,
      location: location.trim() || currentUser.location,
      bio: bio.trim() || currentUser.bio,
      availability,
    });
  };

  const handleSavePrivacy = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentProfile({
      visibility: profileVisibility,
      portfolioVisibility,
      portfolioSlug: portfolioSlug.trim() || currentUser.username,
      messagingPrivacy,
    });
  };

  const handleExportData = () => {
    const json = exportPrivacyDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `collabry-export-${currentUser.username}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Downloaded your Collabry profile & settings JSON export.', 'success');
  };

  const handleResetDefaults = () => {
    resetAppSettings();
    pushToast('App appearance and notification settings reset to defaults.', 'info');
  };

  const themeChoices: Array<{
    id: ThemePreference;
    label: string;
    caption: string;
    icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  }> = [
    { id: 'light', label: 'Light', caption: 'Clean soft-lavender daylight surface', icon: Sun },
    { id: 'dark', label: 'Dark', caption: 'Deep obsidian canvas with purple accents', icon: Moon },
    { id: 'system', label: 'System', caption: 'Follow your operating system theme', icon: Monitor },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="space-y-1">
          <h1 className="text-[24px] font-semibold tracking-tight text-[var(--foreground)]">
            Settings
          </h1>
          <p className="text-[13px] text-[var(--muted-foreground)]">
            Customize appearance, workspace behavior, privacy rules, and notification preferences.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={() => setActiveNav('career')}>
          View public profile
        </Button>
      </div>

      {/* Split Layout: Left Settings Menu + Right Active Panel */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Left Settings Navigation */}
        <nav
          aria-label="Settings sections"
          className="lg:col-span-4 min-w-0 rounded-[var(--radius-container)] border border-[var(--border)] bg-[var(--card)] p-2 space-y-1"
        >
          {navTabs.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-start gap-3 px-3 py-2.5 rounded-[10px] text-left transition-colors ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-foreground)]'
                    : 'text-[var(--foreground)] hover:bg-[var(--card-subtle)]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    active ? 'text-[var(--accent-foreground)]' : 'text-[var(--muted-foreground)]'
                  }`}
                  strokeWidth={1.75}
                />
                <div className="min-w-0">
                  <p className={`text-[13px] ${active ? 'font-semibold' : 'font-medium'}`}>
                    {item.label}
                  </p>
                  <p className="text-[12px] text-[var(--muted-foreground)] line-clamp-1 mt-0.5">
                    {item.description}
                  </p>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Right Panel */}
        <div className="lg:col-span-8 min-w-0 space-y-5">
          {/* APPEARANCE & LAYOUT */}
          {activeTab === 'APPEARANCE' && (
            <>
              <Card padding="lg" className="space-y-4">
                <CardHeader
                  title="Theme mode"
                  description="Switch between Light, Dark, or System appearance across every screen."
                />
                <div className="grid sm:grid-cols-3 gap-3">
                  {themeChoices.map((choice) => {
                    const Icon = choice.icon;
                    const active = themePreference === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => setThemePreference(choice.id)}
                        aria-pressed={active}
                        className={`relative rounded-[12px] border p-3.5 text-left transition-colors space-y-2 ${
                          active
                            ? 'border-[var(--primary)] bg-[var(--accent)]'
                            : 'border-[var(--border)] bg-[var(--card-subtle)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`w-8 h-8 rounded-[8px] flex items-center justify-center ${
                              active
                                ? 'bg-[var(--primary)] text-white'
                                : 'bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)]'
                            }`}
                          >
                            <Icon className="w-4 h-4" strokeWidth={1.75} />
                          </span>
                          {active && (
                            <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--primary)] text-white">
                              <Check className="w-3 h-3" strokeWidth={2.5} />
                            </span>
                          )}
                        </div>
                        <div>
                          <p className="text-[13px] font-semibold text-[var(--foreground)]">
                            {choice.label}
                          </p>
                          <p className="text-[11px] text-[var(--muted-foreground)] leading-snug mt-0.5">
                            {choice.caption}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </Card>

              <Card padding="lg" className="space-y-4">
                <CardHeader
                  title="Workspace customization"
                  description="Adjust interface spacing, navigation layout, and startup screen."
                />

                <div className="grid sm:grid-cols-2 gap-4">
                  <Field
                    label="Interface density"
                    htmlFor="settings-density"
                    hint="Compact mode tightens radii and sizing for dense information views."
                  >
                    <Select
                      id="settings-density"
                      value={appSettings.density}
                      onChange={(e) => {
                        updateAppSettings({ density: e.target.value as UiDensity });
                        pushToast(`Interface density set to ${e.target.value}.`, 'info');
                      }}
                    >
                      <option value="comfortable">Comfortable (default)</option>
                      <option value="compact">Compact</option>
                    </Select>
                  </Field>

                  <Field
                    label="Default start page"
                    htmlFor="settings-start-page"
                    hint="Choose which section opens first after signing in."
                  >
                    <Select
                      id="settings-start-page"
                      value={appSettings.defaultStartPage}
                      onChange={(e) => {
                        updateAppSettings({ defaultStartPage: e.target.value as StartSection });
                        pushToast('Default start page updated.', 'info');
                      }}
                    >
                      <option value="home">Home dashboard</option>
                      <option value="feed">Explore feed</option>
                      <option value="projects">Projects directory</option>
                      <option value="workspace">Active workspace</option>
                    </Select>
                  </Field>
                </div>

                <div className="divide-y divide-[var(--border)] pt-2 border-t border-[var(--border)]">
                  <ToggleRow
                    id="toggle-sidebar-compact"
                    title="Start with collapsed sidebar on desktop"
                    description="Keeps the left navigation bar in icon-only mode to maximize workspace width."
                    checked={appSettings.sidebarCompactDefault}
                    onChange={(next) => updateAppSettings({ sidebarCompactDefault: next })}
                  />
                  <ToggleRow
                    id="toggle-reduce-motion"
                    title="Reduce interface motion"
                    description="Disables smooth transitions and animations across menus, modals, and tabs."
                    checked={appSettings.reduceMotion}
                    onChange={(next) => updateAppSettings({ reduceMotion: next })}
                  />
                </div>
              </Card>
            </>
          )}

          {/* ACCOUNT & PROFILE */}
          {activeTab === 'ACCOUNT' && (
            <Card padding="lg">
              <form onSubmit={handleSaveAccount} className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
                  <div className="flex items-center gap-4 min-w-0">
                    <Avatar name={currentUser.fullName} src={currentUser.avatarUrl} size="lg" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
                          {currentUser.fullName}
                        </h2>
                        <Badge tone="primary">{currentUser.platformRole.replace(/_/g, ' ')}</Badge>
                      </div>
                      <p className="text-[12px] text-[var(--muted-foreground)] mt-0.5">
                        @{currentUser.username} · {currentUser.location}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap shrink-0">
                    <input
                      ref={avatarUploadRef}
                      type="file"
                      accept="image/*"
                      onChange={handleQuickAvatarUpload}
                      className="hidden"
                    />
                    <input
                      ref={bannerUploadRef}
                      type="file"
                      accept="image/*"
                      onChange={handleQuickBannerUpload}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => avatarUploadRef.current?.click()}
                    >
                      <Camera className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Change photo
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => bannerUploadRef.current?.click()}
                    >
                      <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Change banner
                    </Button>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Full name" htmlFor="set-fullname" required>
                    <Input
                      id="set-fullname"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </Field>
                  <Field label="Username handle" htmlFor="set-username" required>
                    <Input
                      id="set-username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                    />
                  </Field>
                  <Field label="Professional headline" htmlFor="set-headline">
                    <Input
                      id="set-headline"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                    />
                  </Field>
                  <Field label="Location" htmlFor="set-location">
                    <Input
                      id="set-location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                    />
                  </Field>
                </div>

                <Field label="Collaboration availability" htmlFor="set-availability">
                  <Select
                    id="set-availability"
                    value={availability}
                    onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                  >
                    <option value="OPEN_TO_COLLABORATION">Open to collaboration</option>
                    <option value="LOOKING_FOR_TEAMMATES">Looking for teammates</option>
                    <option value="OPEN_TO_INTERNSHIPS">Open to internships</option>
                    <option value="OPEN_TO_JOBS">Open to jobs</option>
                    <option value="OPEN_TO_MENTORSHIP">Open to mentorship</option>
                    <option value="NOT_AVAILABLE">Not currently available</option>
                  </Select>
                </Field>

                <Field label="Short bio" htmlFor="set-bio">
                  <Textarea
                    id="set-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </Field>

                <div className="flex justify-end">
                  <Button type="submit" variant="primary" size="md">
                    Save profile details
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {/* PRIVACY & MESSAGING */}
          {activeTab === 'PRIVACY' && (
            <Card padding="lg">
              <form onSubmit={handleSavePrivacy} className="space-y-5">
                <CardHeader
                  title="Privacy, portfolio & messaging rules"
                  description="Control who can view your profile, discover your portfolio, and send you direct messages."
                />

                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="Profile visibility" htmlFor="priv-profile-vis">
                    <Select
                      id="priv-profile-vis"
                      value={profileVisibility}
                      onChange={(e) => setProfileVisibility(e.target.value as VisibilityLevel)}
                    >
                      <option value="PUBLIC">Public</option>
                      <option value="REGISTERED_USERS">Registered Collabry users</option>
                      <option value="PRIVATE">Private</option>
                    </Select>
                  </Field>

                  <Field label="Direct messaging privacy" htmlFor="priv-dm">
                    <Select
                      id="priv-dm"
                      value={messagingPrivacy}
                      onChange={(e) => setMessagingPrivacy(e.target.value as MessagingPrivacy)}
                    >
                      <option value="EVERYONE">Everyone on Collabry</option>
                      <option value="CONNECTIONS_ONLY">Accepted connections only</option>
                      <option value="MESSAGE_REQUESTS">Message requests (review first)</option>
                      <option value="NOBODY">Nobody</option>
                    </Select>
                  </Field>

                  <Field
                    label="Portfolio visibility"
                    htmlFor="priv-port-vis"
                    hint="Public portfolios automatically exclude private projects (Rule #9)."
                  >
                    <Select
                      id="priv-port-vis"
                      value={portfolioVisibility}
                      onChange={(e) => setPortfolioVisibility(e.target.value as VisibilityLevel)}
                    >
                      <option value="PUBLIC">Public (filters private projects)</option>
                      <option value="REGISTERED_USERS">Registered Collabry users</option>
                      <option value="PRIVATE">Private preview only</option>
                    </Select>
                  </Field>

                  <Field label="Public portfolio URL slug" htmlFor="priv-port-slug">
                    <Input
                      id="priv-port-slug"
                      value={portfolioSlug}
                      onChange={(e) => setPortfolioSlug(e.target.value)}
                    />
                  </Field>
                </div>

                <div className="pt-2 border-t border-[var(--border)]">
                  <ToggleRow
                    id="toggle-online-status"
                    title="Show active presence indicator"
                    description="Let collaborators in shared workspaces and direct messages see when you are online."
                    checked={appSettings.showOnlineStatus}
                    onChange={(next) => updateAppSettings({ showOnlineStatus: next })}
                  />
                </div>

                <div className="flex items-center justify-between gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveNav('governance')}
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--primary-text)] hover:underline"
                  >
                    <Shield className="w-3.5 h-3.5" strokeWidth={1.75} />
                    Manage verification &amp; safety audit log →
                  </button>
                  <Button type="submit" variant="primary" size="md">
                    Save privacy settings
                  </Button>
                </div>
              </form>
            </Card>
          )}

          {/* NOTIFICATIONS */}
          {activeTab === 'NOTIFICATIONS' && (
            <Card padding="lg" className="space-y-4">
              <CardHeader
                title="Notification preferences"
                description="Choose which collaboration events notify you inside Collabry."
              />
              <div className="divide-y divide-[var(--border)]">
                <ToggleRow
                  id="notif-messages"
                  title="Direct messages & project channels"
                  description="Alert me when collaborators send direct messages or channel announcements."
                  checked={appSettings.notifyMessages}
                  onChange={(next) => updateAppSettings({ notifyMessages: next })}
                />
                <ToggleRow
                  id="notif-invites"
                  title="Project invitations & recruitment offers"
                  description="Notify me about direct project invites, interview schedules, and 72-hour offer windows."
                  checked={appSettings.notifyProjectInvites}
                  onChange={(next) => updateAppSettings({ notifyProjectInvites: next })}
                />
                <ToggleRow
                  id="notif-tasks"
                  title="Workspace task updates"
                  description="Notify me when dependencies unblock or tasks assigned to me move columns."
                  checked={appSettings.notifyTaskUpdates}
                  onChange={(next) => updateAppSettings({ notifyTaskUpdates: next })}
                />
                <ToggleRow
                  id="notif-feed"
                  title="Feed replies & collaboration calls"
                  description="Notify me about comments, reactions, and new posts on bookmarked discussions."
                  checked={appSettings.notifyFeedActivity}
                  onChange={(next) => updateAppSettings({ notifyFeedActivity: next })}
                />
                <ToggleRow
                  id="notif-toasts"
                  title="In-app confirmation popups (toasts)"
                  description="Show brief confirmation banners in the bottom-right corner when actions complete."
                  checked={appSettings.showToasts}
                  onChange={(next) => updateAppSettings({ showToasts: next })}
                />
              </div>
            </Card>
          )}

          {/* DATA & RESET */}
          {activeTab === 'DATA' && (
            <div className="space-y-4">
              <Card padding="lg" className="space-y-4">
                <CardHeader
                  title="Export your Collabry data"
                  description="Download a machine-readable JSON copy of your profile, posts, applications, contributions, and verification records."
                />
                <div>
                  <Button variant="secondary" size="md" onClick={handleExportData}>
                    <Download className="w-4 h-4" strokeWidth={1.75} />
                    Download JSON export
                  </Button>
                </div>
              </Card>

              <Card padding="lg" className="space-y-4">
                <CardHeader
                  title="Reset app preferences"
                  description="Restore theme mode, density, reduced motion, sidebar behavior, and notification toggles to their default values."
                />
                <div>
                  <Button variant="secondary" size="md" onClick={handleResetDefaults}>
                    <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
                    Reset to defaults
                  </Button>
                </div>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
