import "server-only";

const subject = "Your HokieHub code";
const note = "It works for 10 minutes. If you did not ask for it, ignore this email.";
const text = (code: string) => `Your HokieHub code is ${code}\n\n${note}`;
const html = (code: string) =>
  `<p>Your HokieHub code is</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px">${code}</p><p>${note}</p>`;

/** True when codes go to real inboxes, so the bot check must be on (auth.ts). */
export const sendsRealEmail = () => Boolean(process.env.EMAIL_FROM && (process.env.BREVO_API_KEY || process.env.RESEND_API_KEY));

function request(email: string, code: string): [url: string, headers: Record<string, string>, body: unknown] {
  const { BREVO_API_KEY, RESEND_API_KEY, EMAIL_FROM, MAILPIT_URL } = process.env;
  if (EMAIL_FROM && BREVO_API_KEY) {
    return [
      "https://api.brevo.com/v3/smtp/email",
      { "api-key": BREVO_API_KEY },
      {
        sender: { name: "HokieHub", email: EMAIL_FROM },
        to: [{ email }],
        subject,
        textContent: text(code),
        htmlContent: html(code), // Brevo's reference asks for HTML unless a template is used
      },
    ];
  }
  if (EMAIL_FROM && RESEND_API_KEY) {
    return [
      "https://api.resend.com/emails",
      { Authorization: `Bearer ${RESEND_API_KEY}` },
      { from: `HokieHub <${EMAIL_FROM}>`, to: email, subject, text: text(code), html: html(code) },
    ];
  }
  if (MAILPIT_URL) {
    return [
      `${MAILPIT_URL}/api/v1/send`,
      {},
      { From: { Email: "codes@hokiehub.test" }, To: [{ Email: email }], Subject: subject, Text: text(code) },
    ];
  }
  throw new Error("No email sender: set EMAIL_FROM with BREVO_API_KEY or RESEND_API_KEY, or MAILPIT_URL locally");
}

/** Emails the code through Brevo or Resend, whichever has a key, or to the local test inbox (Mailpit). */
export async function sendCode(email: string, code: string): Promise<void> {
  const [url, headers, body] = request(email, code);
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`The email service refused the code email (${res.status})`);
}
