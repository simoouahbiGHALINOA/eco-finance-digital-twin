import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp, simulatePortfolioCash } from "../src/server.mjs";

const scenario = {
  portfolioId: "sample-portfolio",
  currency: "USD",
  cashMinor: 10_000,
  adjustments: [
    { eventId: "sample-credit", kind: "cash_credit", amountMinor: 2_500 },
    { eventId: "sample-fee", kind: "cash_debit", amountMinor: 500 }
  ]
};

test("simulates synthetic cash adjustments without side effects", () => {
  const result = simulatePortfolioCash(scenario);
  assert.equal(result.synthetic, true);
  assert.equal(result.startingCashMinor, 10_000);
  assert.equal(result.endingCashMinor, 12_000);
  assert.equal(simulatePortfolioCash(scenario).endingCashMinor, result.endingCashMinor);
});

test("rejects overdrafts, duplicate IDs, unsafe amounts, and extra fields", () => {
  assert.throws(() => simulatePortfolioCash({ ...scenario, adjustments: [
    { eventId: "debit", kind: "cash_debit", amountMinor: 10_001 }
  ] }), /exceeds the simulated balance/);
  assert.throws(() => simulatePortfolioCash({ ...scenario, adjustments: [
    { eventId: "same", kind: "cash_credit", amountMinor: 1 },
    { eventId: "same", kind: "cash_debit", amountMinor: 1 }
  ] }), /duplicate eventId/);
  assert.throws(() => simulatePortfolioCash({ ...scenario, cashMinor: Number.MAX_SAFE_INTEGER + 1 }), /safe integer/);
  assert.throws(() => simulatePortfolioCash({ ...scenario, paymentToken: "not-accepted" }), /only portfolioId/);
  const sparse = [];
  sparse.length = 1;
  assert.throws(() => simulatePortfolioCash({ ...scenario, adjustments: sparse }), /adjustment must be an object/);
});

test("HTTP API returns validation errors and a deterministic sample response", async (t) => {
  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const valid = await fetch(`${baseUrl}/simulate/cash`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(scenario)
  });
  assert.equal(valid.status, 200);
  assert.equal((await valid.json()).endingCashMinor, 12_000);
  const invalid = await fetch(`${baseUrl}/simulate/cash`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...scenario, currency: "usd" })
  });
  assert.equal(invalid.status, 400);
});
