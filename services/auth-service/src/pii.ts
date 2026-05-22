import type { AuditEvent } from "./types";

export function maskCustomerId(customerId: string): string {
  if (customerId.length <= 4) {
    return "****";
  }

  return `${"*".repeat(customerId.length - 4)}${customerId.slice(-4)}`;
}

export function redactIpAddress(ipAddress: string): string {
  const parts = ipAddress.split(".");

  if (parts.length !== 4) {
    return "REDACTED";
  }

  return `${parts[0]}.${parts[1]}.x.x`;
}

export function redactAuditEvent(event: AuditEvent): AuditEvent {
  return {
    ...event,
    customerId: maskCustomerId(event.customerId),
    deviceId: "REDACTED",
    ipAddress: redactIpAddress(event.ipAddress),
    sessionId: event.sessionId ? "REDACTED" : undefined
  };
}
