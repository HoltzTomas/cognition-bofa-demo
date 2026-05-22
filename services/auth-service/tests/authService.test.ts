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

function createMocks(overrides?: {
  providerResult?: { decision: string; reasonCode?: string };
  providerError?: Error;
}) {
  const authProvider: AuthProvider = {
    evaluate: overrides?.providerError
      ? vi.fn().mockRejectedValue(overrides.providerError)
      : vi.fn().mockResolvedValue(overrides?.providerResult ?? { decision: "ALLOW" })
  };
  const auditLogger: AuditLogger = {
    write: vi.fn().mockResolvedValue({ auditId: "audit-001" })
  };
  return { authProvider, auditLogger, service: new AuthService(authProvider, auditLogger) };
}

describe("AuthService", () => {
  // ── ALLOW path (existing) ──────────────────────────────────────────────
  it("authenticates an allowed customer and writes a redacted audit event", async () => {
    const { service, auditLogger } = createMocks();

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

  // ── DENY path ──────────────────────────────────────────────────────────
  it("returns denied status when auth provider returns DENY", async () => {
    const { service, auditLogger } = createMocks({
      providerResult: { decision: "DENY", reasonCode: "SUSPICIOUS_ACTIVITY" }
    });

    const response = await service.authenticate(validRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-001",
      reason: "SUSPICIOUS_ACTIVITY"
    });
    expect(auditLogger.write).toHaveBeenCalledWith({
      eventType: "AUTH_DENIED",
      customerId: "*********5678",
      channel: "web",
      deviceId: "REDACTED",
      ipAddress: "10.20.x.x",
      sessionId: "REDACTED",
      reason: "SUSPICIOUS_ACTIVITY"
    });
  });

  // ── CHALLENGE / MFA path ───────────────────────────────────────────────
  it("returns mfa_required status when auth provider returns CHALLENGE", async () => {
    const { service, auditLogger } = createMocks({
      providerResult: { decision: "CHALLENGE", reasonCode: "NEW_DEVICE" }
    });

    const response = await service.authenticate(validRequest);

    expect(response).toEqual({
      status: "mfa_required",
      auditId: "audit-001",
      reason: "NEW_DEVICE"
    });
    expect(auditLogger.write).toHaveBeenCalledWith({
      eventType: "AUTH_CHALLENGE",
      customerId: "*********5678",
      channel: "web",
      deviceId: "REDACTED",
      ipAddress: "10.20.x.x",
      sessionId: "REDACTED",
      reason: "NEW_DEVICE"
    });
  });

  // ── Auth provider unavailable ──────────────────────────────────────────
  it("returns denied with AUTH_PROVIDER_UNAVAILABLE when provider throws", async () => {
    const { service, auditLogger } = createMocks({
      providerError: new Error("connection timeout")
    });

    const response = await service.authenticate(validRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-001",
      reason: "AUTH_PROVIDER_UNAVAILABLE"
    });
    expect(auditLogger.write).toHaveBeenCalledWith({
      eventType: "AUTH_ERROR",
      customerId: "*********5678",
      channel: "web",
      deviceId: "REDACTED",
      ipAddress: "10.20.x.x",
      sessionId: "REDACTED",
      reason: "AUTH_PROVIDER_UNAVAILABLE"
    });
  });

  // ── Validation error – single field ────────────────────────────────────
  it("returns denied with INVALID_REQUEST for invalid customerId", async () => {
    const { service, auditLogger } = createMocks();
    const invalidRequest: AuthRequest = {
      ...validRequest,
      customerId: "BAD-ID"
    };

    const response = await service.authenticate(invalidRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-001",
      reason: "INVALID_REQUEST"
    });
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_DENIED",
        reason: "customerId must match CUST-########"
      })
    );
  });

  // ── Multiple validation errors ─────────────────────────────────────────
  it("joins multiple validation errors in audit reason", async () => {
    const { service, auditLogger } = createMocks();
    const invalidRequest: AuthRequest = {
      ...validRequest,
      customerId: "BAD",
      deviceId: "   ",
      ipAddress: "999.999.999.999"
    };

    const response = await service.authenticate(invalidRequest);

    expect(response.status).toBe("denied");
    expect(response.reason).toBe("INVALID_REQUEST");
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_DENIED",
        reason: expect.stringContaining("customerId must match CUST-########")
      })
    );
    const writtenEvent = (auditLogger.write as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(writtenEvent.reason).toContain("deviceId is required");
    expect(writtenEvent.reason).toContain("ipAddress must be a valid IPv4 address");
  });

  // ── Validation error – empty deviceId ──────────────────────────────────
  it("returns denied with INVALID_REQUEST for empty deviceId", async () => {
    const { service, auditLogger } = createMocks();
    const invalidRequest: AuthRequest = {
      ...validRequest,
      deviceId: ""
    };

    const response = await service.authenticate(invalidRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-001",
      reason: "INVALID_REQUEST"
    });
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_DENIED",
        reason: "deviceId is required"
      })
    );
  });

  // ── Validation error – invalid IP ──────────────────────────────────────
  it("returns denied with INVALID_REQUEST for invalid IP address", async () => {
    const { service, auditLogger } = createMocks();
    const invalidRequest: AuthRequest = {
      ...validRequest,
      ipAddress: "not-an-ip"
    };

    const response = await service.authenticate(invalidRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-001",
      reason: "INVALID_REQUEST"
    });
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_DENIED",
        reason: "ipAddress must be a valid IPv4 address"
      })
    );
  });

  // ── Validation error – invalid mfaToken ────────────────────────────────
  it("returns denied with INVALID_REQUEST for invalid mfaToken format", async () => {
    const { service, auditLogger } = createMocks();
    const invalidRequest: AuthRequest = {
      ...validRequest,
      mfaToken: "abc"
    };

    const response = await service.authenticate(invalidRequest);

    expect(response).toEqual({
      status: "denied",
      auditId: "audit-001",
      reason: "INVALID_REQUEST"
    });
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_DENIED",
        reason: "mfaToken must be 6 digits"
      })
    );
  });

  // ── Mobile channel ─────────────────────────────────────────────────────
  it("authenticates with mobile channel and logs it in audit event", async () => {
    const { service, auditLogger } = createMocks();
    const mobileRequest: AuthRequest = {
      ...validRequest,
      channel: "mobile"
    };

    const response = await service.authenticate(mobileRequest);

    expect(response.status).toBe("authenticated");
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_SUCCESS",
        channel: "mobile"
      })
    );
  });

  // ── Missing optional sessionId ─────────────────────────────────────────
  it("handles missing optional sessionId without error", async () => {
    const { service, auditLogger } = createMocks();
    const noSessionRequest: AuthRequest = {
      customerId: validRequest.customerId,
      channel: validRequest.channel,
      deviceId: validRequest.deviceId,
      ipAddress: validRequest.ipAddress
    };

    const response = await service.authenticate(noSessionRequest);

    expect(response.status).toBe("authenticated");
    expect(auditLogger.write).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: "AUTH_SUCCESS",
        sessionId: undefined
      })
    );
  });
});
