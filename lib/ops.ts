/**
 * One list of everything a screen can change. Each operation has two sides with the
 * same arguments and result:
 * - `demo`: runs the browser rules in lib/demo/logic.ts on the demo World;
 * - `remote`: calls Supabase (an RPC from supabase/migrations/*_rpc.sql, or a table
 *   write that row-level security allows) and the remote store then reloads.
 * Screens call operations through `useOp()` in lib/hooks.ts and never touch either side.
 * Results are plain ids or values, never demo objects, so both sides can return them.
 */
import * as L from "./demo/logic";
import { SilaError } from "./demo/logic";
import type { Account, ContactChannel, FavorAnswerKind, MomentKind, Person, World } from "./model";
import { api, rpc, supabase } from "./supabase";

export type Op<A extends unknown[], R> = {
  name: string;
  demo: (w: World, me: string | null, ...args: A) => R;
  remote: (...args: A) => Promise<R>;
};

function op<A extends unknown[], R>(name: string, demo: Op<A, R>["demo"], remote: Op<A, R>["remote"]): Op<A, R> {
  return { name, demo, remote };
}

/** Postgres error codes that mean "row-level security or a check said no". */
const FORBIDDEN = new Set(["42501", "PGRST301"]);
const CHECK_FAILED = "23514";

type PgResult = { error: { code?: string; message: string } | null };

/** Turns a Supabase table-write error into the same codes the demo throws. */
export function check<T extends PgResult>(res: T, invalidCode = "invalid"): T {
  if (!res.error) return res;
  if (res.error.code && FORBIDDEN.has(res.error.code)) throw new SilaError("forbidden");
  if (res.error.code === CHECK_FAILED) throw new SilaError(invalidCode);
  throw new SilaError("unknown");
}

async function myId(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new SilaError("not_signed_in");
  return id;
}

function circleName(name: string): string {
  const n = name.trim();
  if (n.length < 1 || n.length > 40) throw new SilaError("invalid_name");
  return n;
}

// ---------------------------------------------------------------- circles

export const createCircle = op(
  "createCircle",
  (w, me, name: string) => L.createCircle(w, me, name).id,
  async (name) => {
    const owner = await myId();
    const res = check(await supabase().from("circles").insert({ owner, name: circleName(name), kind: "custom" }).select("id").single(), "invalid_name");
    return (res.data as { id: string }).id;
  },
);

export const renameCircle = op(
  "renameCircle",
  (w, me, circleId: string, name: string) => L.renameCircle(w, me, circleId, name),
  async (circleId, name) => {
    check(await supabase().from("circles").update({ name: circleName(name) }).eq("id", circleId), "invalid_name");
  },
);

export const deleteCircle = op(
  "deleteCircle",
  (w, me, circleId: string) => L.deleteCircle(w, me, circleId),
  async (circleId) => {
    check(await supabase().from("circles").delete().eq("id", circleId));
  },
);

export const setCircleMember = op(
  "setCircleMember",
  (w, me, circleId: string, personId: string, member: boolean) => L.setCircleMember(w, me, circleId, personId, member),
  async (circleId, personId, member) => {
    const table = supabase().from("circle_members");
    if (member) check(await table.upsert({ circle_id: circleId, person_id: personId }, { ignoreDuplicates: true }));
    else check(await table.delete().eq("circle_id", circleId).eq("person_id", personId));
  },
);

// ---------------------------------------------------------------- account & profile

type SettingsPatch = Partial<Pick<Account, "language" | "privacy" | "contacts" | "notify">>;

export const updateSettings = op(
  "updateSettings",
  (w, me, patch: SettingsPatch) => L.updateSettings(w, me, patch),
  async (patch) => {
    const id = await myId();
    const row: Record<string, unknown> = {};
    if (patch.language) row.language = patch.language;
    if (patch.privacy) row.privacy = patch.privacy;
    if (patch.notify) row.notify = patch.notify;
    if (Object.keys(row).length) check(await supabase().from("accounts").update(row).eq("id", id));
    if (patch.contacts) {
      const c = patch.contacts;
      check(
        await supabase()
          .from("private_contacts")
          .upsert({ account_id: id, phone: c.phone ?? null, whatsapp: c.whatsapp ?? null, email: c.email ?? null }),
      );
    }
  },
);

