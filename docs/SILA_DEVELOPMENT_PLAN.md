# SILA | صِلَة — Development Plan (Web, Android, iOS)

> Condensed copy of the owner's build plan (Ayman M. Assem, 30 Nov 2026) for Sila Lite.
> Target: closed beta **8 March 2027**, public launch **25 April 2027**. Single codebase → website (PWA), Android app, iOS app.
> Where the implementation lives for each section is noted in brackets. Progress: `docs/STATUS.md`.

## 0. Product rules (never break these)
1. **Not a chat app.** No inbox, threads, comments, feed, likes, followers. Sila connects people and hands them off to a phone call, WhatsApp or email outside the app.
2. **Three pillars only:** **My People** (family tree + circles, confirmed by the other person with one tap) · **How are we related?** (path with Arabic/English kinship labels) · **Ask a favor** (short, expiring request with one-tap answers).
3. **Privacy first.** Phone and email are never visible because of a relationship; only through a mutual, time-limited `contact_reveal`.
4. **Unconfirmed is invisible.** Pending relationships never appear in paths, search or favor audiences.
5. **Arabic first** (RTL default); English (LTR) fully supported; every string translated.
6. **Adults only (18+)**; children only as private placeholders in a parent's tree, no photo.
7. **Max reach is 2nd degree** for discovery and favors; family paths up to 6 steps for labels.
8. **Feature check:** ships only if it helps someone know their people or reach the right person.

## 1. Architecture
One Next.js static app (`output: 'export'`) → web (PWA) + Capacitor wrappers for Android/iOS. Data goes straight to Supabase (Auth with phone OTP/Google/Apple, Postgres with RLS on every table, SECURITY DEFINER RPCs, Edge Functions for push and invite SMS, pg_cron, private Storage). No API routes, server actions, middleware or `next/image` optimisation; ids in query params; locale in the path (`/ar/…`, `/en/…`), root redirects to saved/device language. [`next.config.ts`, `app/`]

## 2–4. Stack, layout, environments
TypeScript strict · Next.js App Router · Tailwind (logical properties) · lucide · next-intl · supabase-js · react-hook-form + zod · custom SVG tree · `qrcode` · PWA service worker · Capacitor (app, share, preferences, push, splash, status bar) · Vitest, Playwright, pgTAP · ESLint/Prettier · Sentry · GitHub Actions · pnpm. Environments: local (`supabase start`), staging, production. Public env vars in `.env.example`; secrets only in Supabase (`SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `FCM_SERVICE_ACCOUNT_JSON`, SMS provider).

## 5. Database
Types, tables (accounts, people, private_contacts, relationships, circles, circle_members, invites, favors, favor_circles, favor_recipients, favor_answers, contact_reveals, reminders, family_moments, blocks, reports, push_tokens, notifications), indexes, helpers (`me_person`, `is_blocked`, `confirmed_edges`, `degree_between`, `can_see_person`), RLS per table, RPCs (`complete_onboarding`, `add_relative`, `link_existing`, `respond_relationship`, `create_invite`, `claim_invite`, `relation_path`, `scan_relate`, `create_favor`, `answer_favor`, `choose_helper`, `reveal_contact`, `get_revealed_contact`, `forward_favor`, `log_contact`, `post_moment`, `export_my_data`, `delete_my_account`), cron (`expire_favors`, `expire_reveals`, `expire_invites`, `due_reminders` 09:00 Africa/Cairo). [`supabase/migrations`, `supabase/tests`]

## 6. Kinship engine
Steps → letters (F M S D B Z H W) → code → normalise → table lookup (~80 codes, paternal/maternal kept separate in Arabic) → generated fallback phrase → social paths ("a friend of your cousin Ahmed") → always shown with a **Calculated** tag and expandable path. Unit-test every entry, symmetry, 7-step fallback, both languages. [`lib/kinship`, `docs/KINSHIP_TABLE.md`]

## 7–9. Screens, platform layer, deep links
Bottom tabs Home · Tree · Ask · Me on mobile, side nav on desktop. Routes: onboarding (welcome, signin, profile, privacy, family), home ("Waiting for you"), tree, circles, person, relate, scan, ask, favors, favor, invite, me, legal. Touch targets ≥ 44px, 16px base, 200% zoom, empty/loading/error/offline states, dark mode, hand-off links (`tel:`, `wa.me`, `mailto:`). Platform layer: share, scanQr, registerPush, openExternal, storage, deepLinks. App Links / Universal Links for `/ar|en/invite*` and `/ar|en/relate*`; auth callback `app.sila.connect://auth-callback`. [`components/screens`, `lib/platform.ts`, `android/`, `ios/`, `public/.well-known`]

## 10. Milestones
M0 setup (Dec 7–13) · M1 database & security (Dec 14–27, ≥ 60 pgTAP assertions) · M2 auth & onboarding (Dec 28–Jan 10) · M3 tree, people, relationships (Jan 11–24) · M4 invites & claiming (Jan 25–31) · M5 kinship & relate + QR (Feb 1–10) · M6 favors (Feb 11–21) · M7 reminders, moments, push (Feb 22–Mar 1) · M8 PWA, privacy center, legal, polish (Mar 2–7) → **closed beta 8 March** · M9 Android (Mar 8–21) · M10 iOS via Codemagic (Mar 15–Apr 4) · M11 launch (Apr 5–25) → **public launch 25 April 2027**.

## 11–13. Testing, release checklists, runbook
pgTAP for every policy (positive + negative) and RPC; Vitest for kinship, sensitive-data detector, schemas, platform; Playwright (ar + en, mobile viewport) for onboarding, add relative, invite + claim, confirm/correct/decline, relate via QR, favor lifecycle, reminder, export, delete; axe with zero serious/critical violations; manual native smoke checklist. Before beta: tests green, RLS negative tests, RTL/LTR verified, Lighthouse ≥ 90/95, backups + restore test, seed never on prod, Sentry without PII, rate limits (20 invites/day, 3 open favors, OTP limits).

## 14. Conventions
Small commits; every string in both message files; RLS + pgTAP with every new table; no privileged logic in the client; never log PII; prefer deleting scope; no chat, comments, feeds, likes, followers, public profiles or AI features.

## 15. Owner inputs
Domain (M0) · GitHub/Vercel/Supabase access (M0) · SMS provider (M2) · Google OAuth + Apple Developer (M2) · Firebase (M7) · native-speaker kinship review (M5) · 5 beta families (M8) · Google Play account (M9) · Codemagic + App Store Connect key (M10) · lawyer review (M11).
