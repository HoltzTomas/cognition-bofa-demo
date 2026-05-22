import { redactAuditEvent } from "./pii";
import { validateAuthRequest } from "./validation";
import type { AuditEvent, AuditLogger, AuthProvider, AuthRequest, AuthResponse } from "./types";

export class AuthService {
  constructor(
    private readonly authProvider: AuthProvider,
    private readonly auditLogger: AuditLogger
  ) {}

  async authenticate(request: AuthRequest): Promise<AuthResponse> {
    const validationErrors = validateAuthRequest(request);

    if (validationErrors.length > 0) {
      const auditId = await this.writeAuditEvent({
        eventType: "AUTH_DENIED",
        customerId: request.customerId,
        channel: request.channel,
        deviceId: request.deviceId,
        ipAddress: request.ipAddress,
        sessionId: request.sessionId,
        reason: validationErrors.join("; ")
      });

      return {
        status: "denied",
        auditId,
        reason: "INVALID_REQUEST"
      };
    }

    try {
      const providerResult = await this.authProvider.evaluate(request);

      if (providerResult.decision === "ALLOW") {
        const auditId = await this.writeAuditEvent({
          eventType: "AUTH_SUCCESS",
          customerId: request.customerId,
          channel: request.channel,
          deviceId: request.deviceId,
          ipAddress: request.ipAddress,
          sessionId: request.sessionId
        });

        return {
          status: "authenticated",
          auditId
        };
      }

      if (providerResult.decision === "CHALLENGE") {
        const auditId = await this.writeAuditEvent({
          eventType: "AUTH_CHALLENGE",
          customerId: request.customerId,
          channel: request.channel,
          deviceId: request.deviceId,
          ipAddress: request.ipAddress,
          sessionId: request.sessionId,
          reason: providerResult.reasonCode
        });

        return {
          status: "mfa_required",
          auditId,
          reason: providerResult.reasonCode
        };
      }

      const auditId = await this.writeAuditEvent({
        eventType: "AUTH_DENIED",
        customerId: request.customerId,
        channel: request.channel,
        deviceId: request.deviceId,
        ipAddress: request.ipAddress,
        sessionId: request.sessionId,
        reason: providerResult.reasonCode
      });

      return {
        status: "denied",
        auditId,
        reason: providerResult.reasonCode
      };
    } catch (_error) {
      const auditId = await this.writeAuditEvent({
        eventType: "AUTH_ERROR",
        customerId: request.customerId,
        channel: request.channel,
        deviceId: request.deviceId,
        ipAddress: request.ipAddress,
        sessionId: request.sessionId,
        reason: "AUTH_PROVIDER_UNAVAILABLE"
      });

      return {
        status: "denied",
        auditId,
        reason: "AUTH_PROVIDER_UNAVAILABLE"
      };
    }
  }

  private async writeAuditEvent(event: AuditEvent): Promise<string> {
    const redactedEvent = redactAuditEvent(event);
    const result = await this.auditLogger.write(redactedEvent);
    return result.auditId;
  }
}
