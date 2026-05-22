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

function createMocks(
  decision: "ALLOW" | "DENY" | "CHALLENGE" = "ALLOW",
  reasonCode?: string
) {
  const authProvider: AuthProvider = {
    evaluate: vi.fn().mockResolvedValue({ decision, reasonCode })
  };
  const auditLogger: AuditLogger = {
    write: vi.fn().mockResolvedValue({ auditId: "audit-001" })
  };
  return { authProvider, auditLogger };
}

describe("AuthService", () => {
  // --- ALLOW path (existing test, retained) ---

  it("authenticates an allowed customer and writes a redacted audit event", async () => {
    const { authProvider, auditLogger } = createMocks("ALLOW");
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

  // --- DENY path ---

  it("returns denied status when provider decision is DENY", async () => {
    const { authProvider, auditLogger } = createMocks("DENY", "ACCOUNT_LOCKED");
    const service = new AuthService(authProvider, auditLogger);

    const response = await service.authenticate(validRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-001",
      reason: "ACCOUNT_LOCKED"
    });
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_DENIED",
        reason: "ACCOUNT_LOCKED"
      })
    );
  });

  // --- CHALLENGE path ---

  it("returns mfa_required status when provider decision is CHALLENGE", async () => {
    const { authProvider, auditLogger } = createMocks("CHALLENGE", "STEP_UP_REQUIRED");
    const service = new AuthService(authProvider, auditLogger);

    const response = await service.authenticate(validRequest);

    expect(response).toEqual({
      status: "mfa_required",
      auditId: "audit-001",
      reason: "STEP_UP_REQUIRED"
    });
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_CHALLENGE",
        reason: "STEP_UP_REQUIRED"
      })
    );
  });

  // --- Validation failure ---

  it("returns denied with INVALID_REQUEST when request validation fails", async () => {
    const { authProvider, auditLogger } = createMocks();
    const service = new AuthService(authProvider, auditLogger);
    const invalidRequest: AuthRequest = {
      ...validRequest,
      customerId: "INVALID"
    };

    const response = await service.authenticate(invalidRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-001",
      reason: "INVALID_REQUEST"
    });
    expect(authProvider.evaluate).not.toHaveBeenCalled();
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({ eventType: "AUTH_DENIED" })
    );
  });

  // --- Auth provider error ---

  it("returns denied with AUTH_PROVIDER_UNAVAILABLE when provider throws", async () => {
    const authProvider: AuthProvider = {
      evaluate: vi.fn().mockRejectedValue(new Error("connection timeout"))
    };
    const auditLogger: AuditLogger = {
      write: vi.fn().mockResolvedValue({ auditId: "audit-err-001" })
    };
    const service = new AuthService(authProvider, auditLogger);

    const response = await service.authenticate(validRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-err-001",
      reason: "AUTH_PROVIDER_UNAVAILABLE"
    });
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_ERROR",
        reason: "AUTH_PROVIDER_UNAVAILABLE"
      })
    );
  });

  // --- Audit logger failure ---

  it("propagates error when audit logger throws", async () => {
    const { authProvider } = createMocks("ALLOW");
    const auditLogger: AuditLogger = {
      write: vi.fn().mockRejectedValue(new Error("audit write failed"))
    };
    const service = new AuthService(authProvider, auditLogger);

    await expect(service.authenticate(validRequest)).rejects.toThrow(
      "audit write failed"
    );
  });

  // --- Optional sessionId ---

  it("authenticates successfully when optional sessionId is omitted", async () => {
    const { authProvider, auditLogger } = createMocks("ALLOW");
    const service = new AuthService(authProvider, auditLogger);
    const { sessionId: _, ...requestWithoutSession } = validRequest; // eslint-disable-line @typescript-eslint/no-unused-vars

    const response = await service.authenticate(requestWithoutSession);

    expect(response.status).toBe("authenticated");
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: undefined })
    );
  });

  // --- Mobile channel ---

  it("authenticates via mobile channel", async () => {
    const { authProvider, auditLogger } = createMocks("ALLOW");
    const service = new AuthService(authProvider, auditLogger);

    const response = await service.authenticate({
      ...validRequest,
      channel: "mobile"
    });

    expect(response.status).toBe("authenticated");
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({ channel: "mobile" })
    );
  });

  // --- PII redaction verification ---

  it("passes a fully redacted event to the audit logger", async () => {
    const { authProvider, auditLogger } = createMocks("DENY", "BLOCKED");
    const service = new AuthService(authProvider, auditLogger);

    await service.authenticate(validRequest);

    const writtenEvent = (auditLogger.write as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(writtenEvent.customerId).not.toBe(validRequest.customerId);
    expect(writtenEvent.deviceId).toBe("REDACTED");
    expect(writtenEvent.ipAddress).not.toBe(validRequest.ipAddress);
    expect(writtenEvent.sessionId).toBe("REDACTED");
  });
});
