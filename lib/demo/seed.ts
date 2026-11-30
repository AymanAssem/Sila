/**
 * Demo world: the (fictional) Assem family — 4 generations, ~25 people,
 * 12 accounts. Mirrors supabase/seed.sql. Never loaded against production.
 */
import type { Account, Circle, Gender, Person, Privacy, Relationship, RelType, World } from "../model";

export const DEMO_VERSION = 3;
export const DEMO_OTP = "123456";

type AccSpec = { key: string; name: string; gender: Gender; year: number; city: string; privacy?: Privacy; n: number };

const ACCOUNTS: AccSpec[] = [
  { key: "ayman", name: "Ayman Assem", gender: "male", year: 1990, city: "Cairo", privacy: "friends_of_friends", n: 1 },
  { key: "khaled", name: "Khaled Assem", gender: "male", year: 1962, city: "Cairo", n: 2 },
  { key: "sara", name: "Sara Assem", gender: "female", year: 1993, city: "Giza", n: 3 },
  { key: "ahmed", name: "Ahmed Assem", gender: "male", year: 1987, city: "Cairo", n: 4 },
  { key: "nour", name: "Nour Salem", gender: "female", year: 1992, city: "Cairo", n: 5 },
  { key: "youssef", name: "Youssef Assem", gender: "male", year: 1991, city: "Alexandria", privacy: "friends_of_friends", n: 6 },
  { key: "hany", name: "Hany Fawzy", gender: "male", year: 1990, city: "Alexandria", privacy: "friends_of_friends", n: 7 },
  { key: "lina", name: "Lina Haddad", gender: "female", year: 1994, city: "Cairo", n: 8 },
  { key: "omark", name: "Omar Khaled", gender: "male", year: 1989, city: "Cairo", n: 9 },
  { key: "karim", name: "Karim Kamel", gender: "male", year: 1995, city: "Mansoura", n: 10 },
  { key: "mariam", name: "Mariam Hassan", gender: "female", year: 1996, city: "Cairo", n: 11 },
  { key: "dina", name: "Dina Samir", gender: "female", year: 1991, city: "Cairo", n: 12 },
];

/** Placeholders the demo user (Ayman) wrote into his tree. */
const PLACEHOLDERS: Array<{ key: string; name: string; gender: Gender; year: number; deceased?: boolean; minor?: boolean }> = [
  { key: "hassan", name: "Hassan Assem", gender: "male", year: 1935, deceased: true },
  { key: "amina", name: "Amina Farouk", gender: "female", year: 1940 },
  { key: "mahmoud", name: "Mahmoud Kamel", gender: "male", year: 1938, deceased: true },
  { key: "fatma", name: "Fatma Zaki", gender: "female", year: 1942 },
  { key: "mona", name: "Mona Kamel", gender: "female", year: 1965 },
  { key: "omar", name: "Omar Assem", gender: "male", year: 1960 },
  { key: "rasha", name: "Rasha Nabil", gender: "female", year: 1964 },
  { key: "laila", name: "Laila Assem", gender: "female", year: 1968 },
  { key: "tarek", name: "Tarek Kamel", gender: "male", year: 1963 },
  { key: "hoda", name: "Hoda Kamel", gender: "female", year: 1970 },
  { key: "yassin", name: "Yassin Assem", gender: "male", year: 2019, minor: true },
  { key: "salma", name: "Salma Assem", gender: "female", year: 2021, minor: true },
  { key: "ziad", name: "Ziad Assem", gender: "male", year: 2015, minor: true },
  { key: "jana", name: "Jana Ibrahim", gender: "female", year: 2020, minor: true },
];

/** People created by Ayman and later claimed by their owner through an invite. */
const CLAIMED_BY_AYMAN = new Set(["khaled", "sara", "ahmed", "nour", "youssef", "mariam"]);

