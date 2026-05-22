import type { AuthRequest } from "./types";

export function validateAuthRequest(request: AuthRequest): string[] {
  const errors: string[] = [];

  if (!/^CUST-[0-9]{8}$/.test(request.customerId)) {
    errors.push("customerId must match CUST-########");
  }

  if (!request.deviceId.trim()) {
    errors.push("deviceId is required");
  }

  if (!isValidIpAddress(request.ipAddress)) {
    errors.push("ipAddress must be a valid IPv4 address");
  }

  if (request.mfaToken && !/^[0-9]{6}$/.test(request.mfaToken)) {
    errors.push("mfaToken must be 6 digits");
  }

  return errors;
}

export function isValidIpAddress(ipAddress: string): boolean {
  const parts = ipAddress.split(".");

  if (parts.length !== 4) {
    return false;
  }

  return parts.every((part) => {
    if (!/^[0-9]+$/.test(part)) {
      return false;
    }

    const value = Number(part);
    return value >= 0 && value <= 255;
  });
}
