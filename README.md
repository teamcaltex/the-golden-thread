# The Golden Thread by Caltex

The Next.js storefront reads published products from Supabase. Customers can sign in, update their profile and view their orders. Store administrators can publish and archive products, adjust stock, view confirmed customer accounts and advance order status at `/admin`.

The bag and wishlist stay in the current browser. Checkout is unavailable in Phase 1. Order creation and payments belong to the later checkout integration.

## Run the app

1. Use Node.js 22 or newer and run `npm ci`.
2. Copy `.env.example` to `.env.local`. Set the Supabase project URL and its publishable key. Leave `SITE_URL=http://localhost:3086` for the preview.
3. Run `npm run dev -- -p 3086` and open [the local storefront](http://localhost:3086).

For a fully local database, run `supabase start` and take the local API URL and public key from `supabase status`. The configuration uses API port 57421 and [the local email viewer](http://localhost:57424). Migrations create the schema with an empty catalog.

## Hosted Supabase

Phase 1 uses [The Golden Thread](https://supabase.com/dashboard/project/qzfkhujkwtrwdeieeswk) in the Caltex organization. After verifying the project in the dashboard, apply subsequent migrations with `supabase db push --remote=qzfkhujkwtrwdeieeswk` using Supabase CLI v3. The app uses the publishable key. Keep any management token, database password and secret API key outside app environment variables.

The hosted Free project uses Supabase’s default confirmation and password-reset emails. The account callback handles those links with PKCE. Use the same browser to open a default link. Configure [custom SMTP](https://supabase.com/dashboard/project/qzfkhujkwtrwdeieeswk/auth/smtp) before sending Auth email to the public. After configuring the sender, you can apply the branded templates in `supabase/templates`. Set both `SITE_URL` and the Supabase Auth Site URL to the final storefront origin at deployment and allow the corresponding `/account/confirm` redirect.

## Give an account administrator access

Create or confirm the intended administrator in **Authentication → Users** in the verified project. Copy their exact user UUID. In that project’s SQL Editor, replace the placeholder, run this query and verify it returns the intended UUID.

```sql
insert into public.store_admins (user_id)
select id from auth.users
where id = '<confirmed-user-uuid>'::uuid and email_confirmed_at is not null
on conflict (user_id) do nothing
returning user_id;
```

The administrator can then sign in at `/admin`. To revoke access, delete that UUID from `public.store_admins`. Supabase project access and store administrator access are managed independently.

Archived products disappear from the storefront. Historical order lines keep their original SKU, name, price and quantity even if a product record is later removed. Product images must use HTTPS URLs and follow [the artwork notes](SOURCES.md).

## Checks

Run `npm run build`, start the production server with `npm start -- -p 3086`, and run `npm test` in another terminal with Google Chrome installed. The smoke test checks desktop and mobile storefront navigation, the unavailable checkout and the anonymous admin gate. Set `GOLDEN_THREAD_TEST_URL` to use a different local port.

Run `supabase db query --file checks/store-access.sql` with the local stack running and the migrations applied. The SQL checks test role restrictions, inventories, order status and history inside a transaction that rolls back all temporary records.
