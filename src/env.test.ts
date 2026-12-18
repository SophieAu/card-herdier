import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const IS_PRODUCTION_REGEX = /IS_PRODUCTION/;
const PGHOST_REGEX = /PGHOST/;
const EMAIL_RECIPIENT_REGEX = /EMAIL_RECIPIENT/;

const validVars = {
  PGHOST: "localhost",
  PGDATABASE: "cards",
  PGUSER: "user",
  PGPASSWORD: "hunter2",
  RESEND_API_KEY: "re_123",
  EMAIL_RECIPIENT: "cards@example.com",
  AXIOM_TOKEN: "xaat-123",
};

const loadEnv = async (vars: Record<string, string>) => {
  vi.stubGlobal("Deno", { ...(globalThis as { Deno?: object }).Deno, env: { toObject: () => vars } });

  return (await import("./env.ts")).env;
};

beforeEach(() => {
  vi.resetModules();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("env", () => {
  it("parses a valid environment", async () => {
    const env = await loadEnv(validVars);

    expect(env).toEqual({ ...validVars, IS_PRODUCTION: false });
  });

  it("sets IS_PRODUCTION to true when the variable is 'true'", async () => {
    const env = await loadEnv({ ...validVars, IS_PRODUCTION: "true" });

    expect(env.IS_PRODUCTION).toBe(true);
  });

  it("rejects IS_PRODUCTION values other than 'true'", async () => {
    await expect(loadEnv({ ...validVars, IS_PRODUCTION: "false" })).rejects.toThrow(IS_PRODUCTION_REGEX);
  });

  it("rejects an environment with a missing variable", async () => {
    const { PGHOST: _PGHOST, ...withoutHost } = validVars;

    await expect(loadEnv(withoutHost)).rejects.toThrow(PGHOST_REGEX);
  });

  it("rejects a recipient that is not an email address", async () => {
    await expect(loadEnv({ ...validVars, EMAIL_RECIPIENT: "not-an-email" })).rejects.toThrow(EMAIL_RECIPIENT_REGEX);
  });
});
