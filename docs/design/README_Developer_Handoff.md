# SILA | صلة

## Visual design and product handoff — 10 screens

**Product statement:** SILA is a private, cross-platform application for discovering, organizing, visualizing, and mutually confirming real-world relationships. Its visual metaphor is **connected or intersecting circles**. SILA is about **connection, not conversation**: it is *not* a messaging tool, news feed, or social-media platform.

**Status:** This is a high-fidelity **design-concept package**, not a running application or production-ready source code. The screenshots use fictional people and illustrative sample metrics. Rebuild as accessible, responsive UI components with real data and proper validation. The logo is an image concept; recreate its final mark as an editable SVG and establish legal ownership before release.

### 1. File index

| File | Surface / page | Main features illustrated |
| --- | --- | --- |
| `01_SILA_Brand_Logo.jpg` | Identity system | Wordmark, Arabic name, two-ring app icon, favicon, palette, typography, splash |
| `02_Desktop_Landing_Auth_Onboarding.jpg` | Public website / account | Marketing homepage, authentication, account profile, onboarding |
| `03_Desktop_Overview_Dashboard.jpg` | Web overview | Metrics, circles snapshot, requests, setup checklist |
| `04_Desktop_My_Circles_Map.jpg` | Web circles editor | Interactive overlap graph, filter, zoom, pan, selected-person drawer |
| `05_Desktop_Connections_Profiles.jpg` | Web directory | People search, status, filter/sort, person details, relationship management |
| `06_Desktop_Invitations_Confirmations.jpg` | Web requests | Incoming/sent, accept/change/decline, two-sided confirmation |
| `07_Desktop_Family_Tree.jpg` | Web family view | Generations, parental branches, kinship, add relative |
| `08_Desktop_Privacy_Connected_Accounts.jpg` | Web privacy | Visibility, per-circle sharing, consent, linked sources, data controls |
| `09_iOS_Four_Screens.jpg` | iPhone / iOS | Welcome, circles, person profile, confirmation flow |
| `10_Android_Four_Screens.jpg` | Android | People, family tree, discover/add, settings |

### 2. Brand tokens

| Token | Value | Suggested use |
| --- | --- | --- |
| Deep blue | `#083956` | Nav/sidebar, key text, dark surfaces |
| Electric blue | `#1458DB` | Primary actions, active controls, focus |
| Teal | `#12B8AD` | Confirmation, graph lines, secondary brand |
| Mint | `#B8F5E5` | Overlapping circle fills, selected surfaces |
| Off-white | `#F5FAFC` | Application canvas |
| Gradient | `linear-gradient(135deg,#1458DB,#12B8AD)` | Brand highlights and primary icon |
| English type | Plus Jakarta Sans | Web and mobile UI |
| Arabic type | Cairo | Arabic UI / wordmark support |

**Logo construction:** two smoothly interlocking closed circular loops, one cobalt-blue and one teal, forming a friendly symbol of reciprocal connection. Maintain high contrast, center optical alignment, and legibility at 24–32 px. Prepare monochrome, color, white-on-navy, app-icon, and vector variants. Respect trademark review.

**Style:** Gen-Z bright but sophisticated; large confident headings, rounded cards (12–20 px radius), 44–48 px minimum mobile touch targets, light shadows, subtle overlap transparencies, spacious grid, restrained animation. Use high contrast and visible focus states. Never communicate request status by color alone.

### 3. Site map and key screens

```text
Public
  /                     Landing page
  /auth                 Sign in / Sign up / Account recovery
  /onboarding           Profile → Optional connection sources → Invitations

Authenticated web (responsive)
  /app/overview         Overview dashboard
  /app/circles          My Circles network + interactions
  /app/connections      Directory + individual person profile
  /app/family-tree      Multi-generation family tree
  /app/invitations      Received / Sent / History
  /app/discover         Opt-in suggestions + manual add
  /app/privacy          Visibility + sharing + data controls
  /app/settings         Accounts, profile, locale, theme, notifications
```

The iOS and Android apps should offer the same core capabilities in native navigation, with system-level permissions and platform-specific interaction patterns. Web desktop is a first-class surface; tablet and mobile web should remain functional.

### 4. Core user stories

