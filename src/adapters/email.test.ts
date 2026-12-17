import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockEnv, send } = vi.hoisted(() => ({
  mockEnv: { RESEND_API_KEY: "re_123", EMAIL_RECIPIENT: "cards@example.com" },
  send: vi.fn(),
}));

vi.mock("resend", () => ({
  Resend: vi.fn(function () {
    return { emails: { send } };
  }),
}));
vi.mock("../env.ts", () => ({ env: mockEnv }));

const loadSendEmail = async () => (await import("./email.ts")).sendEmail;

beforeEach(() => {
  vi.resetModules();
  vi.clearAllMocks();
  mockEnv.EMAIL_RECIPIENT = "cards@example.com";
  send.mockResolvedValue({ data: { id: "email-1" }, error: null });
});

describe("sendEmail", () => {
  it("sends the email to the configured recipient", async () => {
    const sendEmail = await loadSendEmail();

    await sendEmail("Subject", "<p>Body</p>");

    expect(send).toHaveBeenCalledWith({
      from: "Card Herdier <newcards@cardherdier.com>",
      to: ["cards@example.com"],
      subject: "Subject",
      html: "<p>Body</p>",
    });
  });

  it("throws when no recipient is configured", async () => {
    mockEnv.EMAIL_RECIPIENT = "";
    const sendEmail = await loadSendEmail();

    await expect(sendEmail("Subject", "<p>Body</p>")).rejects.toThrow("No email recipient found");
    expect(send).not.toHaveBeenCalled();
  });

  it("throws when resend reports an error", async () => {
    send.mockResolvedValue({ data: null, error: { name: "validation_error", message: "nope" } });
    const sendEmail = await loadSendEmail();

    await expect(sendEmail("Subject", "<p>Body</p>")).rejects.toThrow(
      'Resend error {"name":"validation_error","message":"nope"}',
    );
  });
});
