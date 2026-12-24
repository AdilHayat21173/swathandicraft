# Swati Handicraft storefront

Run `npm install` and `npm run dev` from `Frontend/`. Without Supabase environment variables, the storefront uses the bundled catalog for local development.

To connect the dashboard and live storefront, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using [`.env.example`](.env.example). Follow the [backend setup](../backend/README.md) to deploy and import the existing catalog. Open `/admin` to manage content and publish changes.

Run `npm run build` in `Frontend/` and deploy `Frontend/dist` to the existing static host. Configure SPA fallback to `index.html` for `/admin` and storefront routes such as `/shop` and `/product/51`. Set the two `VITE_` variables on the host before building, or in `Frontend/.env.local` for a local build.
