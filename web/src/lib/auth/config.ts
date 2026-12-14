/** All Module 1 rules in one place (SRS v1.1, section 05). */
export const AUTH = {
  otp: {
    length: 6,
    validMinutes: 10,
    resendAfterSeconds: 60,
    /** First code + 3 re-sends per hour. */
    maxCodesPerHour: 4,
    maxWrongAttempts: 5,
    lockMinutes: 30,
  },
  login: {
    maxFailedAttempts: 5,
    lockMinutes: 15,
    /** Extra protection against one computer trying many accounts. */
    maxAttemptsPerIpPer15Min: 30,
  },
  session: {
    rememberMeDays: 30,
    inactivityHours: 24,
    /** Only write "last seen" to the database every few minutes. */
    touchEveryMinutes: 5,
  },
  pendingRegistrationHours: 2,
  bcryptRounds: 12,
} as const;

export type Portal = "customer" | "vendor" | "admin";

export const COOKIE_NAMES: Record<Portal, string> = {
  customer: "ps_session",
  vendor: "ps_vendor_session",
  admin: "ps_admin_session",
};

export const LOGIN_PATHS: Record<Portal, string> = {
  customer: "/login",
  vendor: "/vendor/login",
  admin: "/admin/login",
};

export const HOME_PATHS: Record<Portal, string> = {
  customer: "/account",
  vendor: "/vendor",
  admin: "/admin",
};
