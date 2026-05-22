import { describe, expect, it } from "vitest";
import { maskCustomerId, redactIpAddress, redactAuditEvent } from "../src/pii";
import type { AuditEvent } from "../src/types";

describe("PII redaction helpers", () => {
  describe("maskCustomerId", () => {
    it("masks all but the last four characters of customer identifiers", () => {
      expect(maskCustomerId("CUST-12345678")).toBe("*********5678");
    });

    it("returns **** when customerId has exactly 4 characters", () => {
      expect(maskCustomerId("ABCD")).toBe("****");
    });

    it("returns **** when customerId has fewer than 4 characters", () => {
      expect(maskCustomerId("AB")).toBe("****");
    });
  });

  describe("redactIpAddress", () => {
    it("redacts the last two octets of valid IPv4 addresses", () => {
      expect(redactIpAddress("172.16.10.25")).toBe("172.16.x.x");
    });

    it("returns REDACTED when the address does not have 4 octets", () => {
      expect(redactIpAddress("not-an-ip")).toBe("REDACTED");
    });

    it("returns REDACTED when the address has fewer than 4 octets", () => {
      expect(redactIpAddress("10.20.30")).toBe("REDACTED");
    });

    it("redacts boundary IP 0.0.0.0", () => {
      expect(redactIpAddress("0.0.0.0")).toBe("0.0.x.x");
    });

    it("redacts boundary IP 255.255.255.255", () => {
      expect(redactIpAddress("255.255.255.255")).toBe("255.255.x.x");
    });
  });

  describe("redactAuditEvent", () => {
    const baseEvent: AuditEvent = {
      eventType: "AUTH_SUCCESS",
      customerId: "CUST-12345678",
      channel: "web",
      deviceId: "trusted-browser-1",
      ipAddress: "10.20.30.40",
      sessionId: "session-abc"
    };

    it("redacts all PII fields in a full audit event", () => {
      const result = redactAuditEvent(baseEvent);

      expect(result).toEqual({
        eventType: "AUTH_SUCCESS",
        customerId: "*********5678",
        channel: "web",
        deviceId: "REDACTED",
        ipAddress: "10.20.x.x",
        sessionId: "REDACTED"
      });
    });

    it("sets sessionId to undefined when sessionId is absent", () => {
      const { sessionId: _, ...eventWithoutSession } = baseEvent; // eslint-disable-line @typescript-eslint/no-unused-vars
      const result = redactAuditEvent(eventWithoutSession);

      expect(result.sessionId).toBeUndefined();
    });

    it("preserves non-PII fields unchanged", () => {
      const eventWithReason: AuditEvent = {
        ...baseEvent,
        eventType: "AUTH_DENIED",
        reason: "SUSPICIOUS_ACTIVITY"
      };
      const result = redactAuditEvent(eventWithReason);

      expect(result.eventType).toBe("AUTH_DENIED");
      expect(result.channel).toBe("web");
      expect(result.reason).toBe("SUSPICIOUS_ACTIVITY");
    });
  });
});
