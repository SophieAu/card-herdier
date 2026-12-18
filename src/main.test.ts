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
type ServeHandler = () => Response;

const loadMain = async () => {
  await import("./main.ts");

  return {
    serveHandler: serve.mock.calls[0][0] as ServeHandler,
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

describe("dummy server", () => {
  it("registers exactly one server", async () => {
    await loadMain();

    expect(serve).toHaveBeenCalledTimes(1);
    expect(serve).toHaveBeenCalledWith(expect.any(Function));
  });

  it("responds with a running message", async () => {
    const { serveHandler } = await loadMain();

    const response = serveHandler();

    expect(response).toBeInstanceOf(Response);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("Card Herdier is running");
  });
});

describe("cron registration", () => {
  it("registers exactly one cron running daily at 7", async () => {
    await loadMain();

    expect(cron).toHaveBeenCalledTimes(1);
    expect(cron).toHaveBeenCalledWith(
      "Check Pokemon API for new releases",
      { hour: { exact: 7 } },
      {},
      expect.any(Function),
    );
  });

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

    it("skips the check and logs why", async () => {
      const { cronCallback } = await loadMain();

      await cronCallback();

      expect(logger.info).toHaveBeenCalledWith("Skipping non-production cron");
      expect(checkForNewPokemonCardReleases).not.toHaveBeenCalled();
    });

    it("does not flush the logger", async () => {
      const { cronCallback } = await loadMain();

      await cronCallback();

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
