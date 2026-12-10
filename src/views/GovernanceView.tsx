import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Download, ShieldCheck } from 'lucide-react';
import { useCollabry } from '../context/CollabryContext';
import { hasPlatformAdminAccess } from '../domain/collabryRules';
import { DOMAIN_STATUS_MATRIX } from '../data/seedData';
import type { VerificationType } from '../domain/collabryTypes';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  DataTable,
  EmptyState,
  Field,
  Select,
  StateBanner,
  Switch,
  Tabs,
  Textarea,
} from '../components/ui';

interface HealthPayload {
  service: string;
  apiVersion: string;
  integrations: Record<
    string,
    { status: string; note?: string; mode?: string; transport?: string; requiredEnv?: string[] }
  >;
}

type GovernanceTab = 'NOTIFICATIONS' | 'VERIFICATION' | 'ADMIN';

export function GovernanceView() {
  const {
    currentUser,
    notifications,
    verifications,
    auditLogs,
    markNotificationRead,
    markAllNotificationsRead,
    submitVerification,
    reviewVerification,
    exportPrivacyDataJson,
    pushToast,
  } = useCollabry();

  const isAdmin = hasPlatformAdminAccess(currentUser.platformRole);
  const [tab, setTab] = useState<GovernanceTab>('NOTIFICATIONS');

  // Verification submission
  const [verType, setVerType] = useState<VerificationType>('SKILL_VERIFIED');
  const [verEvidence, setVerEvidence] = useState('');
  const [verError, setVerError] = useState<string | null>(null);

  // Privacy consent toggles
  const [consentAnalytics, setConsentAnalytics] = useState(true);
  const [consentDigests, setConsentDigests] = useState(true);
  const [health, setHealth] = useState<HealthPayload | null>(null);

  useEffect(() => {
    fetch('/api/v1/health')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setHealth(data);
      })
      .catch(() => {
        // leave health null if offline
      });
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleSubmitVerification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verEvidence.trim() || verEvidence.trim().length < 10) {
      setVerError('Provide verifiable details (at least 10 characters) for reviewers.');
      return;
    }
    setVerError(null);
    submitVerification(verType, verEvidence.trim());
    setVerEvidence('');
  };

  const handleExportPrivacy = () => {
    const json = exportPrivacyDataJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `collabry-privacy-export-${currentUser.username}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported your account data as JSON.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border)]">
        <div className="space-y-1">
          <h1 className="text-[24px] font-semibold tracking-tight text-[var(--foreground)]">
            Account, notifications &amp; safety
          </h1>
          <p className="text-[13px] text-[var(--muted-foreground)]">
            Notification center, identity verification queue, privacy export, and platform status.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={handleExportPrivacy}>
          <Download className="w-4 h-4" strokeWidth={1.75} />
          Export my data (JSON)
        </Button>
      </div>

      <Tabs<GovernanceTab>
        variant="underline"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'NOTIFICATIONS', label: 'Notifications', count: unreadCount },
          { id: 'VERIFICATION', label: 'Verification & privacy' },
          { id: 'ADMIN', label: 'Platform status & audit' },
        ]}
      />

      {/* NOTIFICATIONS TAB */}
      {tab === 'NOTIFICATIONS' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] text-[var(--muted-foreground)] tabular-nums">
              {unreadCount} unread of {notifications.length} notifications
            </p>
            {unreadCount > 0 && (
              <Button variant="secondary" size="sm" onClick={markAllNotificationsRead}>
                <CheckCheck className="w-4 h-4" strokeWidth={1.75} />
                Mark all read
              </Button>
            )}
          </div>

          {notifications.length === 0 ? (
            <EmptyState
              icon={<Bell className="w-5 h-5" strokeWidth={1.75} />}
              title="No notifications"
              description="Recruitment updates, project invitations, and security alerts will appear here."
            />
          ) : (
            <Card padding="none">
              <ul className="divide-y divide-[var(--border)]">
                {notifications.map((n) => (
                  <li
                    key={n.id}
                    className={`px-4 py-3.5 flex items-start justify-between gap-3 ${
                      n.read ? 'bg-[var(--card)]' : 'bg-[var(--card-subtle)]'
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[14px] font-medium text-[var(--foreground)]">
                          {n.title}
                        </span>
                        <Badge tone={n.isSecurity ? 'warning' : 'neutral'}>{n.category}</Badge>
                        {!n.read && <Badge tone="primary">Unread</Badge>}
                      </div>
                      <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                        {n.body}
                      </p>
                      <p className="font-mono text-[12px] text-[var(--muted-foreground)] tabular-nums">
                        {new Date(n.createdAt).toLocaleString()}
                      </p>
                    </div>

                    {!n.read && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => markNotificationRead(n.id)}
                        className="shrink-0"
                      >
                        Mark read
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {/* VERIFICATION & PRIVACY TAB */}
      {tab === 'VERIFICATION' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 min-w-0 space-y-4">
            <Card padding="md">
              <form onSubmit={handleSubmitVerification} className="space-y-4" noValidate>
                <CardHeader
                  title="Request verification badge"
                  description="Submit evidence for student, company, organization, recruiter, or skill verification."
                />

                <Field label="Verification type" htmlFor="ver-type">
                  <Select
                    id="ver-type"
                    value={verType}
                    onChange={(e) => setVerType(e.target.value as VerificationType)}
                  >
                    <option value="SKILL_VERIFIED">Skill verified</option>
                    <option value="STUDENT_VERIFIED">Student verified</option>
                    <option value="COMPANY_VERIFIED">Company verified</option>
                    <option value="ORGANIZATION_VERIFIED">Organization verified</option>
                    <option value="RECRUITER_VERIFIED">Recruiter verified</option>
                  </Select>
                </Field>

                <Field
                  label="Verification evidence summary"
                  htmlFor="ver-evidence"
                  required
                  error={verError || undefined}
                >
                  <Textarea
                    id="ver-evidence"
                    rows={3}
                    value={verEvidence}
                    hasError={Boolean(verError)}
                    onChange={(e) => {
                      setVerEvidence(e.target.value);
                      if (verError) setVerError(null);
                    }}
                    placeholder="Provide institutional domain, credential link, or work authorization context..."
                  />
                </Field>

                <Button type="submit" variant="primary" size="sm">
                  <ShieldCheck className="w-4 h-4" strokeWidth={1.75} />
                  Submit for review
                </Button>
              </form>
            </Card>

            <Card padding="md" className="space-y-4">
              <CardHeader
                title="Privacy & communication preferences"
                description="Control optional notifications and export a portable copy of your records."
              />
              <Switch
                checked={consentDigests}
                onChange={setConsentDigests}
                label="Weekly project digest emails"
                description="Receive a summary of open tasks and recruitment deadlines."
              />
              <Switch
                checked={consentAnalytics}
                onChange={setConsentAnalytics}
                label="Profile view insights"
                description="Allow aggregated profile view counts to display on your account."
              />
            </Card>
          </div>

          <div className="lg:col-span-6 min-w-0 space-y-3">
            <Card padding="md" className="space-y-3">
              <CardHeader
                title="Verification submissions"
                description="Status of your verification requests and reviewer decisions"
              />
              <div className="divide-y divide-[var(--border)]">
                {verifications.map((v) => (
                  <div key={v.id} className="py-3 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="text-[13px] font-medium text-[var(--foreground)]">
                        {v.userName} · {v.type.replace(/_/g, ' ')}
                      </span>
                      <Badge
                        tone={
                          v.status === 'APPROVED'
                            ? 'success'
                            : v.status === 'REJECTED'
                              ? 'destructive'
                              : 'warning'
                        }
                      >
                        {v.status}
                      </Badge>
                    </div>
                    <p className="text-[13px] text-[var(--muted-foreground)] leading-relaxed">
                      {v.evidenceSummary}
                    </p>
                    {isAdmin && v.status === 'PENDING' && (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => reviewVerification(v.id, true, 'Verified by reviewer.')}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            reviewVerification(v.id, false, 'Additional documentation requested.')
                          }
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ADMIN / PLATFORM STATUS TAB */}
      {tab === 'ADMIN' && (
        <div className="space-y-6">
          {health && (
            <Card padding="md" className="space-y-3">
              <CardHeader
                title="Backend integration boundaries"
                description={`Live status from /api/v1/health (${health.service} · ${health.apiVersion})`}
              />
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Object.entries(health.integrations).map(([key, info]) => (
                  <div
                    key={key}
                    className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--card-subtle)] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-[var(--foreground)] capitalize">
                        {key}
                      </span>
                      <Badge
                        tone={
                          info.status === 'CONFIGURED' || info.status === 'ACTIVE'
                            ? 'success'
                            : 'warning'
                        }
                      >
                        {info.status}
                      </Badge>
                    </div>
                    {info.note && (
                      <p className="text-[12px] text-[var(--muted-foreground)] leading-snug">
                        {info.note}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {!isAdmin && (
            <StateBanner
              tone="info"
              title="Read-only domain overview"
              description="Administrative moderation actions require an Admin or Super Admin role."
            />
          )}

          <div className="space-y-2.5">
            <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
              24-domain readiness matrix
            </h2>
            <DataTable
              rows={DOMAIN_STATUS_MATRIX}
              rowKey={(d) => String(d.number)}
              columns={[
                {
                  key: 'num',
                  header: '#',
                  render: (d) => (
                    <span className="font-mono text-[12px] tabular-nums text-[var(--muted-foreground)]">
                      {String(d.number).padStart(2, '0')}
                    </span>
                  ),
                },
                {
                  key: 'name',
                  header: 'Domain',
                  render: (d) => (
                    <span className="font-medium text-[var(--foreground)]">{d.name}</span>
                  ),
                },
                {
                  key: 'phase',
                  header: 'Phase',
                  render: (d) => (
                    <span className="font-mono text-[12px] tabular-nums text-[var(--muted-foreground)]">
                      P{d.phase}
                    </span>
                  ),
                },
                {
                  key: 'status',
                  header: 'Status',
                  render: (d) => (
                    <Badge
                      tone={
                        d.status === 'VERIFIED'
                          ? 'success'
                          : d.status === 'IMPLEMENTED'
                            ? 'primary'
                            : d.status === 'REQUIRES CONFIGURATION'
                              ? 'warning'
                              : 'neutral'
                      }
                    >
                      {d.status}
                    </Badge>
                  ),
                },
                {
                  key: 'notes',
                  header: 'Notes',
                  render: (d) => (
                    <span className="text-[12px] text-[var(--muted-foreground)]">{d.notes}</span>
                  ),
                },
              ]}
            />
          </div>

          <div className="space-y-2.5">
            <h2 className="text-[16px] font-semibold text-[var(--foreground)]">
              Recent audit trail
            </h2>
            <DataTable
              rows={auditLogs}
              rowKey={(a) => a.id}
              columns={[
                {
                  key: 'actor',
                  header: 'Actor',
                  render: (a) => (
                    <span className="font-medium text-[var(--foreground)]">{a.actorName}</span>
                  ),
                },
                {
                  key: 'action',
                  header: 'Action',
                  render: (a) => <Badge tone="neutral">{a.action}</Badge>,
                },
                {
                  key: 'target',
                  header: 'Target',
                  render: (a) => (
                    <span className="text-[var(--muted-foreground)]">{a.target}</span>
                  ),
                },
                {
                  key: 'time',
                  header: 'Timestamp',
                  align: 'right',
                  render: (a) => (
                    <span className="font-mono text-[12px] tabular-nums text-[var(--muted-foreground)]">
                      {new Date(a.timestamp).toLocaleString()}
                    </span>
                  ),
                },
              ]}
            />
          </div>
        </div>
      )}
    </div>
  );
}
