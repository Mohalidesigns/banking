import type { ComponentType } from 'react'
import { createBrowserRouter, Navigate } from 'react-router'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/LoginPage'
import { PortalLoginPage } from '@/features/auth/PortalLoginPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'
import { ChangePasswordPage } from '@/features/auth/ChangePasswordPage'
import { MfaSetupPage } from '@/features/auth/MfaSetupPage'
import { CHANGE_PASSWORD_PATH, MFA_SETUP_PATH } from '@/features/auth/requiredAction'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { RouteErrorBoundary } from '@/features/errors/RouteErrorBoundary'
import { isChunkLoadError } from '@/features/errors/chunkError'
import { AuthLayout } from '@/layouts/AuthLayout'
import { InstitutionPortalLayout } from '@/layouts/InstitutionPortalLayout'
import { RegulatorLayout } from '@/layouts/RegulatorLayout'
import type { RouteHandle } from '@/app/handle'

/** Retries a dynamic chunk import once before letting the route error boundary handle it. */
async function importWithRetry<T>(loader: () => Promise<T>): Promise<T> {
  try {
    return await loader()
  } catch (err) {
    if (isChunkLoadError(err)) {
      return await loader()
    }
    throw err
  }
}

function lazyPage<T extends Record<string, unknown>, K extends keyof T>(
  loader: () => Promise<T>,
  exportName: K,
) {
  return async () => {
    const mod = await importWithRetry(loader)
    return { Component: mod[exportName] as ComponentType }
  }
}

/**
 * Every Spec §4 route is registered, plus routes for sidebar-only items so
 * navigation has no dead ends. `handle` metadata drives the topbar title,
 * breadcrumbs and phase labels. As of Phase 6B every route renders a complete
 * screen — the shared ModulePlaceholder is no longer referenced by the router.
 * Phase 7: all feature screens are route-level code-split via `lazy`.
 */
