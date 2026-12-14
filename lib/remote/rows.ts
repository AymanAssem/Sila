/**
 * Maps the rows a signed-in user can read from Supabase (row-level security already
 * filtered them) into the same `World` shape the demo store uses, so every view in
 * lib/demo/logic.ts (myPeople, familyTree, labelFor…) works unchanged on real data.
 * Pure functions only: no network, so they are unit-tested in rows.test.ts.
 */
import type {
  Account,
  Block,
  Circle,
  CircleKind,
  CircleMember,
  ContactChannel,
  ContactReveal,
  Favor,
  FavorAnswer,
  FavorAnswerKind,
  FavorCategory,
  FavorRecipient,
  FavorStatus,
  Gender,
  Invite,
  Language,
  Moment,
  MomentKind,
  Notification,
  NotificationKind,
  Person,
  Privacy,
  RelStatus,
  RelType,
  Relationship,
  Reminder,
  Report,
  World,
} from "../model";
import { DEMO_VERSION } from "../demo/seed";

type Ts = string;
type Id = string;

export type AccountRow = {
  id: Id;
  person_id: Id | null;
  language: Language;
  privacy: Privacy;
  is_adult_confirmed: boolean;
  qr_token: string;
  qr_rotated_at: Ts;
  notify: Partial<Account["notify"]> | null;
  created_at: Ts;
};
export type ContactRow = { account_id: Id; phone: string | null; whatsapp: string | null; email: string | null };
export type PersonRow = {
  id: Id;
  account_id: Id | null;
  display_name: string;
  gender: Gender;
  birth_year: number | null;
  is_minor: boolean;
  is_deceased: boolean;
  city: string | null;
  created_by: Id;
  created_at: Ts;
};
export type RelationshipRow = {
  id: Id;
  person_a: Id;
  person_b: Id;
  type: RelType;
  status: RelStatus;
  custom_label: string | null;
  proposed_by: Id | null;
  hidden_by: Id[] | null;
  confirmed_at: Ts | null;
  created_at: Ts;
};
export type CircleRow = { id: Id; owner: Id; name: string; kind: CircleKind; created_at: Ts };
export type CircleMemberRow = { circle_id: Id; person_id: Id };
export type InviteRow = {
  id: Id;
  code: string;
  person_id: Id;
  created_by: Id;
  sent_to_phone: string | null;
  expires_at: Ts;
  used_at: Ts | null;
  used_by: Id | null;
};
export type FavorRow = {
  id: Id;
  request_id: string | null;
  requester: Id;
  category: FavorCategory;
  body: string;
  city: string | null;
  max_degree: number;
  expires_at: Ts;
  status: FavorStatus;
  helper: Id | null;
  created_at: Ts;
};
export type FavorCircleRow = { favor_id: Id; circle_id: Id };
export type FavorRecipientRow = { favor_id: Id; account_id: Id; degree: number };
export type FavorAnswerRow = { favor_id: Id; responder: Id; answer: FavorAnswerKind; created_at: Ts };
export type RevealRow = { id: Id; favor_id: Id | null; from_account: Id; to_account: Id; channel: ContactChannel; expires_at: Ts };
export type ReminderRow = { id: Id; owner: Id; person_id: Id; every_days: number; last_contacted: string | null; next_due: string };
export type MomentRow = { id: Id; kind: MomentKind; person_id: Id; created_by: Id; created_at: Ts };
export type BlockRow = { blocker: Id; blocked: Id; created_at: Ts | null };
export type ReportRow = {
  id: Id;
  reporter: Id | null;
  target_account: Id | null;
  target_favor: Id | null;
  reason: string;
  status: "open" | "closed";
  created_at: Ts | null;
};
export type NotificationRow = { id: Id; account_id: Id; kind: NotificationKind; ref_id: Id | null; read_at: Ts | null; created_at: Ts | null };

/** Everything one signed-in user may read, keyed by table name. */
export type Rows = {
  accounts: AccountRow[];
  private_contacts: ContactRow[];
  people: PersonRow[];
  relationships: RelationshipRow[];
  circles: CircleRow[];
  circle_members: CircleMemberRow[];
  invites: InviteRow[];
  favors: FavorRow[];
  favor_circles: FavorCircleRow[];
  favor_recipients: FavorRecipientRow[];
  favor_answers: FavorAnswerRow[];
  contact_reveals: RevealRow[];
  reminders: ReminderRow[];
  family_moments: MomentRow[];
  blocks: BlockRow[];
  reports: ReportRow[];
  notifications: NotificationRow[];
};

export const TABLES = [
  "accounts",
  "private_contacts",
  "people",
  "relationships",
  "circles",
  "circle_members",
  "invites",
  "favors",
  "favor_circles",
  "favor_recipients",
  "favor_answers",
  "contact_reveals",
  "reminders",
  "family_moments",
  "blocks",
  "reports",
  "notifications",
] as const satisfies ReadonlyArray<keyof Rows>;

export function emptyRows(): Rows {
  return Object.fromEntries(TABLES.map((t) => [t, []])) as unknown as Rows;
}

const DEFAULT_NOTIFY: Account["notify"] = { push: false, favors: true, reminders: true, moments: true };
const EPOCH = new Date(0).toISOString();
const EVERY_DAYS = new Set([7, 14, 30, 60, 90]);