1. **Join:** Create an account using a supported identity provider or verified email/phone, review terms and privacy choices, set display name and optional avatar.
2. **Create circles:** Use defaults like Family, Close Friends, Friends, Work, Community; add, rename, recolor, reorder, archive, and customize circles.
3. **Add a person:** Search or manually enter a person, optionally import contacts only after permission, categorize their relationship, and choose one or several circles.
4. **Invite:** Send a relationship proposal to another identifiable SILA account; status initially pending.
5. **Confirm together:** The other person can confirm, propose a correction, decline, or block; no reciprocal link is represented as publicly verified until mutual agreement.
6. **Explore visually:** Pan/zoom an interactive people-and-circles graph, focus a person, filter by type/status, inspect intersections, and see multi-circle membership.
7. **See family structure:** Navigate a family tree by generation and paternal/maternal branches, with appropriate directional parent/child and other kinship relations.
8. **Stay in control:** Set profile and per-circle visibility, revoke permissions, unlink sources, export your data, and remove individual connections or your account.
9. **Switch platform:** Changes to relationships and privacy settings sync between desktop, Android, and iOS for the same signed-in account.

### 5. Relationship types and validation

**Top-level categories:** Family, Friends, Work, Community, Other / Custom.

**Suggested selectable relationship types:**
- Family: parent, child, sibling, spouse/partner, grandparent, grandchild, aunt/uncle, niece/nephew, cousin, in-law, other relative.
- Friends: close friend, friend, acquaintance.
- Work: colleague, collaborator, mentor, teammate, client; avoid exposing an employment link without agreement.
- Community: neighbor, fellow member, other.

Allow user-defined labels and local circle grouping; use reciprocal mappings where meaningful (parent ↔ child, aunt/uncle ↔ niece/nephew, symmetric siblings). Do not infer biological relationships, gender, or personal information from names. Include an explicit ambiguity/mismatch review flow when counterparties disagree on a family tie.

**Request lifecycle (minimum):** `DRAFT → SENT/PENDING → ACCEPTED`, with branches to `COUNTERPROPOSED`, `DECLINED`, `CANCELED`, `BLOCKED`, or `REVOKED`. If the recipient counterproposes, require the initiator to accept the final definition. Persist a timestamped audit trail for both parties.

**Visual states:**
- Confirmed: solid teal graph link, checkmark and text “Confirmed”.
- Pending: dashed blue edge, clock and text “Pending”.
- Local/uninvited: visible **only to the local owner**; do not present as mutually verified.
- Declined/blocked: no reciprocal graph link; respect user controls and avoid harassment loops.

### 6. Visualization and editing behaviors

- People are graph **nodes**, mutual relationships are graph **edges**, circles are independently configurable **sets/regions**. One person can belong to multiple circles, including graphical intersections.
- Provide pan, zoom, fit-to-screen, focus person, search, filter by circle/relationship/status, hover/press detail, and keyboard access.
- Offer deterministic graph layout, label collision avoidance, circle overlap management, and a readable fallback list view for accessibility.
- Preserve manual organization or pinning when a layout is refreshed. Support undo/redo for owner-side layout edits.
- Make family-tree layout distinct from freeform circles: parent-child hierarchy, partners, sibling branches, multi-generation traversal and private/unverified states.
- Use progressive rendering/clustering for dense networks; provide accessible non-canvas list/tree alternatives.

### 7. Data entities (starter model)

| Entity | Essential fields / considerations |
| --- | --- |
| User | UUID, display name, username, avatar, locale, profile visibility, created/updated dates |
| AuthIdentity | User UUID, provider, provider subject ID, verification status; securely stored credentials/tokens |
| ContactReference | Owner UUID, optional matched SILA user, imported-source reference, consent provenance, last sync |
| Circle | Owner UUID, name, color, order, visibility, system/custom flag |
| CircleMembership | Circle UUID, person/contact UUID, membership state |
| Relationship | Requester UUID, recipient UUID, type, inverse type, status, current proposed terms, timestamps |
| RequestEvent | Relationship UUID, actor, operation, time, safe audit metadata |
| PrivacyPolicy | User UUID, profile visibility, per-circle rules, default sharing and discovery preferences |
| KinshipLink | Related people, directional relation kind, confirmation/visibility references |
| Notification | User UUID, event type, read state; only relationship and account alerts, no chat |

