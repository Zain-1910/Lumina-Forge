# Lumina Forge Project Report

This report describes the files in this project after the team-size change. “Implemented and verified” means a check was run here. “Implemented but NOT tested” means code is present, but it was not checked against a live Supabase project or in a browser. “Not implemented” means the project has no code for that feature.

## 1. What the project does

Lumina Forge is a Next.js website for registering teams for an inter-college hackathon. A team must have 2 to 4 named members. The website collects team details, contact information, a UPI transaction reference, and a payment screenshot. Supabase stores the registration and screenshot. An organizer can review payments in an admin area.

### Verification summary

| Feature | Status | What was checked |
| --- | --- | --- |
| Production build and lint | **Implemented and verified** | `npm run build` and `npm run lint` completed successfully. |
| One-member server rejection | **Implemented and verified** | A POST to `/api/register` returned HTTP 400 and the `members` field error before database access. |
| Browser team-size validation | **Implemented but NOT tested** | The browser and server use the shared Zod schema; no browser interaction test was run. |
| Supabase registration, slots, and admin actions | **Implemented but NOT tested** | Local Supabase and admin environment values are empty, so there was no live database test. |
| Screenshot storage, exports, print, and WhatsApp redirect | **Implemented but NOT tested** | These paths were reviewed in code but not exercised with live services or devices. |
| Automatic payment verification, refunds, cleanup schedule, and automated tests | **Not implemented** | No code for these features is present. |

### Pages

- `/` — **Implemented but NOT tested end to end.** Shows the event hero, live slot count, event information, rules, FAQ, registration form, and footer.
- `/success?team=LUM-0001` — **Implemented but NOT tested end to end.** Shows the Team ID and a receipt summary from this browser’s session. If the browser has a registration receipt in session storage, the page starts a five-second WhatsApp redirect countdown.
- `/full` — **Implemented but NOT tested end to end.** Shows the full-registration notice, organizer contact links, a WhatsApp community link when configured, and a link home.
- `/admin/login` — **Implemented but NOT tested with credentials.** Password form for organizers.
- `/admin` — **Implemented but NOT tested with a live database.** Shows slot settings, registration statistics, search and status filters, and the team review table.
- `/admin/print?status=all` — **Implemented but NOT tested with a live database or printer.** Shows printable team cards. The `status` query can be `all`, `pending`, `approved`, or `rejected`.

### API routes

“Public” means the route does not require the admin cookie. “Admin” routes are protected by `middleware.ts`, except admin login.

| Method and URL | Caller | Purpose and status |
| --- | --- | --- |
| `POST /api/register` | Public | **Implemented and verified for rejecting one member.** Validates a registration, checks capacity and registration status, inserts through the database function, then creates a signed screenshot upload URL. |
| `POST /api/register/confirm` | Public | **Implemented but NOT tested against Supabase.** Confirms that an uploaded screenshot exists and marks it uploaded. With `action: "retry"`, returns a new upload URL for the team’s saved screenshot path. |
| `GET /api/check?field=team_name&value=...` | Public | **Implemented but NOT tested against Supabase.** Checks the normalized team name and returns `available`, `taken`, or `error`. |
| `GET /api/check?field=utr&value=...` | Public | **Implemented but NOT tested against Supabase.** Checks whether a UTR already exists and returns the same status shape. |
| `GET /api/slots` | Public | **Implemented but NOT tested against Supabase.** Returns the current count, capacity, open count, full state, and registration-open state. Responses are marked `no-store`. |
| `GET /api/health` | Public | **Implemented but NOT tested against Supabase.** Runs a small query against `teams`; returns `{ ok: true }` or HTTP 503 with `{ ok: false }`. |
| `POST /api/admin/login` | Public login route | **Implemented but NOT tested with credentials.** Checks the password and sets the admin cookie. Rate limit: 5 attempts per 15 minutes per in-memory server instance. |
| `POST /api/admin/logout` | Admin | **Implemented but NOT tested.** Clears the cookie and redirects to `/admin/login`. |
| `GET /api/admin/teams?status=...` | Admin | **Implemented but NOT tested against Supabase.** Returns teams, optionally filtered by payment status. |
| `PATCH /api/admin/teams/[id]` | Admin | **Implemented but NOT tested against Supabase.** Changes payment status and note through `update_team_status`; requires a note when rejecting. |
| `DELETE /api/admin/teams/[id]` | Admin | **Implemented but NOT tested against Supabase Storage.** Removes the screenshot object if there is one, then deletes the team row. |
| `GET /api/admin/settings` | Admin | **Implemented but NOT tested against Supabase.** Reads capacity and registration settings plus the slot snapshot. |
| `PATCH /api/admin/settings` | Admin | **Implemented but NOT tested against Supabase.** Changes capacity and/or registration-open state through `update_app_settings`. |
| `GET /api/admin/screenshot?id=<team-row-uuid>` | Admin | **Implemented but NOT tested against Storage.** Creates a 60-second signed URL for the team’s screenshot. |
| `GET /api/admin/export?format=xlsx|csv&status=all|pending|approved|rejected` | Admin | **Implemented but NOT tested by opening files in spreadsheet software.** Downloads a filtered CSV or Excel workbook. The default format is Excel and the default status is all. |

