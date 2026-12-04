/**
 * KD's Business Hub - Public Environment Keys for Live Hosting (Vercel)
 * Paste your PUBLIC keys here before pushing to GitHub / Vercel so ALL customers
 * on every phone connect automatically to your Supabase & Paystack accounts.
 *
 * SECURITY: NEVER put your Paystack SECRET key (sk_live_...) here!
 * Put PAYSTACK_SECRET_KEY only inside Vercel Environment Variables.
 */

window.KD_ENV = {
  SUPABASE_URL: "https://uxwnliygvszypihofkik.supabase.co/rest/v1/",        // e.g. "https://abcdefghijkl.supabase.co"
  SUPABASE_ANON_KEY: "sb_publishable_0a54jm6EY_l34dnC7LMttg_DaBi4av2",   // e.g. "eyJhbGciOiJIUzI1NiIsInR5cCI6..."
  PAYSTACK_PUBLIC_KEY: "pk_test_08821b1dc4533c47da77d7563a642aa1c99b49a1", // e.g. "pk_test_..." or "pk_live_..."
  CURRENCY: "GHS"
};
