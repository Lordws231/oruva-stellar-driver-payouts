# Oruva Driver Payout Rail on Stellar (Hackathon Demo)

Instant, transparent fare-split payouts for Nigerian drivers — demo built for Stellar Hacks: Full Orbit.

## Problem / users
Drivers wait for opaque settlements and cannot easily verify fare splits or tips. Oruva's model: driver 90% of fare, platform 10% service fee, 100% of tips to driver.

## What this demo does
- Pure, tested payout logic (`src/payout.js`): splits a completed ride fare, conserves totals under rounding (remainder to driver), and builds a Stellar **testnet** payment plan (two payment operations + ride-ID memo).
- Live testnet execution (`src/testnet-demo.js`, `@stellar/stellar-sdk` 17.5.0): generates three disposable testnet accounts in memory, funds them with Friendbot, signs and submits one split-payout transaction (driver payment + platform payment, memo `oruva:demo-ride-001`), then re-reads the transaction and operations from Horizon and writes public-only evidence to `testnet-evidence.json`. Secret keys are never printed or stored.

## Verified testnet payout (26 Dec 2026)
- Payout tx: `311c3249d09459b0e7320ae8a592d8e7dfd9e7b20e7a60bdf70be6aae247f479`
- Ledger: `6452825` · Created: `2026-12-26T12:23:05Z` · Successful: `true` · Fee charged: `200` stroops
- Horizon: https://horizon-testnet.stellar.org/transactions/311c3249d09459b0e7320ae8a592d8e7dfd9e7b20e7a60bdf70be6aae247f479
- Explorer: https://stellar.expert/explorer/testnet/tx/311c3249d09459b0e7320ae8a592d8e7dfd9e7b20e7a60bdf70be6aae247f479
- Source (fare payer): `GD4O2C6H2GQ6YPXRHPJ2C3XUKKRQZGGKBGPHUWWJQTQIWWSGGJBWV4PY`
- Driver (15.50 testnet XLM = 90% of 15.00 fare + 100% of 2.00 tip): `GBJUXKV7UKT3W6GWHCUTA2Y6G2W3MDD6MXJOPJXFQNZJK4PDU6POMTNG`
- Platform (1.50 testnet XLM = 10% service fee): `GDFDCJJWMWM3TEKX5FNLPX2CQAUIBGF7WI3FTEKICAK2WGVF2BOA3KCG`
- Friendbot funding txs: source `d6e202804de312ac2f8b64b63cf78cc820958644b9b4a10e04f1693de93b07ac`, driver `a577b2d325e85a07f547f1a58983957dad5b8f8e9f1f9fe1eaaa7f60cd432889`, platform `c8f42dc87f0295fbe609ddcd26fb6cfe1992577c5373c5738c5f3fd8f91fe003`
- Full public evidence: `testnet-evidence.json`. Amounts are testnet XLM demo units, not an NGN/XLM exchange rate.

## Run
```bash
npm install
npm test        # unit tests + recorded-evidence checks
npm start       # prints sample unsigned testnet payment plan (JSON)
npm run testnet # NEW disposable accounts + Friendbot + signed split payout; overwrites testnet-evidence.json
```
Optional env for `npm start` (public account IDs only, never secret keys): `DRIVER_TESTNET_ACCOUNT`, `PLATFORM_TESTNET_ACCOUNT`.

## Honest status / mocked
- Testnet only: no mainnet, no production funds, no secret keys in this repo.
- Accounts above are disposable demo accounts; their secret keys were generated in memory and discarded, so they cannot be reused or recovered.
- Oruva is not claimed live on Stellar; this is a roadmap demo for driver economics. Production would need stablecoin asset choice, KYC/cash-out partner, key custody, and compliance review.

## Roadmap
Driver balance/history view → cash-out record → stablecoin asset → production review/KYC.
Licence: MIT (demo code).
