import { writeFile } from 'node:fs/promises';
import {
  Asset,
  BASE_FEE,
  Horizon,
  Keypair,
  Memo,
  Networks,
  Operation,
  TransactionBuilder,
} from '@stellar/stellar-sdk';
import { buildStellarPaymentPlan } from './payout.js';

const HORIZON_URL = 'https://horizon-testnet.stellar.org';
const FRIENDBOT_URL = 'https://friendbot.stellar.org';
const server = new Horizon.Server(HORIZON_URL);

async function fundWithFriendbot(publicKey, label) {
  const url = `${FRIENDBOT_URL}/?addr=${encodeURIComponent(publicKey)}`;
  const response = await fetch(url);
  const body = await response.text();
  if (!response.ok) {
    throw new Error(`Friendbot funding failed for ${label}: HTTP ${response.status} ${body.slice(0, 300)}`);
  }
  let parsed;
  try { parsed = JSON.parse(body); } catch { parsed = {}; }
  return { label, publicKey, friendbotTxHash: parsed.hash ?? null };
}

async function waitForAccount(publicKey, label) {
  let lastError;
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    try {
      return await server.loadAccount(publicKey);
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 1500));
    }
  }
  throw new Error(`Timed out waiting for ${label} account on testnet: ${lastError?.message ?? lastError}`);
}

// Disposable testnet-only keypairs. Secret keys stay in process memory only:
// they are never printed, written to disk, or included in evidence.
const source = Keypair.random();   // fare payer / settlement source
const driver = Keypair.random();   // receives 90% fare + 100% tip
const platform = Keypair.random(); // receives 10% service fee

const rideId = 'demo-ride-001';
// Minor units are demo units: 1500 fare + 200 tip -> driver 1550, platform 150,
// rendered by payout.js as 15.50 / 1.50 testnet XLM. This is not an NGN/XLM rate.
const plan = buildStellarPaymentPlan({
  rideId,
  driverAccount: driver.publicKey(),
  platformAccount: platform.publicKey(),
  fareMinor: 1500,
  tipMinor: 200,
});

const funding = [];
for (const [label, keypair] of [['source', source], ['driver', driver], ['platform', platform]]) {
  funding.push(await fundWithFriendbot(keypair.publicKey(), label));
  await waitForAccount(keypair.publicKey(), label);
}

async function recommendedFeePerOperation() {
  try {
    const response = await fetch(`${HORIZON_URL}/fee_stats`, { signal: AbortSignal.timeout(15000) });
    if (!response.ok) return BASE_FEE;
    const stats = await response.json();
    const p90 = Number(stats?.fee_charged?.p90);
    if (Number.isSafeInteger(p90) && p90 > Number(BASE_FEE)) {
      return String(Math.min(p90, 1000000));
    }
  } catch { /* fall through to base fee */ }
  return BASE_FEE;
}

async function submitWithRecovery(transaction) {
  const hash = transaction.hash().toString('hex');
  const xdr = transaction.toXDR();
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      const response = await fetch(`${HORIZON_URL}/transactions`, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ tx: xdr }),
        signal: AbortSignal.timeout(90000),
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok && body.hash) return body;
      // A duplicate/sequence error may mean the same envelope already landed.
      const existing = await fetch(`${HORIZON_URL}/transactions/${hash}`, { signal: AbortSignal.timeout(15000) });
      if (existing.ok) return existing.json();
      throw new Error(`Horizon submit HTTP ${response.status}: ${JSON.stringify(body).slice(0, 500)}`);
    } catch (error) {
      lastError = error;
      // On timeout the outcome is unknown: poll by hash before resubmitting
      // the identical signed envelope (same hash/sequence, so no double pay).
      for (let poll = 0; poll < 6; poll += 1) {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        try {
          const existing = await fetch(`${HORIZON_URL}/transactions/${hash}`, { signal: AbortSignal.timeout(15000) });
          if (existing.ok) return existing.json();
        } catch { /* keep polling */ }
      }
    }
  }
  throw new Error(`Payout submission failed after retries (hash ${hash}): ${lastError?.message ?? lastError}`);
}

const sourceAccount = await server.loadAccount(source.publicKey());
const builder = new TransactionBuilder(sourceAccount, {
  fee: await recommendedFeePerOperation(),
  networkPassphrase: Networks.TESTNET,
});
for (const operation of plan.operations) {
  builder.addOperation(Operation.payment({
    destination: operation.destination,
    asset: Asset.native(),
    amount: operation.amount,
  }));
}
const transaction = builder
  .addMemo(Memo.text(plan.memo))
  .setTimeout(180)
  .build();

transaction.sign(source);
const submitted = await submitWithRecovery(transaction);

// Independently re-read the transaction and its operations from Horizon.
const verifiedTx = await server.transactions().transaction(submitted.hash).call();
const operationsPage = await server.operations().forTransaction(submitted.hash).call();
const operations = operationsPage.records.map((record) => ({
  id: record.id,
  type: record.type,
  from: record.from,
  to: record.to,
  assetType: record.asset_type,
  amount: record.amount,
}));

const evidence = {
  network: 'testnet',
  horizon: HORIZON_URL,
  rideId,
  memo: plan.memo,
  splitMinor: plan.split,
  amountsTestnetXlm: {
    driver: plan.operations[0].amount,
    platform: plan.operations[1].amount,
  },
  accounts: {
    source: source.publicKey(),
    driver: driver.publicKey(),
    platform: platform.publicKey(),
  },
  friendbotFunding: funding,
  payoutTransaction: {
    hash: submitted.hash,
    ledger: verifiedTx.ledger ?? verifiedTx.ledger_attr ?? null,
    createdAt: verifiedTx.created_at,
    successful: verifiedTx.successful,
    sourceAccount: verifiedTx.source_account,
    feeChargedStroops: verifiedTx.fee_charged,
    memo: verifiedTx.memo,
    operations,
    horizonUrl: `${HORIZON_URL}/transactions/${submitted.hash}`,
    explorerUrl: `https://stellar.expert/explorer/testnet/tx/${submitted.hash}`,
  },
  note: 'Disposable Stellar testnet demo only. No mainnet funds. Secret keys were generated in memory and were not printed or stored.',
};

if (!evidence.payoutTransaction.successful || operations.length !== 2) {
  throw new Error(`Payout verification failed: ${JSON.stringify(evidence.payoutTransaction)}`);
}

await writeFile(new URL('../testnet-evidence.json', import.meta.url), `${JSON.stringify(evidence, null, 2)}\n`);
console.log(JSON.stringify(evidence, null, 2));