## 2. Tech stack and file map

**Implemented and verified:** `package.json` defines Next.js 14, React 18, TypeScript, Tailwind CSS, Supabase JavaScript client, Zod, React Hook Form, and ExcelJS. `npm run build` and `npm run lint` both pass. The project has no automated test script.

```text
.
├── README.md                    beginner setup and operations notes
├── PROJECT_REPORT.md            this project report
├── .env.example                 documented environment variables
├── .gitignore                   excludes dependencies, build output, and local env files
├── package.json                 packages and run/build/lint scripts
├── package-lock.json            locked package versions
├── middleware.ts                protects admin pages and admin APIs
├── next.config.js                Next.js configuration
├── tailwind.config.ts            Tailwind scan and theme configuration
├── postcss.config.js             Tailwind and CSS processing
├── tsconfig.json                 TypeScript configuration
├── public/                       static files sent to browsers
│   ├── UPI_QR.jpeg               payment QR image
│   ├── favicon.svg, favicon.ico  browser icons
│   └── og-image.svg              link preview artwork
├── UPI_QR.jpeg                   root-level image copy; app code does not use this path
├── supabase/schema.sql           database, storage, and database functions
└── src/
    ├── app/
    │   ├── page.tsx              public home page and footer
    │   ├── layout.tsx            fonts, page title, description, and Open Graph metadata
    │   ├── globals.css           public, form, admin-shared, and print styles
    │   ├── full/page.tsx         full-registration page
    │   ├── full/full.css         full-registration styles
    │   ├── success/page.tsx      receipt and WhatsApp redirect
    │   ├── success/receipt.css   receipt and print styles
    │   ├── admin/page.tsx        admin dashboard
    │   ├── admin/admin.css       admin and print-view styles
    │   ├── admin/login/page.tsx  admin password form
    │   ├── admin/print/page.tsx  printable team cards
    │   └── api/                  route handlers listed in section 1
    ├── components/
    │   ├── Hero.tsx              hero, terminal status, countdown, and slot meter
    │   ├── Countdown.tsx         time remaining until a configured deadline
    │   ├── LiveSlotsMeter.tsx    slot count and segmented capacity meter
    │   ├── useLiveSlots.ts       30-second and tab-visible slot refresh
    │   ├── SparksCanvas.tsx      decorative hero canvas
    │   ├── InfoSections.tsx      about, optional sections, and rules
    │   ├── Faq.tsx               FAQ accordion
    │   ├── ContactLinks.tsx      email, phone, and support WhatsApp links
    │   ├── RegistrationGate.tsx  selects form, closed notice, or full notice
    │   ├── RegistrationForm.tsx four-step form, validation display, and upload flow
    │   ├── MemberFields.tsx     member rows and add/remove controls
    │   ├── PaymentBox.tsx       QR, payment information, and UPI link
    │   └── admin/                dashboard-specific components
    │       ├── TeamTable.tsx    search, status actions, and delete action
    │       ├── SettingsPanel.tsx capacity and open/close controls
    │       ├── ScreenshotModal.tsx signed screenshot viewer
    │       └── PrintButton.tsx  opens the browser print dialog
    └── lib/
        ├── content.ts           editable event text and contacts
        ├── config.ts            reads environment settings
        ├── schema.ts            shared validation and normalization
        ├── supabase.ts          server-only database client
        ├── slots.ts             server-side slot reads and settings reads
        ├── types.ts             database row and slot shapes
        ├── rateLimit.ts         in-memory request counters
        ├── adminAuth.ts         Node-side admin cookie signing helper
        ├── csv.ts                CSV export builder
        └── xlsx.ts               Excel export builder
```

Editable public text is in `src/lib/content.ts`. Site settings are in `src/lib/config.ts` and environment variables. Public styles are in `src/app/globals.css`; the full page and receipt have their own CSS files, and the admin has `src/app/admin/admin.css`. Database structure and functions are in `supabase/schema.sql`. Server-side database access is created in `src/lib/supabase.ts`; slot logic is in `src/lib/slots.ts`; field rules are in `src/lib/schema.ts`; export code is in `src/lib/csv.ts` and `src/lib/xlsx.ts`.

## 3. Registration flow, step by step

