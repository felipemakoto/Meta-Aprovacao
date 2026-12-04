import "server-only";
// Disabled until payment scope, account eligibility and SDK configuration are verified.
export function directCheckoutEnabled(env:Record<string,string|undefined>=process.env){return env.CAKTO_DIRECT_CHECKOUT_ENABLED==="true"&&!!env.CAKTO_CLIENT_ID&&!!env.CAKTO_CLIENT_SECRET;}

export function directCheckoutNewPaymentsEnabled(userId:string,env:Record<string,string|undefined>=process.env){
 if(!directCheckoutEnabled(env))return false;
 if(env.CAKTO_DIRECT_NEW_PAYMENTS_ENABLED==="true")return true;
 const account=env.CAKTO_DIRECT_PIX_TEST_USER_ID?.trim();
 return !!account&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(account)&&account.toLowerCase()===userId.toLowerCase();
}
