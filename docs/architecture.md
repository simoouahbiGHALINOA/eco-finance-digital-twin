# Architecture

## Pure scenario model

`simulatePortfolioCash` accepts a strict object containing a portfolio label, uppercase currency code, starting cash in safe integer minor units, and a bounded list of uniquely identified credit/debit adjustments. It applies adjustments in input order using integer arithmetic, rejects overdrafts and overflow, and returns intermediate plus ending balances.

## HTTP surface

- `GET /health` reports liveness.
- `POST /simulate/cash` validates and runs an isolated scenario.

The service has no persistence or external integrations. Sample inputs are synthetic and the simulated amounts never become real transactions.