**Implemented and verified:** The `/api/register` endpoint returned HTTP 400 with `fields.members: ["A team needs at least 2 members"]` when sent a valid-shaped request with only one member. The browser uses the same Zod schema. Its screen behavior and a full successful registration were not tested in a browser.

1. The visitor opens `/`. The server reads slot information and passes it to the hero and registration area. The form stays available when the count cannot be read, provided registration is not known to be closed or full.
2. Step 1, **College & team**: college is trimmed and must be 2–120 characters. Team name is trimmed, repeated whitespace is collapsed, and it must be 2–40 characters containing only letters, numbers, spaces, hyphens, or underscores. A live duplicate check is debounced by 500 ms. The final database unique constraint is the real duplicate guard.
3. Step 2, **Members**: two rows are shown at first. Row 1 is Team Leader and row 2 is required. Rows 3 and 4 can be added and removed. Each name is trimmed and must be 2–60 characters. The array can contain 2–4 names. A team with fewer than two non-empty names receives `A team needs at least 2 members`. Names may not repeat when compared after trimming and lowercasing. Errors appear after a name is touched/changed or Continue is pressed.
4. Step 3, **Contact**: primary email must be a valid address ending in `@gmail.com`, case-insensitive. Secondary email is optional, must be a valid email if filled, and must differ from the primary. Primary and optional secondary phone numbers must normalize to ten digits matching `[6-9]\d{9}`; the helper removes a leading `91` or `+91`, spaces, and hyphens. The two phones must differ after normalization.
5. Step 4, **Payment**: UTR must be exactly 12 digits after whitespace removal. In the browser, the UTR input strips non-digits, limits input to 12 characters, uses a numeric keypad hint, and disables autocomplete. The API checks its format again. The screenshot must be JPG/JPEG, PNG, or WEBP with a matching MIME type and a declared size no greater than 5 MiB. The browser checks the selected file; the API checks the submitted name, MIME type, and size metadata. Supabase Storage also has a 5 MiB limit and an allowed MIME list. The server does not receive the file bytes.
6. The browser POSTs the form data to `/api/register`. Zod validates it again on the server. The API creates the team and returns a signed upload URL. The browser uploads the screenshot directly to the private Supabase bucket, then calls `/api/register/confirm`.
7. The confirmation endpoint checks that the named object exists, updates `screenshot_uploaded`, and saves its file name. Only after that succeeds does the browser navigate to `/success?team=...`.

The database independently checks team size in `register_team()` and has the `teams_member_count_check` constraint for new or changed rows. Team names and UTRs also have database uniqueness rules. Browser validation is helpful feedback; the server schema, SQL function, and constraints provide server-side enforcement.

## 4. Where each piece of data is saved

### Registration row

**Implemented but NOT tested against the configured database:** Team details are saved in Supabase table `public.teams`. The following describes the actual columns in `supabase/schema.sql`:

| Column | Meaning |
| --- | --- |
| `id` | Internal UUID primary key. |
| `team_id` | Human-readable unique ID such as `LUM-0001`. |
| `college_name` | College entered by the team. |
| `team_name` | Submitted team name after server normalization. |
| `team_name_key` | Generated lowercase name with surrounding and repeated whitespace normalized; unique. |
| `member1_name` | Team Leader. |
| `member2_name` | Required second member. |
| `member3_name`, `member4_name` | Optional third and fourth members. |
| `member_count` | Number of submitted members. New values must be 2–4. |
| `gmail_primary`, `gmail_secondary` | Required leader Gmail and optional distinct secondary email. |
| `phone_primary`, `phone_secondary` | Required and optional phone numbers. |
| `utr` | Unique 12-digit payment reference. |
| `payment_amount` | Amount recorded for the registration; the route uses `NEXT_PUBLIC_REG_FEE`, while the SQL column default is 399. |
| `screenshot_path`, `screenshot_file_name` | Storage object path and confirmed filename. |
| `screenshot_uploaded` | Whether confirmation found the object. |
| `payment_status` | `pending`, `approved`, or `rejected`. New rows default to `pending`. |
| `admin_note` | Organizer note. |
| `created_at` | Database creation timestamp. |

Illustrative row shape only: `team_id=LUM-0001`, `team_name=<submitted name>`, `member1_name=<leader>`, `member2_name=<second member>`, `member_count=2`, `payment_status=pending`. This is not a real registration.

In Supabase, open **Table Editor → public → teams** to view rows. Slot configuration is in **Table Editor → public → app_settings**, columns `id`, `max_teams`, and `registration_open`.

### Screenshot, receipt, and Team ID

