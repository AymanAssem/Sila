/**
 * Client-side model. Mirrors the Postgres schema in supabase/migrations (camelCase).
 * The demo backend (lib/demo) stores a `World` in the browser; the Supabase backend
 * maps the same shapes from database rows.
 */
import type { Gender } from "./kinship";

export type { Gender };
export type Privacy = "only_me" | "confirmed" | "friends_of_friends";
export type RelType = "parent" | "spouse" | "sibling" | "friend" | "colleague" | "neighbor" | "other";
export type RelStatus = "pending" | "confirmed" | "declined";
export type CircleKind = "family" | "friends" | "work" | "custom";
export type FavorCategory = "travel" | "local_help" | "work" | "paperwork" | "other";
export type FavorStatus = "open" | "helped" | "expired" | "cancelled";
export type FavorAnswerKind = "can_help" | "know_someone" | "not_me";
export type ContactChannel = "call" | "whatsapp" | "email";
export type Language = "ar" | "en";
export type MomentKind = "birth" | "marriage" | "passing";
export type NotificationKind =
  | "confirm_request"
  | "relationship_confirmed"
  | "favor"
  | "favor_answer"
  | "helper_chosen"
  | "reveal"
  | "reminder"
  | "moment"
  | "invite_claimed";

export type Account = {
  id: string;
  personId: string | null;
  language: Language;
  privacy: Privacy;
  isAdultConfirmed: boolean;
  qrToken: string;
  qrRotatedAt: string;
  contacts: { phone?: string; whatsapp?: string; email?: string };
  notify: { push: boolean; favors: boolean; reminders: boolean; moments: boolean };
  createdAt: string;
};

export type Person = {
  id: string;
  accountId: string | null;
  displayName: string;
  gender: Gender;
  birthYear?: number | null;
  isMinor: boolean;
  isDeceased: boolean;
  city?: string | null;
  createdBy: string; // account id
  createdAt: string;
};

export type Relationship = {
  id: string;
  /** For `parent`: personA is the parent of personB. Symmetric types: any order. */
  personA: string;
  personB: string;
  type: RelType;
  status: RelStatus;
  customLabel?: string | null;
  proposedBy: string; // account id
  confirmedAt?: string | null;
  createdAt: string;
  hiddenBy?: string[]; // accounts that hid this link from their own view
};

export type Circle = { id: string; owner: string; name: string; kind: CircleKind; createdAt: string };
export type CircleMember = { circleId: string; personId: string };

export type Invite = {
  id: string;
  code: string;
  personId: string;
  createdBy: string;
  sentToPhone?: string | null;
  expiresAt: string;
  usedAt?: string | null;
  usedBy?: string | null;
};

export type Favor = {
  id: string;
  requestId?: string;
  requester: string;
  category: FavorCategory;
  body: string;
  city?: string | null;
  maxDegree: 1 | 2;
  circleIds: string[];
  expiresAt: string;
  status: FavorStatus;
  helper?: string | null;
  createdAt: string;
};

export type FavorRecipient = { favorId: string; accountId: string; degree: number };
export type FavorAnswer = { favorId: string; responder: string; answer: FavorAnswerKind; createdAt: string };

export type ContactReveal = {
  id: string;
  favorId: string | null;
  fromAccount: string;
  toAccount: string;
  channel: ContactChannel;
  expiresAt: string;
};

export type Reminder = {
  id: string;
  owner: string;
  personId: string;
  everyDays: 7 | 14 | 30 | 60 | 90;
  lastContacted?: string | null;
  nextDue: string; // yyyy-mm-dd
};

export type Moment = { id: string; kind: MomentKind; personId: string; createdBy: string; createdAt: string };
export type Block = { blocker: string; blocked: string; createdAt: string };
export type Report = {
  id: string;
  reporter: string;
  targetAccount?: string | null;
  targetFavor?: string | null;
  reason: string;
  status: "open" | "closed";
  createdAt: string;
};

export type Notification = {
  id: string;
  accountId: string;
  kind: NotificationKind;
  refId: string | null;
  readAt?: string | null;
  createdAt: string;
};

export type World = {
  version: number;
  session: { accountId: string | null; pendingPhone?: string | null };
  accounts: Account[];
  people: Person[];
  relationships: Relationship[];
  circles: Circle[];
  circleMembers: CircleMember[];
  invites: Invite[];
  favors: Favor[];
  favorRecipients: FavorRecipient[];
  favorAnswers: FavorAnswer[];
  reveals: ContactReveal[];
  reminders: Reminder[];
  moments: Moment[];
  blocks: Block[];
  reports: Report[];
  notifications: Notification[];
};

export const FAMILY_TYPES: ReadonlySet<RelType> = new Set(["parent", "spouse", "sibling"]);