type PersonPatch = Partial<Pick<Person, "displayName" | "birthYear" | "city" | "isDeceased" | "gender">>;

export const updatePerson = op(
  "updatePerson",
  (w, me, personId: string, patch: PersonPatch) => L.updatePerson(w, me, personId, patch),
  async (personId, patch) => {
    const row: Record<string, unknown> = {};
    if (patch.displayName !== undefined) row.display_name = patch.displayName.trim();
    if (patch.birthYear !== undefined) row.birth_year = patch.birthYear;
    if (patch.city !== undefined) row.city = patch.city;
    if (patch.isDeceased !== undefined) row.is_deceased = patch.isDeceased;
    if (patch.gender !== undefined) row.gender = patch.gender;
    check(await supabase().from("people").update(row).eq("id", personId), "invalid_name");
  },
);

export const removePlaceholder = op(
  "removePlaceholder",
  (w, me, personId: string) => L.removePlaceholder(w, me, personId),
  async (personId) => {
    check(await supabase().from("people").delete().eq("id", personId).is("account_id", null));
  },
);

const QR_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Returns the current QR token, rotating it first when it is more than a day old. */
export const rotateQr = op(
  "rotateQr",
  (w, me) => L.rotateQrIfStale(w, me),
  async () => {
    const id = await myId();
    const res = check(await supabase().from("accounts").select("qr_token, qr_rotated_at").eq("id", id).single());
    const row = res.data as { qr_token: string; qr_rotated_at: string };
    if (Date.now() - Date.parse(row.qr_rotated_at) <= QR_MAX_AGE_MS) return row.qr_token;
    return rpc<string>("rotate_qr");
  },
);

// ---------------------------------------------------------------- relationships

/** Returns the new person's id. */
export const addRelative = op(
  "addRelative",
  (w, me, input: L.AddRelativeInput) => L.addRelative(w, me, input).id,
  (input) => api.addRelative(input.anchorPersonId, input.relation, input.displayName, input.gender, input.birthYear ?? null, input.isMinor ?? false),
);

export const respondRelationship = op(
  "respondRelationship",
  (w, me, relId: string, action: "confirm" | "decline" | "correct", newType?: Parameters<typeof L.respondRelationship>[4]) => {
    L.respondRelationship(w, me, relId, action, newType);
  },
  (relId, action, newType) => api.respondRelationship(relId, action, newType ?? undefined),
);

export const hideRelationship = op(
  "hideRelationship",
  (w, me, relId: string) => L.hideRelationship(w, me, relId),
  (relId) => rpc<void>("hide_relationship", { p_id: relId }),
);

export const removeRelationship = op(
  "removeRelationship",
  (w, me, relId: string) => L.removeRelationship(w, me, relId),
  async (relId) => {
    check(await supabase().from("relationships").delete().eq("id", relId));
  },
);

// ---------------------------------------------------------------- favors

/** Returns the favor's id. Sending twice with the same requestId creates one favor. */
export const createFavor = op(
  "createFavor",
  (w, me, input: L.CreateFavorInput) => L.createFavor(w, me, input).id,
  (input) => api.createFavor({ ...input, city: input.city ?? undefined }),
);

export const answerFavor = op(
  "answerFavor",
  (w, me, favorId: string, answer: FavorAnswerKind) => L.answerFavor(w, me, favorId, answer),
  (favorId, answer) => api.answerFavor(favorId, answer),
);

export const chooseHelper = op(
  "chooseHelper",
  (w, me, favorId: string, responder: string) => L.chooseHelper(w, me, favorId, responder),
  (favorId, responder) => api.chooseHelper(favorId, responder),
);

