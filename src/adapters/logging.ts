import { Axiom } from "@axiomhq/js";
import { env } from "../env.ts";

const AXIOM_DATASET_NAME = "card-herdier";

const axiom = new Axiom({ token: env.AXIOM_TOKEN });

const formatMessage = (...data: unknown[]) =>
  data.map((logArgument) => {
    if (typeof logArgument !== "object") return String(logArgument);

    if (Error.isError(logArgument)) return logArgument.stack ?? logArgument.message;

    return JSON.stringify(logArgument);
  }).join(" ");

const logToAxiom = (level: "error" | "warn" | "info", message: string) => {
  if (!env.IS_PRODUCTION) return;

  axiom.ingest(AXIOM_DATASET_NAME, [{ level, message, timestamp: new Date().toISOString() }]);
};

const error = (...data: unknown[]) => {
  const message = formatMessage(...data);

  console.log(`%cERROR: ${message}`, "color: red");
  logToAxiom("error", message);
};

const info = (...data: unknown[]) => {
  const message = formatMessage(...data);

  console.log(`INFO: ${message}`);
  logToAxiom("info", message);
};

const warn = (...data: unknown[]) => {
  const message = formatMessage(...data);

  console.log(`%cWARN: ${message}`, "color: orange");
  logToAxiom("warn", message);
};

const flush = () => axiom.flush();

export const logger = { error, info, warn, flush };
