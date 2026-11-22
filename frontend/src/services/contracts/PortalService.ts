import type { PortalActorContext } from '@/types/portal'
import type {
  PortalCorrespondenceItem,
  PortalDashboard,
  PortalDirective,
  PortalDocumentPage,
  PortalDocumentUploadInput,
  PortalEvidenceUploadInput,
  PortalExaminationNotice,
  PortalExtensionInput,
  PortalInformationRequest,
  PortalMessage,
  PortalOrganisationProfile,
  PortalOrganisationUser,
  PortalAddUserInput,
  PortalPreferences,
  PortalProfilePage,
  PortalRemediationItem,
  PortalRemediationUpdateInput,
  PortalRequestResponseInput,
  PortalReturnDetail,
  PortalReturnRow,
  PortalSendMessageInput,
  PortalSubmitReturnInput,
} from '@/types/portal'

/**
 * Institution portal contract (Spec §15, §11.4, §18.3, Phase 6B).
 *
 * Every call carries the signed-in portal actor AND the institution scope;
 * implementations MUST refuse any scope that does not match the actor's
 * portal context and MUST only ever return the scoped institution's records
 * projected to institution-facing fields (no internal risk scores, no
 * supervisory deliberations, no other institutions' data). All mutations are
 * prototype-session-only and permanently labelled per §17.4. A future
 * ApiPortalService slots in behind this interface without screen changes.
 */
export interface PortalService {
  // Dashboard (§15) ---------------------------------------------------------
  dashboard(actor: PortalActorContext): Promise<PortalDashboard>

  // Regulatory returns (§11.4) ----------------------------------------------
  listReturns(actor: PortalActorContext): Promise<PortalReturnRow[]>
  getReturn(actor: PortalActorContext, submissionId: string): Promise<PortalReturnDetail | undefined>
  /** Re-run the demo rule engine on the draft before submission. */
  validateReturn(actor: PortalActorContext, submissionId: string): Promise<PortalReturnDetail | undefined>
  /** Simulated upload + certification + submit (or correct/resubmit). */
  submitReturn(
    actor: PortalActorContext,
    submissionId: string,
    input: PortalSubmitReturnInput,
  ): Promise<PortalReturnDetail | undefined>

  // Information requests (§15) ----------------------------------------------
  listInformationRequests(actor: PortalActorContext): Promise<PortalInformationRequest[]>
  getInformationRequest(
    actor: PortalActorContext,
    requestId: string,
  ): Promise<PortalInformationRequest | undefined>
  respondToInformationRequest(
    actor: PortalActorContext,
    requestId: string,
    input: PortalRequestResponseInput,
  ): Promise<PortalInformationRequest | undefined>

  // Examination notices (§15) ------------------------------------------------
  listExaminationNotices(actor: PortalActorContext): Promise<PortalExaminationNotice[]>
  acknowledgeExaminationNotice(
    actor: PortalActorContext,
    noticeId: string,
  ): Promise<PortalExaminationNotice | undefined>

  // Remediation & findings response (§15) ------------------------------------
  listRemediation(actor: PortalActorContext): Promise<PortalRemediationItem[]>
  getRemediation(actor: PortalActorContext, capId: string): Promise<PortalRemediationItem | undefined>
  submitRemediationUpdate(
    actor: PortalActorContext,
    capId: string,
    input: PortalRemediationUpdateInput,
  ): Promise<PortalRemediationItem | undefined>
  uploadRemediationEvidence(
    actor: PortalActorContext,
    capId: string,
    input: PortalEvidenceUploadInput,
  ): Promise<PortalRemediationItem | undefined>
  requestRemediationExtension(
    actor: PortalActorContext,
    capId: string,
    input: PortalExtensionInput,
  ): Promise<PortalRemediationItem | undefined>

  // Directives & permitted correspondence (§11.4/§15) -------------------------
  listDirectives(actor: PortalActorContext): Promise<PortalDirective[]>
  acknowledgeDirective(
    actor: PortalActorContext,
    directiveId: string,
  ): Promise<PortalDirective | undefined>
  respondToDirective(
    actor: PortalActorContext,
    directiveId: string,
    input: { position: 'Accepted' | 'Partially Accepted' | 'Disputed'; text: string; committedDate?: string },
  ): Promise<PortalDirective | undefined>
  listCorrespondence(actor: PortalActorContext): Promise<PortalCorrespondenceItem[]>

  // Messages (§15) ------------------------------------------------------------
  listMessages(actor: PortalActorContext): Promise<PortalMessage[]>
  markMessageRead(actor: PortalActorContext, messageId: string): Promise<void>
  markAllMessagesRead(actor: PortalActorContext): Promise<void>
  sendMessage(actor: PortalActorContext, input: PortalSendMessageInput): Promise<PortalMessage>

  // Documents (§15) ------------------------------------------------------------
  listDocuments(actor: PortalActorContext): Promise<PortalDocumentPage>
  uploadDocument(
    actor: PortalActorContext,
    input: PortalDocumentUploadInput,
  ): Promise<PortalDocumentPage>

  // Organisation users (§15) ----------------------------------------------------
  listOrganisationUsers(actor: PortalActorContext): Promise<PortalOrganisationUser[]>
  addOrganisationUser(
    actor: PortalActorContext,
    input: PortalAddUserInput,
  ): Promise<PortalOrganisationUser>
  setOrganisationUserActive(
    actor: PortalActorContext,
    userId: string,
    active: boolean,
  ): Promise<PortalOrganisationUser | undefined>

  // Profile (§15) -----------------------------------------------------------------
  getProfile(actor: PortalActorContext): Promise<PortalProfilePage>
  getOrganisation(actor: PortalActorContext): Promise<PortalOrganisationProfile | undefined>
  savePreferences(
    actor: PortalActorContext,
    patch: Partial<PortalPreferences>,
  ): Promise<PortalPreferences>
}
