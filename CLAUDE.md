# Sila | صِلَة — rules for Claude Code

@AGENTS.md

Build plan: `docs/SILA_DEVELOPMENT_PLAN.md` (owner's plan, milestones M0–M11) · status: `docs/STATUS.md` · decisions: `docs/DECISIONS.md` · visual design: `docs/design/`.

## Product rules (never break these)
1. **Not a chat app.** No inbox, threads, comments, feed, likes, followers. Sila connects people and **hands them off** to a call, WhatsApp or email outside the app.
2. **Three pillars only:** My People (tree + circles, confirmed with one tap) · How are we related? (path + Arabic/English kinship label) · Ask a favor (short, expiring, one-tap answers).
3. **Privacy first.** Phone/email are never visible because of a relationship — only through a mutual, 24-hour `contact_reveal`.
4. **Unconfirmed is invisible.** Pending relationships never appear in paths, search or favor audiences.
5. **Arabic first** (RTL default), English fully supported. Every string in both `messages/ar.json` and `messages/en.json`.
6. **Adults only (18+).** Children only as private placeholders in a parent's tree, no photo.
7. **Max reach is 2nd degree** for discovery and favors; family paths up to 6 steps for labels.
8. A feature ships only if it helps someone *know their people* or *reach the right person*.

## Conventions
- Static export (`output: 'export'`): no API routes, server actions, middleware or `next/image` optimisation; ids go in query params (`/person/?id=`).
- Privileged logic lives in Postgres (SECURITY DEFINER RPCs that check `auth.uid()` and set `search_path`), never in the client.
- `lib/demo/logic.ts` mirrors the RPCs for the browser demo — change both together, with tests on both sides (`pnpm test`, `pnpm test:db`).
- Every new table: RLS enabled in the same migration + pgTAP tests (positive and negative).
- Use logical Tailwind properties (`ms-`, `pe-`, `start-`…); directional icons get `flip-rtl`.
- Never log names, phone numbers or favor text. Small focused commits (`feat(tree): …`).
- Before committing: `pnpm i18n:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`.
