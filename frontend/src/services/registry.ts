/**
 * Central service registry: picks live API or mock implementation in one place
 * based on `USE_LIVE_API` (`VITE_USE_API === 'true'` outside test runs).
 *
 * Feature screens and hooks import service singletons from here rather than
 * from `@/services/mock/*`, breaking all Mock <-> Api circular dependencies.
 */
import { USE_LIVE_API } from '@/services/api/apiClient'

import type { AdminService } from '@/services/contracts/AdminService'
import type { AuthService } from '@/services/contracts/AuthService'
import type { DashboardService } from '@/services/contracts/DashboardService'
import type { EnforcementService } from '@/services/contracts/EnforcementService'
import type { EvidenceService } from '@/services/contracts/EvidenceService'
import type { ExaminationService } from '@/services/contracts/ExaminationService'
import type { FindingService } from '@/services/contracts/FindingService'
import type { BranchService, DirectorService, InstitutionService } from '@/services/contracts/InstitutionService'
import type { IntelligenceService } from '@/services/contracts/IntelligenceService'
import type { LibraryService } from '@/services/contracts/LibraryService'
import type { NotificationService } from '@/services/contracts/NotificationService'
import type { PlanService } from '@/services/contracts/PlanService'
import type { PortalService } from '@/services/contracts/PortalService'
import type {
  CapitalAdequacyService,
  CreditQualityService,
  IndicatorCatalogueService,
  LiquidityTreasuryService,
  StressTestingService,
} from '@/services/contracts/PrudentialService'
import type {
  CorrespondenceService,
  FrameworkService,
  ObligationService,
} from '@/services/contracts/RegulatoryService'
import type { RemediationService } from '@/services/contracts/RemediationService'
import type { ReturnsService, ReturnTemplateService } from '@/services/contracts/ReturnsService'
import type { RiskAssessmentService } from '@/services/contracts/RiskAssessmentService'
import type { SearchService } from '@/services/contracts/SearchService'
import type { SpecialistService } from '@/services/contracts/SpecialistService'
import type { QueueCountsService, SupervisionReadService } from '@/services/contracts/SupervisionReadService'
import type { EarlyWarningService, SurveillanceService } from '@/services/contracts/SurveillanceService'
import type { WorkQueueService } from '@/services/contracts/WorkQueueService'

import { createApiAdminService } from '@/services/api/ApiAdminService'
import { ApiAuthService } from '@/services/api/ApiAuthService'
import { ApiDashboardService } from '@/services/api/ApiDashboardService'
import { createApiEarlyWarningService } from '@/services/api/ApiEarlyWarningService'
import { createApiEnforcementService } from '@/services/api/ApiEnforcementService'
import { createApiEvidenceService } from '@/services/api/ApiEvidenceService'
import { createApiExaminationService } from '@/services/api/ApiExaminationService'
import { createApiFindingService } from '@/services/api/ApiFindingService'
import { ApiInstitutionService } from '@/services/api/ApiInstitutionService'
import { createApiIntelligenceService } from '@/services/api/ApiIntelligenceService'
import { ApiNotificationService } from '@/services/api/ApiNotificationService'
import { createApiPlanService } from '@/services/api/ApiPlanService'
import { createApiPortalService } from '@/services/api/ApiPortalService'
import {
  createApiIndicatorCatalogueService,
  createApiStressTestingService,
} from '@/services/api/ApiPrudentialService'
import {
  createApiCorrespondenceService,
  createApiFrameworkService,
  createApiObligationService,
} from '@/services/api/ApiRegulatoryService'
import { createApiRemediationService } from '@/services/api/ApiRemediationService'
import { createApiReturnsService } from '@/services/api/ApiReturnsService'
import { createApiRiskAssessmentService } from '@/services/api/ApiRiskAssessmentService'
import { ApiSearchService } from '@/services/api/ApiSearchService'
import { createApiSpecialistService } from '@/services/api/ApiSpecialistService'
import { ApiWorkQueueService } from '@/services/api/ApiWorkQueueService'

import { MockAdminService } from '@/services/mock/MockAdminService'
import { MockAuthService } from '@/services/mock/MockAuthService'
import { MockBranchService } from '@/services/mock/MockBranchService'
import { MockDashboardService } from '@/services/mock/MockDashboardService'
import { MockDirectorService } from '@/services/mock/MockDirectorService'
import { MockEnforcementService } from '@/services/mock/MockEnforcementService'
import { MockEvidenceService } from '@/services/mock/MockEvidenceService'
import { MockExaminationService } from '@/services/mock/MockExaminationService'
import { MockFindingService } from '@/services/mock/MockFindingService'
import { MockInstitutionService } from '@/services/mock/MockInstitutionService'
import { MockIntelligenceService } from '@/services/mock/MockIntelligenceService'
import { MockLibraryService } from '@/services/mock/MockLibraryService'
import { MockNotificationService } from '@/services/mock/MockNotificationService'
import { MockPlanService } from '@/services/mock/MockPlanService'
import { MockPortalService } from '@/services/mock/MockPortalService'
import {
  MockCapitalAdequacyService,
  MockCreditQualityService,
  MockIndicatorCatalogueService,
  MockLiquidityTreasuryService,
  MockStressTestingService,
} from '@/services/mock/MockPrudentialService'
import {
  MockCorrespondenceService,
  MockFrameworkService,
  MockObligationService,
} from '@/services/mock/MockRegulatoryService'
import { MockRemediationService } from '@/services/mock/MockRemediationService'
import { MockReturnsService, MockReturnTemplateService } from '@/services/mock/MockReturnsService'
import { MockRiskAssessmentService } from '@/services/mock/MockRiskAssessmentService'
import { MockSearchService } from '@/services/mock/MockSearchService'
import { MockSpecialistService } from '@/services/mock/MockSpecialistService'
import {
  MockQueueCountsService,
  MockSupervisionReadService,
} from '@/services/mock/MockSupervisionReadService'
import { MockEarlyWarningService, MockSurveillanceService } from '@/services/mock/MockSurveillanceService'
import { MockWorkQueueService } from '@/services/mock/MockWorkQueueService'

