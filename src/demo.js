import {buildStellarPaymentPlan} from './payout.js';
const plan=buildStellarPaymentPlan({rideId:'demo-ride-001',driverAccount:process.env.DRIVER_TESTNET_ACCOUNT||'GDRIVER_TESTNET_PLACEHOLDER',platformAccount:process.env.PLATFORM_TESTNET_ACCOUNT||'GPLATFORM_TESTNET_PLACEHOLDER',fareMinor:150000,tipMinor:20000});
console.log(JSON.stringify(plan,null,2));
