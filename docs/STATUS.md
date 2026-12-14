# Build status against the plan (30 Nov 2026)

| Milestone | Status | Notes |
| --- | --- | --- |
| M0 Project setup | ✅ | Next.js 16 static export, TS strict, Tailwind v4 tokens, next-intl `ar`/`en`, Vitest, Playwright, ESLint/Prettier, CI. Vercel link pending (deployed to GitHub Pages instead). Husky not added (CI enforces the same checks). |
| M1 Database & security | ✅ | Schema, indexes, helpers, RLS on every table, signup trigger, seed (generated from the demo world), **124 pgTAP assertions** incl. negative tests. TS types: run `supabase gen types typescript --local > lib/database.types.ts` once the CLI stack is up. |
| M2 Auth & onboarding | 🟡 | Screens + 18+ gate + E2E done in demo mode (OTP `123456`). Real Supabase phone/Google/Apple auth needs the SMS provider and OAuth clients (owner inputs). `lib/supabase.ts` has the client and typed RPC wrappers. Data layer for real data started 14 Dec (decision 15): loader, `lib/ops.ts` with 29 operations; every screen except sign-in, onboarding and invite claim moved to `useOp`. Still demo-only on the read side: invite preview (needs `invite_preview`), QR scan and "How are we related?" for people outside your view (need `scan_relate` / `relation_path`), and the favor audience preview count. |
| M3 Tree, people, relationships | ✅ (demo) | Tree (generations, paternal/maternal, solid/dashed links, zoom, list view), circles map, people, person page, requests (confirm / correct / decline), hide/remove, block, report. |
| M4 Invites & claiming | ✅ (demo) / ✅ SQL | WhatsApp (bilingual), SMS, copy, share; claim + merge (pgTAP-covered). |
| M5 Kinship & "How are we related?" | ✅ | 85-code table, normalisation, generated fallback phrases, social paths, 130 unit tests; 15 sample pairs tested; rotating QR, scan page. Native-speaker review of `docs/KINSHIP_TABLE.md` pending. |
| M6 Favors | ✅ (demo) / ✅ SQL | Ask (zod, sensitive-data detector, audience preview, emergency 122/123), lifecycle, reveal 24h, expiry jobs. |
| M7 Reminders, moments, push | 🟡 | Reminders, moments, cron jobs, `send-push` Edge Function (Web Push + FCM v1), service-worker push handler. Needs VAPID keys + Firebase project. |
| M8 PWA, privacy center, legal, polish | 🟡 | Manifest, icons, offline shell, install prompt, privacy center, export, delete (re-auth), bilingual legal drafts (lawyer review pending), axe checks in E2E. Lighthouse/Sentry/staging not done. |
| M9 Android | 🟡 | Capacitor 8 Android project, RTL, App Links filter, camera/push permissions, CI debug APK + signed AAB when secrets exist. Needs Firebase `google-services.json`, signing key, Play Console. |
| M10 iOS | 🟡 | Capacitor 8 iOS project, ar/en localisation, camera string, privacy manifest, Codemagic workflow. Needs Apple team, APNs key, App Store Connect API key. |
| M11 Launch | ⏳ | — |

## Owner inputs still needed (plan §15)
Domain · Supabase projects (staging/prod) · SMS provider · Google OAuth client + Apple Developer account · Firebase project · native-speaker kinship review · beta families · Play Console · Codemagic + App Store Connect key · lawyer review.