- **Screenshot — Implemented but NOT tested against Storage:** The browser uploads directly to the private bucket `payment-screenshots`. The object path is `<team_id>_<safe_team_name>_<utr>.<extension>`, for example `LUM-0001_Alpha_Squad_123456789012.jpg`. Team-name characters outside letters, numbers, `_`, and `-` become `_`; the normalized name is limited to 40 characters. A `.jpeg` extension is stored as `.jpg`. Supabase dashboard location: **Storage → payment-screenshots**. The bucket is private. The admin opens a screenshot through a signed URL that the API sets to expire after 60 seconds.
- **Receipt — Implemented but NOT tested in a browser:** The browser stores a summary in `sessionStorage` under `lumina-receipt`. The success page reads that value. This is temporary browser data, not a database receipt file.
- **Team ID — Implemented in SQL but NOT tested against the database:** `public.team_seq` provides a number. The `teams.team_id` default prefixes `LUM-` and pads the sequence to four digits, as in `LUM-0001`.
- **Server disk — Not implemented:** The app does not save uploaded screenshots to the web server’s disk. The browser sends the image to Supabase Storage. Excel is generated for download in the API response.

## 5. Duplicate protection

**Implemented but NOT tested with concurrent live database requests.** In `public.teams`, the generated column `team_name_key` is unique and `utr` is unique. PostgreSQL’s default constraint names for these column-level unique constraints are `teams_team_name_key_key` and `teams_utr_key`.

Team-name normalization in `src/lib/schema.ts` trims and collapses whitespace, then lowercases for the key. The database generated expression also lowercases and collapses whitespace. The live `/api/check` route queries the actual key or UTR. It returns `taken` only when it finds a matching row. If Supabase settings are missing or the query fails, it returns `error`; the form shows a neutral note and allows submission.

At final submission, the route calls `register_team()`. If PostgreSQL returns unique-violation code `23505`, the route maps it to `Team name already registered` or `UTR already used`. The database constraint is the final authority, not the live check.

Two requests for the last slot are serialized by the transaction advisory lock in `register_team()`. The function counts teams and inserts while holding that lock, so only a request that still has capacity can insert. Two requests using the same team name or UTR are additionally serialized by the unique constraints; at most one matching row can be stored.

## 6. Slots

**Implemented but NOT tested against Supabase:** Current maximum and open/closed state live in row `id=1` of `public.app_settings`, in `max_teams` and `registration_open`. `supabase/schema.sql` inserts the initial row with 20 and `true`. The live database row is the source of truth. `MAX_TEAMS` and `REGISTRATION_OPEN` in the environment are fallback values used if settings cannot be read or a missing row must be seeded; changing them does not replace an already saved database row.

The count is `count(*)` from `public.teams` where `payment_status <> 'rejected'`. Pending and approved teams use slots. Rejected teams do not. An unfinished registration is inserted as pending before its screenshot upload finishes, so it uses a slot. The schema seeds `app_settings` with 20 and open. If the row is later missing, `register_team()` inserts it using the SQL column defaults (20 and open), not the environment fallback values; that is a repair edge case to be aware of.

The server page `/` reads slot information before rendering. `src/components/useLiveSlots.ts` then requests `/api/slots` at first mount, every 30 seconds, and when the tab becomes visible. A failed request keeps the last valid count. The hero and form show the live count and a 20-segment capacity meter when the database returns the standard 20-slot setting. If full, the registration area shows a full notice and `/full` link. If registration is closed, it shows a closed notice. When the count is unavailable, the form remains visible unless a closed/full state is known.

The SQL function `public.register_team(p jsonb)` is the authoritative capacity guard. This is its current definition:

```sql
create function public.register_team(p jsonb)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_max int;
  v_open boolean;
  v_filled int;
  v_team_id text;
  v_member_count int;
begin
  perform pg_advisory_xact_lock(4815162342);
  v_member_count := (p->>'member_count')::int;
  if v_member_count is null or v_member_count not between 2 and 4 then
    raise exception 'INVALID_TEAM_SIZE' using errcode = 'P0001';
  end if;
  select max_teams, registration_open into v_max, v_open
  from public.app_settings where id = 1 for update;
  if not found then
    insert into public.app_settings (id) values (1)
    on conflict (id) do nothing;
    select max_teams, registration_open into v_max, v_open
    from public.app_settings where id = 1 for update;
  end if;
  if not v_open then raise exception 'REGISTRATION_CLOSED' using errcode = 'P0001'; end if;
  select count(*) into v_filled from public.teams where payment_status <> 'rejected';
  if v_filled >= v_max then raise exception 'REGISTRATION_FULL' using errcode = 'P0001'; end if;

  insert into public.teams (
    college_name, team_name, member1_name, member2_name, member3_name, member4_name,
    member_count, gmail_primary, gmail_secondary, phone_primary, phone_secondary,
    utr, payment_amount, screenshot_path
  ) values (
    p->>'college_name', p->>'team_name', p->>'member1_name',
    nullif(p->>'member2_name',''), nullif(p->>'member3_name',''), nullif(p->>'member4_name',''),
    v_member_count, p->>'gmail_primary', nullif(p->>'gmail_secondary',''),
    p->>'phone_primary', nullif(p->>'phone_secondary',''), p->>'utr',
    coalesce((p->>'payment_amount')::int,399), 'pending'
  ) returning team_id into v_team_id;
  return v_team_id;
end;
$$;
```

