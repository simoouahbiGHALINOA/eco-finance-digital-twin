# eco-finance-digital-twin

A deterministic what-if model for portfolio cash balances using explicitly synthetic cash activity.

## What it does

`POST /simulate/cash` accepts a portfolio label, ISO currency code, starting cash in integer minor units, and up to 100 uniquely identified cash-credit or cash-debit adjustments. It returns each intermediate balance and the ending balance without persisting or executing any operation. Negative/unsafe amounts, duplicate references, unknown fields, and debits exceeding the scenario balance are rejected.

## Run and validate

```powershell
npm ci
npm start
npm test
npm run check
npm run build
```

The local API listens on `127.0.0.1:4173`; send a JSON scenario to `/simulate/cash`. `GET /health` reports service status. All sample values are synthetic. The service does not connect to account systems, initiate trades or payments, handle credentials, or provide individualized investment or credit advice.

See the [architecture](docs/architecture.md) and [project overview](docs/index.html).
