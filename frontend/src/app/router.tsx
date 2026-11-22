import { createBrowserRouter, Navigate } from 'react-router'
import { CommandCentrePage } from '@/features/dashboard/CommandCentrePage'
import { NotFoundPage } from '@/features/errors/NotFoundPage'
import { MyWorkPage } from '@/features/work/MyWorkPage'
import { InstitutionRegistryPage } from '@/features/institutions/InstitutionRegistryPage'
import { InstitutionProfilePage } from '@/features/institutions/InstitutionProfilePage'
import { InstitutionGroupsPage } from '@/features/institutions/InstitutionGroupsPage'
import { BranchNetworkPage } from '@/features/institutions/BranchNetworkPage'
import { DirectorsPage } from '@/features/institutions/DirectorsPage'
import { ForgotPasswordPage } from '@/features/auth/ForgotPasswordPage'
import { LoginPage } from '@/features/auth/LoginPage'
import { PortalLoginPage } from '@/features/auth/PortalLoginPage'
import { ResetPasswordPage } from '@/features/auth/ResetPasswordPage'
import { RiskAssessmentDetailPage } from '@/features/risk/RiskAssessmentDetailPage'
import { RiskAssessmentsPage } from '@/features/risk/RiskAssessmentsPage'
import { RiskAssessmentWizardPage } from '@/features/risk/RiskAssessmentWizardPage'
import { RiskBasedSupervisionPage } from '@/features/risk/RiskBasedSupervisionPage'
import { PlanDetailPage } from '@/features/plans/PlanDetailPage'
import { PlanWizardPage } from '@/features/plans/PlanWizardPage'
import { SupervisoryPlansPage } from '@/features/plans/SupervisoryPlansPage'
import { CreateExaminationPage } from '@/features/examinations/CreateExaminationPage'
import { ExaminationDetailPage } from '@/features/examinations/ExaminationDetailPage'
import { ExaminationRegisterPage } from '@/features/examinations/ExaminationRegisterPage'
import { ExaminationWorkspacePage } from '@/features/examinations/ExaminationWorkspacePage'
import { FieldworkPage } from '@/features/examinations/FieldworkPage'
import { ExaminationLibraryPage } from '@/features/library/ExaminationLibraryPage'
import { EvidenceRepositoryPage } from '@/features/evidence/EvidenceRepositoryPage'
import { FindingDetailPage } from '@/features/findings/FindingDetailPage'
import { FindingsRegisterPage } from '@/features/findings/FindingsRegisterPage'
import { RemediationPage } from '@/features/remediation/RemediationPage'
import { EnforcementRegisterPage } from '@/features/enforcement/EnforcementRegisterPage'
import { EnforcementCaseDetailPage } from '@/features/enforcement/EnforcementCaseDetailPage'
import { SupervisoryDirectivesPage } from '@/features/enforcement/SupervisoryDirectivesPage'
import { SanctionsPenaltiesPage } from '@/features/enforcement/SanctionsPenaltiesPage'
import { CorrectiveActionPlansPage } from '@/features/enforcement/CorrectiveActionPlansPage'
import { CapitalAdequacyPage } from '@/features/prudential/CapitalAdequacyPage'
import { CreditAssetQualityPage } from '@/features/prudential/CreditAssetQualityPage'
import { LiquidityTreasuryPage } from '@/features/prudential/LiquidityTreasuryPage'
import { StressTestingPage } from '@/features/prudential/StressTestingPage'
import { PrudentialIndicatorsPage } from '@/features/prudential/PrudentialIndicatorsPage'
import { RegulatoryCorrespondencePage } from '@/features/regulatory/RegulatoryCorrespondencePage'
import { RegulatoryFrameworksPage } from '@/features/regulatory/RegulatoryFrameworksPage'
import { CorporateGovernancePage } from '@/features/specialist/CorporateGovernancePage'
import { EnterpriseRiskPage } from '@/features/specialist/EnterpriseRiskPage'
import { CybersecurityPage } from '@/features/specialist/CybersecurityPage'
import { AmlPage } from '@/features/specialist/AmlPage'
import { OperationsPage } from '@/features/specialist/OperationsPage'
import { ConsumerProtectionPage } from '@/features/specialist/ConsumerProtectionPage'
import { RegulatoryObligationsPage } from '@/features/regulatory/RegulatoryObligationsPage'
import { IndustryIntelligencePage } from '@/features/intelligence/IndustryIntelligencePage'
import { UserManagementPage } from '@/features/admin/UserManagementPage'
import { UserDetailPage } from '@/features/admin/UserDetailPage'
import { RolesPage } from '@/features/admin/RolesPage'
import { PermissionsPage } from '@/features/admin/PermissionsPage'
import { TeamsPage } from '@/features/admin/TeamsPage'
import { WorkflowsPage } from '@/features/admin/WorkflowsPage'
import { JurisdictionsPage } from '@/features/admin/JurisdictionsPage'
import { InstitutionCategoriesPage } from '@/features/admin/InstitutionCategoriesPage'
import { NotificationSettingsPage } from '@/features/admin/NotificationSettingsPage'
import { SystemSettingsPage } from '@/features/admin/SystemSettingsPage'
import { AuditTrailPage } from '@/features/admin/AuditTrailPage'
import { NotificationsPage } from '@/features/admin/NotificationsPage'
import { MyProfilePage } from '@/features/admin/MyProfilePage'
import { AiAssistantPage } from '@/features/intelligence/AiAssistantPage'
import { SupervisoryReportsPage } from '@/features/intelligence/SupervisoryReportsPage'
import { SystemicRiskPage } from '@/features/intelligence/SystemicRiskPage'
import { PeerBenchmarkingPage } from '@/features/intelligence/PeerBenchmarkingPage'
import { ReturnsDashboardPage } from '@/features/returns/ReturnsDashboardPage'
import { ReturnSubmissionDetailPage } from '@/features/returns/ReturnSubmissionDetailPage'
import { PortalDashboardPage } from '@/features/portal/PortalDashboardPage'
import { PortalReturnsPage } from '@/features/portal/PortalReturnsPage'
import { PortalRequestsPage } from '@/features/portal/PortalRequestsPage'
import { PortalRemediationPage } from '@/features/portal/PortalRemediationPage'
import { PortalExaminationNoticesPage } from '@/features/portal/PortalExaminationNoticesPage'
import { PortalDirectivesPage } from '@/features/portal/PortalDirectivesPage'
import { PortalMessagesPage } from '@/features/portal/PortalMessagesPage'
import { PortalDocumentsPage } from '@/features/portal/PortalDocumentsPage'
import { PortalUsersPage } from '@/features/portal/PortalUsersPage'
import { PortalProfilePage } from '@/features/portal/PortalProfilePage'
import { SurveillancePage } from '@/features/surveillance/SurveillancePage'
import { EarlyWarningsPage } from '@/features/early-warnings/EarlyWarningsPage'
import { AuthLayout } from '@/layouts/AuthLayout'
import { InstitutionPortalLayout } from '@/layouts/InstitutionPortalLayout'
import { RegulatorLayout } from '@/layouts/RegulatorLayout'
import type { RouteHandle } from '@/app/handle'

