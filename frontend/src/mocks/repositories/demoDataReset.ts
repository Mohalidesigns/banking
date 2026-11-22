/**
 * Central Reset Demo Data action (Spec §17.4). Restores every mutable
 * prototype-session repository to the initial fictional dataset. Only
 * in-memory demo state is touched — nothing real is stored anywhere.
 */
import { adminRepository } from '@/mocks/repositories/adminRepository'
import { enforcementRepository } from '@/mocks/repositories/enforcementRepository'
import { examinationRepository } from '@/mocks/repositories/examinationRepository'
import { evidenceRepository } from '@/mocks/repositories/evidenceRepository'
import { findingRepository } from '@/mocks/repositories/findingRepository'
import { intelligenceRepository } from '@/mocks/repositories/intelligenceRepository'
import { institutionRepository } from '@/mocks/repositories/institutionRepository'
import { libraryRepository } from '@/mocks/repositories/libraryRepository'
import { notificationRepository } from '@/mocks/repositories/notificationRepository'
import { planRepository } from '@/mocks/repositories/planRepository'
import { portalRepository } from '@/mocks/repositories/portalRepository'
import { prudentialRepository } from '@/mocks/repositories/prudentialRepository'
import { regulatoryRepository } from '@/mocks/repositories/regulatoryRepository'
import { remediationRepository } from '@/mocks/repositories/remediationRepository'
import { returnsRepository } from '@/mocks/repositories/returnsRepository'
import { riskAssessmentRepository } from '@/mocks/repositories/riskAssessmentRepository'
import { specialistRepository } from '@/mocks/repositories/specialistRepository'
import { surveillanceRepository } from '@/mocks/repositories/surveillanceRepository'
import { workQueueRepository } from '@/mocks/repositories/workQueueRepository'

export function resetAllDemoData(): void {
  adminRepository.reset()
  enforcementRepository.reset()
  examinationRepository.reset()
  evidenceRepository.reset()
  findingRepository.reset()
  intelligenceRepository.reset()
  institutionRepository.reset()
  libraryRepository.reset()
  planRepository.reset()
  portalRepository.reset()
  prudentialRepository.reset()
  regulatoryRepository.reset()
  remediationRepository.reset()
  returnsRepository.reset()
  riskAssessmentRepository.reset()
  specialistRepository.reset()
  surveillanceRepository.reset()
  workQueueRepository.reset()
  notificationRepository.reset()
}