export const router = createBrowserRouter([
  {
    errorElement: <RouteErrorBoundary />,
    children: [
  { path: '/', element: <Navigate to="/app/dashboard" replace /> },

  // Auth
  {
    element: <AuthLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
      { path: CHANGE_PASSWORD_PATH, element: <ChangePasswordPage /> },
      { path: MFA_SETUP_PATH, element: <MfaSetupPage /> },
    ],
  },
  { path: '/portal/login', element: <PortalLoginPage /> },

  // Regulator workspace
  {
    path: '/app',
    element: <RegulatorLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      {
        index: true,
        element: <Navigate to="/app/dashboard" replace />,
      },
      {
        path: 'dashboard',
        handle: { breadcrumb: 'Command Centre', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/dashboard/CommandCentrePage'), 'CommandCentrePage'),
      },
      {
        path: 'my-work',
        handle: { breadcrumb: 'My Work', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/work/MyWorkPage'), 'MyWorkPage'),
      },
      {
        path: 'notifications',
        handle: { breadcrumb: 'Notifications', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/NotificationsPage'), 'NotificationsPage'),
      },

      // Institution management
      {
        path: 'institutions',
        handle: { breadcrumb: 'Institution Registry', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/institutions/InstitutionRegistryPage'), 'InstitutionRegistryPage'),
      },
      {
        path: 'institutions/:institutionId',
        handle: { breadcrumb: 'Institution Profile', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/institutions/InstitutionProfilePage'), 'InstitutionProfilePage'),
      },
      {
        path: 'institutions/:institutionId/financials',
        handle: { breadcrumb: 'Financial Profile', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/institutions/InstitutionProfilePage'), 'InstitutionProfilePage'),
      },
      {
        path: 'institutions/:institutionId/risk',
        handle: { breadcrumb: 'Institution Risk Profile', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/institutions/InstitutionProfilePage'), 'InstitutionProfilePage'),
      },
      {
        path: 'institutions/:institutionId/examinations',
        handle: { breadcrumb: 'Examination History', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/institutions/InstitutionProfilePage'), 'InstitutionProfilePage'),
      },
      {
        path: 'institution-groups',
        handle: { breadcrumb: 'Institution Groups', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/institutions/InstitutionGroupsPage'), 'InstitutionGroupsPage'),
      },
      {
        path: 'branch-network',
        handle: { breadcrumb: 'Branch Network', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/institutions/BranchNetworkPage'), 'BranchNetworkPage'),
      },
      {
        path: 'directors',
        handle: { breadcrumb: 'Directors & Key Officers', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/institutions/DirectorsPage'), 'DirectorsPage'),
      },

      // Surveillance & risk
      {
        path: 'surveillance',
        handle: { breadcrumb: 'Off-Site Surveillance', phase: 3 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/surveillance/SurveillancePage'), 'SurveillancePage'),
      },
      {
        path: 'risk-based-supervision',
        handle: { breadcrumb: 'Risk-Based Supervision', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/risk/RiskBasedSupervisionPage'), 'RiskBasedSupervisionPage'),
      },
      {
        path: 'risk-assessments',
        handle: { breadcrumb: 'Risk Assessments', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/risk/RiskAssessmentsPage'), 'RiskAssessmentsPage'),
      },
      {
        path: 'risk-assessments/new',
        handle: { breadcrumb: 'New Risk Assessment', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/risk/RiskAssessmentWizardPage'), 'RiskAssessmentWizardPage'),
      },
      {
        path: 'risk-assessments/:assessmentId',
        handle: { breadcrumb: 'Risk Assessment Detail', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/risk/RiskAssessmentDetailPage'), 'RiskAssessmentDetailPage'),
      },
      {
        path: 'early-warnings',
        handle: { breadcrumb: 'Early Warning Alerts', phase: 3 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/early-warnings/EarlyWarningsPage'), 'EarlyWarningsPage'),
      },
      {
        path: 'supervisory-plans',
        handle: { breadcrumb: 'Supervisory Plans', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/plans/SupervisoryPlansPage'), 'SupervisoryPlansPage'),
      },
      {
        path: 'supervisory-plans/new',
        handle: { breadcrumb: 'New Supervisory Plan', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/plans/PlanWizardPage'), 'PlanWizardPage'),
      },
      {
        path: 'supervisory-plans/:planId',
        handle: { breadcrumb: 'Plan Detail', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/plans/PlanDetailPage'), 'PlanDetailPage'),
      },

      // Examination operations
      {
        path: 'examinations',
        handle: { breadcrumb: 'Examination Register', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/examinations/ExaminationRegisterPage'), 'ExaminationRegisterPage'),
      },
      {
        path: 'examinations/new',
        handle: { breadcrumb: 'Create Examination', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/examinations/CreateExaminationPage'), 'CreateExaminationPage'),
      },
      {
        path: 'examinations/:examinationId',
        handle: { breadcrumb: 'Examination Detail', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/examinations/ExaminationDetailPage'), 'ExaminationDetailPage'),
      },
      {
        path: 'examinations/:examinationId/workspace',
        handle: { breadcrumb: 'Fieldwork Workspace', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/examinations/ExaminationWorkspacePage'), 'ExaminationWorkspacePage'),
      },
      {
        path: 'examination-calendar',
        handle: { breadcrumb: 'Examination Calendar', phase: 2 } satisfies RouteHandle,
        lazy: async () => {
          const { ExaminationRegisterPage } = await import('@/features/examinations/ExaminationRegisterPage')
          return {
            Component: () => <ExaminationRegisterPage initialView="calendar" initialTitle="Examination Calendar" />,
          }
        },
      },
      {
        path: 'examination-programmes',
        handle: { breadcrumb: 'Examination Programmes', phase: 2 } satisfies RouteHandle,
        lazy: async () => {
          const { ExaminationLibraryPage } = await import('@/features/library/ExaminationLibraryPage')
          return {
            Component: () => <ExaminationLibraryPage initialStatus="Approved" initialTitle="Examination Programmes" />,
          }
        },
      },
      {
        path: 'fieldwork',
        handle: { breadcrumb: 'Fieldwork Workspace', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/examinations/FieldworkPage'), 'FieldworkPage'),
      },
      {
        path: 'examination-library',
        handle: { breadcrumb: 'Examination Library', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/library/ExaminationLibraryPage'), 'ExaminationLibraryPage'),
      },
      {
        path: 'evidence',
        handle: { breadcrumb: 'Evidence Repository', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/evidence/EvidenceRepositoryPage'), 'EvidenceRepositoryPage'),
      },
      {
        path: 'findings',
        handle: { breadcrumb: 'Supervisory Findings', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/findings/FindingsRegisterPage'), 'FindingsRegisterPage'),
      },
      {
        path: 'findings/:findingId',
        handle: { breadcrumb: 'Finding Detail', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/findings/FindingDetailPage'), 'FindingDetailPage'),
      },
      {
        path: 'remediation',
        handle: { breadcrumb: 'Follow-Up & Remediation', phase: 2 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/remediation/RemediationPage'), 'RemediationPage'),
      },

      // Prudential supervision
      {
        path: 'prudential/capital',
        handle: { breadcrumb: 'Capital Adequacy', phase: 3 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/prudential/CapitalAdequacyPage'), 'CapitalAdequacyPage'),
      },
      {
        path: 'prudential/credit',
        handle: { breadcrumb: 'Credit & Asset Quality', phase: 3 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/prudential/CreditAssetQualityPage'), 'CreditAssetQualityPage'),
      },
      {
        path: 'prudential/liquidity',
        handle: { breadcrumb: 'Liquidity & Treasury', phase: 3 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/prudential/LiquidityTreasuryPage'), 'LiquidityTreasuryPage'),
      },
      {
        path: 'prudential/stress-testing',
        handle: { breadcrumb: 'Stress Testing', phase: 3 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/prudential/StressTestingPage'), 'StressTestingPage'),
      },
      {
        path: 'prudential/indicators',
        handle: { breadcrumb: 'Prudential Indicators', phase: 3 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/prudential/PrudentialIndicatorsPage'), 'PrudentialIndicatorsPage'),
      },

      // Specialist supervision
      {
        path: 'specialist/governance',
        handle: { breadcrumb: 'Corporate Governance', phase: 4 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/specialist/CorporateGovernancePage'), 'CorporateGovernancePage'),
      },
      {
        path: 'specialist/erm',
        handle: { breadcrumb: 'Enterprise Risk Management', phase: 4 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/specialist/EnterpriseRiskPage'), 'EnterpriseRiskPage'),
      },
      {
        path: 'specialist/cybersecurity',
        handle: { breadcrumb: 'IT & Cybersecurity', phase: 4 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/specialist/CybersecurityPage'), 'CybersecurityPage'),
      },
      {
        path: 'specialist/aml',
        handle: { breadcrumb: 'AML/CFT/CPF', phase: 4 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/specialist/AmlPage'), 'AmlPage'),
      },
      {
        path: 'specialist/operations',
        handle: { breadcrumb: 'Operations & Internal Controls', phase: 4 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/specialist/OperationsPage'), 'OperationsPage'),
      },
      {
        path: 'specialist/consumer-protection',
        handle: { breadcrumb: 'Consumer Protection', phase: 4 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/specialist/ConsumerProtectionPage'), 'ConsumerProtectionPage'),
      },

      // Regulatory administration
      {
        path: 'regulatory/frameworks',
        handle: { breadcrumb: 'Regulatory Frameworks', phase: 4 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/regulatory/RegulatoryFrameworksPage'), 'RegulatoryFrameworksPage'),
      },
      {
        path: 'regulatory/obligations',
        handle: { breadcrumb: 'Regulatory Obligations', phase: 4 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/regulatory/RegulatoryObligationsPage'), 'RegulatoryObligationsPage'),
      },
      {
        path: 'regulatory/correspondence',
        handle: { breadcrumb: 'Regulatory Correspondence', phase: 4 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/regulatory/RegulatoryCorrespondencePage'), 'RegulatoryCorrespondencePage'),
      },
      {
        path: 'returns',
        handle: { breadcrumb: 'Regulatory Returns', phase: 3 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/returns/ReturnsDashboardPage'), 'ReturnsDashboardPage'),
      },
      {
        path: 'returns/:submissionId',
        handle: { breadcrumb: 'Submission Detail', phase: 3 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/returns/ReturnSubmissionDetailPage'), 'ReturnSubmissionDetailPage'),
      },
      {
        path: 'submission-monitoring',
        handle: { breadcrumb: 'Submission Monitoring', phase: 3 } satisfies RouteHandle,
        lazy: async () => {
          const { ReturnsDashboardPage } = await import('@/features/returns/ReturnsDashboardPage')
          return {
            Component: () => <ReturnsDashboardPage initialView="register" initialTitle="Submission Monitoring" />,
          }
        },
      },

      // Supervisory action
      {
        path: 'enforcement',
        handle: { breadcrumb: 'Enforcement Cases', phase: 5 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/enforcement/EnforcementRegisterPage'), 'EnforcementRegisterPage'),
      },
      {
        path: 'enforcement/:caseId',
        handle: { breadcrumb: 'Enforcement Case Detail', phase: 5 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/enforcement/EnforcementCaseDetailPage'), 'EnforcementCaseDetailPage'),
      },
      {
        path: 'directives',
        handle: { breadcrumb: 'Supervisory Directives', phase: 5 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/enforcement/SupervisoryDirectivesPage'), 'SupervisoryDirectivesPage'),
      },
      {
        path: 'sanctions',
        handle: { breadcrumb: 'Sanctions & Penalties', phase: 5 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/enforcement/SanctionsPenaltiesPage'), 'SanctionsPenaltiesPage'),
      },
      {
        path: 'corrective-action-plans',
        handle: { breadcrumb: 'Corrective Action Plans', phase: 5 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/enforcement/CorrectiveActionPlansPage'), 'CorrectiveActionPlansPage'),
      },

      // Intelligence & reporting
      {
        path: 'reports',
        handle: { breadcrumb: 'Supervisory Reports', phase: 5 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/intelligence/SupervisoryReportsPage'), 'SupervisoryReportsPage'),
      },
      {
        path: 'intelligence',
        handle: { breadcrumb: 'Industry Intelligence', phase: 5 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/intelligence/IndustryIntelligencePage'), 'IndustryIntelligencePage'),
      },
      {
        path: 'peer-benchmarking',
        handle: { breadcrumb: 'Peer Benchmarking', phase: 5 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/intelligence/PeerBenchmarkingPage'), 'PeerBenchmarkingPage'),
      },
      {
        path: 'systemic-risk',
        handle: { breadcrumb: 'Systemic Risk', phase: 5 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/intelligence/SystemicRiskPage'), 'SystemicRiskPage'),
      },
      {
        path: 'ai-assistant',
        handle: { breadcrumb: 'AI Supervisory Assistant', phase: 5 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/intelligence/AiAssistantPage'), 'AiAssistantPage'),
      },

      // Administration
      {
        path: 'admin/users',
        handle: { breadcrumb: 'User Management', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/UserManagementPage'), 'UserManagementPage'),
      },
      {
        path: 'admin/users/:userId',
        handle: { breadcrumb: 'User Detail', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/UserDetailPage'), 'UserDetailPage'),
      },
      {
        path: 'admin/roles',
        handle: { breadcrumb: 'Roles & Permissions', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/RolesPage'), 'RolesPage'),
      },
      {
        path: 'admin/permissions',
        handle: { breadcrumb: 'Permissions Management', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/PermissionsPage'), 'PermissionsPage'),
      },
      {
        path: 'admin/teams',
        handle: { breadcrumb: 'Teams & Departments', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/TeamsPage'), 'TeamsPage'),
      },
      {
        path: 'admin/workflows',
        handle: { breadcrumb: 'Workflow Configuration', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/WorkflowsPage'), 'WorkflowsPage'),
      },
      {
        path: 'admin/jurisdictions',
        handle: { breadcrumb: 'Jurisdiction Configuration', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/JurisdictionsPage'), 'JurisdictionsPage'),
      },
      {
        path: 'admin/institution-categories',
        handle: { breadcrumb: 'Institution Categories', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/InstitutionCategoriesPage'), 'InstitutionCategoriesPage'),
      },
      {
        path: 'admin/notification-settings',
        handle: { breadcrumb: 'Notification Settings', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/NotificationSettingsPage'), 'NotificationSettingsPage'),
      },
      {
        path: 'admin/audit-trail',
        handle: { breadcrumb: 'Audit Trail', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/AuditTrailPage'), 'AuditTrailPage'),
      },
      {
        path: 'admin/settings',
        handle: { breadcrumb: 'System Settings', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/SystemSettingsPage'), 'SystemSettingsPage'),
      },
      {
        path: 'profile',
        handle: { breadcrumb: 'My Profile', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/admin/MyProfilePage'), 'MyProfilePage'),
      },
    ],
  },

  // Institution portal
  {
    path: '/portal',
    element: <InstitutionPortalLayout />,
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <Navigate to="/portal/dashboard" replace /> },
      {
        path: 'dashboard',
        handle: { breadcrumb: 'Institution Dashboard', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalDashboardPage'), 'PortalDashboardPage'),
      },
      {
        path: 'returns',
        handle: { breadcrumb: 'Regulatory Returns', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalReturnsPage'), 'PortalReturnsPage'),
      },
      {
        path: 'requests',
        handle: { breadcrumb: 'Information Requests', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalRequestsPage'), 'PortalRequestsPage'),
      },
      {
        path: 'correspondence',
        handle: { breadcrumb: 'Information Requests', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalRequestsPage'), 'PortalRequestsPage'),
      },
      {
        path: 'examination-notices',
        handle: { breadcrumb: 'Examination Notices', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalExaminationNoticesPage'), 'PortalExaminationNoticesPage'),
      },
      {
        path: 'remediation',
        handle: { breadcrumb: 'Remediation & Findings', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalRemediationPage'), 'PortalRemediationPage'),
      },
      {
        path: 'directives',
        handle: { breadcrumb: 'Directives & Correspondence', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalDirectivesPage'), 'PortalDirectivesPage'),
      },
      {
        path: 'messages',
        handle: { breadcrumb: 'Messages', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalMessagesPage'), 'PortalMessagesPage'),
      },
      {
        path: 'documents',
        handle: { breadcrumb: 'Documents', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalDocumentsPage'), 'PortalDocumentsPage'),
      },
      {
        path: 'users',
        handle: { breadcrumb: 'Organisation Users', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalUsersPage'), 'PortalUsersPage'),
      },
      {
        path: 'profile',
        handle: { breadcrumb: 'Profile', phase: 6 } satisfies RouteHandle,
        lazy: lazyPage(() => import('@/features/portal/PortalProfilePage'), 'PortalProfilePage'),
      },
    ],
  },

  { path: '*', element: <NotFoundPage /> },
    ],
  },
])