export function toAccount(r: AccountRow, contacts?: ContactRow): Account {
  return {
    id: r.id,
    personId: r.person_id,
    language: r.language,
    privacy: r.privacy,
    isAdultConfirmed: r.is_adult_confirmed,
    qrToken: r.qr_token,
    qrRotatedAt: r.qr_rotated_at,
    contacts: {
      ...(contacts?.phone ? { phone: contacts.phone } : {}),
      ...(contacts?.whatsapp ? { whatsapp: contacts.whatsapp } : {}),
      ...(contacts?.email ? { email: contacts.email } : {}),
    },
    notify: { ...DEFAULT_NOTIFY, ...(r.notify ?? {}) },
    createdAt: r.created_at,
  };
}

export function toPerson(r: PersonRow): Person {
  return {
    id: r.id,
    accountId: r.account_id,
    displayName: r.display_name,
    gender: r.gender,
    birthYear: r.birth_year,
    isMinor: r.is_minor,
    isDeceased: r.is_deceased,
    city: r.city,
    createdBy: r.created_by,
    createdAt: r.created_at,
  };
}

export function toRelationship(r: RelationshipRow): Relationship {
  return {
    id: r.id,
    personA: r.person_a,
    personB: r.person_b,
    type: r.type,
    status: r.status,
    customLabel: r.custom_label,
    // A deleted proposer leaves null; "" never matches an account, so it reads as "someone else".
    proposedBy: r.proposed_by ?? "",
    confirmedAt: r.confirmed_at,
    createdAt: r.created_at,
    hiddenBy: r.hidden_by ?? [],
  };
}

export function toFavor(r: FavorRow, circleIds: string[]): Favor {
  return {
    id: r.id,
    ...(r.request_id ? { requestId: r.request_id } : {}),
    requester: r.requester,
    category: r.category,
    body: r.body,
    city: r.city,
    maxDegree: r.max_degree === 2 ? 2 : 1,
    circleIds,
    expiresAt: r.expires_at,
    status: r.status,
    helper: r.helper,
    createdAt: r.created_at,
  };
}

export function toReminder(r: ReminderRow): Reminder | null {
  if (!EVERY_DAYS.has(r.every_days)) return null;
  return {
    id: r.id,
    owner: r.owner,
    personId: r.person_id,
    everyDays: r.every_days as Reminder["everyDays"],
    lastContacted: r.last_contacted,
    nextDue: r.next_due,
  };
}

/** Builds the signed-in user's World from their readable rows. */
export function worldFromRows(rows: Rows, me: string | null): World {
  const contactsById = new Map(rows.private_contacts.map((c) => [c.account_id, c]));
  const circlesByFavor = new Map<string, string[]>();
  for (const fc of rows.favor_circles) {
    const list = circlesByFavor.get(fc.favor_id) ?? [];
    list.push(fc.circle_id);
    circlesByFavor.set(fc.favor_id, list);
  }

  const accounts = rows.accounts.map((a) => toAccount(a, contactsById.get(a.id)));
  const circles: Circle[] = rows.circles.map((c) => ({ id: c.id, owner: c.owner, name: c.name, kind: c.kind, createdAt: c.created_at }));
  const circleMembers: CircleMember[] = rows.circle_members.map((m) => ({ circleId: m.circle_id, personId: m.person_id }));
  const invites: Invite[] = rows.invites.map((i) => ({
    id: i.id,
    code: i.code,
    personId: i.person_id,
    createdBy: i.created_by,
    sentToPhone: i.sent_to_phone,
    expiresAt: i.expires_at,
    usedAt: i.used_at,
    usedBy: i.used_by,
  }));
  const favorRecipients: FavorRecipient[] = rows.favor_recipients.map((r) => ({ favorId: r.favor_id, accountId: r.account_id, degree: r.degree }));
  const favorAnswers: FavorAnswer[] = rows.favor_answers.map((a) => ({ favorId: a.favor_id, responder: a.responder, answer: a.answer, createdAt: a.created_at }));
  const reveals: ContactReveal[] = rows.contact_reveals.map((r) => ({
    id: r.id,
    favorId: r.favor_id,
    fromAccount: r.from_account,
    toAccount: r.to_account,
    channel: r.channel,
    expiresAt: r.expires_at,
  }));
  const moments: Moment[] = rows.family_moments.map((m) => ({ id: m.id, kind: m.kind, personId: m.person_id, createdBy: m.created_by, createdAt: m.created_at }));
  const blocks: Block[] = rows.blocks.map((b) => ({ blocker: b.blocker, blocked: b.blocked, createdAt: b.created_at ?? EPOCH }));
  const reports: Report[] = rows.reports
    .filter((r): r is ReportRow & { reporter: string } => r.reporter !== null)
    .map((r) => ({
      id: r.id,
      reporter: r.reporter,
      targetAccount: r.target_account,
      targetFavor: r.target_favor,
      reason: r.reason,
      status: r.status,
      createdAt: r.created_at ?? EPOCH,
    }));
  const notifications: Notification[] = rows.notifications.map((n) => ({
    id: n.id,
    accountId: n.account_id,
    kind: n.kind,
    refId: n.ref_id,
    readAt: n.read_at,
    createdAt: n.created_at ?? EPOCH,
  }));

  return {
    version: DEMO_VERSION,
    session: { accountId: me },
    accounts,
    people: rows.people.map(toPerson),
    relationships: rows.relationships.map(toRelationship),
    circles,
    circleMembers,
    invites,
    favors: rows.favors.map((f) => toFavor(f, circlesByFavor.get(f.id) ?? [])),
    favorRecipients,
    favorAnswers,
    reveals,
    reminders: rows.reminders.map(toReminder).filter((r): r is Reminder => r !== null),
    moments,
    blocks,
    reports,
    notifications,
  };
}