The API checks `REGISTRATION_DEADLINE` before the SQL call. The deadline is not a column in `app_settings` and is not checked inside `register_team()`.

## 7. Admin controls

**Implemented but NOT tested with configured admin credentials or a live database.** Visit `/admin/login` and enter `ADMIN_PASSWORD`. A successful login sets an HTTP-only cookie with a 12-hour lifetime. In production it is marked Secure; it uses SameSite Strict. `middleware.ts` checks its signed token on `/admin/*` except `/admin/login`, and `/api/admin/*` except `/api/admin/login`.

- **Approve:** In `/admin`, click **Approve** on a row. A note prompt is optional. The route calls `update_team_status()` with status `approved` and the entered note. The row remains in the slot count.
- **Reject / free a slot:** Click **Reject** or **Free this slot**, enter a required note, and confirm the prompt. The API calls `update_team_status()` with `rejected`. The row stays in the database, its name and UTR remain reserved, and it no longer counts as filled.
- **Restore a rejected team:** Click **Restore**. The UI sends status `pending` and a note prompt. The database checks capacity under the same advisory lock. If there is no open slot, it returns `SLOT_UNAVAILABLE` and the team remains rejected. Increase capacity or delete another team to make room.
- **Delete permanently:** Click **Delete permanently** and confirm the prompt. The API deletes its screenshot object first, then its `teams` row. Deleting the row releases the unique team name and UTR. If screenshot deletion fails, the code stops before deleting the row. **Delete** releases identifiers; **Reject** frees capacity but keeps the row and identifiers.
- **Change total slots:** At the top of `/admin`, enter 1–500 in **Total slots** and click **Save**. This updates `app_settings.max_teams` using `update_app_settings()`. Lowering the maximum below the current filled count makes registration full; it does not change team statuses.
- **Close or open registration:** Click **Close registrations** or **Open registrations**. This updates `app_settings.registration_open`. An expired `REGISTRATION_DEADLINE` still closes registration even if this database switch is open.

**If I do not want a team’s entry, how do I remove it and free its slot?** The easy way is the admin dashboard’s **Delete permanently** button and confirmation. It removes the row and its screenshot, and frees the name and UTR. The manual way is to open **Supabase → Table Editor → public → teams**, select the row, and delete it. A manual row deletion frees the slot and unique values, but the database deletion does not remove the separate Storage object; also delete that object under **Storage → payment-screenshots**. Rejecting is different: it frees the slot but retains the row, name, and UTR.

## 8. Exports and print

**Implemented but NOT tested by opening downloaded files in Excel, Google Sheets, or LibreOffice.** The dashboard’s **Download Excel** and **Download CSV** buttons download all rows; the table’s **Export filtered Excel/CSV** links use the active status. The export endpoint also accepts `status=all|pending|approved|rejected`. Filenames look like `lumina-forge-teams-YYYY-MM-DD.xlsx` or `.csv`; the date is generated from the server’s UTC date.

- Excel has three sheets: **Registrations**, **Summary**, and **Members**. Registrations has `S.No` plus the CSV columns. It freezes the first row and first five columns, filters the header, uses wrapped cells, alternate row fills, status colors, text formatting for phone numbers and UTR, landscape printing, and repeated header row. Summary contains totals, approved-based revenue, and college counts. Members has one row per saved member, with the first listed member marked Team Leader. Empty optional values are rendered as `-` in the workbook.
- CSV has one row per team and columns for Team ID, registration time, college, team, leader, members 2–4, all members, emails, phones, UTR, amount, payment status, note, and screenshot filename. It adds a UTF-8 byte-order mark, quotes and escapes fields, and prefixes formula-like values beginning `=`, `+`, `-`, or `@` with an apostrophe.
- `/admin/print` shows team cards and a status filter. The cards show team ID, team name, college, saved members, emails, phones, UTR, status, and any admin note. Print CSS is present, but paper output was not tested here.
- There is no bulk screenshot download button. Organizers can view an image from a row using **View screenshot**. To download stored files directly, use the Supabase Storage dashboard and the private `payment-screenshots` bucket.

## 9. Payment

**Implemented but NOT tested with a real payment.** The Payment step displays `public/UPI_QR.jpeg` inside a white bordered frame. Replace that file with a replacement QR using the same filename and without resizing or recompressing it. The app copies the uploaded registration screenshot to Supabase separately; this QR image is the payment destination image.

