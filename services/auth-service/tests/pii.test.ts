import { describe, expect, it } from "vitest";
import { maskCustomerId, redactAuditEvent, redactIpAddress } from "../src/pii";
import type { AuditEvent } from "../src/types";

describe("PII redaction helpers", () => {
  it("masks all but the last four characters of customer identifiers", () => {
    expect(maskCustomerId("CUST-12345678")).toBe("*********5678");
  });

  it("redacts the last two octets of valid IPv4 addresses", () => {
    expect(redactIpAddress("172.16.10.25")).toBe("172.16.x.x");
  });

  it("P1: returns **** for customer ID with 4 or fewer characters", () => {
    expect(maskCustomerId("AB")).toBe("****");
    expect(maskCustomerId("X")).toBe("****");
    expect(maskCustomerId("")).toBe("****");
  });

  it("P2: returns **** for exactly 4 character customer ID", () => {
    expect(maskCustomerId("ABCD")).toBe("****");
  });

  it("P3: masks all but last 4 characters for long customer IDs", () => {
    expect(maskCustomerId("CUST-99887766")).toBe("*********7766");
    expect(maskCustomerId("12345")).toBe("*2345");
  });

  it("P4: returns REDACTED for IPs that do not have 4 parts", () => {
    expect(redactIpAddress("192.168.1")).toBe("REDACTED");
    expect(redactIpAddress("1.2.3.4.5")).toBe("REDACTED");
    expect(redactIpAddress("abc")).toBe("REDACTED");
    expect(redactIpAddress("")).toBe("REDACTED");
  });

  it("P5: redacts last two octets for valid IPv4 address", () => {
    expect(redactIpAddress("10.20.30.40")).toBe("10.20.x.x");
    expect(redactIpAddress("255.255.0.1")).toBe("255.255.x.x");
  });
});

describe("redactAuditEvent", () => {
  it("P6: redacts all PII fields in a full audit event", () => {
    const event: AuditEvent = {
      eventType: "AUTH_SUCCESS",
      customerId: "CUST-12345678",
      channel: "web",
      deviceId: "browser-xyz-123",
      ipAddress: "192.168.1.100",
      sessionId: "sess-abc-def",
      reason: "OK"
    };

    const redacted = redactAuditEvent(event);

    expect(redacted.customerId).toBe("*********5678");
    expect(redacted.deviceId).toBe("REDACTED");
    expect(redacted.ipAddress).toBe("192.168.x.x");
    expect(redacted.sessionId).toBe("REDACTED");
  });

  it("P7: sets sessionId to undefined when not present in original event", () => {
    const event: AuditEvent = {
      eventType: "AUTH_DENIED",
      customerId: "CUST-12345678",
      channel: "mobile",
      deviceId: "device-001",
      ipAddress: "10.0.0.1"
    };

    const redacted = redactAuditEvent(event);

    expect(redacted.sessionId).toBeUndefined();
    expect(redacted.customerId).toBe("*********5678");
    expect(redacted.deviceId).toBe("REDACTED");
    expect(redacted.ipAddress).toBe("10.0.x.x");
  });

  it("P8: preserves non-PII fields (eventType, channel, reason)", () => {
    const event: AuditEvent = {
      eventType: "AUTH_ERROR",
      customerId: "CUST-12345678",
      channel: "web",
      deviceId: "dev-1",
      ipAddress: "172.16.0.1",
      reason: "AUTH_PROVIDER_UNAVAILABLE"
    };

    const redacted = redactAuditEvent(event);

    expect(redacted.eventType).toBe("AUTH_ERROR");
    expect(redacted.channel).toBe("web");
    expect(redacted.reason).toBe("AUTH_PROVIDER_UNAVAILABLE");
  });
});
