import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";

const port = Number(process.env.PORT ?? 4173);
const CURRENCY = /^[A-Z]{3}$/;
const MAX_ADJUSTMENTS = 100;
const MAX_BODY_BYTES = 16_384;

export function simulatePortfolioCash(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("scenario must be an object");
  }
  const keys = Object.keys(input).sort();
  if (keys.join(",") !== "adjustments,cashMinor,currency,portfolioId") {
    throw new TypeError("scenario must contain only portfolioId, currency, cashMinor, and adjustments");
  }
  const { portfolioId, currency, cashMinor, adjustments } = input;
  if (typeof portfolioId !== "string" || !portfolioId.trim() || portfolioId.trim().length > 100) {
    throw new TypeError("portfolioId must be 1-100 characters");
  }
  if (typeof currency !== "string" || !CURRENCY.test(currency)) throw new TypeError("currency must be three uppercase letters");
  if (!Number.isSafeInteger(cashMinor) || cashMinor < 0) throw new TypeError("cashMinor must be a non-negative safe integer");
  if (!Array.isArray(adjustments) || adjustments.length > MAX_ADJUSTMENTS) {
    throw new TypeError(`adjustments must be an array of at most ${MAX_ADJUSTMENTS} entries`);
  }

  const eventIds = new Set();
  let balance = cashMinor;
  const applied = [];
  for (const adjustment of adjustments) {
    if (!adjustment || typeof adjustment !== "object" || Array.isArray(adjustment)) {
      throw new TypeError("each adjustment must be an object");
    }
    if (Object.keys(adjustment).sort().join(",") !== "amountMinor,eventId,kind") {
      throw new TypeError("each adjustment must contain only eventId, kind, and amountMinor");
    }
    const { eventId, kind, amountMinor } = adjustment;
    if (typeof eventId !== "string" || !eventId.trim() || eventId.trim().length > 100) {
      throw new TypeError("eventId must be 1-100 characters");
    }
    if (eventIds.has(eventId.trim())) throw new TypeError(`duplicate eventId: ${eventId}`);
    if (kind !== "cash_credit" && kind !== "cash_debit") throw new TypeError("kind must be cash_credit or cash_debit");
    if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) throw new TypeError("amountMinor must be a positive safe integer");
    eventIds.add(eventId.trim());
    if (kind === "cash_credit") {
      if (!Number.isSafeInteger(balance + amountMinor)) throw new RangeError("simulated cash exceeds the safe integer range");
      balance += amountMinor;
    } else {
      if (amountMinor > balance) throw new RangeError(`cash debit ${eventId} exceeds the simulated balance`);
      balance -= amountMinor;
    }
    applied.push({ eventId: eventId.trim(), kind, amountMinor, balanceAfterMinor: balance });
  }

  return {
    synthetic: true,
    portfolioId: portfolioId.trim(),
    currency,
    startingCashMinor: cashMinor,
    endingCashMinor: balance,
    adjustments: applied
  };
}

function send(response, status, body) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  let text = "";
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new RangeError("request body is too large");
    text += chunk;
  }
  return JSON.parse(text);
}

export function createApp() {
  return createServer(async (request, response) => {
    try {
      if (request.method === "GET" && request.url === "/health") {
        return send(response, 200, { status: "ok", service: "eco-finance-digital-twin" });
      }
      if (request.method === "POST" && request.url === "/simulate/cash") {
        return send(response, 200, simulatePortfolioCash(await readJson(request)));
      }
      send(response, 404, { error: "not found" });
    } catch (error) {
      const status = error instanceof RangeError ? 422 : 400;
      send(response, status, { error: error instanceof Error ? error.message : "invalid request" });
    }
  });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  createApp().listen(port, "127.0.0.1", () => console.log(`eco-finance-digital-twin listening on http://127.0.0.1:${port}`));
}
