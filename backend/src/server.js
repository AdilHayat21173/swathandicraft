import { createClient } from "@supabase/supabase-js";
import { createApp } from "./app.js";
import { createMailer } from "./shop/mailer.js";

const { SUPABASE_URL, SUPABASE_SECRET_KEY, CORS_ORIGINS = "http://localhost:5173", PORT = "5000",
  RESEND_API_KEY, EMAIL_FROM, SITE_URL, TRUST_PROXY = "0" } = process.env;
const missing = Object.entries({ SUPABASE_URL, SUPABASE_SECRET_KEY }).filter(([, value]) => !value).map(([name]) => name);
if (missing.length) {
  console.error(`${missing.join(" and ")} is empty or missing. Set it in backend/.env (not .env.example).`);
  process.exit(1);
}
if (SUPABASE_SECRET_KEY.startsWith("sb_publishable_")) {
  console.error("SUPABASE_SECRET_KEY contains the publishable key. Use the secret key, which starts with sb_secret_.");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const origins = CORS_ORIGINS.split(",").map((origin) => origin.trim().replace(/\/$/, "")).filter(Boolean);

const siteUrl = (SITE_URL || origins[0]).replace(/\/$/, "");
createApp(supabase, origins, {
  mailer: createMailer({ apiKey: RESEND_API_KEY, from: EMAIL_FROM }), siteUrl, secret: SUPABASE_SECRET_KEY,
  secureCookies: siteUrl.startsWith("https://"), trustProxy: Number(TRUST_PROXY),
}).listen(Number(PORT), (error) => {
  if (error) throw error;
  console.log(`Storefront API running on http://localhost:${PORT}`);
});
