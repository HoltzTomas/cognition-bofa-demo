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
});
