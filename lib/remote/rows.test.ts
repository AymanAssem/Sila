import { describe, expect, it } from "vitest";
import type { World } from "../model";
import { buildDemoWorld } from "../demo/seed";
import { familyTree, myPeople } from "../demo/logic";
import { emptyRows, toRelationship, toReminder, worldFromRows, type Rows } from "./rows";

/** The inverse mapping, used only to check that worldFromRows loses nothing. */
function rowsFromWorld(w: World): Rows {
  return {
    accounts: w.accounts.map((a) => ({
      id: a.id,
      person_id: a.personId,
      language: a.language,
      privacy: a.privacy,
      is_adult_confirmed: a.isAdultConfirmed,
      qr_token: a.qrToken,
      qr_rotated_at: a.qrRotatedAt,
      notify: a.notify,
      created_at: a.createdAt,
    })),
    private_contacts: w.accounts.map((a) => ({ account_id: a.id, phone: a.contacts.phone ?? null, whatsapp: a.contacts.whatsapp ?? null, email: a.contacts.email ?? null })),
    people: w.people.map((p) => ({
      id: p.id,
      account_id: p.accountId,
      display_name: p.displayName,
      gender: p.gender,
      birth_year: p.birthYear ?? null,
      is_minor: p.isMinor,
      is_deceased: p.isDeceased,
      city: p.city ?? null,
      created_by: p.createdBy,
      created_at: p.createdAt,
    })),
    relationships: w.relationships.map((r) => ({
      id: r.id,
      person_a: r.personA,
      person_b: r.personB,
      type: r.type,
      status: r.status,
      custom_label: r.customLabel ?? null,
      proposed_by: r.proposedBy,
      hidden_by: r.hiddenBy ?? [],
      confirmed_at: r.confirmedAt ?? null,
      created_at: r.createdAt,
    })),
    circles: w.circles.map((c) => ({ id: c.id, owner: c.owner, name: c.name, kind: c.kind, created_at: c.createdAt })),
    circle_members: w.circleMembers.map((m) => ({ circle_id: m.circleId, person_id: m.personId })),
    invites: w.invites.map((i) => ({
      id: i.id,
      code: i.code,
      person_id: i.personId,
      created_by: i.createdBy,
      sent_to_phone: i.sentToPhone ?? null,
      expires_at: i.expiresAt,
      used_at: i.usedAt ?? null,
      used_by: i.usedBy ?? null,
    })),
    favors: w.favors.map((f) => ({
      id: f.id,
      request_id: f.requestId ?? null,
      requester: f.requester,
      category: f.category,
      body: f.body,
      city: f.city ?? null,
      max_degree: f.maxDegree,
      expires_at: f.expiresAt,
      status: f.status,
      helper: f.helper ?? null,
      created_at: f.createdAt,
    })),
    favor_circles: w.favors.flatMap((f) => f.circleIds.map((c) => ({ favor_id: f.id, circle_id: c }))),
    favor_recipients: w.favorRecipients.map((r) => ({ favor_id: r.favorId, account_id: r.accountId, degree: r.degree })),
    favor_answers: w.favorAnswers.map((a) => ({ favor_id: a.favorId, responder: a.responder, answer: a.answer, created_at: a.createdAt })),
    contact_reveals: w.reveals.map((r) => ({ id: r.id, favor_id: r.favorId, from_account: r.fromAccount, to_account: r.toAccount, channel: r.channel, expires_at: r.expiresAt })),
    reminders: w.reminders.map((r) => ({ id: r.id, owner: r.owner, person_id: r.personId, every_days: r.everyDays, last_contacted: r.lastContacted ?? null, next_due: r.nextDue })),
    family_moments: w.moments.map((m) => ({ id: m.id, kind: m.kind, person_id: m.personId, created_by: m.createdBy, created_at: m.createdAt })),
    blocks: w.blocks.map((b) => ({ blocker: b.blocker, blocked: b.blocked, created_at: b.createdAt })),
    reports: w.reports.map((r) => ({
      id: r.id,
      reporter: r.reporter,
      target_account: r.targetAccount ?? null,
      target_favor: r.targetFavor ?? null,
      reason: r.reason,
      status: r.status,
      created_at: r.createdAt,
    })),
    notifications: w.notifications.map((n) => ({ id: n.id, account_id: n.accountId, kind: n.kind, ref_id: n.refId, read_at: n.readAt ?? null, created_at: n.createdAt })),
  };
}

/** Treats a missing optional field, an explicit null and an empty hiddenBy list as the same thing. */
function normalize(w: unknown): unknown {
  return JSON.parse(JSON.stringify(w, (k, v) => (v === null || (k === "hiddenBy" && Array.isArray(v) && v.length === 0) ? undefined : v)));
}

describe("worldFromRows", () => {
  const seed = buildDemoWorld();
  const me = "acc_ayman";

  it("round-trips the demo world without losing data", () => {
    const back = worldFromRows(rowsFromWorld(seed), seed.session.accountId);
    expect(normalize(back)).toEqual(normalize(seed));
  });

  it("gives the same people list and tree as the demo store", () => {
    const back = worldFromRows(rowsFromWorld(seed), me);
    expect(normalize(myPeople(back, me))).toEqual(normalize(myPeople(seed, me)));
    expect(normalize(familyTree(back, me))).toEqual(normalize(familyTree(seed, me)));
    expect(myPeople(back, me).length).toBeGreaterThan(0);
  });

  it("starts empty when nothing is readable", () => {
    const w = worldFromRows(emptyRows(), null);
    expect(w.people).toEqual([]);
    expect(w.session.accountId).toBeNull();
  });

  it("collects each favor's circles", () => {
    const rows = emptyRows();
    rows.favors.push({
      id: "f1",
      request_id: null,
      requester: "a1",
      category: "travel",
      body: "Need a lift to Alex",
      city: null,
      max_degree: 2,
      expires_at: "2027-01-01T00:00:00Z",
      status: "open",
      helper: null,
      created_at: "2026-12-14T00:00:00Z",
    });
    rows.favor_circles.push({ favor_id: "f1", circle_id: "c1" }, { favor_id: "f1", circle_id: "c2" });
    const [f] = worldFromRows(rows, "a1").favors;
    expect(f.circleIds).toEqual(["c1", "c2"]);
    expect(f.maxDegree).toBe(2);
    expect(f).not.toHaveProperty("requestId");
  });

  it("fills defaults for missing notify settings and hidden_by", () => {
    const rows = emptyRows();
    rows.accounts.push({
      id: "a1",
      person_id: null,
      language: "ar",
      privacy: "confirmed",
      is_adult_confirmed: false,
      qr_token: "t",
      qr_rotated_at: "2026-12-14T00:00:00Z",
      notify: { push: true },
      created_at: "2026-12-14T00:00:00Z",
    });
    const [a] = worldFromRows(rows, "a1").accounts;
    expect(a.notify).toEqual({ push: true, favors: true, reminders: true, moments: true });
    expect(a.contacts).toEqual({});
    const r = toRelationship({
      id: "r1",
      person_a: "p1",
      person_b: "p2",
      type: "sibling",
      status: "pending",
      custom_label: null,
      proposed_by: null,
      hidden_by: null,
      confirmed_at: null,
      created_at: "2026-12-14T00:00:00Z",
    });
    expect(r.hiddenBy).toEqual([]);
    expect(r.proposedBy).toBe("");
  });

  it("drops a reminder with an interval the app does not offer", () => {
    expect(toReminder({ id: "r", owner: "a", person_id: "p", every_days: 5, last_contacted: null, next_due: "2027-01-01" })).toBeNull();
  });
});
