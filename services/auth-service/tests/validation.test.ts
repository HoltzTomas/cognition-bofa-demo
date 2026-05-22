import { describe, expect, it } from "vitest";
import { validateAuthRequest, isValidIpAddress } from "../src/validation";
import type { AuthRequest } from "../src/types";

const validRequest: AuthRequest = {
  customerId: "CUST-12345678",
  channel: "web",
  deviceId: "trusted-browser-1",
  ipAddress: "10.20.30.40"
};

describe("validateAuthRequest", () => {
  it("returns no errors for a valid request", () => {
    expect(validateAuthRequest(validRequest)).toEqual([]);
  });

  it("returns an error when customerId does not match CUST-########", () => {
    const errors = validateAuthRequest({ ...validRequest, customerId: "BAD-ID" });
    expect(errors).toContainEqual(expect.stringContaining("customerId"));
  });

  it("returns an error when deviceId is empty", () => {
    const errors = validateAuthRequest({ ...validRequest, deviceId: "" });
    expect(errors).toContainEqual(expect.stringContaining("deviceId"));
  });

  it("returns an error when deviceId is only whitespace", () => {
    const errors = validateAuthRequest({ ...validRequest, deviceId: "   " });
    expect(errors).toContainEqual(expect.stringContaining("deviceId"));
  });

  it("returns an error when ipAddress is invalid", () => {
    const errors = validateAuthRequest({ ...validRequest, ipAddress: "999.999.999.999" });
    expect(errors).toContainEqual(expect.stringContaining("ipAddress"));
  });

  it("returns an error when mfaToken is present but not 6 digits", () => {
    const errors = validateAuthRequest({ ...validRequest, mfaToken: "12345" });
    expect(errors).toContainEqual(expect.stringContaining("mfaToken"));
  });

  it("does not return an mfaToken error when mfaToken is omitted", () => {
    const errors = validateAuthRequest(validRequest);
    expect(errors.some((e) => e.includes("mfaToken"))).toBe(false);
  });

  it("accepts a valid 6-digit mfaToken", () => {
    const errors = validateAuthRequest({ ...validRequest, mfaToken: "123456" });
    expect(errors).toEqual([]);
  });

  it("returns multiple errors when multiple fields are invalid", () => {
    const errors = validateAuthRequest({
      ...validRequest,
      customerId: "INVALID",
      deviceId: "",
      ipAddress: "not-an-ip"
    });
    expect(errors.length).toBeGreaterThanOrEqual(3);
  });
});

describe("isValidIpAddress", () => {
  it("returns true for valid IPv4 addresses", () => {
    expect(isValidIpAddress("10.20.30.40")).toBe(true);
    expect(isValidIpAddress("192.168.1.1")).toBe(true);
    expect(isValidIpAddress("1.2.3.4")).toBe(true);
  });

  it("returns false when there are fewer than 4 octets", () => {
    expect(isValidIpAddress("10.20.30")).toBe(false);
  });

  it("returns false when there are more than 4 octets", () => {
    expect(isValidIpAddress("10.20.30.40.50")).toBe(false);
  });

  it("returns false for non-numeric octets", () => {
    expect(isValidIpAddress("abc.def.ghi.jkl")).toBe(false);
  });

  it("returns false when an octet exceeds 255", () => {
    expect(isValidIpAddress("256.0.0.1")).toBe(false);
  });

  it("returns true for boundary value 0.0.0.0", () => {
    expect(isValidIpAddress("0.0.0.0")).toBe(true);
  });

  it("returns true for boundary value 255.255.255.255", () => {
    expect(isValidIpAddress("255.255.255.255")).toBe(true);
  });
});
