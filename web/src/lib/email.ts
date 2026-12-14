import "server-only";

type Mail = { to: string; toName?: string; subject: string; html: string; text: string };

/**
 * Sends an email through Brevo (https://www.brevo.com, free plan: 300 emails/day).
 * Without BREVO_API_KEY (local development) the email is printed in the terminal instead.
 */
export async function sendEmail(mail: Mail): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey) {
    console.log(
      `\n──────── EMAIL (dev mode, not sent) ────────\nTo: ${mail.to}\nSubject: ${mail.subject}\n\n${mail.text}\n────────────────────────────────────────────\n`,
    );
    return;
  }

  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": apiKey, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: {
        email: process.env.EMAIL_FROM_ADDRESS,
        name: process.env.EMAIL_FROM_NAME || "PrintStack.pk",
      },
      to: [{ email: mail.to, name: mail.toName }],
      subject: mail.subject,
      htmlContent: mail.html,
      textContent: mail.text,
    }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    console.error(`Brevo send failed (${res.status}): ${body}`);
    throw new Error("We couldn't send the email. Please try again in a moment.");
  }
  if (process.env.NODE_ENV !== "production") {
    console.log(`[email] sent to ${mail.to}: ${mail.subject}`);
  }
}

/* ───────────────────────────── Templates ─────────────────────────────
 * Emails can't use our CSS files, so everything is inline styles and tables
 * (the only layout that works in Gmail, Outlook and phone mail apps alike).
 */

const C = {
  brand: "#5b2fb5",
  brandDark: "#3d1f80",
  brandSoft: "#f4eefe",
  brandLine: "#d9ccf5",
  ink: "#1c1530",
  muted: "#6b6480",
  faint: "#9a94ab",
  line: "#e7e2f0",
  canvas: "#f5f3fa",
  warnBg: "#fff7ed",
  warnLine: "#fed7aa",
  warnInk: "#9a3412",
};
const FONT = "'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace";

/** Public URL of the logo (Supabase Storage). Set EMAIL_LOGO_URL to override. */
function logoUrl(): string | null {
  if (process.env.EMAIL_LOGO_URL) return process.env.EMAIL_LOGO_URL;
  if (process.env.SUPABASE_URL) return `${process.env.SUPABASE_URL}/storage/v1/object/public/public-assets/email/logo.png`;
  return null;
}

function supportEmail(): string {
  return process.env.SUPPORT_EMAIL || process.env.EMAIL_FROM_ADDRESS || "printstack.pk@gmail.com";
}

function logoHtml(): string {
  const url = logoUrl();
  const textLogo = `<span style="font-family:${FONT};font-size:26px;font-weight:800;color:${C.ink};letter-spacing:-0.5px">Print<span style="color:${C.brand}">Stack</span><span style="color:#8c6fd4;font-weight:500;font-size:18px">.pk</span></span>`;
  if (!url) return textLogo;
  // alt text is styled so the brand still shows when images are blocked
  return `<img src="${url}" width="200" height="51" alt="PrintStack.pk" style="display:block;border:0;outline:none;width:200px;height:auto;max-width:200px;font-family:${FONT};font-size:22px;font-weight:800;color:${C.brand}">`;
}

type LayoutOptions = {
  /** Shown in the tab/title bar of some mail apps. */
  title: string;
  /** Grey preview line next to the subject in the inbox. */
  preheader: string;
  /** The card's content. */
  body: string;
};

