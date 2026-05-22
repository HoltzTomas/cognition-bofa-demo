import { describe, expect, it, vi } from "vitest";
import { AuthService } from "../src/authService";
import type { AuditLogger, AuthProvider, AuthRequest } from "../src/types";

const validRequest: AuthRequest = {
  customerId: "CUST-12345678",
  channel: "web",
  deviceId: "trusted-browser-1",
  ipAddress: "10.20.30.40",
  sessionId: "session-abc"
};

describe("AuthService", () => {
  it("authenticates an allowed customer and writes a redacted audit event", async () => {
    const authProvider: AuthProvider = {
      evaluate: vi.fn().mockResolvedValue({ decision: "ALLOW" })
    };
    const auditLogger: AuditLogger = {
      write: vi.fn().mockResolvedValue({ auditId: "audit-001" })
    };
    const service = new AuthService(authProvider, auditLogger);

    const response = await service.authenticate(validRequest);

    expect(response).toEqual({
      status: "authenticated",
      auditId: "audit-001"
    });
    expect(auditLogger.write).toHaveBeenCalledWith({
      eventType: "AUTH_SUCCESS",
      customerId: "*********5678",
      channel: "web",
      deviceId: "REDACTED",
      ipAddress: "10.20.x.x",
      sessionId: "REDACTED"
    });
  });

  it("A1: denies with INVALID_REQUEST when validation fails and writes AUTH_DENIED event", async () => {
    const authProvider: AuthProvider = {
      evaluate: vi.fn()
    };
    const auditLogger: AuditLogger = {
      write: vi.fn().mockResolvedValue({ auditId: "audit-denied-001" })
    };
    const service = new AuthService(authProvider, auditLogger);

    const invalidRequest: AuthRequest = {
      ...validRequest,
      customerId: "BAD-FORMAT"
    };

    const response = await service.authenticate(invalidRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-denied-001",
      reason: "INVALID_REQUEST"
    });
    expect(authProvider.evaluate).not.toHaveBeenCalled();
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_DENIED",
        reason: expect.stringContaining("customerId must match CUST-########")
      })
    );
  });

  it("A2: returns mfa_required for CHALLENGE decision and writes AUTH_CHALLENGE event", async () => {
    const authProvider: AuthProvider = {
      evaluate: vi.fn().mockResolvedValue({
        decision: "CHALLENGE",
        reasonCode: "STEP_UP_REQUIRED"
      })
    };
    const auditLogger: AuditLogger = {
      write: vi.fn().mockResolvedValue({ auditId: "audit-challenge-001" })
    };
    const service = new AuthService(authProvider, auditLogger);

    const response = await service.authenticate(validRequest);

    expect(response).toEqual({
      status: "mfa_required",
      auditId: "audit-challenge-001",
      reason: "STEP_UP_REQUIRED"
    });
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_CHALLENGE",
        reason: "STEP_UP_REQUIRED"
      })
    );
  });

  it("A3: returns denied for DENY decision and writes AUTH_DENIED event", async () => {
    const authProvider: AuthProvider = {
      evaluate: vi.fn().mockResolvedValue({
        decision: "DENY",
        reasonCode: "RISK_SCORE_HIGH"
      })
    };
    const auditLogger: AuditLogger = {
      write: vi.fn().mockResolvedValue({ auditId: "audit-deny-001" })
    };
    const service = new AuthService(authProvider, auditLogger);

    const response = await service.authenticate(validRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-deny-001",
      reason: "RISK_SCORE_HIGH"
    });
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_DENIED",
        reason: "RISK_SCORE_HIGH"
      })
    );
  });

  it("A4: returns denied with AUTH_PROVIDER_UNAVAILABLE when provider throws and writes AUTH_ERROR event", async () => {
    const authProvider: AuthProvider = {
      evaluate: vi.fn().mockRejectedValue(new Error("Connection timeout"))
    };
    const auditLogger: AuditLogger = {
      write: vi.fn().mockResolvedValue({ auditId: "audit-error-001" })
    };
    const service = new AuthService(authProvider, auditLogger);

    const response = await service.authenticate(validRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-error-001",
      reason: "AUTH_PROVIDER_UNAVAILABLE"
    });
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_ERROR",
        reason: "AUTH_PROVIDER_UNAVAILABLE"
      })
    );
  });

  it("A5: redacts PII in audit events across all decision paths", async () => {
    const auditLogger: AuditLogger = {
      write: vi.fn().mockResolvedValue({ auditId: "audit-redacted-001" })
    };
    const authProvider: AuthProvider = {
      evaluate: vi.fn().mockResolvedValue({ decision: "DENY", reasonCode: "TEST" })
    };
    const service = new AuthService(authProvider, auditLogger);

    await service.authenticate(validRequest);

    const writtenEvent = (auditLogger.write as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(writtenEvent.customerId).toBe("*********5678");
    expect(writtenEvent.deviceId).toBe("REDACTED");
    expect(writtenEvent.ipAddress).toBe("10.20.x.x");
    expect(writtenEvent.sessionId).toBe("REDACTED");
  });

  it("A6: handles missing sessionId gracefully in audit events", async () => {
    const authProvider: AuthProvider = {
      evaluate: vi.fn().mockResolvedValue({ decision: "ALLOW" })
    };
    const auditLogger: AuditLogger = {
      write: vi.fn().mockResolvedValue({ auditId: "audit-nosession-001" })
    };
    const service = new AuthService(authProvider, auditLogger);

    const requestWithoutSession: AuthRequest = {
      customerId: "CUST-12345678",
      channel: "web",
      deviceId: "trusted-browser-1",
      ipAddress: "10.20.30.40"
    };

    await service.authenticate(requestWithoutSession);

    const writtenEvent = (auditLogger.write as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(writtenEvent.sessionId).toBeUndefined();
  });

  it("A7: propagates audit logger failure", async () => {
    const authProvider: AuthProvider = {
      evaluate: vi.fn().mockResolvedValue({ decision: "ALLOW" })
    };
    const auditLogger: AuditLogger = {
      write: vi.fn().mockRejectedValue(new Error("Audit write failed"))
    };
    const service = new AuthService(authProvider, auditLogger);

    await expect(service.authenticate(validRequest)).rejects.toThrow("Audit write failed");
  });
});
