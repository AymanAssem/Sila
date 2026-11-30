/**
 * Pure business logic over a `World`. Each action mirrors a Postgres RPC in
 * supabase/migrations/*_rpc.sql and enforces the same rules, so the demo build
 * behaves like the real backend. Actions mutate the world passed in (the store
 * hands them a draft copy) and throw `SilaError` with an i18n error code.
 */
import {
  labelForPath,
  type Gender,
  type KinshipLabel,
  type PathStep,
  type StepKind,
} from "../kinship";
import type {
  Account,
  Circle,
  CircleKind,
  ContactChannel,
  Favor,
  FavorAnswerKind,
  FavorCategory,
  Language,
  MomentKind,
  NotificationKind,
  Person,
  Privacy,
  RelType,
  Relationship,
  World,
} from "../model";
import { FAMILY_TYPES } from "../model";

// ---------------------------------------------------------------- utilities

export class SilaError extends Error {
  constructor(public code: string) {
    super(code);
    this.name = "SilaError";
  }
}

let clock = () => Date.now();
/** Tests only. */
export function setClock(fn: () => number) {
  clock = fn;
}
export const nowMs = () => clock();
export const nowIso = () => new Date(clock()).toISOString();
const isoIn = (ms: number) => new Date(clock() + ms).toISOString();
const HOUR = 3600_000;
const DAY = 24 * HOUR;

