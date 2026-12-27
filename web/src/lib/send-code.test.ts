import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendCode, sendsRealEmail } from "./send-code";

vi.mock("server-only", () => ({}));

describe("sendCode", () => {
  const fetched = vi.fn<typeof fetch>();
  beforeEach(() => {
    for (const name of ["EMAIL_FROM", "BREVO_API_KEY", "RESEND_API_KEY", "MAILPIT_URL"]) vi.stubEnv(name, "");
    fetched.mockReset().mockResolvedValue(new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetched);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  const sent = () => {
    const [url, init] = fetched.mock.calls[0];
    return { url, headers: init!.headers as Record<string, string>, body: JSON.parse(String(init!.body)) };
  };

  it("uses Brevo when it has a key, even with the others set", async () => {
    vi.stubEnv("EMAIL_FROM", "codes@example.com");
    vi.stubEnv("BREVO_API_KEY", "b-key");
    vi.stubEnv("RESEND_API_KEY", "r-key");
    vi.stubEnv("MAILPIT_URL", "http://inbox");
    await sendCode("hokie@vt.edu", "123456");
    const { url, headers, body } = sent();
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(headers["api-key"]).toBe("b-key");
    expect(body).toMatchObject({ sender: { name: "HokieHub", email: "codes@example.com" }, to: [{ email: "hokie@vt.edu" }] });
    expect(body.textContent).toContain("123456");
    expect(body.htmlContent).toContain("123456");
    expect(sendsRealEmail()).toBe(true);
  });

  it("uses Resend with only its key", async () => {
    vi.stubEnv("EMAIL_FROM", "codes@example.com");
    vi.stubEnv("RESEND_API_KEY", "r-key");
    await sendCode("hokie@vt.edu", "123456");
    expect(sent()).toMatchObject({ url: "https://api.resend.com/emails", body: { from: "HokieHub <codes@example.com>" } });
    expect(sendsRealEmail()).toBe(true);
  });

  it("uses the local inbox when no real sender is complete", async () => {
    vi.stubEnv("BREVO_API_KEY", "b-key"); // no EMAIL_FROM
    vi.stubEnv("MAILPIT_URL", "http://inbox");
    await sendCode("hokie@vt.edu", "123456");
    expect(sent().url).toBe("http://inbox/api/v1/send");
    expect(sendsRealEmail()).toBe(false);
  });

  it("throws with no sender, and when the service refuses, without repeating the address or the code", async () => {
    await expect(sendCode("hokie@vt.edu", "123456")).rejects.toThrow("No email sender");
    vi.stubEnv("MAILPIT_URL", "http://inbox");
    fetched.mockResolvedValue(new Response("hokie@vt.edu 123456", { status: 401 }));
    const error = await sendCode("hokie@vt.edu", "123456").catch((e: Error) => e);
    expect(String(error)).toContain("401");
    expect(String(error)).not.toMatch(/hokie|123456/);
  });
});
