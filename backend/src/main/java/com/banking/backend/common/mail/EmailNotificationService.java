package com.banking.backend.common.mail;

import com.banking.backend.auth.AppUserEntity;
import com.banking.backend.auth.RoleKey;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.io.UnsupportedEncodingException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;

@Service
public class EmailNotificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailNotificationService.class);

    private final JavaMailSender mailSender;
    private final boolean mailEnabled;
    private final String fromAddress;
    private final String fromName;
    private final String frontendUrl;

    public EmailNotificationService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${app.mail.enabled:false}") boolean mailEnabled,
            @Value("${app.mail.from-address:noreply@atheris-reg.local}") String fromAddress,
            @Value("${app.mail.from-name:Atheris Reg}") String fromName,
            @Value("${app.frontend-url:http://localhost:5173}") String frontendUrl
    ) {
        this.mailSender = mailSenderProvider.getIfAvailable();
        this.mailEnabled = mailEnabled;
        this.fromAddress = fromAddress;
        this.fromName = fromName;
        this.frontendUrl = frontendUrl.replaceAll("/+$", "");
    }

    public boolean sendWelcomeEmail(AppUserEntity user, String temporaryPassword) {
        String subject = user.getPortalInstitutionId() != null
                ? "Welcome to Atheris Reg Institution Portal — Account Provisioned"
                : "Welcome to Atheris Reg Supervisory Platform — Account Provisioned";

        String html = buildWelcomeEmailHtml(user, temporaryPassword);
        String text = buildWelcomeEmailText(user, temporaryPassword);

        if (!mailEnabled || mailSender == null) {
            log.info("[MAIL DISABLED] Would send welcome email to {} ({}) — subject: {}",
                    user.getEmail(), user.getRoleKey(), subject);
            return false;
        }

        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(fromAddress, fromName);
            helper.setTo(user.getEmail());
            helper.setSubject(subject);
            helper.setText(text, html);
            mailSender.send(message);
            log.info("Welcome email sent to {}", user.getEmail());
            return true;
        } catch (MessagingException | UnsupportedEncodingException | RuntimeException ex) {
            log.warn("Failed to send welcome email to {}: {}", user.getEmail(), ex.getMessage());
            return false;
        }
    }

    /** Sends the single-use reset link. Never logs the link itself. */
    public boolean sendPasswordResetEmail(AppUserEntity user, String rawToken) {
        String link = frontendUrl + (user.getPortalInstitutionId() != null ? "/portal" : "")
                + "/reset-password?token=" + rawToken;
        String text = "Hello " + user.getFullName() + ",\n\nA password reset was requested for your Atheris Reg account.\n"
                + "Use this link within 30 minutes to choose a new password:\n\n" + link + "\n\n"
                + "If you did not request this, ignore this email; your password is unchanged.\n";
        if (!mailEnabled || mailSender == null) {
            log.info("[MAIL DISABLED] Would send password reset email to {}", user.getEmail());
            return false;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, false, StandardCharsets.UTF_8.name());
            helper.setFrom(fromAddress, fromName);
            helper.setTo(user.getEmail());
            helper.setSubject("Atheris Reg — password reset");
            helper.setText(text, false);
            mailSender.send(message);
            return true;
        } catch (MessagingException | UnsupportedEncodingException | RuntimeException ex) {
            log.warn("Failed to send password reset email to {}: {}", user.getEmail(), ex.getMessage());
            return false;
        }
    }

    public String buildWelcomeEmailText(AppUserEntity user, String temporaryPassword) {
        boolean isPortal = user.getPortalInstitutionId() != null;
        String roleLabel = resolveRoleLabel(user.getRoleKey());
        String signInUrl = frontendUrl + (isPortal ? "/portal/login" : "/login");

        StringBuilder sb = new StringBuilder();
        sb.append("Hello ").append(user.getFullName()).append(",\n\n");
        sb.append("Your account on the Atheris Reg ");
        sb.append(isPortal ? "Institution Portal" : "Banking Supervision Platform");
        sb.append(" has been created.\n\n");
        sb.append("Account Details:\n");
        sb.append("  Email: ").append(user.getEmail()).append("\n");
        if (isPortal) {
            sb.append("  Institution: ").append(user.getPortalInstitutionName())
                    .append(" (").append(user.getPortalInstitutionCode()).append(")\n");
        } else {
            sb.append("  Staff ID: ").append(user.getStaffId()).append("\n");
        }
        sb.append("  Role: ").append(roleLabel).append("\n");
        sb.append("  Job Title: ").append(user.getJobTitle()).append("\n");
        sb.append("  Temporary Password: ").append(temporaryPassword).append("\n\n");
        sb.append("Sign in at: ").append(signInUrl).append("\n\n");
        sb.append("Security Notice: Please change your temporary password immediately after your first sign-in ");
        sb.append("and enroll your Authenticator App (Google Authenticator / Microsoft Authenticator) under My Profile -> Security & MFA.\n\n");
        sb.append("Regards,\n");
        sb.append(fromName).append(" Administration\n");
        return sb.toString();
    }

    public String buildWelcomeEmailHtml(AppUserEntity user, String temporaryPassword) {
        boolean isPortal = user.getPortalInstitutionId() != null;
        String roleLabel = resolveRoleLabel(user.getRoleKey());
        String signInUrl = frontendUrl + (isPortal ? "/portal/login" : "/login");
        String portalLine = isPortal
                ? "<tr><td style=\"padding:6px 0;color:#64748b;\">Institution</td><td style=\"padding:6px 0;font-weight:600;color:#0f172a;\">"
                  + escape(user.getPortalInstitutionName()) + " (" + escape(user.getPortalInstitutionCode()) + ")</td></tr>"
                : "<tr><td style=\"padding:6px 0;color:#64748b;\">Staff ID</td><td style=\"padding:6px 0;font-weight:600;color:#0f172a;\">"
                  + escape(user.getStaffId()) + "</td></tr>";

        return """
                <!DOCTYPE html>
                <html lang="en">
                <body style="margin:0;padding:0;background:#f4f6f9;font-family:Inter,Arial,sans-serif;color:#1e293b;">
                  <table width="100%%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
                          <tr>
                            <td style="background:#153057;padding:24px 32px;border-bottom:3px solid #eab308;">
                              <div style="font-size:18px;font-weight:700;color:#ffffff;letter-spacing:0.3px;">Atheris Reg</div>
                              <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">%s</div>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:28px 32px;">
                              <h2 style="margin:0 0 12px;font-size:20px;color:#0f172a;">Welcome, %s</h2>
                              <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#475569;">
                                Your user account has been provisioned. Use the credentials below to sign in and complete your onboarding.
                              </p>
                              <table width="100%%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px 20px;font-size:13px;">
                                <tr><td style="padding:6px 0;color:#64748b;width:160px;">Email</td><td style="padding:6px 0;font-weight:600;color:#0f172a;">%s</td></tr>
                                %s
                                <tr><td style="padding:6px 0;color:#64748b;">Assigned Role</td><td style="padding:6px 0;font-weight:600;color:#0f172a;">%s</td></tr>
                                <tr><td style="padding:6px 0;color:#64748b;">Job Title</td><td style="padding:6px 0;font-weight:600;color:#0f172a;">%s</td></tr>
                                <tr><td style="padding:6px 0;color:#64748b;">Temporary Password</td><td style="padding:6px 0;font-family:monospace;font-weight:700;color:#153057;">%s</td></tr>
                              </table>
                              <div style="margin:24px 0;">
                                <a href="%s" style="display:inline-block;background:#153057;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
                                  Sign In to Atheris Reg
                                </a>
                              </div>
                              <p style="margin:0;font-size:12px;line-height:1.5;color:#64748b;">
                                <strong>Security Notice:</strong> Please change your temporary password immediately upon first sign-in and enroll your Authenticator App (Google Authenticator / Microsoft Authenticator) under <em>My Profile &rarr; Security &amp; MFA</em>.
                              </p>
                            </td>
                          </tr>
                          <tr>
                            <td style="background:#f8fafc;padding:16px 32px;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;">
                              Sent by %s &middot; Automated Regulatory Platform Notification
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(
                isPortal ? "Institution Portal" : "Banking Supervision Platform",
                escape(user.getFullName()),
                escape(user.getEmail()),
                portalLine,
                escape(roleLabel),
                escape(user.getJobTitle()),
                escape(temporaryPassword),
                escape(signInUrl),
                escape(fromName)
        );
    }

    /** Sends a formal supervisory information request / correspondence email to an institution. */
    public boolean sendCorrespondenceIssuedEmail(
            Collection<String> recipients,
            String institutionName,
            String reference,
            String kind,
            String subject,
            String body,
            LocalDate dueDate,
            String issuedByName
    ) {
        List<String> validRecipients = sanitizeRecipients(recipients);
        if (validRecipients.isEmpty()) {
            log.warn("No valid email recipients for correspondence {}", reference);
            return false;
        }
        String emailSubject = "[" + reference + "] " + kind + ": " + subject;
        String portalLink = frontendUrl + "/portal/requests?ref=" + reference;
        String dueLine = dueDate != null ? dueDate.toString() : "No fixed deadline";

        String text = "Dear " + institutionName + " Compliance Team,\n\n"
                + "The Banking Supervision Authority has issued a formal " + kind + " (" + reference + ").\n\n"
                + "Subject: " + subject + "\n"
                + "Issued By: " + issuedByName + "\n"
                + "Response Due: " + dueLine + "\n\n"
                + "Message:\n" + body + "\n\n"
                + "Please sign in to the Atheris Reg Institution Portal to acknowledge and submit your response:\n"
                + portalLink + "\n\n"
                + "Regards,\n" + fromName + " — Banking Supervision\n";

        String html = """
                <!DOCTYPE html>
                <html lang="en">
                <body style="margin:0;padding:0;background:#f4f6f9;font-family:Inter,Arial,sans-serif;color:#1e293b;">
                  <table width="100%%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
                          <tr>
                            <td style="background:#153057;padding:24px 32px;border-bottom:3px solid #eab308;">
                              <div style="font-size:18px;font-weight:700;color:#ffffff;">Atheris Reg &middot; Supervisory Notice</div>
                              <div style="font-size:12px;color:#cbd5e1;margin-top:4px;">%s &middot; %s</div>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:28px 32px;">
                              <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">%s</h2>
                              <p style="margin:0 0 16px;font-size:13px;color:#475569;">
                                Addressed to <strong>%s</strong> &middot; Issued by <strong>%s</strong> &middot; Response due: <strong>%s</strong>
                              </p>
                              <div style="background:#f8fafc;border-left:4px solid #153057;border-radius:6px;padding:16px 20px;font-size:14px;line-height:1.6;color:#1e293b;white-space:pre-line;">%s</div>
                              <div style="margin:24px 0;">
                                <a href="%s" style="display:inline-block;background:#153057;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
                                  Open in Institution Portal
                                </a>
                              </div>
                            </td>
                          </tr>
                          <tr>
                            <td style="background:#f8fafc;padding:16px 32px;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;">
                              Sent by %s &middot; Official Supervisory Communication (%s)
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(
                escape(reference),
                escape(kind),
                escape(subject),
                escape(institutionName),
                escape(issuedByName),
                escape(dueLine),
                escape(body),
                escape(portalLink),
                escape(fromName),
                escape(reference)
        );

        return sendMulti(validRecipients, emailSubject, text, html);
    }

    /** Sends an email notification back to the regulator when an institution responds to correspondence. */
    public boolean sendCorrespondenceResponseEmail(
            Collection<String> recipients,
            String institutionName,
            String reference,
            String subject,
            String responseText,
            String responderName
    ) {
        List<String> validRecipients = sanitizeRecipients(recipients);
        if (validRecipients.isEmpty()) {
            log.warn("No valid regulator email recipients for correspondence response {}", reference);
            return false;
        }
        String emailSubject = "[" + reference + "] Institution Response Received — " + institutionName;
        String appLink = frontendUrl + "/app/regulatory/correspondence?ref=" + reference;

        String text = "Supervisory Team,\n\n"
                + institutionName + " has submitted a formal response to " + reference + " (" + subject + ").\n\n"
                + "Submitted By: " + responderName + "\n\n"
                + "Institution Response:\n" + responseText + "\n\n"
                + "Review the full correspondence record in Atheris Reg:\n"
                + appLink + "\n\n"
                + "Regards,\n" + fromName + "\n";

        String html = """
                <!DOCTYPE html>
                <html lang="en">
                <body style="margin:0;padding:0;background:#f4f6f9;font-family:Inter,Arial,sans-serif;color:#1e293b;">
                  <table width="100%%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
                          <tr>
                            <td style="background:#065f46;padding:24px 32px;border-bottom:3px solid #34d399;">
                              <div style="font-size:18px;font-weight:700;color:#ffffff;">Atheris Reg &middot; Institution Response</div>
                              <div style="font-size:12px;color:#d1fae5;margin-top:4px;">%s &middot; %s</div>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:28px 32px;">
                              <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a;">Re: %s</h2>
                              <p style="margin:0 0 16px;font-size:13px;color:#475569;">
                                Submitted by <strong>%s</strong> (%s)
                              </p>
                              <div style="background:#f8fafc;border-left:4px solid #065f46;border-radius:6px;padding:16px 20px;font-size:14px;line-height:1.6;color:#1e293b;white-space:pre-line;">%s</div>
                              <div style="margin:24px 0;">
                                <a href="%s" style="display:inline-block;background:#153057;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:8px;">
                                  Review Response in Supervisory Platform
                                </a>
                              </div>
                            </td>
                          </tr>
                          <tr>
                            <td style="background:#f8fafc;padding:16px 32px;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;">
                              Sent by %s &middot; Automated Supervisory Notification (%s)
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(
                escape(reference),
                escape(institutionName),
                escape(subject),
                escape(responderName),
                escape(institutionName),
                escape(responseText),
                escape(appLink),
                escape(fromName),
                escape(reference)
        );

        return sendMulti(validRecipients, emailSubject, text, html);
    }

    private boolean sendMulti(List<String> recipients, String subject, String text, String html) {
        if (!mailEnabled || mailSender == null) {
            log.info("[MAIL DISABLED] Would send email to {} — subject: {}", recipients, subject);
            return false;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, StandardCharsets.UTF_8.name());
            helper.setFrom(fromAddress, fromName);
            helper.setTo(recipients.toArray(String[]::new));
            helper.setSubject(subject);
            helper.setText(text, html);
            mailSender.send(message);
            log.info("Email sent to {} — subject: {}", recipients, subject);
            return true;
        } catch (MessagingException | UnsupportedEncodingException | RuntimeException ex) {
            log.warn("Failed to send email to {}: {}", recipients, ex.getMessage());
            return false;
        }
    }

    private static List<String> sanitizeRecipients(Collection<String> raw) {
        LinkedHashSet<String> clean = new LinkedHashSet<>();
        if (raw != null) {
            for (String r : raw) {
                if (r != null && r.contains("@")) {
                    clean.add(r.trim().toLowerCase());
                }
            }
        }
        return List.copyOf(clean);
    }

    private String resolveRoleLabel(String roleKey) {
        try {
            return RoleKey.fromKey(roleKey).getLabel();
        } catch (IllegalArgumentException ex) {
            return roleKey;
        }
    }

    private static String escape(String value) {
        if (value == null) return "";
        return value.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;");
    }
}
