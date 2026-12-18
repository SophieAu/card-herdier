import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockEnv, logger, checkForNewPokemonCardReleases } = vi.hoisted(() => ({
  mockEnv: { IS_PRODUCTION: true },
  logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn(), flush: vi.fn() },
  checkForNewPokemonCardReleases: vi.fn(),
}));

vi.mock("./env.ts", () => ({ env: mockEnv }));
vi.mock("./adapters/logging.ts", () => ({ logger }));
vi.mock("./handler.ts", () => ({ checkForNewPokemonCardReleases }));

const serve = vi.fn();
const cron = vi.fn();

type CronCallback = () => Promise<void>;

const loadMain = async () => {
  await import("./main.ts");

  return {
    cronCallback: cron.mock.calls[0][3] as CronCallback,
  };
};

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  mockEnv.IS_PRODUCTION = true;
  vi.stubGlobal("Deno", { ...(globalThis as { Deno?: object }).Deno, serve, cron });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("cron registration", () => {
  it("does not run the handler on registration", async () => {
    await loadMain();

    expect(checkForNewPokemonCardReleases).not.toHaveBeenCalled();
  });
});

describe("cron callback", () => {
  describe("when not in production", () => {
    beforeEach(() => {
      mockEnv.IS_PRODUCTION = false;
    });

    it("skips the check, logs why and does not flush the logger", async () => {
      const { cronCallback } = await loadMain();

      await cronCallback();

      expect(logger.info).toHaveBeenCalledWith("Skipping non-production cron");
      expect(checkForNewPokemonCardReleases).not.toHaveBeenCalled();
      expect(logger.flush).not.toHaveBeenCalled();
    });
  });

  describe("when in production", () => {
    it("runs the check exactly once", async () => {
      const { cronCallback } = await loadMain();

      await cronCallback();

      expect(logger.info).toHaveBeenCalledWith("Checking Pokemon API for new releases");
      expect(checkForNewPokemonCardReleases).toHaveBeenCalledTimes(1);
    });

    it("does not log an error", async () => {
      const { cronCallback } = await loadMain();

      await cronCallback();

      expect(logger.error).not.toHaveBeenCalled();
    });

    it("flushes the logger after the check", async () => {
      const { cronCallback } = await loadMain();

      await cronCallback();

      expect(logger.flush).toHaveBeenCalledTimes(1);
      expect(logger.flush.mock.invocationCallOrder[0]).toBeGreaterThan(
        checkForNewPokemonCardReleases.mock.invocationCallOrder[0],
      );
    });
  });

  describe("when the check fails in production", () => {
    const cronError = new Error("API is down");

    beforeEach(() => {
      checkForNewPokemonCardReleases.mockRejectedValue(cronError);
    });

    it("logs the error instead of throwing", async () => {
      const { cronCallback } = await loadMain();

      await expect(cronCallback()).resolves.toBeUndefined();

      expect(logger.error).toHaveBeenCalledWith("CRON FAILED:", cronError);
    });

    it("still flushes the logger", async () => {
      const { cronCallback } = await loadMain();

      await cronCallback();

      expect(logger.flush).toHaveBeenCalledTimes(1);
      expect(logger.flush.mock.invocationCallOrder[0]).toBeGreaterThan(
        logger.error.mock.invocationCallOrder[0],
      );
    });
  });
});