Relationships are not the same as circle memberships. **Never grant global visibility of a graph edge merely because a user imported a contact.** Resolve privacy at query/API layer, not only in the frontend.

### 8. Authentication, contacts and integrations

**Separate two concepts:**

- **Authentication:** verified email, phone OTP, and permitted federated logins such as Google / Apple.
- **Contact discovery/sync:** device address book and any authorized third-party integrations. Google, Facebook, LinkedIn and WhatsApp may have differing API scopes, restrictions, approval processes and availability. The visual examples are *product intentions*, not claims that APIs offer universal sign-in, contact export, or friend-list access.

Implement providers only after verifying their current official policies and technical feasibility. For each integration, expose what data is requested, the purpose, permission state, last sync, stop-sync/unlink, and deletion behavior. Default contact discovery/sync to **off** until explicit opt-in. Minimize or hash identifiers when feasible; do not display another person's nonconsensual private details. Avoid sending unsolicited bulk invitations.

### 9. Privacy, security and trust

- Privacy-first defaults: private graph, minimal visible profile, no public people search by default unless opted in.
- The receiver controls acceptance and sharing; a bilateral confirmation does not imply blanket permission to disclose a relationship to third parties.
- Per-circle visibility: only me / confirmed participants / custom audience; apply both to person nodes and links.
- Consent logging, data export, unlinking, retention policies, account deletion, session management, rate limiting, abuse reporting and block controls.
- Secure authenticated APIs, signed requests, authorization checks on every graph/tree query, encrypted transport and encryption at rest as appropriate.
- Clear minors/family-sensitive-data review before launch; never auto-disclose children, family ties, phone numbers or health/other sensitive fields.
- Activity alerts may report invitations/changes, but SILA should not add direct messaging, reaction counts, likes, stories or a content feed.

### 10. Responsive behavior and accessibility

| Surface | Layout expectation |
| --- | --- |
| Desktop web | 240 px collapsible sidebar; spacious graph workspace; optional inspector on right; grid dashboard |
| Tablet | Compact sidebar or rail; inspector opens as modal/overlay; touch-friendly graph tools |
| iOS | Safe-area-aware native bottom tabs and sheets; platform permission UI, dynamic type |
| Android | Material 3 navigation bar, accessible input controls, native permissions and back navigation |
| RTL Arabic | Mirror navigation and reading order properly, retain logical hierarchy and map interactions |

Design for keyboard-only operation, screen readers, 200% zoom, reduced motion, contrast checks, offline/retry states, loading/empty/error states, and large-name overflow. Decorative graph animations must not block core tasks.

### 11. Interaction acceptance checklist

- [ ] Sign-up and onboarding reach the dashboard and preserve privacy choices.
- [ ] Circle create/edit/delete/membership updates work on every device and synchronize.
- [ ] A person may occupy multiple overlapping circles.
- [ ] Invites cannot become “confirmed” on only one side.
- [ ] Counterproposal, rejection, revocation and block states are correctly reflected on all screens.
- [ ] Contacts are not accessed without permission; revoked consent stops future sync.
- [ ] Search/list/tree and graph return only data the viewer is authorized to access.
- [ ] Family-tree directionality, relatives and multiple generations are accurate.
- [ ] Profile visibility and per-circle sharing are enforced server-side.
- [ ] Arabic RTL and English LTR layouts work on web, iOS and Android.
- [ ] Data export and account deletion have explicit confirmation and complete back-end handling.
- [ ] All actions have empty/loading/success/error states and accessible equivalents.
- [ ] No direct messages, public feed, posts or likes appear in the product scope.

### 12. Visual image limitations

Generated screenshots are concept references: some elements use generic illustrative data, portraits and counts, and graph geometry is not guaranteed to be genealogically or mathematically exact. User-facing labels, state transitions, route mappings and permissions in this document are the **implementation reference**. The design team should produce final editable Figma components, SVG logo source, responsive variants, states, and redlines before engineering acceptance.

---

**Suggested delivery sequence:** Authentication + privacy → core people and reciprocal connection states → circles map and directory → family tree → discovery integrations → native mobile refinements, testing and release.
