export function splitFare({fareMinor,tipMinor=0,platformBps=1000}) {
  if(!Number.isSafeInteger(fareMinor)||fareMinor<=0) throw new Error('fareMinor must be positive integer minor units');
  if(!Number.isSafeInteger(tipMinor)||tipMinor<0) throw new Error('tipMinor must be non-negative integer');
  if(platformBps<0||platformBps>10000) throw new Error('platformBps out of range');
  const platformMinor=Math.floor(fareMinor*platformBps/10000);
  const driverFareMinor=fareMinor-platformMinor;
  return {driverMinor:driverFareMinor+tipMinor,platformMinor,driverFareMinor,tipMinor,totalMinor:fareMinor+tipMinor};
}
export function buildStellarPaymentPlan({rideId,driverAccount,platformAccount,assetCode='XLM',fareMinor,tipMinor=0}) {
  if(!rideId||!driverAccount||!platformAccount) throw new Error('rideId and accounts required');
  const s=splitFare({fareMinor,tipMinor});
  const amt=n=>(n/100).toFixed(2);
  return {network:'testnet',horizon:'https://horizon-testnet.stellar.org',memo:`oruva:${rideId}`.slice(0,28),operations:[
    {type:'payment',destination:driverAccount,asset:assetCode,amount:amt(s.driverMinor),purpose:'driver fare share + 100% tip'},
    {type:'payment',destination:platformAccount,asset:assetCode,amount:amt(s.platformMinor),purpose:'platform service fee'}],split:s,
    status:'UNSIGNED_PLAN_ONLY',note:'Sign and submit with a funded Stellar testnet account using Stellar SDK; no keys are stored in this repo.'};
}
