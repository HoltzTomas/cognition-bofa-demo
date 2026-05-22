export type AuthDecision = "ALLOW" | "DENY" | "CHALLENGE";

export type AuthRequest = {
  customerId: string;
  channel: "web" | "mobile";
  deviceId: string;
  ipAddress: string;
  mfaToken?: string;
  sessionId?: string;
};

export type AuthProviderResult = {
  decision: AuthDecision;
  reasonCode?: string;
};

export type AuthResponse = {
  status: "authenticated" | "mfa_required" | "denied";
  auditId: string;
  reason?: string;
};

export type AuditEvent = {
  eventType: "AUTH_SUCCESS" | "AUTH_CHALLENGE" | "AUTH_DENIED" | "AUTH_ERROR";
  customerId: string;
  channel: string;
  deviceId: string;
  ipAddress: string;
  sessionId?: string;
  reason?: string;
};

export type AuthProvider = {
  evaluate(request: AuthRequest): Promise<AuthProviderResult>;
};

export type AuditLogger = {
  write(event: AuditEvent): Promise<{ auditId: string }>;
};