/**
 * Every Spec §4 route is registered, plus routes for sidebar-only items so
 * navigation has no dead ends. `handle` metadata drives the topbar title,
 * breadcrumbs and placeholder phase labels. As of Phase 6B every route
 * renders a complete screen — the shared ModulePlaceholder is no longer
 * referenced by the router.
 */
export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/app/dashboard" replace /> },

  // Auth
  {
    element: <AuthLayout />,
    children: [
      { path: '/login', element: <LoginPage /> },
      { path: '/forgot-password', element: <ForgotPasswordPage /> },
      { path: '/reset-password', element: <ResetPasswordPage /> },
    ],
  },
  { path: '/portal/login', element: <PortalLoginPage /> },

  // Regulator workspace
  {
    path: '/app',
    element: <RegulatorLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/app/dashboard" replace />,
      },
      {
        path: 'dashboard',
        handle: { breadcrumb: 'Command Centre', phase: 2 } satisfies RouteHandle,
        Component: CommandCentrePage,
      },
      {
        path: 'my-work',
        handle: { breadcrumb: 'My Work', phase: 2 } satisfies RouteHandle,
        Component: MyWorkPage,
      },
      {
        path: 'notifications',
        handle: { breadcrumb: 'Notifications', phase: 6 } satisfies RouteHandle,
        Component: NotificationsPage,
      },

      // Institution management
      {
        path: 'institutions',
        handle: { breadcrumb: 'Institution Registry', phase: 2 } satisfies RouteHandle,
        Component: InstitutionRegistryPage,
      },
      {
        path: 'institutions/:institutionId',
        handle: { breadcrumb: 'Institution Profile', phase: 2 } satisfies RouteHandle,
        Component: InstitutionProfilePage,
      },
      {
        path: 'institutions/:institutionId/financials',
        handle: { breadcrumb: 'Financial Profile', phase: 2 } satisfies RouteHandle,
        Component: InstitutionProfilePage,
      },
      {
        path: 'institutions/:institutionId/risk',
        handle: { breadcrumb: 'Institution Risk Profile', phase: 2 } satisfies RouteHandle,
        Component: InstitutionProfilePage,
      },
      {
        path: 'institutions/:institutionId/examinations',
        handle: { breadcrumb: 'Examination History', phase: 2 } satisfies RouteHandle,
        Component: InstitutionProfilePage,
      },
      {
        path: 'institution-groups',
        handle: { breadcrumb: 'Institution Groups', phase: 2 } satisfies RouteHandle,
        Component: InstitutionGroupsPage,
      },
      {
        path: 'branch-network',
        handle: { breadcrumb: 'Branch Network', phase: 2 } satisfies RouteHandle,
        Component: BranchNetworkPage,
      },
      {
        path: 'directors',
        handle: { breadcrumb: 'Directors & Key Officers', phase: 2 } satisfies RouteHandle,
        Component: DirectorsPage,
      },

      // Surveillance & risk
      {
        path: 'surveillance',
        handle: { breadcrumb: 'Off-Site Surveillance', phase: 3 } satisfies RouteHandle,
        Component: SurveillancePage,
      },
      {
        path: 'risk-based-supervision',
        handle: { breadcrumb: 'Risk-Based Supervision', phase: 2 } satisfies RouteHandle,
        Component: RiskBasedSupervisionPage,
      },
      {
        path: 'risk-assessments',
        handle: { breadcrumb: 'Risk Assessments', phase: 2 } satisfies RouteHandle,
        Component: RiskAssessmentsPage,
      },
      {
        path: 'risk-assessments/new',
        handle: { breadcrumb: 'New Risk Assessment', phase: 2 } satisfies RouteHandle,
        Component: RiskAssessmentWizardPage,
      },
      {
        path: 'risk-assessments/:assessmentId',
        handle: { breadcrumb: 'Risk Assessment Detail', phase: 2 } satisfies RouteHandle,
        Component: RiskAssessmentDetailPage,
      },
      {
        path: 'early-warnings',
        handle: { breadcrumb: 'Early Warning Alerts', phase: 3 } satisfies RouteHandle,
        Component: EarlyWarningsPage,
      },
      {
        path: 'supervisory-plans',
        handle: { breadcrumb: 'Supervisory Plans', phase: 2 } satisfies RouteHandle,
        Component: SupervisoryPlansPage,
      },
      {
        path: 'supervisory-plans/new',
        handle: { breadcrumb: 'New Supervisory Plan', phase: 2 } satisfies RouteHandle,
        Component: PlanWizardPage,
      },
      {
        path: 'supervisory-plans/:planId',
        handle: { breadcrumb: 'Plan Detail', phase: 2 } satisfies RouteHandle,
        Component: PlanDetailPage,
      },

      // Examination operations
      {
        path: 'examinations',
        handle: { breadcrumb: 'Examination Register', phase: 2 } satisfies RouteHandle,
        Component: ExaminationRegisterPage,
      },
      {
        path: 'examinations/new',
        handle: { breadcrumb: 'Create Examination', phase: 2 } satisfies RouteHandle,
        Component: CreateExaminationPage,
      },
      {
        path: 'examinations/:examinationId',
        handle: { breadcrumb: 'Examination Detail', phase: 2 } satisfies RouteHandle,
        Component: ExaminationDetailPage,
      },
      {
        path: 'examinations/:examinationId/workspace',
        handle: { breadcrumb: 'Fieldwork Workspace', phase: 2 } satisfies RouteHandle,
        Component: ExaminationWorkspacePage,
      },
      {
        path: 'examination-calendar',
        handle: { breadcrumb: 'Examination Calendar', phase: 2 } satisfies RouteHandle,
        element: <ExaminationRegisterPage initialView="calendar" initialTitle="Examination Calendar" />,
      },
      {
        path: 'examination-programmes',
        handle: { breadcrumb: 'Examination Programmes', phase: 2 } satisfies RouteHandle,
        element: <ExaminationLibraryPage initialStatus="Approved" initialTitle="Examination Programmes" />,
      },
      {
        path: 'fieldwork',
        handle: { breadcrumb: 'Fieldwork Workspace', phase: 2 } satisfies RouteHandle,
        Component: FieldworkPage,
      },
      {
        path: 'examination-library',
        handle: { breadcrumb: 'Examination Library', phase: 2 } satisfies RouteHandle,
        Component: ExaminationLibraryPage,
      },
      {
        path: 'evidence',
        handle: { breadcrumb: 'Evidence Repository', phase: 2 } satisfies RouteHandle,
        Component: EvidenceRepositoryPage,
      },
      {
        path: 'findings',
        handle: { breadcrumb: 'Supervisory Findings', phase: 2 } satisfies RouteHandle,
        Component: FindingsRegisterPage,
      },
      {
        path: 'findings/:findingId',
        handle: { breadcrumb: 'Finding Detail', phase: 2 } satisfies RouteHandle,
        Component: FindingDetailPage,
      },
      {
        path: 'remediation',
        handle: { breadcrumb: 'Follow-Up & Remediation', phase: 2 } satisfies RouteHandle,
        Component: RemediationPage,
      },

      // Prudential supervision
      {
        path: 'prudential/capital',
        handle: { breadcrumb: 'Capital Adequacy', phase: 3 } satisfies RouteHandle,
        Component: CapitalAdequacyPage,
      },
      {
        path: 'prudential/credit',
        handle: { breadcrumb: 'Credit & Asset Quality', phase: 3 } satisfies RouteHandle,
        Component: CreditAssetQualityPage,
      },
      {
        path: 'prudential/liquidity',
        handle: { breadcrumb: 'Liquidity & Treasury', phase: 3 } satisfies RouteHandle,
        Component: LiquidityTreasuryPage,
      },
      {
        path: 'prudential/stress-testing',
        handle: { breadcrumb: 'Stress Testing', phase: 3 } satisfies RouteHandle,
        Component: StressTestingPage,
      },
      {
        path: 'prudential/indicators',
        handle: { breadcrumb: 'Prudential Indicators', phase: 3 } satisfies RouteHandle,
        Component: PrudentialIndicatorsPage,
      },

      // Specialist supervision
      {
        path: 'specialist/governance',
        handle: { breadcrumb: 'Corporate Governance', phase: 4 } satisfies RouteHandle,
        Component: CorporateGovernancePage,
      },
      {
        path: 'specialist/erm',
        handle: { breadcrumb: 'Enterprise Risk Management', phase: 4 } satisfies RouteHandle,
        Component: EnterpriseRiskPage,
      },
      {
        path: 'specialist/cybersecurity',
        handle: { breadcrumb: 'IT & Cybersecurity', phase: 4 } satisfies RouteHandle,
        Component: CybersecurityPage,
      },
      {
        path: 'specialist/aml',
        handle: { breadcrumb: 'AML/CFT/CPF', phase: 4 } satisfies RouteHandle,
        Component: AmlPage,
      },
      {
        path: 'specialist/operations',
        handle: { breadcrumb: 'Operations & Internal Controls', phase: 4 } satisfies RouteHandle,
        Component: OperationsPage,
      },
      {
        path: 'specialist/consumer-protection',
        handle: { breadcrumb: 'Consumer Protection', phase: 4 } satisfies RouteHandle,
        Component: ConsumerProtectionPage,
      },

      // Regulatory administration
      {
        path: 'regulatory/frameworks',
        handle: { breadcrumb: 'Regulatory Frameworks', phase: 4 } satisfies RouteHandle,
        Component: RegulatoryFrameworksPage,
      },
      {
        path: 'regulatory/obligations',
        handle: { breadcrumb: 'Regulatory Obligations', phase: 4 } satisfies RouteHandle,
        Component: RegulatoryObligationsPage,
      },
      {
        path: 'regulatory/correspondence',
        handle: { breadcrumb: 'Regulatory Correspondence', phase: 4 } satisfies RouteHandle,
        Component: RegulatoryCorrespondencePage,
      },
      {
        path: 'returns',
        handle: { breadcrumb: 'Regulatory Returns', phase: 3 } satisfies RouteHandle,
        Component: ReturnsDashboardPage,
      },
      {
        path: 'returns/:submissionId',
        handle: { breadcrumb: 'Submission Detail', phase: 3 } satisfies RouteHandle,
        Component: ReturnSubmissionDetailPage,
      },
      {
        path: 'submission-monitoring',
        handle: { breadcrumb: 'Submission Monitoring', phase: 3 } satisfies RouteHandle,
        element: <ReturnsDashboardPage initialView="register" initialTitle="Submission Monitoring" />,
      },

      // Supervisory action
      {
        path: 'enforcement',
        handle: { breadcrumb: 'Enforcement Cases', phase: 5 } satisfies RouteHandle,
        Component: EnforcementRegisterPage,
      },
      {
        path: 'enforcement/:caseId',
        handle: { breadcrumb: 'Enforcement Case Detail', phase: 5 } satisfies RouteHandle,
        Component: EnforcementCaseDetailPage,
      },
      {
        path: 'directives',
        handle: { breadcrumb: 'Supervisory Directives', phase: 5 } satisfies RouteHandle,
        Component: SupervisoryDirectivesPage,
      },
      {
        path: 'sanctions',
        handle: { breadcrumb: 'Sanctions & Penalties', phase: 5 } satisfies RouteHandle,
        Component: SanctionsPenaltiesPage,
      },
      {
        path: 'corrective-action-plans',
        handle: { breadcrumb: 'Corrective Action Plans', phase: 5 } satisfies RouteHandle,
        Component: CorrectiveActionPlansPage,
      },

      // Intelligence & reporting
      {
        path: 'reports',
        handle: { breadcrumb: 'Supervisory Reports', phase: 5 } satisfies RouteHandle,
        Component: SupervisoryReportsPage,
      },
      {
        path: 'intelligence',
        handle: { breadcrumb: 'Industry Intelligence', phase: 5 } satisfies RouteHandle,
        Component: IndustryIntelligencePage,
      },
      {
        path: 'peer-benchmarking',
        handle: { breadcrumb: 'Peer Benchmarking', phase: 5 } satisfies RouteHandle,
        Component: PeerBenchmarkingPage,
      },
      {
        path: 'systemic-risk',
        handle: { breadcrumb: 'Systemic Risk', phase: 5 } satisfies RouteHandle,
        Component: SystemicRiskPage,
      },
      {
        path: 'ai-assistant',
        handle: { breadcrumb: 'AI Supervisory Assistant', phase: 5 } satisfies RouteHandle,
        Component: AiAssistantPage,
      },

      // Administration
      {
        path: 'admin/users',
        handle: { breadcrumb: 'User Management', phase: 6 } satisfies RouteHandle,
        Component: UserManagementPage,
      },
      {
        path: 'admin/users/:userId',
        handle: { breadcrumb: 'User Detail', phase: 6 } satisfies RouteHandle,
        Component: UserDetailPage,
      },
      {
        path: 'admin/roles',
        handle: { breadcrumb: 'Roles & Permissions', phase: 6 } satisfies RouteHandle,
        Component: RolesPage,
      },
      {
        path: 'admin/permissions',
        handle: { breadcrumb: 'Permissions Management', phase: 6 } satisfies RouteHandle,
        Component: PermissionsPage,
      },
      {
        path: 'admin/teams',
        handle: { breadcrumb: 'Teams & Departments', phase: 6 } satisfies RouteHandle,
        Component: TeamsPage,
      },
      {
        path: 'admin/workflows',
        handle: { breadcrumb: 'Workflow Configuration', phase: 6 } satisfies RouteHandle,
        Component: WorkflowsPage,
      },
      {
        path: 'admin/jurisdictions',
        handle: { breadcrumb: 'Jurisdiction Configuration', phase: 6 } satisfies RouteHandle,
        Component: JurisdictionsPage,
      },
      {
        path: 'admin/institution-categories',
        handle: { breadcrumb: 'Institution Categories', phase: 6 } satisfies RouteHandle,
        Component: InstitutionCategoriesPage,
      },
      {
        path: 'admin/notification-settings',
        handle: { breadcrumb: 'Notification Settings', phase: 6 } satisfies RouteHandle,
        Component: NotificationSettingsPage,
      },
      {
        path: 'admin/audit-trail',
        handle: { breadcrumb: 'Audit Trail', phase: 6 } satisfies RouteHandle,
        Component: AuditTrailPage,
      },
      {
        path: 'admin/settings',
        handle: { breadcrumb: 'System Settings', phase: 6 } satisfies RouteHandle,
        Component: SystemSettingsPage,
      },
      {
        path: 'profile',
        handle: { breadcrumb: 'My Profile', phase: 6 } satisfies RouteHandle,
        Component: MyProfilePage,
      },
    ],
  },

  // Institution portal
  {
    path: '/portal',
    element: <InstitutionPortalLayout />,
    children: [
      { index: true, element: <Navigate to="/portal/dashboard" replace /> },
      {
        path: 'dashboard',
        handle: { breadcrumb: 'Institution Dashboard', phase: 6 } satisfies RouteHandle,
        Component: PortalDashboardPage,
      },
      {
        path: 'returns',
        handle: { breadcrumb: 'Regulatory Returns', phase: 6 } satisfies RouteHandle,
        Component: PortalReturnsPage,
      },
      {
        path: 'requests',
        handle: { breadcrumb: 'Information Requests', phase: 6 } satisfies RouteHandle,
        Component: PortalRequestsPage,
      },
      {
        path: 'examination-notices',
        handle: { breadcrumb: 'Examination Notices', phase: 6 } satisfies RouteHandle,
        Component: PortalExaminationNoticesPage,
      },
      {
        path: 'remediation',
        handle: { breadcrumb: 'Remediation & Findings', phase: 6 } satisfies RouteHandle,
        Component: PortalRemediationPage,
      },
      {
        path: 'directives',
        handle: { breadcrumb: 'Directives & Correspondence', phase: 6 } satisfies RouteHandle,
        Component: PortalDirectivesPage,
      },
      {
        path: 'messages',
        handle: { breadcrumb: 'Messages', phase: 6 } satisfies RouteHandle,
        Component: PortalMessagesPage,
      },
      {
        path: 'documents',
        handle: { breadcrumb: 'Documents', phase: 6 } satisfies RouteHandle,
        Component: PortalDocumentsPage,
      },
      {
        path: 'users',
        handle: { breadcrumb: 'Organisation Users', phase: 6 } satisfies RouteHandle,
        Component: PortalUsersPage,
      },
      {
        path: 'profile',
        handle: { breadcrumb: 'Profile', phase: 6 } satisfies RouteHandle,
        Component: PortalProfilePage,
      },
    ],
  },

  { path: '*', element: <NotFoundPage /> },
])

