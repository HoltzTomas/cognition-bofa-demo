import { describe, expect, it } from "vitest";
import { validateAuthRequest } from "../src/validation";
import type { AuthRequest } from "../src/types";

const validRequest: AuthRequest = {
  customerId: "CUST-12345678",
  channel: "web",
  deviceId: "trusted-browser-1",
  ipAddress: "10.20.30.40"
};

describe("validateAuthRequest", () => {
  // ── Valid request ──────────────────────────────────────────────────────
  it("returns no errors for a valid request", () => {
    expect(validateAuthRequest(validRequest)).toEqual([]);
  });

  // ── customerId validation ──────────────────────────────────────────────
  describe("customerId", () => {
    it("rejects customerId without CUST- prefix", () => {
      const errors = validateAuthRequest({ ...validRequest, customerId: "USER-12345678" });
      expect(errors).toContain("customerId must match CUST-########");
    });

    it("rejects customerId with wrong number of digits", () => {
      const errors = validateAuthRequest({ ...validRequest, customerId: "CUST-123" });
      expect(errors).toContain("customerId must match CUST-########");
    });

    it("rejects customerId with letters in numeric part", () => {
      const errors = validateAuthRequest({ ...validRequest, customerId: "CUST-1234ABCD" });
      expect(errors).toContain("customerId must match CUST-########");
    });
  });

  // ── deviceId validation ────────────────────────────────────────────────
  describe("deviceId", () => {
    it("rejects empty deviceId", () => {
      const errors = validateAuthRequest({ ...validRequest, deviceId: "" });
      expect(errors).toContain("deviceId is required");
    });

    it("rejects whitespace-only deviceId", () => {
      const errors = validateAuthRequest({ ...validRequest, deviceId: "   " });
      expect(errors).toContain("deviceId is required");
    });
  });

  // ── ipAddress validation ───────────────────────────────────────────────
  describe("ipAddress", () => {
    it("rejects IP with wrong number of octets", () => {
      const errors = validateAuthRequest({ ...validRequest, ipAddress: "10.20.30" });
      expect(errors).toContain("ipAddress must be a valid IPv4 address");
    });

    it("rejects IP with non-numeric characters", () => {
      const errors = validateAuthRequest({ ...validRequest, ipAddress: "10.20.ab.40" });
      expect(errors).toContain("ipAddress must be a valid IPv4 address");
    });

    it("rejects IP with octet > 255", () => {
      const errors = validateAuthRequest({ ...validRequest, ipAddress: "10.20.300.40" });
      expect(errors).toContain("ipAddress must be a valid IPv4 address");
    });

    it("rejects IP with negative octet", () => {
      const errors = validateAuthRequest({ ...validRequest, ipAddress: "10.20.-1.40" });
      expect(errors).toContain("ipAddress must be a valid IPv4 address");
    });
  });

  // ── mfaToken validation ────────────────────────────────────────────────
  describe("mfaToken", () => {
    it("rejects mfaToken that is not 6 digits", () => {
      const errors = validateAuthRequest({ ...validRequest, mfaToken: "123" });
      expect(errors).toContain("mfaToken must be 6 digits");
    });

    it("rejects mfaToken with non-numeric characters", () => {
      const errors = validateAuthRequest({ ...validRequest, mfaToken: "12AB56" });
      expect(errors).toContain("mfaToken must be 6 digits");
    });

    it("accepts a valid 6-digit mfaToken", () => {
      const errors = validateAuthRequest({ ...validRequest, mfaToken: "123456" });
      expect(errors).not.toContain("mfaToken must be 6 digits");
    });

    it("accepts request without mfaToken", () => {
      const errors = validateAuthRequest(validRequest);
      expect(errors).toEqual([]);
    });
  });
});
