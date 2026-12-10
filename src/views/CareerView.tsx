import React, { useRef, useState } from 'react';
import {
  Award,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  Edit3,
  FileDown,
  GitBranch,
  Image as ImageIcon,
  Lock,
  MapPin,
  Shield,
  ShieldCheck,
  Star,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import { useCollabry } from '../context/CollabryContext';
import { isVisibleInPublicPortfolio } from '../domain/collabryRules';
import type { VisibilityLevel } from '../domain/collabryTypes';
import {
  BANNER_PRESETS,
  isPresetBanner,
  readAndResizeImageFile,
  resolveBannerPreset,
} from '../lib/imageUpload';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Modal,
  Select,
  StateBanner,
  Tabs,
} from '../components/ui';

type ProfileTab = 'ABOUT' | 'PROJECTS' | 'ASSESSMENTS' | 'GITHUB';

export function CareerView() {
  const {
    currentUser,
    connections,
    follows,
    projects,
    contributions,
    assessments,
    updateCurrentProfile,
    completeAssessment,
  } = useCollabry();

  const [tab, setTab] = useState<ProfileTab>('ABOUT');
  const [editingProfile, setEditingProfile] = useState(false);

  // LinkedIn-style Profile Photo & Cover Banner modals
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [bannerModalOpen, setBannerModalOpen] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>(currentUser.avatarUrl);
  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [bannerPreview, setBannerPreview] = useState<string | undefined>(currentUser.bannerUrl);
  const [bannerUrlInput, setBannerUrlInput] = useState('');
  const [mediaError, setMediaError] = useState<string | null>(null);
  const avatarFileInputRef = useRef<HTMLInputElement | null>(null);
  const bannerFileInputRef = useRef<HTMLInputElement | null>(null);

  // Editable profile & portfolio fields
  const [headlineDraft, setHeadlineDraft] = useState(currentUser.headline);
  const [bioDraft, setBioDraft] = useState(currentUser.bio);
  const [locationDraft, setLocationDraft] = useState(currentUser.location);
  const [slugDraft, setSlugDraft] = useState(currentUser.portfolioSlug);
  const [portVis, setPortVis] = useState<VisibilityLevel>(currentUser.portfolioVisibility);

  React.useEffect(() => {
    setHeadlineDraft(currentUser.headline);
    setBioDraft(currentUser.bio);
    setLocationDraft(currentUser.location);
    setSlugDraft(currentUser.portfolioSlug);
    setPortVis(currentUser.portfolioVisibility);
  }, [
    currentUser.headline,
    currentUser.bio,
    currentUser.location,
    currentUser.portfolioSlug,
    currentUser.portfolioVisibility,
  ]);

  // Active assessment runner
  const [activeAssessmentId, setActiveAssessmentId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submittedResult, setSubmittedResult] = useState<{ score: number; passed: boolean } | null>(
    null,
  );

  const openAvatarModal = () => {
    setAvatarPreview(currentUser.avatarUrl);
    setAvatarUrlInput(
      currentUser.avatarUrl && !currentUser.avatarUrl.startsWith('data:')
        ? currentUser.avatarUrl
        : '',
    );
    setMediaError(null);
    setAvatarModalOpen(true);
  };

  const openBannerModal = () => {
    setBannerPreview(currentUser.bannerUrl);
    setBannerUrlInput(
      currentUser.bannerUrl &&
        !currentUser.bannerUrl.startsWith('data:') &&
        !isPresetBanner(currentUser.bannerUrl)
        ? currentUser.bannerUrl
        : '',
    );
    setMediaError(null);
    setBannerModalOpen(true);
  };

  const handleAvatarFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setMediaError(null);
      const resized = await readAndResizeImageFile(file, 400, 400, 0.88);
      setAvatarPreview(resized);
      setAvatarUrlInput('');
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleBannerFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setMediaError(null);
      const resized = await readAndResizeImageFile(file, 1400, 420, 0.85);
      setBannerPreview(resized);
      setBannerUrlInput('');
    } catch (err) {
      setMediaError(err instanceof Error ? err.message : 'Unable to process banner image.');
    }
  };

  const handleSaveAvatar = () => {
    const urlTrimmed = avatarUrlInput.trim();
    if (urlTrimmed) {
      if (!/^https?:\/\/|^data:image\//i.test(urlTrimmed)) {
        setMediaError('Enter a valid https:// image URL or upload an image file.');
        return;
      }
      updateCurrentProfile({ avatarUrl: urlTrimmed });
    } else {
      updateCurrentProfile({ avatarUrl: avatarPreview || undefined });
    }
    setAvatarModalOpen(false);
  };

  const handleSaveBanner = () => {
    const urlTrimmed = bannerUrlInput.trim();
    if (urlTrimmed) {
      if (!/^https?:\/\/|^data:image\//i.test(urlTrimmed)) {
        setMediaError('Enter a valid https:// image URL or upload a banner image.');
        return;
      }
      updateCurrentProfile({ bannerUrl: urlTrimmed });
    } else {
      updateCurrentProfile({ bannerUrl: bannerPreview || undefined });
    }
    setBannerModalOpen(false);
  };

  const activeBannerPreset = resolveBannerPreset(currentUser.bannerUrl);
  const activeBannerImage =
    currentUser.bannerUrl && !isPresetBanner(currentUser.bannerUrl)
      ? currentUser.bannerUrl
      : null;

  const modalBannerPreset = resolveBannerPreset(bannerPreview);
  const modalBannerImage =
    bannerPreview && !isPresetBanner(bannerPreview) ? bannerPreview : null;

  const myProjects = projects.filter((p) =>
    p.members.some((m) => m.userId === currentUser.id && m.status === 'ACTIVE'),
  );
  // Rule #9: Public portfolio automatically filters out PRIVATE source projects
  const portfolioProjects =
    portVis === 'PUBLIC' ? myProjects.filter(isVisibleInPublicPortfolio) : myProjects;
  const hiddenPrivateCount = myProjects.length - portfolioProjects.length;
  const myContributions = contributions.filter((c) => c.userId === currentUser.id);

  // Real live network stats from CollabryContext
  const acceptedConnectionsCount = connections.filter(
    (c) =>
      c.status === 'ACCEPTED' &&
      (c.requesterId === currentUser.id || c.addresseeId === currentUser.id),
  ).length;
  const followersCount = follows.filter((f) => f.followeeId === currentUser.id).length;
  const followingCount = follows.filter((f) => f.followerId === currentUser.id).length;

  const passedAssessments = assessments.filter((a) => a.badgeAwarded);
  const activeAssessment = assessments.find((a) => a.id === activeAssessmentId) || null;

  const handleGradeAssessment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssessment) return;
    const total = activeAssessment.questions.length;
    const correct = activeAssessment.questions.filter(
      (q) => answers[q.id] === q.correctIndex,
    ).length;
    const score = Math.round((correct / total) * 100);
    setSubmittedResult({ score, passed: score >= activeAssessment.passingScore });
    completeAssessment(activeAssessment.id, score);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateCurrentProfile({
      headline: headlineDraft.trim() || currentUser.headline,
      bio: bioDraft.trim() || currentUser.bio,
      location: locationDraft.trim() || currentUser.location,
      portfolioSlug: slugDraft.trim() || currentUser.username,
      portfolioVisibility: portVis,
    });
    setEditingProfile(false);
  };

  // Badge tiles derived from real verified badges & passed skill assessments
  const earnedBadgeTiles = [
    ...currentUser.verifiedBadges.map((b, idx) => ({
      id: `v-${b}`,
      label: b.replace(/_/g, ' '),
      icon: idx % 2 === 0 ? ShieldCheck : Star,
      toneClass: idx % 2 === 0 ? 'text-[#A78BFA]' : 'text-[#F59E0B]',
    })),
    ...passedAssessments.map((a) => ({
      id: `a-${a.id}`,
      label: `${a.skillName} (${a.completedScore}%)`,
      icon: Trophy,
      toneClass: 'text-[#FBBF24]',
    })),
    ...(currentUser.verifiedBadges.length + passedAssessments.length < 3
      ? [
          {
            id: 'builder-record',
            label: `${myContributions.length} logged`,
            icon: Shield,
            toneClass: 'text-[#8B5CF6]',
          },
        ]
      : []),
  ].slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Hero Profile Card matching Purple Design System Board */}
      <div className="rounded-[var(--radius-container)] border border-[var(--border)] bg-[var(--card)] overflow-hidden">
        {/* Customizable Cover Banner (Uploaded Image or Designer Preset) */}
        <div
          className="relative h-36 sm:h-44 w-full overflow-hidden group"
          style={{
            background:
              activeBannerPreset ||
              'linear-gradient(125deg, #3B0764 0%, #5B21B6 42%, #7C3AED 78%, #8B5CF6 100%)',
          }}
        >
          {activeBannerImage ? (
            <img
              src={activeBannerImage}
              alt={`${currentUser.fullName} profile cover banner`}
              className="w-full h-full object-cover"
            />
          ) : (
            <svg
              aria-hidden="true"
              viewBox="0 0 800 180"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full opacity-35"
            >
              <polygon points="0,180 280,0 520,0 240,180" fill="#A78BFA" fillOpacity="0.28" />
              <polygon points="460,180 740,0 800,0 800,180" fill="#4C1D95" fillOpacity="0.45" />
              <path
                d="M0 140 Q 240 60 520 120 T 800 70 L 800 180 L 0 180 Z"
                fill="#C4B5FD"
                fillOpacity="0.16"
              />
            </svg>
          )}

          {/* LinkedIn-style Edit Cover Banner Button */}
          <button
            type="button"
            onClick={openBannerModal}
            aria-label="Edit cover banner"
            className="no-print absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/50 hover:bg-black/70 text-white text-[12px] font-medium backdrop-blur-sm border border-white/20 transition-colors"
          >
            <Camera className="w-3.5 h-3.5" strokeWidth={2} />
            <span>Edit banner</span>
          </button>
        </div>

        {/* Identity Header — only circular avatar overlaps banner; name & controls sit cleanly on card surface */}
        <div className="px-5 sm:px-7 pb-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex flex-col sm:flex-row sm:items-end gap-4">
              <div className="-mt-12 sm:-mt-16 relative z-10 shrink-0 self-start">
                <div className="rounded-full p-1 bg-[var(--card)] ring-2 ring-[var(--border)]">
                  <Avatar name={currentUser.fullName} src={currentUser.avatarUrl} size="xl" />
                </div>
                <button
                  type="button"
                  onClick={openAvatarModal}
                  aria-label="Update profile picture"
                  title="Update profile picture"
                  className="no-print absolute bottom-0 right-0 w-8 h-8 rounded-full bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-white ring-2 ring-[var(--card)] flex items-center justify-center transition-colors"
                >
                  <Camera className="w-4 h-4" strokeWidth={2} />
                </button>
              </div>
              <div className="pt-1 sm:pt-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-[22px] font-bold tracking-tight text-[var(--foreground)]">
                    {currentUser.fullName}
                  </h1>
                  {currentUser.verifiedBadges.length > 0 && (
                    <span
                      title="Verified profile"
                      className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[var(--primary)] text-white"
                    >
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                    </span>
                  )}
                </div>
                <p className="text-[13px] text-[var(--muted-foreground)] mt-0.5">
                  {currentUser.headline}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 no-print sm:pt-3 self-start">
              <Button
                variant={editingProfile ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setEditingProfile((prev) => !prev)}
              >
                <Edit3 className="w-3.5 h-3.5" strokeWidth={1.75} />
                {editingProfile ? 'Close editor' : 'Edit Profile'}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => window.print()}>
                <FileDown className="w-3.5 h-3.5" strokeWidth={1.75} />
                Export PDF
              </Button>
            </div>
          </div>

          {/* Metadata row */}
          <div className="flex items-center gap-4 flex-wrap text-[12px] text-[var(--muted-foreground)] mt-3">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              {currentUser.location}
            </span>
            <span className="inline-flex items-center gap-1.5 font-mono">
              <Calendar className="w-3.5 h-3.5 shrink-0" strokeWidth={1.75} />
              collabry.app/u/{slugDraft || currentUser.username}
            </span>
          </div>

          {/* Crisp Live Stats Strip matching Board */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 pt-4 border-t border-[var(--border)]">
            <div>
              <p className="text-[18px] font-bold text-[var(--foreground)] tabular-nums">
                {acceptedConnectionsCount}
              </p>
              <p className="text-[12px] text-[var(--muted-foreground)]">Connections</p>
            </div>
            <div>
              <p className="text-[18px] font-bold text-[var(--foreground)] tabular-nums">
                {myProjects.length}
              </p>
              <p className="text-[12px] text-[var(--muted-foreground)]">Projects</p>
            </div>
            <div>
              <p className="text-[18px] font-bold text-[var(--foreground)] tabular-nums">
                {followersCount}
              </p>
              <p className="text-[12px] text-[var(--muted-foreground)]">Followers</p>
            </div>
            <div>
              <p className="text-[18px] font-bold text-[var(--foreground)] tabular-nums">
                {followingCount}
              </p>
              <p className="text-[12px] text-[var(--muted-foreground)]">Following</p>
            </div>
          </div>

          {/* Underline Navigation Tabs inside Profile Header */}
          <div className="mt-4 -mb-5 no-print">
            <Tabs<ProfileTab>
              variant="underline"
              value={tab}
              onChange={setTab}
              items={[
                { id: 'ABOUT', label: 'About' },
                { id: 'PROJECTS', label: 'Projects', count: portfolioProjects.length },
                { id: 'ASSESSMENTS', label: 'Assessments', count: assessments.length },
                { id: 'GITHUB', label: 'GitHub' },
              ]}
            />
          </div>
        </div>
      </div>

      {/* Inline Profile & Portfolio Visibility Editor (toggled by Edit Profile) */}
      {editingProfile && (
        <Card padding="md" className="no-print">
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <CardHeader
              title="Edit profile & portfolio visibility"
              description="Update your headline, location, public portfolio URL, and privacy rules."
            />
            <div className="grid sm:grid-cols-2 gap-4">
              <Field label="Headline" htmlFor="prof-headline">
                <Input
                  id="prof-headline"
                  value={headlineDraft}
                  onChange={(e) => setHeadlineDraft(e.target.value)}
                />
              </Field>
              <Field label="Location" htmlFor="prof-location">
                <Input
                  id="prof-location"
                  value={locationDraft}
                  onChange={(e) => setLocationDraft(e.target.value)}
                />
              </Field>
              <Field label="Public URL slug" htmlFor="port-slug">
                <Input
                  id="port-slug"
                  value={slugDraft}
                  onChange={(e) => setSlugDraft(e.target.value)}
                />
              </Field>
              <Field label="Portfolio visibility" htmlFor="port-vis">
                <Select
                  id="port-vis"
                  value={portVis}
                  onChange={(e) => setPortVis(e.target.value as VisibilityLevel)}
                >
                  <option value="PUBLIC">Public (filters private projects)</option>
                  <option value="REGISTERED_USERS">Registered Collabry users</option>
                  <option value="PRIVATE">Private preview only</option>
                </Select>
              </Field>
            </div>
            <Field label="About bio" htmlFor="prof-bio">
              <Input
                id="prof-bio"
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
              />
            </Field>
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => setEditingProfile(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Save changes
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Rule #9 Notice whenever Public Portfolio strips private projects */}
      {hiddenPrivateCount > 0 && (tab === 'ABOUT' || tab === 'PROJECTS') && (
        <StateBanner
          tone="restricted"
          title={`${hiddenPrivateCount} private project${hiddenPrivateCount > 1 ? 's' : ''} excluded from public portfolio`}
          description="Collabry automatically strips private source projects and their confidential deliverables whenever portfolio visibility is set to Public."
        />
      )}

      {/* ABOUT TAB (2-column layout matching Board) */}
      {tab === 'ABOUT' && (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          {/* Left 8 cols */}
          <div className="lg:col-span-8 min-w-0 space-y-5">
            <Card padding="lg" className="space-y-4">
              <h2 className="text-[16px] font-semibold text-[var(--foreground)]">About</h2>
              <p className="text-[14px] text-[var(--foreground)] leading-relaxed prose-measure">
                {currentUser.bio}
              </p>

              <div className="flex items-center gap-2 flex-wrap pt-1">
                {currentUser.skills.map((skill) => (
                  <span
                    key={skill.name}
                    className="inline-flex items-center gap-1.5 text-[12px] font-medium px-3 py-1 rounded-[var(--radius-control)] bg-[var(--accent)] text-[var(--accent-foreground)] border border-[var(--border)]"
                  >
                    <span>{skill.name}</span>
                    {skill.verified && (
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-[var(--primary-text)]"
                        strokeWidth={2}
                        aria-label="Verified"
                      />
                    )}
                  </span>
                ))}
              </div>
            </Card>

            {/* Recorded Contributions */}
            <Card padding="lg" className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
                  Recorded contributions ({myContributions.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('PROJECTS')}
                  className="text-[12px] font-medium text-[var(--primary-text)] hover:underline"
                >
                  View projects →
                </button>
              </div>
              <div className="divide-y divide-[var(--border)]">
                {myContributions.map((c) => (
                  <div key={c.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[14px] font-medium text-[var(--foreground)]">
                        {c.title}
                      </span>
                      <span className="font-mono text-[12px] text-[var(--muted-foreground)] tabular-nums">
                        {c.projectTitle} · {new Date(c.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-[13px] text-[var(--muted-foreground)] prose-measure leading-relaxed">
                      {c.evidenceNote}
                    </p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Right 4 cols: Skills + Badges matching Board */}
          <div className="lg:col-span-4 min-w-0 space-y-5">
            <Card padding="md" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Skills</h2>
                <button
                  type="button"
                  onClick={() => setTab('ASSESSMENTS')}
                  className="text-[12px] font-medium text-[var(--primary-text)] hover:underline"
                >
                  Verify →
                </button>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                {currentUser.skills.map((skill) => (
                  <span
                    key={skill.name}
                    className="inline-flex items-center gap-1 text-[12px] font-medium px-2.5 py-1 rounded-[var(--radius-control)] bg-[var(--card-subtle)] border border-[var(--border)] text-[var(--foreground)]"
                  >
                    {skill.name}
                  </span>
                ))}
              </div>
            </Card>

            <Card padding="md" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[15px] font-semibold text-[var(--foreground)]">Badges</h2>
                <span className="text-[12px] text-[var(--muted-foreground)] tabular-nums">
                  {earnedBadgeTiles.length} earned
                </span>
              </div>
              <div className="grid grid-cols-4 gap-2.5">
                {earnedBadgeTiles.map((b) => {
                  const Icon = b.icon;
                  return (
                    <div
                      key={b.id}
                      title={b.label}
                      className="aspect-square rounded-[12px] bg-[var(--card-subtle)] border border-[var(--border)] flex flex-col items-center justify-center p-2"
                    >
                      <Icon className={`w-5 h-5 ${b.toneClass}`} strokeWidth={1.85} />
                    </div>
                  );
                })}
              </div>
              <div className="space-y-1 pt-1">
                {earnedBadgeTiles.map((b) => (
                  <p key={`${b.id}-lbl`} className="text-[12px] text-[var(--muted-foreground)] truncate">
                    · {b.label}
                  </p>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* PROJECTS TAB */}
      {tab === 'PROJECTS' && (
        <Card padding="lg" className="space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
                Portfolio project work ({portfolioProjects.length})
              </h2>
              <p className="text-[12px] text-[var(--muted-foreground)]">
                Visibility: {portVis.replace(/_/g, ' ').toLowerCase()}
              </p>
            </div>
            <Button variant="secondary" size="sm" onClick={() => setEditingProfile(true)}>
              Visibility settings
            </Button>
          </div>

          <div className="divide-y divide-[var(--border)]">
            {portfolioProjects.map((project) => {
              const membership = project.members.find((m) => m.userId === currentUser.id);
              return (
                <div key={project.id} className="py-4 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-semibold text-[var(--foreground)]">
                        {project.title}
                      </span>
                      {project.visibility === 'PRIVATE' && (
                        <Badge tone="neutral">
                          <Lock className="w-3 h-3" strokeWidth={1.75} />
                          Private
                        </Badge>
                      )}
                    </div>
                    <span className="text-[12px] text-[var(--muted-foreground)]">
                      {membership?.role} · {membership?.teamName}
                    </span>
                  </div>
                  <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed prose-measure">
                    {project.summary}
                  </p>
                  <div className="flex items-center gap-1.5 flex-wrap pt-1">
                    {project.technologies.map((tech) => (
                      <span
                        key={tech}
                        className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[var(--accent)] text-[var(--accent-foreground)]"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* SKILL ASSESSMENTS TAB */}
      {tab === 'ASSESSMENTS' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 min-w-0 space-y-3">
            {assessments.map((ass) => (
              <Card key={ass.id} padding="md" className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-[14px] font-semibold text-[var(--foreground)]">
                      {ass.title}
                    </h2>
                    <p className="text-[12px] text-[var(--muted-foreground)] mt-0.5 tabular-nums">
                      {ass.skillName} · {ass.durationMinutes} min · Pass {ass.passingScore}%
                    </p>
                  </div>
                  {ass.badgeAwarded ? (
                    <Badge tone="success">
                      <Award className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Passed ({ass.completedScore}%)
                    </Badge>
                  ) : (
                    <Badge tone="neutral">{ass.mode}</Badge>
                  )}
                </div>
                <Button
                  variant={activeAssessmentId === ass.id ? 'secondary' : 'primary'}
                  size="sm"
                  onClick={() => {
                    setActiveAssessmentId(ass.id);
                    setAnswers({});
                    setSubmittedResult(null);
                  }}
                >
                  {ass.badgeAwarded ? 'Retake assessment' : 'Start assessment'}
                </Button>
              </Card>
            ))}
          </div>

          <div className="lg:col-span-7 min-w-0">
            {!activeAssessment ? (
              <Card padding="lg">
                <CardHeader
                  title="Select an assessment"
                  description="Choose a skill check on the left to earn a verified skill badge on your profile and portfolio."
                />
              </Card>
            ) : (
              <Card padding="lg" className="space-y-5">
                <CardHeader
                  title={activeAssessment.title}
                  description={`Passing score: ${activeAssessment.passingScore}% · ${activeAssessment.questions.length} questions`}
                />

                {submittedResult && (
                  <StateBanner
                    tone={submittedResult.passed ? 'info' : 'warning'}
                    title={
                      submittedResult.passed
                        ? `Passed with ${submittedResult.score}% — skill badge added`
                        : `Scored ${submittedResult.score}% — below passing threshold (${activeAssessment.passingScore}%)`
                    }
                    description="Review the question prompts below or retake the check anytime."
                  />
                )}

                <form onSubmit={handleGradeAssessment} className="space-y-5">
                  {activeAssessment.questions.map((q, qIdx) => (
                    <fieldset
                      key={q.id}
                      className="space-y-2.5 pb-4 border-b border-[var(--border)] last:border-b-0"
                    >
                      <legend className="text-[14px] font-medium text-[var(--foreground)] leading-snug">
                        {qIdx + 1}. {q.prompt}
                      </legend>
                      <div className="space-y-1.5">
                        {q.options.map((opt, optIdx) => {
                          const selected = answers[q.id] === optIdx;
                          return (
                            <label
                              key={opt}
                              className={`flex items-start gap-2.5 px-3 py-2.5 rounded-[var(--radius-control)] border text-[13px] cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[var(--accent)] border-[var(--primary)] text-[var(--foreground)]'
                                  : 'bg-[var(--card)] border-[var(--border)] hover:bg-[var(--card-subtle)] text-[var(--foreground)]'
                              }`}
                            >
                              <input
                                type="radio"
                                name={q.id}
                                checked={selected}
                                onChange={() =>
                                  setAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                                }
                                className="mt-0.5 accent-[var(--primary)]"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      disabled={Object.keys(answers).length < activeAssessment.questions.length}
                    >
                      Submit assessment
                    </Button>
                  </div>
                </form>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* GITHUB INTEGRATION BOUNDARY TAB */}
      {tab === 'GITHUB' && (
        <Card padding="lg" className="max-w-2xl space-y-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-[var(--radius-control)] bg-[var(--accent)] border border-[var(--border)] flex items-center justify-center shrink-0">
              <GitBranch className="w-5 h-5 text-[var(--primary-text)]" strokeWidth={1.75} />
            </span>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
                  GitHub App repository sync
                </h2>
                <Badge tone="warning">Requires configuration</Badge>
              </div>
              <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                Connects verified commits and pull requests directly into Collabry&apos;s evidence
                contribution ledger while keeping private repositories isolated from public
                portfolios.
              </p>
            </div>
          </div>

          <div className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--card-subtle)] p-4 space-y-2 text-[13px]">
            <p className="font-medium text-[var(--foreground)]">Required environment variables</p>
            <p className="font-mono text-[12px] text-[var(--muted-foreground)]">
              GITHUB_CLIENT_ID · GITHUB_CLIENT_SECRET · GITHUB_WEBHOOK_SECRET
            </p>
            <p className="text-[12px] text-[var(--muted-foreground)] leading-relaxed">
              No fake GitHub sync events are fabricated while credentials are absent. Once
              configured on the server, OAuth linking and signed webhook ingestion activate
              automatically at <code className="font-mono">/api/v1/integrations/github</code>.
            </p>
          </div>
        </Card>
      )}

      {/* LinkedIn-Style Update Profile Picture Modal */}
      <Modal
        open={avatarModalOpen}
        onClose={() => setAvatarModalOpen(false)}
        title="Update profile picture"
        description="Upload a photo from your device or paste an image URL. Your new photo updates across your profile, posts, and messages."
      >
        <div className="space-y-5">
          <div className="flex flex-col items-center gap-3 py-3 rounded-[12px] bg-[var(--card-subtle)] border border-[var(--border)]">
            <div className="rounded-full p-1 bg-[var(--card)] ring-2 ring-[var(--primary)]">
              <Avatar
                name={currentUser.fullName}
                src={avatarUrlInput.trim() || avatarPreview}
                size="xl"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <input
                ref={avatarFileInputRef}
                type="file"
                accept="image/*"
                onChange={handleAvatarFileSelected}
                className="hidden"
                aria-label="Upload profile picture file"
              />
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => avatarFileInputRef.current?.click()}
              >
                <Upload className="w-3.5 h-3.5" strokeWidth={1.75} />
                Upload photo
              </Button>
              {(avatarPreview || avatarUrlInput) && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setAvatarPreview(undefined);
                    setAvatarUrlInput('');
                    setMediaError(null);
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  Remove photo
                </Button>
              )}
            </div>
          </div>

          <Field
            label="Or paste image URL"
            htmlFor="avatar-url-input"
            error={mediaError || undefined}
          >
            <Input
              id="avatar-url-input"
              type="url"
              value={avatarUrlInput}
              onChange={(e) => {
                setAvatarUrlInput(e.target.value);
                if (mediaError) setMediaError(null);
              }}
              placeholder="https://example.com/photo.jpg"
            />
          </Field>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <Button type="button" variant="secondary" size="sm" onClick={() => setAvatarModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handleSaveAvatar}>
              Save photo
            </Button>
          </div>
        </div>
      </Modal>

      {/* LinkedIn-Style Update Cover Banner Modal */}
      <Modal
        open={bannerModalOpen}
        onClose={() => setBannerModalOpen(false)}
        title="Update cover banner"
        description="Upload a custom wide banner image, choose a designer theme preset, or paste an image URL."
      >
        <div className="space-y-5">
          {/* Live Banner Preview */}
          <div
            className="relative h-32 w-full rounded-[12px] overflow-hidden border border-[var(--border)]"
            style={{
              background:
                modalBannerPreset ||
                'linear-gradient(125deg, #3B0764 0%, #5B21B6 42%, #7C3AED 78%, #8B5CF6 100%)',
            }}
          >
            {(bannerUrlInput.trim() || modalBannerImage) && (
              <img
                src={bannerUrlInput.trim() || modalBannerImage || ''}
                alt="Cover banner preview"
                className="w-full h-full object-cover"
              />
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <input
              ref={bannerFileInputRef}
              type="file"
              accept="image/*"
              onChange={handleBannerFileSelected}
              className="hidden"
              aria-label="Upload cover banner file"
            />
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => bannerFileInputRef.current?.click()}
            >
              <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.75} />
              Upload banner image
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setBannerPreview(undefined);
                setBannerUrlInput('');
                setMediaError(null);
              }}
            >
              Reset default
            </Button>
          </div>

          {/* Built-in Cover Presets */}
          <div className="space-y-2">
            <p className="text-[12px] font-medium text-[var(--muted-foreground)]">
              Or pick a cover preset
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BANNER_PRESETS.map((preset) => {
                const selected = bannerPreview === `preset:${preset.id}` && !bannerUrlInput.trim();
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setBannerPreview(`preset:${preset.id}`);
                      setBannerUrlInput('');
                      setMediaError(null);
                    }}
                    className={`rounded-[10px] overflow-hidden border text-left transition-all ${
                      selected
                        ? 'border-[var(--primary)] ring-2 ring-[var(--primary)]'
                        : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="h-10 w-full" style={{ background: preset.cssBackground }} />
                    <p className="px-2 py-1 text-[11px] font-medium text-[var(--foreground)] truncate bg-[var(--card)]">
                      {preset.label}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <Field
            label="Or paste banner image URL"
            htmlFor="banner-url-input"
            error={mediaError || undefined}
          >
            <Input
              id="banner-url-input"
              type="url"
              value={bannerUrlInput}
              onChange={(e) => {
                setBannerUrlInput(e.target.value);
                if (mediaError) setMediaError(null);
              }}
              placeholder="https://example.com/banner.jpg"
            />
          </Field>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
            <Button type="button" variant="secondary" size="sm" onClick={() => setBannerModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handleSaveBanner}>
              Save banner
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
