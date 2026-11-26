# Lumina Forge

Registration site for the Lumina Forge inter-college hackathon. It uses Next.js, Supabase, and free Vercel hosting.

Each team must register 2 to 4 members. The Team Leader and Member 2 are required.

## Requirements

- [Node.js LTS](https://nodejs.org/)
- Free accounts at [GitHub](https://github.com/), [Supabase](https://supabase.com/), and [Vercel](https://vercel.com/)

## Supabase setup

1. In Supabase, create a project on the Free plan.
2. Open **SQL Editor → New query**, paste the contents of `supabase/schema.sql`, and click **Run**. Re-run this file after a project update that changes the schema; it is safe to run again.
3. Open **Project Settings → API**. Copy the Project URL into `SUPABASE_URL` and the `service_role` key into `SUPABASE_SERVICE_ROLE_KEY`.
4. Keep the service role key private. Never put it in a `NEXT_PUBLIC_` variable or commit it.

## Schema updates

After every update that changes `supabase/schema.sql`: open Supabase SQL Editor, paste the whole file, run it. If the website says the schema is outdated, this is why. The script is idempotent and safe to rerun.

## Automatic payment screenshot check

The automatic Gemini check is a first filter only, not proof of payment. It never approves a payment by default. Admins must compare the entered UTR and ₹399 amount with the receiving account's real UPI or bank history before approving. An edited screenshot can still pass an automatic image check, so keep `AUTO_APPROVE_ON_MATCH=false`.

To enable the check, configure `GEMINI_API_KEY`, `GEMINI_MODEL`, `PAYMENT_CHECK_MODE=block`, and `EXPECTED_PAYEE_KEYWORDS` in `.env.local` and separately in Vercel. `/admin/system` shows which values are active in that environment. In `block` mode, a missing key returns 503 and removes the unfinished team and uploaded screenshot; it does not silently skip payment verification. `PAYMENT_CHECK_MODE=off` explicitly skips the check. Optional settings include `PAYMENT_MAX_AGE_DAYS`; see `.env.example`. After this schema update, re-run the entire `supabase/schema.sql` file in Supabase SQL Editor before deploying code that expects schema version 3.

## Local setup

Windows PowerShell:

```powershell
npm.cmd install
Copy-Item .env.example .env.local
npm.cmd run dev
```

Mac/Linux:

```sh
npm install
cp .env.example .env.local
npm run dev
```

Before running the app, open `.env.local`. Fill in the Supabase URL and service role key. Set a private `ADMIN_PASSWORD` and a long random `ADMIN_COOKIE_SECRET`. Set a real event date and registration deadline before uncommenting those optional lines. Then open <http://localhost:3000>.

### Test checklist

1. With no team registrations, check for `0 teams registered · 20 slots open` and make sure the form is visible.
2. Register a team and check that the slot count updates within 30 seconds.
3. Try to continue with only one team member, then try the same name for both required members. Both must be rejected with clear member errors.
4. Try the same team name with different capitalization or extra spaces, then try a duplicate UTR. Both must be rejected.
5. Try a 6 MB image, a PDF, and an invalid phone number. The form must reject each.
6. Sign in at `/admin`. Free a slot with a note, restore a team while capacity is available, and test Restore while full.
7. Set Total slots to 1 and confirm registration is full once one team is registered.
8. Download Excel and CSV, inspect a screenshot, and open Print View.
9. Confirm the community link opens the configured group, and test the phone and WhatsApp contact links on a phone.
10. Complete a registration and confirm the success page shows a 5-second countdown and then opens WhatsApp. Click **Stay on this page** and confirm it does not redirect; refresh `/success` and confirm there is no second redirect. Open `/success?team=LUM-0001` directly in a new private window and confirm there is no automatic redirect. Check that the public hero, footer, and `/full` community buttons open the group.
11. With one slot remaining, submit two different teams at the same time in a staging environment. Only one should be accepted.

## Payment QR and event details

The payment form loads `public/UPI_QR.jpeg`. Replace the QR ONLY in the `public/` folder (`public/UPI_QR.jpeg`); a copy in the project root is NOT used. Keep the filename and do not resize or recompress the image. The QR has ₹399 already filled in.

Set the UPI account with `NEXT_PUBLIC_UPI_ID` and `NEXT_PUBLIC_UPI_PAYEE_NAME`. Set the community invitation with `NEXT_PUBLIC_WHATSAPP_LINK`. Put the confirmed venue in `NEXT_PUBLIC_VENUE`; leave it unset until confirmed. Contact email and phone are in the single `contacts` entry in `src/lib/content.ts`.

After registration the success page opens the WhatsApp community automatically after 5 seconds (once). To change the link, edit `NEXT_PUBLIC_WHATSAPP_LINK` in `.env.local` and in Vercel, then redeploy.

Tracks, timeline, and schedule are hidden by default. To show one, add confirmed information to its matching array in `src/lib/content.ts`. Keep an empty array to leave that section hidden. The rules and FAQ are also edited there.

## GitHub and Vercel

Create an empty GitHub repository. In this project folder run:

```sh
git init
git add .
git commit -m "Build Lumina Forge registration site"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Import that repository in Vercel using **Add New → Project**. In **Project → Settings → Environment Variables**, add the variables from `.env.example` and your private Supabase/admin values. Deploy. After changing a variable, save it and redeploy the latest deployment.

## Registration operations

The admin dashboard controls capacity and whether registration is open. **Total slots** changes the limit; the open/close control changes registration status. A rejected registration frees a slot. Restore requires available capacity. Deleting a team also removes its screenshot and releases its team name and UTR. Expired unfinished registrations are cleared only when a new registration starts or an admin presses **Clear unfinished sign-ups now**. Cleanup is restricted to pending rows without an uploaded screenshot that are older than 30 minutes. The registration deadline only applies when `REGISTRATION_DEADLINE` is set.

Verify a UTR and amount in the receiving UPI account before approving a team. Download Excel or CSV backups regularly. Screenshot files are in Supabase **Storage → payment-screenshots**; the bucket is private.

## Troubleshooting

- **Form not showing / slot count unavailable, cause 1:** set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, save, and restart `npm run dev` (on Windows use `npm.cmd run dev`). The form remains visible if the slot count cannot be read.
- **Form not showing / slot count unavailable, cause 2:** run `supabase/schema.sql` again in Supabase SQL Editor. Confirm that `teams` and `app_settings` exist afterward.
- **Invalid API key:** copy the URL and service role key from the same Supabase project. Do not use the public anon key for `SUPABASE_SERVICE_ROLE_KEY`.
- **Bucket not found or upload returns 403:** re-run the schema in the correct Supabase project and check Storage for the private `payment-screenshots` bucket. Check that the service role key belongs to that project. Retry an expired upload link.
- **Optional sections:** add only confirmed tracks or timeline details to the corresponding arrays in `src/lib/content.ts`; keep the arrays empty to hide them.
- **Vercel build failure:** read the deployment build log, check required environment variables, and run `npm run build` locally.

## Security

Never commit `.env.local` or share the service role key. Rotate `ADMIN_PASSWORD` after the event. Back up exports regularly. Admin sessions expire after 12 hours. In-memory rate limits apply per server instance.