export const cancelFavor = op(
  "cancelFavor",
  (w, me, favorId: string) => L.cancelFavor(w, me, favorId),
  async (favorId) => {
    check(await supabase().from("favors").update({ status: "cancelled" }).eq("id", favorId).eq("status", "open"));
  },
);

export const revealContact = op(
  "revealContact",
  (w, me, favorId: string, channel: ContactChannel) => {
    L.revealContact(w, me, favorId, channel);
  },
  async (favorId, channel) => {
    await api.revealContact(favorId, channel);
  },
);

// ---------------------------------------------------------------- reminders & moments

export const setReminder = op(
  "setReminder",
  (w, me, personId: string, everyDays: 7 | 14 | 30 | 60 | 90 | null) => L.setReminder(w, me, personId, everyDays),
  (personId, everyDays) => api.setReminder(personId, everyDays),
);

export const logContact = op(
  "logContact",
  (w, me, personId: string) => L.logContact(w, me, personId),
  (personId) => api.logContact(personId),
);

export const postMoment = op(
  "postMoment",
  (w, me, kind: MomentKind, personId: string) => L.postMoment(w, me, kind, personId).id,
  (kind, personId) => api.postMoment(kind, personId),
);

// ---------------------------------------------------------------- invites

/** Returns the invite code; an open invite for the same person is reused. */
export const createInvite = op(
  "createInvite",
  (w, me, personId: string, phone?: string) => L.createInvite(w, me, personId, phone).code,
  async (personId, phone) => (await api.createInvite(personId, phone)).code,
);

/** Returns the id of the person the invite was for, now linked to the signed-in user. */
export const claimInvite = op(
  "claimInvite",
  (w, me, code: string) => L.claimInvite(w, me, code).id,
  (code) => api.claimInvite(code),
);

// ---------------------------------------------------------------- safety & notifications

export const block = op(
  "block",
  (w, me, target: string) => L.block(w, me, target),
  async (target) => {
    const blocker = await myId();
    if (target === blocker) throw new SilaError("forbidden");
    check(await supabase().from("blocks").upsert({ blocker, blocked: target }, { ignoreDuplicates: true }));
  },
);

export const unblock = op(
  "unblock",
  (w, me, target: string) => L.unblock(w, me, target),
  async (target) => {
    const blocker = await myId();
    check(await supabase().from("blocks").delete().eq("blocker", blocker).eq("blocked", target));
  },
);

export const report = op(
  "report",
  (w, me, input: { targetAccount?: string; targetFavor?: string; reason: string }) => L.report(w, me, input),
  async (input) => {
    const reporter = await myId();
    const reason = input.reason.trim();
    if (reason.length < 1 || reason.length > 500) throw new SilaError("report_reason");
    check(
      await supabase()
        .from("reports")
        .insert({ reporter, target_account: input.targetAccount ?? null, target_favor: input.targetFavor ?? null, reason }),
      "report_reason",
    );
  },
);

export const markRead = op(
  "markRead",
  (w, me, id?: string) => L.markRead(w, me, id),
  async (id) => {
    const accountId = await myId();
    let q = supabase().from("notifications").update({ read_at: new Date().toISOString() }).eq("account_id", accountId).is("read_at", null);
    if (id) q = q.eq("id", id);
    check(await q);
  },
);

// ---------------------------------------------------------------- session & your data

export const signOut = op(
  "signOut",
  (w) => L.signOut(w),
  async () => {
    check(await supabase().auth.signOut());
  },
);

/** Returns everything the user may take with them (plan §5.5), as a plain object. */
export const exportMyData = op(
  "exportMyData",
  (w, me) => L.exportMyData(w, me) as unknown,
  () => api.exportMyData(),
);

/** The database requires a sign-in from the last 15 minutes (decision 13). */
export const deleteMyAccount = op(
  "deleteMyAccount",
  (w, me) => L.deleteMyAccount(w, me),
  async () => {
    await api.deleteMyAccount();
    await supabase().auth.signOut();
  },
);
