# SILA | صِلَة

**Connections, not conversations. · صِلات، لا محادثات.**

Sila helps you know your people and reach the right person:

- **My People** — a family tree and circles you build; each person confirms with one tap.
- **How are we related?** — the path between two people with Arabic and English kinship names (ابن خالة، بنت عم…).
- **Ask a favor** — a short, expiring request to your circles; whoever can help shares a contact for 24 hours and you call them outside the app.

No inbox, no feed, no likes. Arabic first (RTL), English fully supported. Web (PWA), Android and iOS from one codebase.

**Live demo:** https://aymanassem.github.io/Sila/ — runs entirely in your browser with a fictional family (sign in with "Explore as Ayman", or any phone number + code `123456`). Switch to other family members in **Me → Demo** to see the other side of requests and favors.

## Quick start

```bash
pnpm install
```

```bash
pnpm dev
```

Open http://localhost:3000/ar/ (or `/en/`). Without Supabase variables the app runs in **demo mode** (data in `localStorage`).

| Command | What it does |
| --- | --- |
| `pnpm build` | Static export to `out/` (set `NEXT_PUBLIC_BASE_PATH=/Sila` for GitHub Pages) |
| `pnpm test` | Vitest: kinship engine (130 tests), business rules, validation |
| `pnpm test:e2e` | Playwright against `out/` (onboarding ar/en, confirm, QR relate, favor lifecycle, invite, export/delete, axe) |
| `pnpm test:db` | Migrations + seed + **124 pgTAP assertions** on a plain PostgreSQL 16 (see `scripts/test-db-local.sh`) |
| `pnpm i18n:check` | Fails if `ar.json` and `en.json` keys differ |
| `pnpm kinship:doc` | Regenerates `docs/KINSHIP_TABLE.md` for native-speaker review |
| `pnpm db:seed` | Regenerates `supabase/seed.sql` from the demo family |
| `pnpm cap:sync` | Build + copy into the Android/iOS projects |

## Repository map

```
app/[locale]/…           routes (static export, ids in query params)
components/screens/…     one client component per screen
lib/kinship/             kinship engine + 85-code table
lib/demo/                in-browser backend (mirrors the SQL RPCs) + demo family
lib/supabase.ts          Supabase client + typed RPC wrappers (production backend)
lib/platform.ts          web/native abstraction (share, QR, push, deep links, storage)
messages/{ar,en}.json    all UI strings
supabase/                migrations (schema, helpers, RLS, RPCs, cron), seed, pgTAP tests, Edge Functions
android/ ios/            Capacitor 8 native projects
docs/                    plan, status, decisions, kinship table, design pack
```

## Deploy

- **GitHub Pages** (current): `.github/workflows/pages.yml` builds with the repo base path on every push to `main` (and the working branch). One-time: *Settings → Pages → Source: GitHub Actions*.
- **Vercel** (later, with the custom domain): output `out/`, headers in `vercel.json`.
- **Database**: `supabase link --project-ref <ref>` → `supabase db push` → `supabase functions deploy send-push send-invite-sms` → set secrets (`VAPID_*`, `FCM_SERVICE_ACCOUNT_JSON`, `TWILIO_*`, `SITE_URL`) → add a Database Webhook on `notifications` INSERT → `send-push`. Never run `seed.sql` on production.
- **Android**: `pnpm cap:sync` → `cd android && ./gradlew bundleRelease` (or the *Mobile* workflow). Add `google-services.json` and the signing key first.
- **iOS**: Codemagic workflow in `codemagic.yaml` → TestFlight.

## Incident & rollback

- Web: re-run the Pages workflow on the last good commit (Actions → Deploy to GitHub Pages → Run workflow).
- Database: migrations are forward-only; restore from Supabase PITR/daily backup, then re-apply.
- Contact: TODO (owner to name an incident contact before launch).

See `docs/STATUS.md` for what's done and what needs owner input, and `docs/DECISIONS.md` for deviations from the plan.