UPI ID is configured by `NEXT_PUBLIC_UPI_ID` (example `9019660126@ybl`); payee is `NEXT_PUBLIC_UPI_PAYEE_NAME` (example `Lumina Forge`); fee is `NEXT_PUBLIC_REG_FEE` (399); the note is `NEXT_PUBLIC_UPI_NOTE`. The mobile-only deep link is assembled as:

```text
upi://pay?pa=<encoded UPI ID>&pn=<encoded payee>&am=<fee>&cu=INR&tn=<encoded note>
```

The mobile button opens that URI. The desktop shows a note to use a phone or scan the QR. Clicking the button does not mark payment as paid. The user submits a UTR and screenshot; an organizer must compare the UTR and amount against the receiving UPI account and then Approve or Reject. **Automatic payment verification is not implemented.**

## 10. WhatsApp and contact

**Implemented but NOT tested on a phone or against the invite page.** The community link is `NEXT_PUBLIC_WHATSAPP_LINK`. The current `.env.example` and inspected `.env.local` contain the configured community link; its value is a public invite link, not a password. It appears in the hero, home-page footer, full page, closed-registration notice, and success page when the URL is recognized as a real `https://chat.whatsapp.com/` invite.

After successful screenshot confirmation, `/success` starts a five-second countdown only if `sessionStorage` contains `lumina-receipt` and the per-team redirect flag is not set. Before automatic navigation it stores `lumina-community-redirected-<team-id>` and calls `window.location.assign()`. **Open now** does the same immediately. **Stay on this page** stores a per-team stay flag for the current tab session, so refreshing that tab does not restart the redirect. A direct visit without a receipt, a previous redirect/stay flag, or an empty/sample invite skips the countdown; a real link’s manual button remains available.

Organizer contact details are in `content.contacts` in `src/lib/content.ts`: Lumina Forge Team, `gj47003@gmail.com`, and `+91 63625 77739`. The links use `mailto:`, `tel:+916362577739`, and `https://wa.me/916362577739`.

## 11. Configuration

**Implemented but NOT tested on a deployed Vercel project.** Set local values in `.env.local` (copy `.env.example` first). Set production values in **Vercel → Project → Settings → Environment Variables**. Restart the local dev server after local changes. Redeploy Vercel after changing environment variables; `NEXT_PUBLIC_` values are embedded during the build.