export function buildDemoWorld(now = Date.now()): World {
  const iso = (offsetMs = 0) => new Date(now + offsetMs).toISOString();
  const H = 3600_000;
  const D = 24 * H;
  const accId = (k: string) => `acc_${k}`;
  const pId = (k: string) => `p_${k}`;

  const accounts: Account[] = ACCOUNTS.map((a) => ({
    id: accId(a.key),
    personId: pId(a.key),
    language: "ar",
    privacy: a.privacy ?? "confirmed",
    isAdultConfirmed: true,
    qrToken: `QR${a.key.toUpperCase()}${String(a.n).padStart(4, "0")}`,
    qrRotatedAt: iso(-2 * H),
    contacts: {
      phone: `+2010000000${String(a.n).padStart(2, "0")}`,
      whatsapp: `+2010000000${String(a.n).padStart(2, "0")}`,
      email: `${a.key}@example.com`,
    },
    notify: { push: false, favors: true, reminders: true, moments: true },
    createdAt: iso(-200 * D + a.n * D),
  }));

  const people: Person[] = [
    ...ACCOUNTS.map((a) => ({
      id: pId(a.key),
      accountId: accId(a.key),
      displayName: a.name,
      gender: a.gender,
      birthYear: a.year,
      isMinor: false,
      isDeceased: false,
      city: a.city,
      createdBy: CLAIMED_BY_AYMAN.has(a.key) ? accId("ayman") : accId(a.key),
      createdAt: iso(-180 * D),
    })),
    ...PLACEHOLDERS.map((p) => ({
      id: pId(p.key),
      accountId: null,
      displayName: p.name,
      gender: p.gender,
      birthYear: p.year,
      isMinor: !!p.minor,
      isDeceased: !!p.deceased,
      city: null,
      createdBy: accId("ayman"),
      createdAt: iso(-170 * D),
    })),
  ];

  let rn = 0;
  const relationships: Relationship[] = [];
  const rel = (a: string, b: string, type: RelType, opts: { status?: "pending" | "confirmed"; by?: string; ago?: number } = {}) => {
    rn++;
    const status = opts.status ?? "confirmed";
    relationships.push({
      id: `r_${rn}`,
      personA: pId(a),
      personB: pId(b),
      type,
      status,
      proposedBy: accId(opts.by ?? "ayman"),
      confirmedAt: status === "confirmed" ? iso(-(opts.ago ?? 120) * D) : null,
      createdAt: iso(-(opts.ago ?? 150) * D),
    });
  };
  const parents = (f: string, m: string, kids: string[]) => {
    rel(f, m, "spouse");
    for (const k of kids) {
      rel(f, k, "parent");
      rel(m, k, "parent");
    }
  };
  parents("hassan", "amina", ["khaled", "omar", "laila"]);
  parents("mahmoud", "fatma", ["mona", "tarek", "hoda"]);
  parents("khaled", "mona", ["ayman", "sara", "ahmed"]);
  parents("ayman", "nour", ["yassin", "salma"]);
  parents("omar", "rasha", ["youssef"]);
  rel("ayman", "sara", "sibling");
  rel("ayman", "ahmed", "sibling");
  rel("sara", "ahmed", "sibling");
  rel("khaled", "omar", "sibling");
  rel("khaled", "laila", "sibling");
  rel("omar", "laila", "sibling");
  rel("mona", "tarek", "sibling");
  rel("mona", "hoda", "sibling");
  rel("tarek", "hoda", "sibling");
  rel("ahmed", "ziad", "parent");
  rel("sara", "jana", "parent");
  rel("hoda", "mariam", "parent");
  rel("lina", "ayman", "friend", { by: "lina", ago: 60 });
  rel("dina", "ayman", "colleague", { by: "dina", ago: 40 });
  rel("youssef", "hany", "friend", { by: "hany", ago: 30 });
  // Waiting for Ayman: incoming proposals
  rel("omark", "ayman", "colleague", { status: "pending", by: "omark", ago: 0.1 });
  rel("tarek", "karim", "parent", { status: "pending", by: "karim", ago: 0.3 });
  // Sent by Ayman, waiting for the other side
  rel("ayman", "hany", "friend", { status: "pending", by: "ayman", ago: 2 });

  const circles: Circle[] = [];
  const circleMembers: World["circleMembers"] = [];
  const circle = (owner: string, key: string, name: string, kind: Circle["kind"], members: string[]) => {
    const id = `c_${owner}_${key}`;
    circles.push({ id, owner: accId(owner), name, kind, createdAt: iso(-150 * D) });
    for (const m of members) circleMembers.push({ circleId: id, personId: pId(m) });
  };
  const family = ["khaled", "mona", "sara", "ahmed", "nour", "youssef", "mariam", "hassan", "amina", "mahmoud", "fatma", "omar", "rasha", "laila", "tarek", "hoda", "yassin", "salma", "ziad", "jana"];
  circle("ayman", "family", "family", "family", family);
  circle("ayman", "friends", "friends", "friends", ["lina"]);
  circle("ayman", "work", "work", "work", ["dina"]);
  circle("ayman", "close", "Close circle", "custom", ["lina", "youssef", "sara"]);
  for (const a of ACCOUNTS.filter((x) => x.key !== "ayman")) {
    circle(a.key, "family", "family", "family", []);
    circle(a.key, "friends", "friends", "friends", []);
    circle(a.key, "work", "work", "work", []);
  }
  circleMembers.push({ circleId: "c_youssef_family", personId: pId("ayman") });
  circleMembers.push({ circleId: "c_youssef_friends", personId: pId("hany") });
  circleMembers.push({ circleId: "c_sara_family", personId: pId("ayman") });
  circleMembers.push({ circleId: "c_lina_friends", personId: pId("ayman") });

  const favors: World["favors"] = [
    {
      id: "f_pediatrician",
      requester: accId("ayman"),
      category: "local_help",
      body: "Does anyone know a good pediatrician in Heliopolis? Salma needs a check-up this week.",
      city: "Heliopolis",
      maxDegree: 1,
      circleIds: ["c_ayman_family", "c_ayman_close"],
      expiresAt: iso(21 * H),
      status: "open",
      helper: null,
      createdAt: iso(-3 * H),
    },
    {
      id: "f_alex",
      requester: accId("youssef"),
      category: "travel",
      body: "Driving from Alexandria to Cairo on Friday morning — anyone need something delivered or want a ride back?",
      city: "Alexandria",
      maxDegree: 2,
      circleIds: ["c_youssef_family", "c_youssef_friends"],
      expiresAt: iso(2 * D),
      status: "open",
      helper: null,
      createdAt: iso(-5 * H),
    },
    {
      id: "f_plumber",
      requester: accId("ayman"),
      category: "local_help",
      body: "Looking for a reliable plumber in Nasr City for a small kitchen job.",
      city: "Nasr City",
      maxDegree: 1,
      circleIds: ["c_ayman_family"],
      expiresAt: iso(-20 * H),
      status: "helped",
      helper: accId("khaled"),
      createdAt: iso(-2 * D),
    },
  ];
  const favorRecipients: World["favorRecipients"] = [
    ...["khaled", "sara", "ahmed", "nour", "youssef", "mariam", "lina"].map((k) => ({ favorId: "f_pediatrician", accountId: accId(k), degree: 1 })),
    { favorId: "f_alex", accountId: accId("ayman"), degree: 1 },
    { favorId: "f_alex", accountId: accId("hany"), degree: 1 },
    ...["khaled", "sara", "ahmed", "nour", "youssef", "mariam"].map((k) => ({ favorId: "f_plumber", accountId: accId(k), degree: 1 })),
  ];
  const favorAnswers: World["favorAnswers"] = [
    { favorId: "f_pediatrician", responder: accId("sara"), answer: "can_help", createdAt: iso(-2 * H) },
    { favorId: "f_pediatrician", responder: accId("youssef"), answer: "know_someone", createdAt: iso(-1.5 * H) },
    { favorId: "f_pediatrician", responder: accId("ahmed"), answer: "not_me", createdAt: iso(-1 * H) },
    { favorId: "f_plumber", responder: accId("khaled"), answer: "can_help", createdAt: iso(-1.8 * D) },
  ];
  const reveals: World["reveals"] = [
    { id: "rv_plumber", favorId: "f_plumber", fromAccount: accId("khaled"), toAccount: accId("ayman"), channel: "whatsapp", expiresAt: iso(20 * H) },
  ];

  const today = new Date(now).toISOString().slice(0, 10);
  const reminders: World["reminders"] = [
    { id: "rem_mariam", owner: accId("ayman"), personId: pId("mariam"), everyDays: 30, lastContacted: new Date(now - 30 * D).toISOString().slice(0, 10), nextDue: today },
    { id: "rem_khaled", owner: accId("ayman"), personId: pId("khaled"), everyDays: 7, lastContacted: new Date(now - 4 * D).toISOString().slice(0, 10), nextDue: new Date(now + 3 * D).toISOString().slice(0, 10) },
  ];

  const moments: World["moments"] = [
    { id: "m_mariam", kind: "marriage", personId: pId("mariam"), createdBy: accId("mariam"), createdAt: iso(-20 * H) },
  ];

  const invites: World["invites"] = [
    { id: "inv_laila", code: "LA2LAAS3MT", personId: pId("laila"), createdBy: accId("ayman"), sentToPhone: null, expiresAt: iso(25 * D), usedAt: null, usedBy: null },
  ];

  const n = (k: string, kind: World["notifications"][number]["kind"], refId: string, agoH: number, account = "ayman") => ({
    id: `n_${k}`,
    accountId: accId(account),
    kind,
    refId,
    readAt: null,
    createdAt: iso(-agoH * H),
  });
  const notifications: World["notifications"] = [
    n("omark", "confirm_request", "r_" + relationships.findIndex((r) => r.personA === pId("omark")) + 1, 2.4),
    n("karim", "confirm_request", "", 7),
    n("alex", "favor", "f_alex", 5),
    n("ped_answer", "favor_answer", "f_pediatrician", 1.5),
    n("reveal", "reveal", "rv_plumber", 30),
    n("reminder", "reminder", "rem_mariam", 1),
    n("moment", "moment", "m_mariam", 20),
    n("hany_alex", "favor", "f_alex", 5, "hany"),
  ];
  // Fix up confirm_request refs to the real relationship ids.
  const omarRel = relationships.find((r) => r.personA === pId("omark"))!;
  const karimRel = relationships.find((r) => r.personB === pId("karim"))!;
  notifications[0].refId = omarRel.id;
  notifications[1].refId = karimRel.id;

  return {
    version: DEMO_VERSION,
    session: { accountId: null },
    accounts,
    people,
    relationships,
    circles,
    circleMembers,
    invites,
    favors,
    favorRecipients,
    favorAnswers,
    reveals,
    reminders,
    moments,
    blocks: [],
    reports: [],
    notifications,
  };
}

export const DEMO_ACCOUNTS = ACCOUNTS.map((a) => ({
  key: a.key,
  accountId: `acc_${a.key}`,
  name: a.name,
  phone: `+2010000000${String(a.n).padStart(2, "0")}`,
}));
