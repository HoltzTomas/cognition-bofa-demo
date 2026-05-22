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
  it("V1: returns no errors for a valid request", () => {
    expect(validateAuthRequest(validRequest)).toEqual([]);
  });

  it("V2: rejects invalid customerId format", () => {
    const errors = validateAuthRequest({ ...validRequest, customerId: "BAD-ID" });
    expect(errors).toContain("customerId must match CUST-########");
  });

  it("V3: rejects empty deviceId", () => {
    const errors = validateAuthRequest({ ...validRequest, deviceId: "   " });
    expect(errors).toContain("deviceId is required");
  });

  it("V4: rejects invalid IPv4 address", () => {
    const errors = validateAuthRequest({ ...validRequest, ipAddress: "999.999.999.999" });
    expect(errors).toContain("ipAddress must be a valid IPv4 address");
  });

  it("V5: rejects non-6-digit mfaToken", () => {
    const errors = validateAuthRequest({ ...validRequest, mfaToken: "12345" });
    expect(errors).toContain("mfaToken must be 6 digits");
  });

  it("V6: returns multiple errors for multiple invalid fields", () => {
    const errors = validateAuthRequest({
      ...validRequest,
      customerId: "INVALID",
      deviceId: "",
      ipAddress: "not-an-ip"
    });
    expect(errors.length).toBeGreaterThanOrEqual(3);
    expect(errors).toContain("customerId must match CUST-########");
    expect(errors).toContain("deviceId is required");
    expect(errors).toContain("ipAddress must be a valid IPv4 address");
  });
});

describe("isValidIpAddress (via validateAuthRequest)", () => {
  it("V7: accepts valid IPv4 addresses", () => {
    const ips = ["0.0.0.0", "192.168.1.1", "255.255.255.255", "10.0.0.1"];
    for (const ip of ips) {
      const errors = validateAuthRequest({ ...validRequest, ipAddress: ip });
      expect(errors).not.toContain("ipAddress must be a valid IPv4 address");
    }
  });

  it("V8: rejects malformed IPv4 formats", () => {
    const ips = ["192.168.1", "1.2.3.4.5", "abc", ""];
    for (const ip of ips) {
      const errors = validateAuthRequest({ ...validRequest, ipAddress: ip });
      expect(errors).toContain("ipAddress must be a valid IPv4 address");
    }
  });

  it("V9: rejects IP octets out of range (0-255)", () => {
    const ips = ["256.0.0.1", "0.0.0.256", "999.999.999.999"];
    for (const ip of ips) {
      const errors = validateAuthRequest({ ...validRequest, ipAddress: ip });
      expect(errors).toContain("ipAddress must be a valid IPv4 address");
    }
  });

  it("V10: rejects non-numeric octets", () => {
    const ips = ["a.b.c.d", "12.34.5f.67", "1.2.three.4"];
    for (const ip of ips) {
      const errors = validateAuthRequest({ ...validRequest, ipAddress: ip });
      expect(errors).toContain("ipAddress must be a valid IPv4 address");
    }
  });
});
