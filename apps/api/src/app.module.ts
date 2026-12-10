/**
 * COLLABRY — Target NestJS Modular Monolith Registry (24 Approved Domains)
 * Status: REQUIRES CONFIGURATION (see /apps/api/README.md and /docs/DECISIONS.md ADR-003/ADR-004).
 *
 * Domain numbering matches /docs/TRACEABILITY.md and /docs/ARCHITECTURE.md 1-to-1.
 */

export interface DomainModuleDescriptor {
  domainNumber: number;
  moduleName: string;
  routePrefix: string;
  targetPhase: string;
  dependsOnDomains: number[];
}

export const COLLABRY_DOMAIN_MODULES: readonly DomainModuleDescriptor[] = [
  { domainNumber: 1, moduleName: 'IdentityAuthModule', routePrefix: '/api/v1/auth', targetPhase: 'Phase 1', dependsOnDomains: [] },
  { domainNumber: 2, moduleName: 'ProfilesSkillsModule', routePrefix: '/api/v1/profiles', targetPhase: 'Phase 1', dependsOnDomains: [1] },
  { domainNumber: 3, moduleName: 'NetworkingGraphModule', routePrefix: '/api/v1/network', targetPhase: 'Phase 1', dependsOnDomains: [1, 2] },
  { domainNumber: 4, moduleName: 'FeedContentModule', routePrefix: '/api/v1/feed', targetPhase: 'Phase 2', dependsOnDomains: [1, 2, 3, 6] },
  { domainNumber: 5, moduleName: 'RecruitmentEngineModule', routePrefix: '/api/v1/recruitment', targetPhase: 'Phase 2', dependsOnDomains: [1, 3, 6] },
  { domainNumber: 6, moduleName: 'ProjectsMembershipsModule', routePrefix: '/api/v1/projects', targetPhase: 'Phase 2', dependsOnDomains: [1, 2, 3] },
  { domainNumber: 7, moduleName: 'WorkspacesTasksModule', routePrefix: '/api/v1/workspaces', targetPhase: 'Phase 3A', dependsOnDomains: [1, 6] },
  { domainNumber: 8, moduleName: 'ContributionsEvidenceModule', routePrefix: '/api/v1/contributions', targetPhase: 'Phase 3A', dependsOnDomains: [1, 6, 7, 22] },
  { domainNumber: 9, moduleName: 'MessagingModule', routePrefix: '/api/v1/messages', targetPhase: 'Phase 3B', dependsOnDomains: [1, 3, 6] },
  { domainNumber: 10, moduleName: 'CallingLiveKitModule', routePrefix: '/api/v1/calls', targetPhase: 'Phase 3C', dependsOnDomains: [1, 3, 6, 9] },
  { domainNumber: 11, moduleName: 'CommunitiesModule', routePrefix: '/api/v1/communities', targetPhase: 'Phase 4', dependsOnDomains: [1, 2, 3] },
  { domainNumber: 12, moduleName: 'OpportunitiesCareersModule', routePrefix: '/api/v1/opportunities', targetPhase: 'Phase 4', dependsOnDomains: [1, 2, 13, 18] },
  { domainNumber: 13, moduleName: 'OrganizationsModule', routePrefix: '/api/v1/organizations', targetPhase: 'Phase 4', dependsOnDomains: [1, 2, 6] },
  { domainNumber: 14, moduleName: 'VerificationModule', routePrefix: '/api/v1/verification', targetPhase: 'Phase 4', dependsOnDomains: [1, 13, 24] },
  { domainNumber: 15, moduleName: 'AdminGovernanceModule', routePrefix: '/api/v1/admin', targetPhase: 'Phase 5', dependsOnDomains: [1, 14, 24] },
  { domainNumber: 16, moduleName: 'NotificationsModule', routePrefix: '/api/v1/notifications', targetPhase: 'Phase 4', dependsOnDomains: [1] },
  { domainNumber: 17, moduleName: 'PrivacyComplianceModule', routePrefix: '/api/v1/privacy', targetPhase: 'Phase 5', dependsOnDomains: [1, 24] },
  { domainNumber: 18, moduleName: 'PortfoliosModule', routePrefix: '/api/v1/portfolios', targetPhase: 'Phase 6', dependsOnDomains: [1, 2, 6, 8] },
  { domainNumber: 19, moduleName: 'SkillAssessmentsModule', routePrefix: '/api/v1/assessments', targetPhase: 'Phase 6', dependsOnDomains: [1, 2] },
  { domainNumber: 20, moduleName: 'RecruitmentInterviewsModule', routePrefix: '/api/v1/interviews', targetPhase: 'Phase 6', dependsOnDomains: [1, 5, 6, 10] },
  { domainNumber: 21, moduleName: 'CollaborativeCodingModule', routePrefix: '/api/v1/coding', targetPhase: 'Phase 7', dependsOnDomains: [1, 6, 7] },
  { domainNumber: 22, moduleName: 'GitHubIntegrationModule', routePrefix: '/api/v1/integrations/github', targetPhase: 'Phase 7', dependsOnDomains: [1, 6, 7, 8] },
  { domainNumber: 23, moduleName: 'MarketplaceOpportunitiesModule', routePrefix: '/api/v1/marketplace', targetPhase: 'Phase 8', dependsOnDomains: [1, 5, 6] },
  { domainNumber: 24, moduleName: 'SecurityStorageAuditModule', routePrefix: '/api/v1/storage', targetPhase: 'Phase 0 / 1 / 5', dependsOnDomains: [1] },
] as const;

export const BETTER_AUTH_MOUNT_REQUIREMENTS = {
  authBasePath: '/api/auth',
  requiresRawBodyBeforeGlobalJsonParser: true,
  webStrategy: 'httpOnly-secure-sameSite-lax-cookie',
  mobileStrategy: 'expo-secure-store-bearer-token',
} as const;
