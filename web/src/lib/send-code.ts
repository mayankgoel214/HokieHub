import "server-only";

const subject = "Your HokieHub code";
const text = (code: string) =>
  `Your HokieHub code is ${code}\n\nIt works for 10 minutes. If you did not ask for it, ignore this email.`;

/** Emails the code through Resend, or to the local test inbox (Mailpit) when MAILPIT_URL is set. */
export async function sendCode(email: string, code: string): Promise<void> {
  const { RESEND_API_KEY, EMAIL_FROM, MAILPIT_URL } = process.env;
  let res: Response;
  if (RESEND_API_KEY && EMAIL_FROM) {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: EMAIL_FROM, to: email, subject, text: text(code) }),
    });
  } else if (MAILPIT_URL) {
    res = await fetch(`${MAILPIT_URL}/api/v1/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ From: { Email: "codes@hokiehub.test" }, To: [{ Email: email }], Subject: subject, Text: text(code) }),
    });
  } else {
    throw new Error("No email sender: set RESEND_API_KEY and EMAIL_FROM, or MAILPIT_URL locally");
  }
  if (!res.ok) throw new Error(`The email service refused the code email (${res.status})`);
}
