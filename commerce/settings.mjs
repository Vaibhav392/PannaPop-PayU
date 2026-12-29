// Server only. Change PAYU_ENV in .env or the hosting environment.
export function paymentKeys(env, mode = (env.PAYU_ENV ?? 'sandbox').trim()){
 const sandbox = mode === 'sandbox', live = mode === 'production';
 const app = (live ? env.PAYU_LIVE_KEY : sandbox ? env.PAYU_TEST_KEY : '')?.trim();
 const secret = (live ? env.PAYU_LIVE_SALT : sandbox ? env.PAYU_TEST_SALT : '')?.trim();
 const shared = !!app && !!secret && (env.PAYU_LIVE_KEY?.trim() === env.PAYU_TEST_KEY?.trim()
    || env.PAYU_LIVE_SALT?.trim() === env.PAYU_TEST_SALT?.trim());
 return {mode, app, secret, configured:!!app && !!secret && !shared};
}