let counter = 0;
export function uid(prefix = "id"): string {
  counter++;
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}_${rnd}${counter.toString(36)}`;
}

const B32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export function randomCode(len = 10): string {
  let s = "";
  for (let i = 0; i < len; i++) s += B32[Math.floor(Math.random() * B32.length)];
  return s;
}

export function getAccount(w: World, id: string | null | undefined): Account | undefined {
  return id ? w.accounts.find((a) => a.id === id) : undefined;
}
export function getPerson(w: World, id: string | null | undefined): Person | undefined {
  return id ? w.people.find((p) => p.id === id) : undefined;
}
export function personOfAccount(w: World, accountId: string | null | undefined): Person | undefined {
  const a = getAccount(w, accountId);
  return a?.personId ? getPerson(w, a.personId) : undefined;
}
function requireAccount(w: World, id: string | null): Account {
  const a = getAccount(w, id);
  if (!a) throw new SilaError("not_signed_in");
  return a;
}
function requirePerson(w: World, accountId: string): Person {
  const p = personOfAccount(w, accountId);
  if (!p) throw new SilaError("onboarding_required");
  return p;
}

/** The account that speaks for a person: its own account, or the placeholder's creator. */
export function ownerOf(p: Person): string {
  return p.accountId ?? p.createdBy;
}

export function isBlocked(w: World, a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  return w.blocks.some((x) => (x.blocker === a && x.blocked === b) || (x.blocker === b && x.blocked === a));
}

function notify(w: World, accountId: string, kind: NotificationKind, refId: string | null) {
  if (!getAccount(w, accountId)) return;
  w.notifications.unshift({ id: uid("n"), accountId, kind, refId, createdAt: nowIso(), readAt: null });
}

// ---------------------------------------------------------------- graph

export type Edge = { to: string; step: StepKind; rel: Relationship };

/** Directed traversal steps for one relationship, seen from `from`. */
export function stepFrom(rel: Relationship, from: string): Edge | null {
  if (rel.personA !== from && rel.personB !== from) return null;
  const to = rel.personA === from ? rel.personB : rel.personA;
  if (rel.type === "parent") {
    // personA is parent of personB
    return { to, step: rel.personA === from ? "child" : "parent", rel };
  }
  return { to, step: rel.type as StepKind, rel };
}

function neighbors(w: World, personId: string, opts: { includePending?: boolean } = {}): Edge[] {
  const out: Edge[] = [];
  for (const r of w.relationships) {
    if (r.status === "declined") continue;
    if (r.status === "pending" && !opts.includePending) continue;
    const e = stepFrom(r, personId);
    if (e) out.push(e);
  }
  return out;
}

export function degreeBetween(w: World, a: string, b: string, max: number): number | null {
  if (a === b) return 0;
  let frontier = [a];
  const seen = new Set([a]);
  for (let d = 1; d <= max; d++) {
    const next: string[] = [];
    for (const p of frontier) {
      for (const e of neighbors(w, p)) {
        if (seen.has(e.to)) continue;
        if (e.to === b) return d;
        seen.add(e.to);
        next.push(e.to);
      }
    }
    frontier = next;
  }
  return null;
}

const PRIVACY_REACH: Record<Privacy, number> = { only_me: 0, confirmed: 1, friends_of_friends: 2 };

/** Mirrors SQL `can_see_person`. */
export function canSeePerson(w: World, viewer: string, personId: string): boolean {
  const p = getPerson(w, personId);
  const me = getAccount(w, viewer);
  if (!p || !me) return false;
  if (p.accountId === viewer) return true;
  if (p.accountId && isBlocked(w, viewer, p.accountId)) return false;
  if (p.createdBy === viewer) return true;
  if (!p.accountId) return false; // someone else's private placeholder
  const myPerson = me.personId;
  if (!myPerson) return false;
  // Whoever wrote my person row into their tree (my inviter) stays visible to me.
  if (getPerson(w, myPerson)?.createdBy === p.accountId) return true;
  // A pending or confirmed link between this person and me, or someone I speak for
  // (my own row or a placeholder I created): you can see who is asking / who you confirmed.
  if (
    w.relationships.some((r) => {
      if (r.status === "declined" || (r.personA !== personId && r.personB !== personId)) return false;
      const other = getPerson(w, r.personA === personId ? r.personB : r.personA);
      return !!other && ownerOf(other) === viewer;
    })
  )
    return true;
  // People who answered my favors, and requesters of favors shared with me.
  if (
    w.favors.some(
      (f) =>
        (f.requester === viewer && w.favorAnswers.some((a) => a.favorId === f.id && a.responder === p.accountId && a.answer !== "not_me")) ||
        (f.requester === p.accountId && w.favorRecipients.some((r) => r.favorId === f.id && r.accountId === viewer)),
    )
  )
    return true;
  const target = getAccount(w, p.accountId)!;
  const reach = Math.min(PRIVACY_REACH[me.privacy], PRIVACY_REACH[target.privacy]);
  if (reach === 0) return false;
  const d = degreeBetween(w, myPerson, personId, reach);
  return d !== null && d <= reach;
}

export type PathNode = { personId: string; name: string | null; gender: Gender; step: StepKind };

/**
 * Mirrors SQL `relation_path`: shortest confirmed path, family-only first
 * (≤ 6 steps), then allowing up to 2 non-family steps. Hidden names → null.
 */
export function relationPath(w: World, viewer: string, target: string): PathNode[] | null {
  const me = personOfAccount(w, viewer);
  if (!me) return null;
  if (me.id === target) return [];
  const usable = (e: Edge) => {
    const p = getPerson(w, e.to);
    return !!p && !(p.accountId && isBlocked(w, viewer, p.accountId));
  };
  const search = (familyOnly: boolean): PathNode[] | null => {
    type State = { id: string; fam: number; soc: number; path: PathNode[] };
    const queue: State[] = [{ id: me.id, fam: 0, soc: 0, path: [] }];
    const seen = new Set<string>([`${me.id}|0`]);
    while (queue.length) {
      const cur = queue.shift()!;
      for (const e of neighbors(w, cur.id)) {
        if (!usable(e)) continue;
        const isFam = FAMILY_TYPES.has(e.rel.type);
        if (familyOnly && !isFam) continue;
        const fam = cur.fam + (isFam ? 1 : 0);
        const soc = cur.soc + (isFam ? 0 : 1);
        if (fam > 6 || soc > 2) continue;
        const key = `${e.to}|${soc}`;
        if (seen.has(key) || e.to === me.id) continue;
        seen.add(key);
        const p = getPerson(w, e.to)!;
        const node: PathNode = {
          personId: p.id,
          name: canSeePerson(w, viewer, p.id) ? p.displayName : null,
          gender: p.gender,
          step: e.step,
        };
        const path = [...cur.path, node];
        if (e.to === target) return path;
        queue.push({ id: e.to, fam, soc, path });
      }
    }
    return null;
  };
  return search(true) ?? search(false);
}

export function toPathSteps(nodes: PathNode[]): PathStep[] {
  return nodes.map((n) => ({ step: n.step, gender: n.gender, name: n.name }));
}

export function labelFor(w: World, viewer: string, personId: string): { label: KinshipLabel; path: PathNode[] } | null {
  const path = relationPath(w, viewer, personId);
  if (!path) return null;
  // Names inside the label are only used for social hops ("a friend of your cousin Ahmed").
  return { label: labelForPath(toPathSteps(path)), path };
}

// ---------------------------------------------------------------- tree & people

export type NodeStatus = "self" | "confirmed" | "pending" | "local" | "invited";
export type Branch = "own" | "paternal" | "maternal";
export type TreeNode = { person: Person; gen: number; branch: Branch; status: NodeStatus };
export type TreeEdge = { rel: Relationship; from: string; to: string; kind: RelType; pending: boolean };

function visibleToViewer(w: World, viewer: string, r: Relationship): boolean {
  if (r.status === "declined") return false;
  if (r.hiddenBy?.includes(viewer)) return false;
  const a = getPerson(w, r.personA);
  const b = getPerson(w, r.personB);
  if (!a || !b) return false;
  if (r.status === "pending") {
    // Unconfirmed is invisible to everyone except the people involved.
    return [ownerOf(a), ownerOf(b), r.proposedBy].includes(viewer);
  }
  return canSeePerson(w, viewer, a.id) && canSeePerson(w, viewer, b.id);
}

export function personStatus(w: World, viewer: string, p: Person): NodeStatus {
  if (p.accountId === viewer) return "self";
  if (!p.accountId) {
    const inv = w.invites.find((i) => i.personId === p.id && !i.usedAt && i.expiresAt > nowIso());
    return inv ? "invited" : "local";
  }
  const me = personOfAccount(w, viewer);
  const rels = w.relationships.filter(
    (r) => r.status !== "declined" && (r.personA === p.id || r.personB === p.id),
  );
  const direct = rels.filter((r) => me && (r.personA === me.id || r.personB === me.id));
  if (direct.some((r) => r.status === "confirmed")) return "confirmed";
  if (direct.some((r) => r.status === "pending")) return "pending";
  return rels.some((r) => r.status === "confirmed") ? "confirmed" : "pending";
}

export function familyTree(w: World, viewer: string): { nodes: TreeNode[]; edges: TreeEdge[] } {
  const me = personOfAccount(w, viewer);
  if (!me) return { nodes: [], edges: [] };
  const famRels = w.relationships.filter((r) => FAMILY_TYPES.has(r.type) && visibleToViewer(w, viewer, r));
  const nodes = new Map<string, TreeNode>();
  nodes.set(me.id, { person: me, gen: 0, branch: "own", status: "self" });
  const queue = [me.id];
  while (queue.length) {
    const id = queue.shift()!;
    const cur = nodes.get(id)!;
    for (const r of famRels) {
      const e = stepFrom(r, id);
      if (!e || nodes.has(e.to)) continue;
      const p = getPerson(w, e.to);
      if (!p || !canSeePerson(w, viewer, p.id)) continue;
      const gen = cur.gen + (e.step === "parent" ? -1 : e.step === "child" ? 1 : 0);
      let branch = cur.branch;
      if (id === me.id && e.step === "parent") branch = p.gender === "male" ? "paternal" : "maternal";
      nodes.set(p.id, { person: p, gen, branch, status: personStatus(w, viewer, p) });
      queue.push(p.id);
    }
  }
  const edges: TreeEdge[] = famRels
    .filter((r) => nodes.has(r.personA) && nodes.has(r.personB))
    .map((r) => ({ rel: r, from: r.personA, to: r.personB, kind: r.type, pending: r.status === "pending" }));
  return { nodes: [...nodes.values()], edges };
}

export type PersonRow = {
  person: Person;
  status: NodeStatus;
  label: KinshipLabel | null;
  circles: Circle[];
  relTypes: RelType[];
};

/** Everyone the viewer can see and has a reason to list: created, linked or in a circle. */
export function myPeople(w: World, viewer: string): PersonRow[] {
  const me = personOfAccount(w, viewer);
  if (!me) return [];
  const ids = new Set<string>();
  for (const p of w.people) if (p.createdBy === viewer && p.id !== me.id) ids.add(p.id);
  for (const r of w.relationships) {
    if (!visibleToViewer(w, viewer, r)) continue;
    if (r.personA === me.id) ids.add(r.personB);
    if (r.personB === me.id) ids.add(r.personA);
  }
  for (const t of familyTree(w, viewer).nodes) if (t.person.id !== me.id) ids.add(t.person.id);
  const myCircles = w.circles.filter((c) => c.owner === viewer);
  for (const m of w.circleMembers) if (myCircles.some((c) => c.id === m.circleId)) ids.add(m.personId);
  const rows: PersonRow[] = [];
  for (const id of ids) {
    const p = getPerson(w, id);
    if (!p || !canSeePerson(w, viewer, id)) continue;
    const relTypes = w.relationships
      .filter((r) => visibleToViewer(w, viewer, r) && [r.personA, r.personB].includes(id) && [r.personA, r.personB].includes(me.id))
      .map((r) => r.type);
    rows.push({
      person: p,
      status: personStatus(w, viewer, p),
      label: labelFor(w, viewer, id)?.label ?? null,
      circles: myCircles.filter((c) => w.circleMembers.some((m) => m.circleId === c.id && m.personId === id)),
      relTypes,
    });
  }
  return rows.sort((a, b) => a.person.displayName.localeCompare(b.person.displayName));
}

// ---------------------------------------------------------------- requests

/** Accounts allowed to respond to a pending relationship (the non-proposing side). */
export function responders(w: World, r: Relationship): string[] {
  const owners = [getPerson(w, r.personA), getPerson(w, r.personB)].filter(Boolean).map((p) => ownerOf(p!));
  return [...new Set(owners)].filter((o) => o !== r.proposedBy);
}

export function incomingRequests(w: World, viewer: string): Relationship[] {
  return w.relationships.filter(
    (r) => r.status === "pending" && responders(w, r).includes(viewer) && !isBlocked(w, viewer, r.proposedBy),
  );
}

export function sentRequests(w: World, viewer: string): Relationship[] {
  return w.relationships.filter((r) => r.status === "pending" && r.proposedBy === viewer);
}

// ---------------------------------------------------------------- session & onboarding

export function signIn(w: World, phone: string): Account {
  let a = w.accounts.find((x) => x.contacts.phone === phone);
  if (!a) {
    a = {
      id: uid("acc"),
      personId: null,
      language: "ar",
      privacy: "confirmed",
      isAdultConfirmed: false,
      qrToken: randomCode(16),
      qrRotatedAt: nowIso(),
      contacts: { phone, whatsapp: phone },
      notify: { push: false, favors: true, reminders: true, moments: true },
      createdAt: nowIso(),
    };
    w.accounts.push(a);
  }
  w.session.accountId = a.id;
  return a;
}

export function signOut(w: World) {
  w.session.accountId = null;
}

export type ProfileInput = {
  displayName: string;
  gender: Gender;
  birthYear?: number | null;
  city?: string | null;
  language: Language;
  privacy: Privacy;
  adult: boolean;
};

export function completeOnboarding(w: World, accountId: string | null, input: ProfileInput): Person {
  const a = requireAccount(w, accountId);
  if (!input.adult) throw new SilaError("adult_required");
  const name = input.displayName.trim();
  if (name.length < 1 || name.length > 80) throw new SilaError("invalid_name");
  a.language = input.language;
  a.privacy = input.privacy;
  a.isAdultConfirmed = true;
  const existing = personOfAccount(w, a.id);
  if (existing) {
    Object.assign(existing, { displayName: name, gender: input.gender, birthYear: input.birthYear ?? null, city: input.city ?? null });
    return existing;
  }
  const p: Person = {
    id: uid("p"),
    accountId: a.id,
    displayName: name,
    gender: input.gender,
    birthYear: input.birthYear ?? null,
    isMinor: false,
    isDeceased: false,
    city: input.city ?? null,
    createdBy: a.id,
    createdAt: nowIso(),
  };
  w.people.push(p);
  a.personId = p.id;
  const defaults: Array<[string, CircleKind]> = [
    ["family", "family"],
    ["friends", "friends"],
    ["work", "work"],
  ];
  for (const [name, kind] of defaults) {
    if (!w.circles.some((c) => c.owner === a.id && c.kind === kind))
      w.circles.push({ id: uid("c"), owner: a.id, name, kind, createdAt: nowIso() });
  }
  return p;
}

export function updateSettings(
  w: World,
  accountId: string | null,
  patch: Partial<Pick<Account, "language" | "privacy" | "contacts" | "notify">>,
) {
  const a = requireAccount(w, accountId);
  if (patch.language) a.language = patch.language;
  if (patch.privacy) a.privacy = patch.privacy;
  if (patch.contacts) a.contacts = { ...a.contacts, ...patch.contacts };
  if (patch.notify) a.notify = { ...a.notify, ...patch.notify };
}

export function updatePerson(
  w: World,
  accountId: string | null,
  personId: string,
  patch: Partial<Pick<Person, "displayName" | "birthYear" | "city" | "isDeceased" | "gender">>,
) {
  const a = requireAccount(w, accountId);
  const p = getPerson(w, personId);
  if (!p) throw new SilaError("not_found");
  const canEdit = p.accountId ? p.accountId === a.id : p.createdBy === a.id;
  if (!canEdit) throw new SilaError("forbidden");
  if (patch.displayName !== undefined) {
    const n = patch.displayName.trim();
    if (n.length < 1 || n.length > 80) throw new SilaError("invalid_name");
    p.displayName = n;
  }
  if (patch.birthYear !== undefined) p.birthYear = patch.birthYear;
  if (patch.city !== undefined) p.city = patch.city;
  if (patch.isDeceased !== undefined) p.isDeceased = patch.isDeceased;
  if (patch.gender !== undefined) p.gender = patch.gender;
}

// ---------------------------------------------------------------- relatives

export type Relation =
  | "father"
  | "mother"
  | "son"
  | "daughter"
  | "brother"
  | "sister"
  | "husband"
  | "wife"
  | "friend"
  | "colleague";

const RELATION: Record<Relation, { type: RelType; gender?: Gender; newIsParent?: boolean; newIsChild?: boolean }> = {
  father: { type: "parent", gender: "male", newIsParent: true },
  mother: { type: "parent", gender: "female", newIsParent: true },
  son: { type: "parent", gender: "male", newIsChild: true },
  daughter: { type: "parent", gender: "female", newIsChild: true },
  brother: { type: "sibling", gender: "male" },
  sister: { type: "sibling", gender: "female" },
  husband: { type: "spouse", gender: "male" },
  wife: { type: "spouse", gender: "female" },
  friend: { type: "friend" },
  colleague: { type: "colleague" },
};

function circleOfKind(w: World, owner: string, kind: CircleKind): Circle | undefined {
  return w.circles.find((c) => c.owner === owner && c.kind === kind);
}

function addToCircle(w: World, circleId: string | undefined, personId: string) {
  if (!circleId) return;
  if (!w.circleMembers.some((m) => m.circleId === circleId && m.personId === personId))
    w.circleMembers.push({ circleId, personId });
}

function insertRel(
  w: World,
  actor: string,
  a: string,
  b: string,
  type: RelType,
): Relationship {
  const pa = getPerson(w, a)!;
  const pb = getPerson(w, b)!;
  const dup = w.relationships.find(
    (r) =>
      r.type === type &&
      ((r.personA === a && r.personB === b) || (type !== "parent" && r.personA === b && r.personB === a)),
  );
  if (dup) {
    if (dup.status === "declined") throw new SilaError("declined_before");
    return dup;
  }
  // Private tree facts: both sides speak through the actor → confirmed at once.
  const mine = ownerOf(pa) === actor && ownerOf(pb) === actor;
  const r: Relationship = {
    id: uid("r"),
    personA: a,
    personB: b,
    type,
    status: mine ? "confirmed" : "pending",
    proposedBy: actor,
    confirmedAt: mine ? nowIso() : null,
    createdAt: nowIso(),
  };
  w.relationships.push(r);
  if (!mine) for (const resp of responders(w, r)) notify(w, resp, "confirm_request", r.id);
  return r;
}

export type AddRelativeInput = {
  anchorPersonId: string;
  relation: Relation;
  displayName: string;
  gender?: Gender;
  birthYear?: number | null;
  isMinor?: boolean;
};

export function addRelative(w: World, accountId: string | null, input: AddRelativeInput): Person {
  const a = requireAccount(w, accountId);
  requirePerson(w, a.id);
  const anchor = getPerson(w, input.anchorPersonId);
  if (!anchor || !canSeePerson(w, a.id, anchor.id)) throw new SilaError("not_found");
  const spec = RELATION[input.relation];
  if (!spec) throw new SilaError("invalid_relation");
  const gender = spec.gender ?? input.gender;
  if (!gender) throw new SilaError("gender_required");
  const name = input.displayName.trim();
  if (name.length < 1 || name.length > 80) throw new SilaError("invalid_name");
  if (input.isMinor && !spec.newIsChild) throw new SilaError("minor_only_child");
  const p: Person = {
    id: uid("p"),
    accountId: null,
    displayName: name,
    gender,
    birthYear: input.birthYear ?? null,
    isMinor: !!input.isMinor,
    isDeceased: false,
    city: null,
    createdBy: a.id,
    createdAt: nowIso(),
  };
  w.people.push(p);
  if (spec.newIsParent) insertRel(w, a.id, p.id, anchor.id, "parent");
  else if (spec.newIsChild) insertRel(w, a.id, anchor.id, p.id, "parent");
  else insertRel(w, a.id, anchor.id, p.id, spec.type);

  // Keep the tree connected: co-parents, shared parents, siblings.
  // Links through real accounts are proposed (pending) and wait for them to confirm.
  const own = (id: string) => canSeePerson(w, a.id, id);
  const confirmedParents = (id: string) =>
    w.relationships.filter((r) => r.type === "parent" && r.personB === id && r.status === "confirmed").map((r) => r.personA);
  if (spec.type === "sibling") {
    for (const parent of confirmedParents(anchor.id)) if (own(parent)) insertRel(w, a.id, parent, p.id, "parent");
  }
  if (spec.newIsChild) {
    const spouses = w.relationships
      .filter((r) => r.type === "spouse" && r.status === "confirmed" && (r.personA === anchor.id || r.personB === anchor.id))
      .map((r) => (r.personA === anchor.id ? r.personB : r.personA));
    if (spouses.length === 1 && own(spouses[0])) insertRel(w, a.id, spouses[0], p.id, "parent");
  }
  if (spec.newIsParent) {
    for (const other of confirmedParents(anchor.id)) {
      const o = getPerson(w, other);
      if (o && other !== p.id && o.gender !== gender && own(other)) insertRel(w, a.id, other, p.id, "spouse");
    }
    const siblings = w.relationships
      .filter((r) => r.type === "sibling" && r.status === "confirmed" && (r.personA === anchor.id || r.personB === anchor.id))
      .map((r) => (r.personA === anchor.id ? r.personB : r.personA));
    for (const s of siblings) if (own(s)) insertRel(w, a.id, p.id, s, "parent");
  }
  const kind: CircleKind = FAMILY_TYPES.has(spec.type) ? "family" : spec.type === "friend" ? "friends" : "work";
  addToCircle(w, circleOfKind(w, a.id, kind)?.id, p.id);
  return p;
}

export function linkExisting(w: World, accountId: string | null, personA: string, personB: string, type: RelType): Relationship {
  const a = requireAccount(w, accountId);
  if (personA === personB) throw new SilaError("invalid_relation");
  for (const id of [personA, personB]) if (!canSeePerson(w, a.id, id)) throw new SilaError("not_found");
  const pa = getPerson(w, personA)!;
  const pb = getPerson(w, personB)!;
  if (ownerOf(pa) !== a.id && ownerOf(pb) !== a.id) throw new SilaError("forbidden");
  if (isBlocked(w, ownerOf(pa), ownerOf(pb))) throw new SilaError("blocked");
  return insertRel(w, a.id, personA, personB, type);
}

export function respondRelationship(
  w: World,
  accountId: string | null,
  relId: string,
  action: "confirm" | "decline" | "correct",
  newType?: RelType,
) {
  const a = requireAccount(w, accountId);
  const r = w.relationships.find((x) => x.id === relId);
  if (!r) throw new SilaError("not_found");
  if (r.status !== "pending") throw new SilaError("not_pending");
  if (!responders(w, r).includes(a.id)) throw new SilaError("forbidden");
  const proposer = r.proposedBy;
  if (action === "confirm") {
    r.status = "confirmed";
    r.confirmedAt = nowIso();
    notify(w, proposer, "relationship_confirmed", r.id);
  } else if (action === "decline") {
    r.status = "declined";
  } else {
    if (!newType) throw new SilaError("invalid_relation");
    r.type = newType;
    r.proposedBy = a.id; // the original proposer now has to agree with the correction
    notify(w, proposer, "confirm_request", r.id);
  }
  for (const n of w.notifications)
    if (n.accountId === a.id && n.refId === r.id && n.kind === "confirm_request") n.readAt = nowIso();
}

export function hideRelationship(w: World, accountId: string | null, relId: string) {
  const a = requireAccount(w, accountId);
  const r = w.relationships.find((x) => x.id === relId);
  if (!r) throw new SilaError("not_found");
  r.hiddenBy = [...new Set([...(r.hiddenBy ?? []), a.id])];
}

export function removeRelationship(w: World, accountId: string | null, relId: string) {
  const a = requireAccount(w, accountId);
  const r = w.relationships.find((x) => x.id === relId);
  if (!r) throw new SilaError("not_found");
  const sides = [getPerson(w, r.personA), getPerson(w, r.personB)].filter(Boolean).map((p) => ownerOf(p!));
  if (!sides.includes(a.id) && r.proposedBy !== a.id) throw new SilaError("forbidden");
  w.relationships = w.relationships.filter((x) => x.id !== relId);
}

/** Removes a placeholder the caller created (and its links). */
export function removePlaceholder(w: World, accountId: string | null, personId: string) {
  const a = requireAccount(w, accountId);
  const p = getPerson(w, personId);
  if (!p || p.accountId || p.createdBy !== a.id) throw new SilaError("forbidden");
  w.people = w.people.filter((x) => x.id !== personId);
  w.relationships = w.relationships.filter((r) => r.personA !== personId && r.personB !== personId);
  w.circleMembers = w.circleMembers.filter((m) => m.personId !== personId);
  w.invites = w.invites.filter((i) => i.personId !== personId);
  w.reminders = w.reminders.filter((x) => x.personId !== personId);
}

// ---------------------------------------------------------------- circles

export function createCircle(w: World, accountId: string | null, name: string): Circle {
  const a = requireAccount(w, accountId);
  const n = name.trim();
  if (n.length < 1 || n.length > 40) throw new SilaError("invalid_name");
  const c: Circle = { id: uid("c"), owner: a.id, name: n, kind: "custom", createdAt: nowIso() };
  w.circles.push(c);
  return c;
}

function ownCircle(w: World, accountId: string | null, circleId: string): Circle {
  const a = requireAccount(w, accountId);
  const c = w.circles.find((x) => x.id === circleId);
  if (!c || c.owner !== a.id) throw new SilaError("forbidden");
  return c;
}

export function renameCircle(w: World, accountId: string | null, circleId: string, name: string) {
  const c = ownCircle(w, accountId, circleId);
  const n = name.trim();
  if (n.length < 1 || n.length > 40) throw new SilaError("invalid_name");
  c.name = n;
}

export function deleteCircle(w: World, accountId: string | null, circleId: string) {
  const c = ownCircle(w, accountId, circleId);
  w.circles = w.circles.filter((x) => x.id !== c.id);
  w.circleMembers = w.circleMembers.filter((m) => m.circleId !== c.id);
}

export function setCircleMember(w: World, accountId: string | null, circleId: string, personId: string, member: boolean) {
  const c = ownCircle(w, accountId, circleId);
  if (!canSeePerson(w, c.owner, personId)) throw new SilaError("not_found");
  w.circleMembers = w.circleMembers.filter((m) => !(m.circleId === c.id && m.personId === personId));
  if (member) w.circleMembers.push({ circleId: c.id, personId });
}

// ---------------------------------------------------------------- invites

export function inviteUrl(code: string, lang: Language, origin: string): string {
  return `${origin}/${lang}/invite/?code=${code}`;
}

export function createInvite(w: World, accountId: string | null, personId: string, phone?: string | null) {
  const a = requireAccount(w, accountId);
  const p = getPerson(w, personId);
  if (!p || p.accountId || p.createdBy !== a.id) throw new SilaError("forbidden");
  if (p.isMinor) throw new SilaError("minor_no_invite");
  const since = nowMs() - DAY;
  const today = w.invites.filter((i) => i.createdBy === a.id && Date.parse(i.expiresAt) - 30 * DAY > since).length;
  if (today >= 20) throw new SilaError("invite_limit");
  const open = w.invites.find((i) => i.personId === p.id && !i.usedAt && i.expiresAt > nowIso());
  if (open) return open;
  const inv = {
    id: uid("inv"),
    code: randomCode(10),
    personId: p.id,
    createdBy: a.id,
    sentToPhone: phone ?? null,
    expiresAt: isoIn(30 * DAY),
    usedAt: null,
    usedBy: null,
  };
  w.invites.push(inv);
  return inv;
}

export function findInvite(w: World, code: string) {
  return w.invites.find((i) => i.code === code.trim().toUpperCase());
}

export function claimInvite(w: World, accountId: string | null, code: string): Person {
  const a = requireAccount(w, accountId);
  const inv = findInvite(w, code);
  if (!inv) throw new SilaError("invite_not_found");
  if (inv.usedAt) throw new SilaError("invite_used");
  if (inv.expiresAt <= nowIso()) throw new SilaError("invite_expired");
  if (inv.createdBy === a.id) throw new SilaError("invite_own");
  const placeholder = getPerson(w, inv.personId);
  if (!placeholder || placeholder.accountId) throw new SilaError("invite_used");
  let mine = personOfAccount(w, a.id);
  if (!mine) {
    placeholder.accountId = a.id;
    a.personId = placeholder.id;
    mine = placeholder;
  } else {
    // Merge: move the placeholder's links onto the claimer's own person. Duplicates keep the earliest.
    for (const r of w.relationships.filter((x) => x.personA === placeholder.id || x.personB === placeholder.id)) {
      const na = r.personA === placeholder.id ? mine.id : r.personA;
      const nb = r.personB === placeholder.id ? mine.id : r.personB;
      const dup = w.relationships.find(
        (x) => x.id !== r.id && x.type === r.type && ((x.personA === na && x.personB === nb) || (r.type !== "parent" && x.personA === nb && x.personB === na)),
      );
      if (na === nb) {
        w.relationships = w.relationships.filter((x) => x.id !== r.id);
        continue;
      }
      if (dup) {
        // Keep the earliest of the two facts.
        const drop = dup.createdAt <= r.createdAt ? r.id : dup.id;
        if (drop === dup.id) {
          r.personA = na;
          r.personB = nb;
        }
        w.relationships = w.relationships.filter((x) => x.id !== drop);
        continue;
      }
      r.personA = na;
      r.personB = nb;
    }
    for (const m of w.circleMembers) if (m.personId === placeholder.id) m.personId = mine.id;
    for (const rem of w.reminders) if (rem.personId === placeholder.id) rem.personId = mine.id;
    w.people = w.people.filter((x) => x.id !== placeholder.id);
  }
  // Facts the inviter wrote about the claimer now need the claimer's confirmation.
  for (const r of w.relationships) {
    if ((r.personA === mine.id || r.personB === mine.id) && r.status === "confirmed" && r.proposedBy === inv.createdBy) {
      r.status = "pending";
      r.confirmedAt = null;
      notify(w, a.id, "confirm_request", r.id);
    }
  }
  inv.usedAt = nowIso();
  inv.usedBy = a.id;
  notify(w, inv.createdBy, "invite_claimed", mine.id);
  return mine;
}

// ---------------------------------------------------------------- QR

export function rotateQrIfStale(w: World, accountId: string | null): string {
  const a = requireAccount(w, accountId);
  if (nowMs() - Date.parse(a.qrRotatedAt) > DAY) {
    a.qrToken = randomCode(16);
    a.qrRotatedAt = nowIso();
  }
  return a.qrToken;
}

export function scanRelate(w: World, accountId: string | null, token: string): string {
  requireAccount(w, accountId);
  const target = w.accounts.find((x) => x.qrToken === token.trim());
  if (!target || !target.personId) throw new SilaError("qr_invalid");
  if (nowMs() - Date.parse(target.qrRotatedAt) > 2 * DAY) throw new SilaError("qr_expired");
  if (isBlocked(w, accountId, target.id)) throw new SilaError("qr_invalid");
  return target.personId;
}

// ---------------------------------------------------------------- favors

export const EXPIRY: Record<"6h" | "24h" | "3d", number> = { "6h": 6 * HOUR, "24h": 24 * HOUR, "3d": 3 * DAY };

/** Fan-out (mirrors SQL in create_favor). Degree 1 = account holders in the chosen
 *  circles; degree 2 = their confirmed direct connections who allow friends-of-friends. */
export function favorAudience(w: World, accountId: string, circleIds: string[], maxDegree: 1 | 2) {
  const out = new Map<string, number>();
  const circles = w.circles.filter((c) => c.owner === accountId && circleIds.includes(c.id));
  const first: Person[] = [];
  for (const c of circles) {
    for (const m of w.circleMembers.filter((x) => x.circleId === c.id)) {
      const p = getPerson(w, m.personId);
      const acc = getAccount(w, p?.accountId);
      if (!p || !acc || acc.id === accountId || isBlocked(w, accountId, acc.id)) continue;
      if (acc.privacy === "only_me") continue;
      if (!out.has(acc.id)) {
        out.set(acc.id, 1);
        first.push(p);
      }
    }
  }
  if (maxDegree === 2) {
    const me = personOfAccount(w, accountId);
    for (const p of first) {
      for (const e of neighbors(w, p.id)) {
        const q = getPerson(w, e.to);
        const acc = getAccount(w, q?.accountId);
        if (!q || !acc || acc.id === accountId || out.has(acc.id) || q.id === me?.id) continue;
        if (isBlocked(w, accountId, acc.id) || acc.privacy !== "friends_of_friends") continue;
        out.set(acc.id, 2);
      }
    }
  }
  return [...out.entries()].map(([id, degree]) => ({ accountId: id, degree }));
}

export type CreateFavorInput = {
  category: FavorCategory;
  body: string;
  city?: string | null;
  maxDegree: 1 | 2;
  circleIds: string[];
  expiresIn: keyof typeof EXPIRY;
  requestId: string;
};

export function createFavor(w: World, accountId: string | null, input: CreateFavorInput): Favor {
  const a = requireAccount(w, accountId);
  requirePerson(w, a.id);
  const existing = w.favors.find((f) => f.requester === a.id && f.requestId === input.requestId);
  if (existing) return existing; // idempotent
  const body = input.body.trim();
  if (body.length < 5 || body.length > 280) throw new SilaError("favor_body");
  if (!EXPIRY[input.expiresIn]) throw new SilaError("favor_expiry");
  if (![1, 2].includes(input.maxDegree)) throw new SilaError("favor_degree");
  if (w.favors.filter((f) => f.requester === a.id && f.status === "open").length >= 3)
    throw new SilaError("favor_limit");
  const recipients = favorAudience(w, a.id, input.circleIds, input.maxDegree);
  if (recipients.length === 0) throw new SilaError("favor_no_audience");
  const f: Favor = {
    id: uid("f"),
    requestId: input.requestId,
    requester: a.id,
    category: input.category,
    body,
    city: input.city?.trim() || null,
    maxDegree: input.maxDegree,
    circleIds: input.circleIds,
    expiresAt: isoIn(EXPIRY[input.expiresIn]),
    status: "open",
    helper: null,
    createdAt: nowIso(),
  };
  w.favors.unshift(f);
  for (const r of recipients) {
    w.favorRecipients.push({ favorId: f.id, accountId: r.accountId, degree: r.degree });
    notify(w, r.accountId, "favor", f.id);
  }
  return f;
}

export function canSeeFavor(w: World, accountId: string, f: Favor): boolean {
  if (f.requester === accountId) return true;
  if (isBlocked(w, accountId, f.requester)) return false;
  return w.favorRecipients.some((r) => r.favorId === f.id && r.accountId === accountId);
}

/** Requester sees every answer except "not me"; others see only their own. */
export function visibleAnswers(w: World, accountId: string, f: Favor) {
  const all = w.favorAnswers.filter((a) => a.favorId === f.id);
  if (f.requester === accountId) return all.filter((a) => a.answer !== "not_me");
  return all.filter((a) => a.responder === accountId);
}

export function answerFavor(w: World, accountId: string | null, favorId: string, answer: FavorAnswerKind) {
  const a = requireAccount(w, accountId);
  const f = w.favors.find((x) => x.id === favorId);
  if (!f || !canSeeFavor(w, a.id, f) || f.requester === a.id) throw new SilaError("not_found");
  if (f.status !== "open") throw new SilaError("favor_closed");
  const prev = w.favorAnswers.find((x) => x.favorId === f.id && x.responder === a.id);
  if (prev) {
    prev.answer = answer;
    prev.createdAt = nowIso();
  } else w.favorAnswers.push({ favorId: f.id, responder: a.id, answer, createdAt: nowIso() });
  if (answer !== "not_me") notify(w, f.requester, "favor_answer", f.id);
  for (const n of w.notifications) if (n.accountId === a.id && n.refId === f.id && n.kind === "favor") n.readAt = nowIso();
}

export function chooseHelper(w: World, accountId: string | null, favorId: string, responder: string) {
  const a = requireAccount(w, accountId);
  const f = w.favors.find((x) => x.id === favorId);
  if (!f || f.requester !== a.id) throw new SilaError("forbidden");
  if (f.status !== "open") throw new SilaError("favor_closed");
  const ans = w.favorAnswers.find((x) => x.favorId === f.id && x.responder === responder);
  if (!ans || ans.answer === "not_me") throw new SilaError("not_found");
  f.helper = responder;
  notify(w, responder, "helper_chosen", f.id);
}

export function revealContact(w: World, accountId: string | null, favorId: string, channel: ContactChannel) {
  const a = requireAccount(w, accountId);
  const f = w.favors.find((x) => x.id === favorId);
  if (!f || f.helper !== a.id) throw new SilaError("forbidden");
  if (f.status !== "open") throw new SilaError("favor_closed");
  const value = channel === "email" ? a.contacts.email : channel === "whatsapp" ? a.contacts.whatsapp ?? a.contacts.phone : a.contacts.phone;
  if (!value) throw new SilaError("no_contact_for_channel");
  const r = { id: uid("rv"), favorId: f.id, fromAccount: a.id, toAccount: f.requester, channel, expiresAt: isoIn(DAY) };
  w.reveals.push(r);
  f.status = "helped";
  notify(w, f.requester, "reveal", r.id);
  return r;
}

export function getRevealedContact(w: World, accountId: string | null, revealId: string): { channel: ContactChannel; value: string } | null {
  const a = requireAccount(w, accountId);
  const r = w.reveals.find((x) => x.id === revealId);
  if (!r || r.toAccount !== a.id || r.expiresAt <= nowIso()) return null;
  const from = getAccount(w, r.fromAccount);
  if (!from) return null;
  const value = r.channel === "email" ? from.contacts.email : r.channel === "whatsapp" ? from.contacts.whatsapp ?? from.contacts.phone : from.contacts.phone;
  return value ? { channel: r.channel, value } : null;
}

export function cancelFavor(w: World, accountId: string | null, favorId: string) {
  const a = requireAccount(w, accountId);
  const f = w.favors.find((x) => x.id === favorId);
  if (!f || f.requester !== a.id) throw new SilaError("forbidden");
  if (f.status === "open") f.status = "cancelled";
}

// ---------------------------------------------------------------- reminders, moments

const isoDate = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function setReminder(w: World, accountId: string | null, personId: string, everyDays: 7 | 14 | 30 | 60 | 90 | null) {
  const a = requireAccount(w, accountId);
  if (!canSeePerson(w, a.id, personId)) throw new SilaError("not_found");
  w.reminders = w.reminders.filter((r) => !(r.owner === a.id && r.personId === personId));
  if (everyDays) {
    w.reminders.push({ id: uid("rem"), owner: a.id, personId, everyDays, lastContacted: null, nextDue: isoDate(nowMs() + everyDays * DAY) });
  }
}

export function logContact(w: World, accountId: string | null, personId: string) {
  const a = requireAccount(w, accountId);
  const r = w.reminders.find((x) => x.owner === a.id && x.personId === personId);
  if (!r) return;
  r.lastContacted = isoDate(nowMs());
  r.nextDue = isoDate(nowMs() + r.everyDays * DAY);
}

export function postMoment(w: World, accountId: string | null, kind: MomentKind, personId: string) {
  const a = requireAccount(w, accountId);
  if (!canSeePerson(w, a.id, personId)) throw new SilaError("not_found");
  const m = { id: uid("m"), kind, personId, createdBy: a.id, createdAt: nowIso() };
  w.moments.unshift(m);
  if (kind === "passing") {
    const p = getPerson(w, personId);
    if (p && (p.createdBy === a.id || p.accountId === a.id)) p.isDeceased = true;
  }
  for (const acc of w.accounts) {
    if (acc.id === a.id || !acc.personId || !acc.notify.moments) continue;
    const d = degreeBetween(w, acc.personId, personId, 2);
    if (d !== null && canSeePerson(w, acc.id, personId)) notify(w, acc.id, "moment", m.id);
  }
  return m;
}

// ---------------------------------------------------------------- safety

export function block(w: World, accountId: string | null, target: string) {
  const a = requireAccount(w, accountId);
  if (target === a.id) throw new SilaError("forbidden");
  if (!w.blocks.some((b) => b.blocker === a.id && b.blocked === target))
    w.blocks.push({ blocker: a.id, blocked: target, createdAt: nowIso() });
}

export function unblock(w: World, accountId: string | null, target: string) {
  const a = requireAccount(w, accountId);
  w.blocks = w.blocks.filter((b) => !(b.blocker === a.id && b.blocked === target));
}

export function report(w: World, accountId: string | null, input: { targetAccount?: string; targetFavor?: string; reason: string }) {
  const a = requireAccount(w, accountId);
  const reason = input.reason.trim();
  if (reason.length < 1 || reason.length > 500) throw new SilaError("report_reason");
  w.reports.push({ id: uid("rep"), reporter: a.id, targetAccount: input.targetAccount ?? null, targetFavor: input.targetFavor ?? null, reason, status: "open", createdAt: nowIso() });
}

// ---------------------------------------------------------------- notifications & jobs

export function markRead(w: World, accountId: string | null, id?: string) {
  const a = requireAccount(w, accountId);
  for (const n of w.notifications) if (n.accountId === a.id && (!id || n.id === id) && !n.readAt) n.readAt = nowIso();
}

/** Simulates the pg_cron jobs (expire_favors, expire_reveals, expire_invites, due_reminders). */
export function runJobs(w: World): boolean {
  const now = nowIso();
  let changed = false;
  for (const f of w.favors)
    if (f.status === "open" && f.expiresAt <= now) {
      f.status = "expired";
      changed = true;
    }
  const before = w.reveals.length;
  w.reveals = w.reveals.filter((r) => r.expiresAt > now);
  if (w.reveals.length !== before) changed = true;
  const today = now.slice(0, 10);
  for (const r of w.reminders) {
    if (r.nextDue <= today) {
      const already = w.notifications.some((n) => n.kind === "reminder" && n.refId === r.id && n.createdAt.slice(0, 10) === today);
      const acc = getAccount(w, r.owner);
      if (!already && acc?.notify.reminders) {
        notify(w, r.owner, "reminder", r.id);
        changed = true;
      }
    }
  }
  return changed;
}

// ---------------------------------------------------------------- data rights

export function exportMyData(w: World, accountId: string | null) {
  const a = requireAccount(w, accountId);
  const me = personOfAccount(w, a.id);
  const myRels = w.relationships.filter((r) => me && (r.personA === me.id || r.personB === me.id));
  const created = w.people.filter((p) => p.createdBy === a.id && p.id !== me?.id);
  const linkedIds = new Set(myRels.flatMap((r) => [r.personA, r.personB]));
  return {
    exportedAt: nowIso(),
    account: { id: a.id, language: a.language, privacy: a.privacy, contacts: a.contacts, notify: a.notify, createdAt: a.createdAt },
    person: me ?? null,
    peopleICreated: created,
    relationships: myRels.map((r) => ({
      ...r,
      // Other people's private fields are never exported.
      other: (() => {
        const id = r.personA === me?.id ? r.personB : r.personA;
        const p = getPerson(w, id);
        return p && canSeePerson(w, a.id, id) ? { id, displayName: p.displayName } : { id, displayName: null };
      })(),
    })),
    circles: w.circles.filter((c) => c.owner === a.id).map((c) => ({ ...c, members: w.circleMembers.filter((m) => m.circleId === c.id).map((m) => m.personId) })),
    favors: w.favors.filter((f) => f.requester === a.id),
    myFavorAnswers: w.favorAnswers.filter((x) => x.responder === a.id),
    reminders: w.reminders.filter((r) => r.owner === a.id),
    blocks: w.blocks.filter((b) => b.blocker === a.id),
    linkedPeopleCount: linkedIds.size,
  };
}

export function deleteMyAccount(w: World, accountId: string | null) {
  const a = requireAccount(w, accountId);
  const me = a.personId;
  const created = new Set(w.people.filter((p) => p.createdBy === a.id && !p.accountId).map((p) => p.id));
  if (me) created.add(me);
  w.people = w.people.filter((p) => !created.has(p.id));
  for (const p of w.people) if (p.createdBy === a.id) p.createdBy = p.accountId ?? p.createdBy; // claimed people keep existing
  w.relationships = w.relationships.filter((r) => !created.has(r.personA) && !created.has(r.personB));
  const myCircles = new Set(w.circles.filter((c) => c.owner === a.id).map((c) => c.id));
  w.circles = w.circles.filter((c) => !myCircles.has(c.id));
  w.circleMembers = w.circleMembers.filter((m) => !myCircles.has(m.circleId) && !created.has(m.personId));
  w.invites = w.invites.filter((i) => i.createdBy !== a.id && !created.has(i.personId));
  const myFavors = new Set(w.favors.filter((f) => f.requester === a.id).map((f) => f.id));
  w.favors = w.favors.filter((f) => !myFavors.has(f.id));
  w.favorRecipients = w.favorRecipients.filter((r) => !myFavors.has(r.favorId) && r.accountId !== a.id);
  w.favorAnswers = w.favorAnswers.filter((x) => !myFavors.has(x.favorId) && x.responder !== a.id);
  w.reveals = w.reveals.filter((r) => r.fromAccount !== a.id && r.toAccount !== a.id);
  w.reminders = w.reminders.filter((r) => r.owner !== a.id && !created.has(r.personId));
  w.moments = w.moments.filter((m) => m.createdBy !== a.id && !created.has(m.personId));
  w.blocks = w.blocks.filter((b) => b.blocker !== a.id && b.blocked !== a.id);
  w.notifications = w.notifications.filter((n) => n.accountId !== a.id);
  w.accounts = w.accounts.filter((x) => x.id !== a.id);
  w.session.accountId = null;
}
