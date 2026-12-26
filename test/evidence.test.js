import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { StrKey } from '@stellar/stellar-sdk';

const evidence = JSON.parse(readFileSync(new URL('../testnet-evidence.json', import.meta.url), 'utf8'));

test('recorded testnet evidence is public-only and well-formed', () => {
  assert.equal(evidence.network, 'testnet');
  for (const account of Object.values(evidence.accounts)) {
    assert.equal(StrKey.isValidEd25519PublicKey(account), true, account);
  }
  assert.match(evidence.payoutTransaction.hash, /^[0-9a-f]{64}$/);
  assert.equal(evidence.payoutTransaction.successful, true);
  assert.equal(evidence.payoutTransaction.memo, 'oruva:demo-ride-001');
  assert.equal(evidence.payoutTransaction.operations.length, 2);
  assert.deepEqual(
    evidence.payoutTransaction.operations.map((op) => [op.to, op.amount]),
    [
      [evidence.accounts.driver, '15.5000000'],
      [evidence.accounts.platform, '1.5000000'],
    ],
  );
  for (const funding of evidence.friendbotFunding) {
    assert.match(funding.friendbotTxHash, /^[0-9a-f]{64}$/);
  }
  // No Stellar secret seed (S + 55 base32 chars) anywhere in the evidence file.
  assert.doesNotMatch(JSON.stringify(evidence), /\bS[A-Z2-7]{55}\b/);
});