| Variable | Purpose and example | Public or secret? | Takes effect |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_EVENT_NAME` | Public event name; `Lumina Forge`. | Public. | Rebuild/redeploy. |
| `NEXT_PUBLIC_REG_FEE` | Displayed and recorded fee; `399`. | Public. | Rebuild/redeploy. |
| `NEXT_PUBLIC_UPI_ID` | UPI receiver; `9019660126@ybl`. | Public payment address. | Rebuild/redeploy. |
| `NEXT_PUBLIC_UPI_PAYEE_NAME` | Name shown in payment UI/deep link; `Lumina Forge`. | Public. | Rebuild/redeploy. |
| `NEXT_PUBLIC_UPI_NOTE` | Payment-app note; `Lumina Forge Registration`. | Public. | Rebuild/redeploy. |
| `NEXT_PUBLIC_EVENT_DATE` | Optional event date/time; commented out until confirmed. | Public. | Rebuild/redeploy. |
| `NEXT_PUBLIC_WHATSAPP_LINK` | Community invite URL. | Public. | Rebuild/redeploy. |
| `NEXT_PUBLIC_VENUE` | Optional confirmed venue; commented out in the example. | Public. | Rebuild/redeploy. |
| `REGISTRATION_OPEN` | Fallback default if database settings are unavailable; example `true`. | Server setting, not a credential. | Restart/redeploy; live database row takes priority. |
| `REGISTRATION_DEADLINE` | Optional server-side deadline with timezone; commented out until confirmed. | Server setting, not a credential. | Restart/redeploy. |
| `MAX_TEAMS` | Fallback capacity; example `20`. | Server setting, not a credential. | Restart/redeploy; saved `app_settings.max_teams` takes priority. |
| `SUPABASE_URL` | Supabase project URL. | Server-only configuration; not the service key. | Restart/redeploy. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role credential. | Secret. Use `<hidden>` in notes; never expose in a `NEXT_PUBLIC_` variable or browser bundle. | Restart/redeploy. |
| `ADMIN_PASSWORD` | Password for `/admin/login`. | Secret. Use `<hidden>` in notes. | Restart/redeploy. |
| `ADMIN_COOKIE_SECRET` | HMAC signing key for the admin cookie. | Secret. Use `<hidden>` in notes. | Restart/redeploy. |

Live `max_teams` and `registration_open` are in `public.app_settings`, not controlled by changing environment variables after the settings row exists. The current local `.env.local` has blank Supabase URL, service-role key, admin password, and cookie secret. Their values are not printed here. The public fee and WhatsApp settings are present in the local file.

## 12. Security

**Implemented but NOT security-audited or tested with a live deployment.** `ADMIN_PASSWORD` is compared using a constant-time byte comparison after a length check. The server signs a 12-hour timestamp token using HMAC-SHA256 and `ADMIN_COOKIE_SECRET`. The cookie is HTTP-only, SameSite Strict, and Secure in production. Middleware protects all `/admin/*` and `/api/admin/*` routes except the login page and login API. Middleware verifies the HMAC using Web Crypto.

`src/lib/supabase.ts` imports `server-only` and creates the Supabase client with `SUPABASE_SERVICE_ROLE_KEY`. Client components call the Next.js API; the service key is not intentionally sent to the browser. The SQL enables RLS on `teams` and `app_settings` and creates no public policies. The security-definer RPCs revoke execute rights from public, anon, and authenticated roles, then grant them to `service_role`.

The screenshot bucket is private. The server issues a signed upload URL so the browser can upload directly without sending a large file through the Next.js route. Admin screenshot viewing uses a signed download URL that expires after 60 seconds.

Rate limits are in `src/lib/rateLimit.ts`: registration 6/minute/IP; duplicate checks 30/minute/IP; upload confirmation 12/minute/IP; slot reads 60/minute/IP; admin login 5 per 15 minutes/IP. These counters live in a process-local `Map`, so serverless instances do not share them and restarts clear them. The IP comes from the first `x-forwarded-for` value, which depends on the hosting proxy’s header behavior.

Risks visible in code:

- Team IDs are sequential and guessable. There is no public team lookup route now, but predictable IDs should not be used as secret access tokens.
- The public confirm endpoint accepts a Team ID and can issue a new signed upload URL for a saved path. It has rate limiting but no separate registration secret.
- The SQL function checks the supplied `member_count`; it does not separately require `member2_name` to be non-null. Normal API requests are protected by the shared schema, and the function is only executable by `service_role`, but a future internal caller should keep those values aligned.
- The sign-up row is created before the screenshot uploads. A visitor who abandons the form can consume a slot as a pending registration.
- There is no CAPTCHA or email/phone ownership check. Per-instance rate limits do not prevent a distributed spam attack.
- The middleware compares the base64url HMAC strings with normal string equality, rather than a timing-safe comparison. The server helper `verifyAdminToken()` does use `timingSafeEqual`, but the middleware has its own verifier.
- An empty `ADMIN_COOKIE_SECRET` is unsafe. The current local secret variables are blank, so admin sign-in cannot be tested until they are filled.

## 13. Known limitations and risks

- **Implemented but NOT tested:** Live registration, database functions, admin actions, exports, and signed Storage access could not be exercised because the inspected local Supabase and admin environment values are empty.
- Spam registrations can fill the 20 slots; the app has no CAPTCHA, waitlist, or automatic abandoned-registration cleanup.
- Pending registrations with `screenshot_uploaded=false` still count toward capacity. Admins can reject them to free a slot, but their team name and UTR stay reserved. Delete permanently to release those identifiers.
- If a user abandons payment after the database insert, they may leave a pending row without an uploaded screenshot. No expiration job removes it.
- The app does not verify a UPI transfer automatically and has no refund workflow.
- There is no admin edit form for correcting a team’s member names, email, phone, or UTR. The available dashboard actions change payment status/note or delete the row. Corrections require careful manual database work or deleting and registering again.
- The QR image and the fee setting can disagree if someone replaces the image but forgets to keep `NEXT_PUBLIC_REG_FEE=399`.
- The SQL member-count check is added `NOT VALID` so old one-member test rows do not stop the schema script. Existing invalid rows remain; new and changed rows are checked.
- Supabase projects on free plans may pause after inactivity under the provider’s current rules. This code provides `/api/health`, but no keep-alive schedule is configured inside the repository.
- Responsive CSS exists, but 360px, tablet, laptop, print, and real mobile payment behavior were not visually tested during this report.
- Rate limits are per process, and the project has no automated test suite.
- Sequential Team IDs are easy to predict. Session storage is browser-local and can be cleared or unavailable.

## 14. How to run, test, and deploy

**Implemented setup instructions; not a completed deployment.**

1. Install Node.js LTS and create free GitHub, Supabase, and Vercel accounts as described in `README.md`.
2. Create a Supabase project. Open **SQL Editor → New query**, paste all of `supabase/schema.sql`, and run it. Re-run the current schema file after this change; it is designed to be rerun safely.
3. In Supabase **Project Settings → API**, copy the project URL and service-role key. Put them in `.env.local` as `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. Create strong values for `ADMIN_PASSWORD` and `ADMIN_COOKIE_SECRET`; never commit `.env.local`.
4. Windows PowerShell commands: `npm.cmd install`, `Copy-Item .env.example .env.local`, fill `.env.local`, then `npm.cmd run dev`. Open `http://localhost:3000`. macOS/Linux: `npm install`, `cp .env.example .env.local`, fill it, then `npm run dev`.
5. Replace `public/UPI_QR.jpeg` only with the confirmed payment QR, keeping the exact filename and image pixels. Verify the QR’s embedded amount matches fee 399.
6. This current folder has no Git repository yet. Run `git init`, commit the project, push it to GitHub, import it into Vercel, and set the environment variables in Vercel. Deploy. After changing an environment variable, redeploy so the new value is included. The exact Git commands are in `README.md`.
7. For a free keep-alive, create a job on cron-job.org that requests `https://<your-site>/api/health` every three days. This project does not create or manage that scheduled job.
8. Run a pre-launch check: verify database setup; test a 1-member rejection; test duplicate team name, duplicate member names, and duplicate UTR; test wrong phone, 6 MiB file, PDF, and a valid screenshot; inspect admin approval/rejection/restore/delete; test the final slot with two simultaneous submissions; inspect CSV, Excel, print, QR, mobile layout, and WhatsApp redirect behavior.

Local checks completed for this report: `npm run build` passed, `npm run lint` passed, and a one-member POST to `/api/register` returned the expected 400 field error before attempting a database call. A real two-member registration and a live database test remain **Implemented but NOT tested** because the local server credentials are blank.

## 15. What to do after launch

**Implemented organizer tools; the operational process itself is NOT tested.** Check `/admin` for new pending rows and the unfinished-sign-up badge. Compare each UTR and amount with the receiving UPI account before clicking **Approve**. If the payment is wrong or cannot be matched, use **Reject** with a clear note. Rejected entries stop using a slot but still reserve their team name and UTR.

For a wrong UTR or member detail, the dashboard has no edit action. Contact the team and decide whether to correct the row manually in Supabase Table Editor or delete it and ask them to register again. Check for duplicate transfers in the UPI account yourself; there is no automatic duplicate-payment or refund system. Record the decision in `admin_note` through the available approve/reject note prompt where possible.

Download Excel and CSV backups regularly from `/admin`. Screenshot images are in **Supabase → Storage → payment-screenshots**. Keep a separate backup of those files if they must be retained; an export only includes the screenshot filename, not the image bytes. If a team requests removal, use **Delete permanently** to delete both its row and its screenshot, or manually delete both the row and object in the Supabase dashboard.

## 16. Open questions for the organizer

The code and environment example do not provide confirmed answers for these items:

- What are the actual event date, registration deadline, and venue? The date and deadline lines are commented out; venue is unset in `.env.example`.
- What are the confirmed tracks, timeline, and schedule? Their arrays in `src/lib/content.ts` are empty.
- Are there additional event rules beyond those currently listed in `content.ts`? Confirm the FAQ answers and rules before launch.
- What is the refund or cancellation policy? No policy or refund tool is implemented.
- Who should receive admin access, and has a strong admin password and cookie secret been set in Vercel?
- Is the UPI QR current and confirmed for the configured UPI ID and amount 399?
- Should abandoned pending registrations be removed after a set period? There is no automatic cleanup now.
- Who will handle manual UTR checks, member corrections, duplicate payments, and data deletion requests?
- Should screenshots and exports be kept for a defined period, and where should backups be stored?

## SELF-REVIEW

1. **Set real production secrets and connect Supabase before launch.** The current local Supabase and admin secrets are blank, so live operations cannot work yet.
2. **Add an automated test suite for validation, database RPC rules, and admin authorization.** The project currently has no test command, and only the one-member API rejection was exercised here.
3. **Add a secure abandoned-registration cleanup plan.** Pending sign-ups without screenshots consume slots and can hold unique names and UTRs indefinitely.
4. **Add stronger abuse controls such as a CAPTCHA or a shared rate-limit store.** The current per-process counters can be bypassed across serverless instances.
5. **Protect screenshot retry with an unguessable registration token.** The current retry API uses the sequential Team ID to locate the upload path.
6. **Use a timing-safe signature comparison in middleware.** The middleware currently compares HMAC strings with ordinary equality.
7. **Add an admin edit workflow with an audit trail.** Fixing a typo currently requires direct database editing or deleting and re-registering.
8. **Test all important screens and print output at the target viewport sizes.** Responsive styles exist, but real browser, device, and print checks were not run here.
9. **Validate the exact UPI QR and payment amount on multiple UPI apps.** The app cannot detect a QR mismatch or verify that a payment reached the account.
10. **Document retention, refund, and cancellation decisions.** These organizer policies are not present in the code and need confirmed answers before public launch.