export const authService: AuthService = USE_LIVE_API
  ? new ApiAuthService()
  : new MockAuthService()

export const adminService: AdminService = USE_LIVE_API
  ? createApiAdminService(new MockAdminService())
  : new MockAdminService()

export const dashboardService: DashboardService = USE_LIVE_API
  ? new ApiDashboardService()
  : new MockDashboardService()

export const institutionService: InstitutionService = USE_LIVE_API
  ? new ApiInstitutionService()
  : new MockInstitutionService()

export const branchService: BranchService = new MockBranchService()
export const directorService: DirectorService = new MockDirectorService()

export const notificationService: NotificationService = USE_LIVE_API
  ? new ApiNotificationService()
  : new MockNotificationService()

export const searchService: SearchService = USE_LIVE_API
  ? new ApiSearchService()
  : new MockSearchService()

export const workQueueService: WorkQueueService = USE_LIVE_API
  ? new ApiWorkQueueService()
  : new MockWorkQueueService()

export const supervisionReadService: SupervisionReadService = new MockSupervisionReadService()
export const queueCountsService: QueueCountsService = new MockQueueCountsService()

export const riskAssessmentService: RiskAssessmentService = USE_LIVE_API
  ? createApiRiskAssessmentService(new MockRiskAssessmentService())
  : new MockRiskAssessmentService()

export const planService: PlanService = USE_LIVE_API
  ? createApiPlanService(new MockPlanService())
  : new MockPlanService()

export const examinationService: ExaminationService = USE_LIVE_API
  ? createApiExaminationService(new MockExaminationService())
  : new MockExaminationService()

export const findingService: FindingService = USE_LIVE_API
  ? createApiFindingService(new MockFindingService())
  : new MockFindingService()

export const evidenceService: EvidenceService = USE_LIVE_API
  ? createApiEvidenceService(new MockEvidenceService())
  : new MockEvidenceService()

export const remediationService: RemediationService = USE_LIVE_API
  ? createApiRemediationService(new MockRemediationService())
  : new MockRemediationService()

export const returnsService: ReturnsService = USE_LIVE_API
  ? createApiReturnsService(new MockReturnsService())
  : new MockReturnsService()

export const returnTemplateService: ReturnTemplateService = new MockReturnTemplateService()

export const surveillanceService: SurveillanceService = new MockSurveillanceService()

export const earlyWarningService: EarlyWarningService = USE_LIVE_API
  ? createApiEarlyWarningService(new MockEarlyWarningService())
  : new MockEarlyWarningService()

export const capitalAdequacyService: CapitalAdequacyService = new MockCapitalAdequacyService()
export const creditQualityService: CreditQualityService = new MockCreditQualityService()
export const liquidityTreasuryService: LiquidityTreasuryService = new MockLiquidityTreasuryService()

export const stressTestingService: StressTestingService = USE_LIVE_API
  ? createApiStressTestingService(new MockStressTestingService())
  : new MockStressTestingService()

export const indicatorCatalogueService: IndicatorCatalogueService = USE_LIVE_API
  ? createApiIndicatorCatalogueService(new MockIndicatorCatalogueService())
  : new MockIndicatorCatalogueService()

export const frameworkService: FrameworkService = USE_LIVE_API
  ? createApiFrameworkService(new MockFrameworkService())
  : new MockFrameworkService()

export const obligationService: ObligationService = USE_LIVE_API
  ? createApiObligationService(new MockObligationService())
  : new MockObligationService()

export const correspondenceService: CorrespondenceService = USE_LIVE_API
  ? createApiCorrespondenceService(new MockCorrespondenceService())
  : new MockCorrespondenceService()

export const specialistService: SpecialistService = USE_LIVE_API
  ? createApiSpecialistService(new MockSpecialistService())
  : new MockSpecialistService()

export const enforcementService: EnforcementService = USE_LIVE_API
  ? createApiEnforcementService(new MockEnforcementService())
  : new MockEnforcementService()

export const intelligenceService: IntelligenceService = USE_LIVE_API
  ? createApiIntelligenceService(new MockIntelligenceService())
  : new MockIntelligenceService()

export const portalService: PortalService = USE_LIVE_API
  ? createApiPortalService(new MockPortalService())
  : new MockPortalService()

export const libraryService: LibraryService = new MockLibraryService()
