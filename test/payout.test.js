import test from 'node:test'; import assert from 'node:assert/strict';
import {splitFare,buildStellarPaymentPlan} from '../src/payout.js';
test('90/10 split, tip 100% driver',()=>{assert.deepEqual(splitFare({fareMinor:150000,tipMinor:20000}),{driverMinor:155000,platformMinor:15000,driverFareMinor:135000,tipMinor:20000,totalMinor:170000})});
test('rounding remainder goes driver, total conserved',()=>{const s=splitFare({fareMinor:101});assert.equal(s.driverMinor+s.platformMinor,101);assert.equal(s.platformMinor,10)});
test('rejects invalid fare',()=>assert.throws(()=>splitFare({fareMinor:0})));
test('plan is testnet unsigned with memo',()=>{const p=buildStellarPaymentPlan({rideId:'r1',driverAccount:'GDRIVER',platformAccount:'GPLAT',fareMinor:10000});assert.equal(p.network,'testnet');assert.equal(p.status,'UNSIGNED_PLAN_ONLY');assert.equal(p.operations.length,2)});