function layout({ title, preheader, body }: LayoutOptions): string {
  const year = new Date().getFullYear();
  // Invisible filler stops mail apps pulling body text into the preview line.
  const filler = "&#8204;&nbsp;".repeat(60);
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
<title>${escapeHtml(title)}</title>
<style>
  @media only screen and (max-width:600px) {
    .ps-card { padding:28px 22px !important; }
    .ps-code { font-size:32px !important; letter-spacing:8px !important; padding-left:8px !important; }
    .ps-h1 { font-size:21px !important; line-height:28px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.canvas};-webkit-text-size-adjust:100%;">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(preheader)}${filler}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.canvas};">
  <tr>
    <td align="center" style="padding:36px 12px 28px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
        <tr>
          <td align="center" style="padding:0 0 24px;">${logoHtml()}</td>
        </tr>
        <tr>
          <td style="background:#ffffff;border:1px solid ${C.line};border-radius:16px;overflow:hidden;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr><td style="height:5px;line-height:5px;font-size:0;background:${C.brand};background-image:linear-gradient(90deg,${C.brand},#8c6fd4);border-radius:16px 16px 0 0;">&nbsp;</td></tr>
              <tr>
                <td class="ps-card" style="padding:36px 40px 34px;font-family:${FONT};font-size:15px;line-height:24px;color:${C.ink};">
${body}
                </td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td align="center" style="padding:24px 20px 0;font-family:${FONT};font-size:12px;line-height:19px;color:${C.faint};">
            <p style="margin:0 0 6px;"><strong style="color:${C.muted};">PrintStack.pk</strong> &middot; Printing made effortless</p>
            <p style="margin:0 0 6px;">Need help? Write to <a href="mailto:${supportEmail()}" style="color:${C.brand};text-decoration:none;">${supportEmail()}</a></p>
            <p style="margin:0;">&copy; ${year} PrintStack.pk. This is an automatic security email about your account.</p>
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>`;
}

function heading(text: string): string {
  return `<h1 class="ps-h1" style="margin:0 0 18px;font-size:23px;line-height:31px;font-weight:700;color:${C.ink};letter-spacing:-0.3px;">${escapeHtml(text)}</h1>`;
}

function paragraph(html: string, style = ""): string {
  return `<p style="margin:0 0 14px;${style}">${html}</p>`;
}

function greeting(name?: string): string {
  const first = name?.trim().split(/\s+/)[0];
  return paragraph(first ? `Hi ${escapeHtml(first)},` : "Hi there,");
}

function codeBox(code: string, label: string, minutes: number): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 22px;">
  <tr>
    <td align="center" style="background:${C.brandSoft};border:1px dashed ${C.brandLine};border-radius:14px;padding:22px 12px 20px;">
      <div style="font-family:${FONT};font-size:11px;line-height:16px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${C.brand};margin:0 0 8px;">${escapeHtml(label)}</div>
      <div class="ps-code" style="font-family:${MONO};font-size:40px;line-height:48px;font-weight:700;letter-spacing:12px;padding-left:12px;color:${C.brandDark};">${code}</div>
      <div style="font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted};margin:10px 0 0;">Expires in <strong style="color:${C.ink};">${minutes} minutes</strong> &middot; can be used once</div>
    </td>
  </tr>
</table>`;
}

/** A tinted box for "wasn't you?" advice. */
function notice(titleText: string, html: string, tone: "info" | "warn" = "info"): string {
  const bg = tone === "warn" ? C.warnBg : "#faf9fd";
  const border = tone === "warn" ? C.warnLine : C.line;
  const titleColor = tone === "warn" ? C.warnInk : C.ink;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 0;">
  <tr>
    <td style="background:${bg};border:1px solid ${border};border-radius:12px;padding:14px 16px;font-family:${FONT};font-size:13px;line-height:20px;color:${C.muted};">
      <strong style="display:block;color:${titleColor};margin:0 0 2px;">${escapeHtml(titleText)}</strong>${html}
    </td>
  </tr>
</table>`;
}

/* ─────────────────────────── One-time codes ─────────────────────────── */

type OtpPurposeKey = "register" | "login" | "reset_password" | "admin_login" | "change_email";

const OTP_COPY: Record<
  OtpPurposeKey,
  { noun: string; title: string; intro: string; label: string; ifNotYou: [string, string]; tone: "info" | "warn" }
> = {
  register: {
    noun: "verification code",
    title: "Confirm your email address",
    intro: "Welcome to PrintStack! Enter this code on the sign-up page to confirm your email and finish creating your account.",
    label: "Verification code",
    ifNotYou: ["Didn't sign up?", "Someone may have typed your email by mistake. Just ignore this email and no account will be created."],
    tone: "info",
  },
  login: {
    noun: "login code",
    title: "Your login code",
    intro: "Enter this code on the PrintStack login page to sign in to your account.",
    label: "Login code",
    ifNotYou: ["Didn't try to log in?", "You can ignore this email. Nobody can get in without this code."],
    tone: "info",
  },
  reset_password: {
    noun: "password reset code",
    title: "Reset your password",
    intro: "We got a request to reset your PrintStack password. Enter this code to choose a new one.",
    label: "Password reset code",
    ifNotYou: ["Didn't ask for this?", "Ignore this email and your password will stay the same."],
    tone: "info",
  },
  admin_login: {
    noun: "admin login code",
    title: "Confirm your admin login",
    intro: "Someone just entered the correct password for your PrintStack admin account. Enter this code to finish logging in.",
    label: "Admin login code",
    ifNotYou: [
      "Wasn't you?",
      "Your admin password may be known to someone else. Don't share this code. Change your password as soon as you can and tell the PrintStack owner.",
    ],
    tone: "warn",
  },
  change_email: {
    noun: "email change code",
    title: "Confirm your new email",
    intro: "Enter this code in your account settings to make this address your new PrintStack login email.",
    label: "Confirmation code",
    ifNotYou: ["Didn't ask for this?", "Ignore this email. The login email on the account will not change."],
    tone: "info",
  },
};

export function otpEmail(purpose: OtpPurposeKey, code: string, minutes: number, name?: string) {
  const t = OTP_COPY[purpose];
  const subject = `${code} is your PrintStack ${t.noun}`;
  const html = layout({
    title: t.title,
    preheader: `Your code is ${code}. It expires in ${minutes} minutes.`,
    body: [
      heading(t.title),
      greeting(name),
      paragraph(escapeHtml(t.intro), "margin:0;"),
      codeBox(code, t.label, minutes),
      paragraph(
        `<strong style="color:${C.ink};">Never share this code</strong> with anyone. PrintStack staff will never ask you for it by phone, WhatsApp or email.`,
        `font-size:14px;line-height:22px;color:${C.muted};`,
      ),
      notice(t.ifNotYou[0], escapeHtml(t.ifNotYou[1]), t.tone),
    ].join("\n"),
  });
  const firstName = name?.trim().split(/\s+/)[0];
  const text = [
    `${t.title}`,
    "",
    firstName ? `Hi ${firstName},` : "Hi there,",
    "",
    t.intro,
    "",
    `${t.label}: ${code}`,
    `Expires in ${minutes} minutes and can be used once.`,
    "",
    "Never share this code with anyone. PrintStack staff will never ask you for it.",
    "",
    `${t.ifNotYou[0]} ${t.ifNotYou[1]}`,
    "",
    "PrintStack.pk · Printing made effortless",
    `Need help? ${supportEmail()}`,
  ].join("\n");
  return { subject, html, text };
}

/* ─────────────────────── Password changed notice ─────────────────────── */

/** Sent after a password change ("changed") or a reset with an email code ("reset"). */
export function passwordChangedEmail(name: string, how: "changed" | "reset" = "changed") {
  const when = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Karachi",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date());
  const action = how === "reset" ? "reset using an email code" : "changed from your account settings";
  const title = "Your password was changed";
  const firstName = name.trim().split(/\s+/)[0];
  const html = layout({
    title,
    preheader: `Your PrintStack password was ${how === "reset" ? "reset" : "changed"} on ${when} (PKT).`,
    body: [
      heading(title),
      greeting(name),
      paragraph(`The password for your PrintStack account was just ${action}.`),
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 18px;">
  <tr>
    <td style="border-top:1px solid ${C.line};border-bottom:1px solid ${C.line};padding:12px 0;font-family:${FONT};font-size:14px;line-height:22px;">
      <span style="color:${C.muted};">When</span>&nbsp;&nbsp;<strong style="color:${C.ink};">${escapeHtml(when)} (Pakistan time)</strong>
    </td>
  </tr>
</table>`,
      paragraph(
        "For your safety we signed you out on every other device. If this was you, there's nothing else to do.",
        `color:${C.muted};`,
      ),
      notice(
        "Wasn't you?",
        `Reset your password straight away with <strong>Forgot password</strong> on the login page, then email us at <a href="mailto:${supportEmail()}" style="color:${C.warnInk};">${supportEmail()}</a> so we can secure your account.`,
        "warn",
      ),
    ].join("\n"),
  });
  const text = [
    title,
    "",
    `Hi ${firstName},`,
    "",
    `The password for your PrintStack account was just ${action}.`,
    `When: ${when} (Pakistan time)`,
    "",
    "For your safety we signed you out on every other device. If this was you, there's nothing else to do.",
    "",
    `Wasn't you? Reset your password straight away with "Forgot password" on the login page, then email us at ${supportEmail()}.`,
    "",
    "PrintStack.pk · Printing made effortless",
  ].join("\n");
  return { subject: "Your PrintStack password was changed", html, text };
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
