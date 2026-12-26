# Swati Handicraft backend

The React storefront and `/admin` dashboard run on the existing static host. Supabase runs the database, the private media library, and the `storefront` Edge Function. Keep the frontend and backend on staging until the initial content import and storefront checks pass.

## Express server

The Node.js + Express API in `src/` offers the same storefront and admin routes as the Edge Function, using the same Supabase database, sign-in and media library. Use it in place of the Edge Function.

1. Complete the Supabase setup below. You can skip `supabase functions deploy`.
2. Copy the missing settings from [`.env.example`](.env.example) into `.env`. `SUPABASE_SECRET_KEY` is the secret (or legacy `service_role`) key from the Supabase dashboard. It has full database access, so keep it only on the backend.
3. From `backend/`, run `npm install`, then `npm run dev`. Check `http://localhost:5000/health`.
4. Set `VITE_API_URL=http://localhost:5000` in `Frontend/.env.local` and restart the frontend.

In production, host this folder on a Node.js host with `npm start`, set `CORS_ORIGINS` to the storefront origin (comma-separated for several), and build the frontend with `VITE_API_URL` set to the API address. Run the tests with `npm test`; they do not connect to Supabase.

## Configure Supabase

1. From `backend/`, use the Supabase CLI to link the intended project, apply the database migration, and deploy the function. The migration creates the draft, version history, admin allowlist, and two private media buckets. [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) · [Deploy Edge Functions](https://supabase.com/docs/guides/functions/deploy)

   ```powershell
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push --remote
   supabase functions deploy storefront --use-api
   ```

2. In the Supabase dashboard, disable public sign-ups. Set the Auth Site URL to the storefront origin and add the exact `/admin` URL to the redirect allowlist. Invite the store owner from Authentication → Users. After creating their user, copy its User UID and run this in the SQL editor for the intended project. Repeat the insert for each invited editor. [Auth configuration](https://supabase.com/docs/guides/auth/general-configuration) · [Inviting users](https://supabase.com/docs/guides/auth/users)

   ```sql
   insert into public.storefront_admins (user_id)
   values ('COPY-THE-AUTH-USER-UID-HERE')
   on conflict do nothing;
   ```

3. Open the invite with the frontend configured, then set a password on `/admin`. Use that account to run the import. The browser only needs the project URL and publishable key. The function uses Supabase's built-in server credentials. [Supabase keys](https://supabase.com/docs/guides/getting-started/api-keys)

## Orders, checkout and customer accounts

These need the Express server. Until the migration is applied, the shop keeps taking orders on WhatsApp only.

1. Back up the database from the Supabase dashboard. From `backend/`, preview the change, then apply it. The migration only adds tables and functions.

   ```powershell
   npx supabase db push --remote --dry-run
   npx supabase db push --remote
   ```

   To undo it, run [`supabase/rollback/20261224010000_orders_down.sql`](supabase/rollback/20261224010000_orders_down.sql) in the SQL editor. **This deletes all orders and customers**, so export them first.

   The later migration, `20261226010000_customers.sql`, adds the **Customers** section and creates customer records from existing orders. Its own [rollback](supabase/rollback/20261226010000_customers_down.sql) keeps all orders.

   `20261226020000_analytics.sql` adds the **Analytics** section and an anonymous visit counter ([rollback](supabase/rollback/20261226020000_analytics_down.sql)).

   `20261226030000_discounts.sql` adds the **Discounts** section and discount codes at checkout ([rollback](supabase/rollback/20261226030000_discounts_down.sql)).

   `20261226040000_order_statuses.sql` lets shipping move back a step and a refund be undone ([rollback](supabase/rollback/20261226040000_order_statuses_down.sql)).

2. Restart the server. In `/admin`, open **Orders → Payment & shipping** and enter the bank, JazzCash and Easypaisa accounts. A transfer method appears at checkout once it has an account number.
3. To add staff, invite them from Authentication → Users, then run this in the SQL editor. Staff see only orders, drafts and abandoned checkouts. Never add staff to `storefront_admins`, which gives full access.

   ```sql
   insert into public.shop_staff (user_id) values ('COPY-THE-AUTH-USER-UID-HERE');
   ```

4. For customer login and reminder emails, verify your domain in [Resend](https://resend.com/domains) and set `RESEND_API_KEY` and `EMAIL_FROM` (for example `Swati Handicraft <orders@swatihandicraft.com>`) in `.env`.
5. In production, set `SITE_URL` to the `https://` address of the shop and `TRUST_PROXY=1` when the host uses a proxy. Run the API on the same domain as the shop, such as `api.swatihandicraft.com`, or browsers will not keep customers signed in.

Each order saves its customer automatically. A returning customer is matched by signed-in account, then email, then phone; two different emails are kept as two customers. Total spending leaves out cancelled and refunded orders. Only admins can open **Customers**.

**Analytics** (admins only) is worked out from the orders each time it is opened and refreshes every 30 seconds. An order counts in the period it was placed, by its current status: total sales leaves out cancelled and refunded orders, and revenue is completed payments minus refunds. Days follow Pakistan time. The conversion rate is the share of visits that ended in an order, counted from the day this version goes live; visits store only a random ID.

**Discounts** (admins only) are always worked out on the server; the browser sends only the code. One code can be used per order. The minimum order is the subtotal before delivery, free delivery above the shipping limit is decided before the code, and Buy X Get Y takes the offer off the cheapest matching products. Each order saves its code and savings, and a cancelled order gives its use back.

`npm test` runs the migrations and the whole order flow on a temporary in-memory database.

## Import the existing catalog

Use Node.js 22.18 or newer. From `backend/`, run the dry check to validate the catalog and referenced photos and videos without connecting to Supabase.

```powershell
node scripts/import-storefront.mjs --check
```

Create `backend/.env` from [`.env.example`](.env.example) with the target project URL, publishable key, and invited admin credentials. Import the catalog and publish its first version.

```powershell
node --env-file=.env scripts/import-storefront.mjs
```

If an import is interrupted, rerun it against the same project. It reuses uploaded files and stops when the draft or a release already exists. The source catalog contains placeholder contact details. Update them in Store settings and publish the corrected draft before switching the live frontend to this project.

## Edit and publish

1. In `/admin`, upload photos or videos to Media Library. Open a product, category, or homepage section and select the uploaded file.
2. Choose **Save draft**, then **Preview draft**. The public site continues serving the published revision during editing.
3. Choose **Publish** to update the storefront. Reload the storefront to see the changes immediately. An already-open tab checks for updates while visible. **Restore previous** switches the public site back to the previous release and keeps the saved draft available for editing.

For a local Supabase stack, run `supabase start` from `backend/` with Docker running, then use the local project's URL and publishable key in both environment files. Use the local Studio to create and allowlist the admin account before importing.
