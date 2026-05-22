import { describe, expect, it } from "vitest";
import { maskCustomerId, redactAuditEvent, redactIpAddress } from "../src/pii";
import type { AuditEvent } from "../src/types";

describe("PII redaction helpers", () => {
  // ── maskCustomerId ─────────────────────────────────────────────────────
  describe("maskCustomerId", () => {
    it("masks all but the last four characters of customer identifiers", () => {
      expect(maskCustomerId("CUST-12345678")).toBe("*********5678");
    });

    it("returns **** for IDs with 4 or fewer characters", () => {
      expect(maskCustomerId("AB")).toBe("****");
      expect(maskCustomerId("ABCD")).toBe("****");
    });

    it("returns **** for exactly 4-character IDs", () => {
      expect(maskCustomerId("1234")).toBe("****");
    });
  });

  // ── redactIpAddress ────────────────────────────────────────────────────
  describe("redactIpAddress", () => {
    it("redacts the last two octets of valid IPv4 addresses", () => {
      expect(redactIpAddress("172.16.10.25")).toBe("172.16.x.x");
    });

    it("returns REDACTED for addresses without 4 octets", () => {
      expect(redactIpAddress("10.20.30")).toBe("REDACTED");
      expect(redactIpAddress("")).toBe("REDACTED");
    });

    it("returns partially redacted for addresses with non-numeric parts", () => {
      expect(redactIpAddress("10.abc.30.40")).toBe("10.abc.x.x");
    });
  });

  // ── redactAuditEvent ───────────────────────────────────────────────────
  describe("redactAuditEvent", () => {
    const fullEvent: AuditEvent = {
      eventType: "AUTH_SUCCESS",
      customerId: "CUST-12345678",
      channel: "web",
      deviceId: "trusted-browser-1",
      ipAddress: "10.20.30.40",
      sessionId: "session-abc",
      reason: "SUCCESS"
    };

    it("redacts all PII fields in a complete audit event", () => {
      const redacted = redactAuditEvent(fullEvent);

      expect(redacted).toEqual({
        eventType: "AUTH_SUCCESS",
        customerId: "*********5678",
        channel: "web",
        deviceId: "REDACTED",
        ipAddress: "10.20.x.x",
        sessionId: "REDACTED",
        reason: "SUCCESS"
      });
    });

    it("leaves sessionId as undefined when not present", () => {
      const eventWithoutSession: AuditEvent = {
        eventType: fullEvent.eventType,
        customerId: fullEvent.customerId,
        channel: fullEvent.channel,
        deviceId: fullEvent.deviceId,
        ipAddress: fullEvent.ipAddress,
        reason: fullEvent.reason
      };
      const redacted = redactAuditEvent(eventWithoutSession);

      expect(redacted.sessionId).toBeUndefined();
    });

    it("preserves reason field as-is when missing", () => {
      const eventWithoutReason: AuditEvent = {
        eventType: fullEvent.eventType,
        customerId: fullEvent.customerId,
        channel: fullEvent.channel,
        deviceId: fullEvent.deviceId,
        ipAddress: fullEvent.ipAddress,
        sessionId: fullEvent.sessionId
      };
      const redacted = redactAuditEvent(eventWithoutReason);

      expect(redacted.reason).toBeUndefined();
    });

    it("preserves non-PII fields (eventType, channel, reason)", () => {
      const redacted = redactAuditEvent(fullEvent);

      expect(redacted.eventType).toBe(fullEvent.eventType);
      expect(redacted.channel).toBe(fullEvent.channel);
      expect(redacted.reason).toBe(fullEvent.reason);
    });
  });
});
