"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Bell,
  CalendarHeart,
  CheckCircle2,
  Circle as CircleIcon,
  Clock,
  Download,
  HandHeart,
  Inbox,
  Lock,
  MessageCircleQuestion,
  PhoneCall,
  Rocket,
  UserPlus,
  Users,
  ChevronRight,
  PartyPopper,
} from "lucide-react";
import { AppShell } from "../AppShell";
import { Avatar, Button, Card, CardHeader, EmptyState, cx } from "../ui";
import { CirclesMap } from "../CirclesMap";
import { useHref, useMe, useOp, useRelTime } from "@/lib/hooks";
import { getAccount, getPerson, incomingRequests, myPeople, personOfAccount, sentRequests } from "@/lib/demo/logic";
import { markRead } from "@/lib/ops";
import type { Notification, World } from "@/lib/model";
import { storage } from "@/lib/platform";

type Item = { n: Notification; icon: React.ReactNode; text: string; href: string; tone: string };

function useItems(w: World | null, me: string | null): Item[] {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  return useMemo(() => {
    if (!w || !me) return [];
    const nameOfAcc = (id?: string | null) => personOfAccount(w, id)?.displayName ?? tc("someone");
    const out: Item[] = [];
    for (const n of w.notifications) {
      if (n.accountId !== me || n.readAt) continue;
      switch (n.kind) {
        case "confirm_request": {
          const r = w.relationships.find((x) => x.id === n.refId);
          if (!r || r.status !== "pending") continue;
          out.push({ n, icon: <UserPlus />, text: t("n_confirm_request", { name: nameOfAcc(r.proposedBy) }), href: "/requests/", tone: "bg-primary/10 text-primary" });
          break;
        }
        case "relationship_confirmed": {
          const r = w.relationships.find((x) => x.id === n.refId);
          if (!r) continue;
          const mine = getAccount(w, me)?.personId;
          const other = getPerson(w, r.personA === mine ? r.personB : r.personA);
          out.push({ n, icon: <CheckCircle2 />, text: t("n_relationship_confirmed", { name: other?.displayName ?? tc("someone") }), href: other ? `/person/?id=${other.id}` : "/people/", tone: "bg-success-bg text-success" });
          break;
        }
        case "favor":
        case "helper_chosen": {
          const f = w.favors.find((x) => x.id === n.refId);
          if (!f || f.status !== "open") continue;
          out.push({ n, icon: <HandHeart />, text: t(n.kind === "favor" ? "n_favor" : "n_helper_chosen", { name: nameOfAcc(f.requester) }), href: `/favor/?id=${f.id}`, tone: "bg-action/12 text-action" });
          break;
        }
        case "favor_answer": {
          const f = w.favors.find((x) => x.id === n.refId);
          if (!f) continue;
          out.push({ n, icon: <MessageCircleQuestion />, text: t("n_favor_answer"), href: `/favor/?id=${f.id}`, tone: "bg-mint/60 text-teal dark:bg-mint" });
          break;
        }
        case "reveal": {
          const rv = w.reveals.find((x) => x.id === n.refId);
          if (!rv) continue;
          out.push({ n, icon: <PhoneCall />, text: t("n_reveal", { name: nameOfAcc(rv.fromAccount) }), href: `/favor/?id=${rv.favorId}`, tone: "bg-success-bg text-success" });
          break;
        }
        case "reminder": {
          const rem = w.reminders.find((x) => x.id === n.refId);
          const p = getPerson(w, rem?.personId);
          if (!rem || !p) continue;
          out.push({ n, icon: <Bell />, text: t("n_reminder", { name: p.displayName }), href: `/person/?id=${p.id}`, tone: "bg-warning-bg text-warning" });
          break;
        }
        case "moment": {
          const m = w.moments.find((x) => x.id === n.refId);
          const p = getPerson(w, m?.personId);
          if (!m || !p) continue;
          out.push({ n, icon: <CalendarHeart />, text: t("n_moment", { name: p.displayName }), href: `/person/?id=${p.id}`, tone: "bg-primary/10 text-primary" });
          break;
        }
        case "invite_claimed": {
          const p = getPerson(w, n.refId);
          if (!p) continue;
          out.push({ n, icon: <PartyPopper />, text: t("n_invite_claimed", { name: p.displayName }), href: `/person/?id=${p.id}`, tone: "bg-success-bg text-success" });
          break;
        }
      }
    }
    return out;
  }, [w, me, t, tc]);
}

type BIPEvent = Event & { prompt: () => Promise<void> };

export default function HomeScreen() {
  return (
    <AppShell>
      <HomeInner />
    </AppShell>
  );
}

function HomeInner() {
  const t = useTranslations("home");
  const tn = useTranslations("nav");
  const { w, accountId, person } = useMe();
  const href = useHref();
  const run = useOp();
  const rel = useRelTime();
  const items = useItems(w, accountId);
  const [install, setInstall] = useState<BIPEvent | null>(null);

  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInstall(e as BIPEvent);
    };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  if (!w || !accountId || !person) return null;
  const people = myPeople(w, accountId);
  const circles = w.circles.filter((c) => c.owner === accountId);
  const incoming = incomingRequests(w, accountId);
  const sent = sentRequests(w, accountId);
  const confirmed = people.filter((p) => p.status === "confirmed").length;

  const hour = new Date().getHours();
  const greet = hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening";
  const first = person.displayName.split(" ")[0];

  const mapData = circles.map((c) => ({
    circle: c,
    members: w.circleMembers
      .filter((m) => m.circleId === c.id)
      .map((m) => people.find((p) => p.person.id === m.personId)?.person)
      .filter((p): p is NonNullable<typeof p> => !!p),
  }));

  const explored = storage.get("sila.explored") === "1";
  const checklist = [
    { done: people.length > 0, label: t("gsAdd"), href: "/tree/" },
    { done: w.invites.some((i) => i.createdBy === accountId), label: t("gsInvite"), href: "/people/" },
    { done: explored, label: t("gsExplore"), href: "/relate/" },
    { done: w.favors.some((f) => f.requester === accountId), label: t("gsAsk"), href: "/ask/" },
  ];

  const stats = [
    { label: t("statPeople"), value: people.length, icon: <Users className="size-7" />, cls: "bg-primary/8 text-primary", href: "/people/" },
    { label: t("statCircles"), value: circles.length, icon: <CircleIcon className="size-7" />, cls: "bg-mint/50 text-teal dark:bg-mint", href: "/circles/" },
    { label: t("statPending"), value: incoming.length + sent.length, icon: <Clock className="size-7" />, cls: "bg-primary/8 text-primary", href: "/requests/" },
    { label: t("statConfirmed"), value: confirmed, icon: <CheckCircle2 className="size-7" />, cls: "bg-mint/50 text-teal dark:bg-mint", href: "/people/" },
  ];

  return (
    <>
      <h1 className="mb-5 text-2xl font-extrabold tracking-tight sm:text-3xl">{t(greet, { name: first })}</h1>

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={href(s.href)} className={cx("flex items-center gap-3 rounded-2xl p-4 transition-transform hover:-translate-y-0.5", s.cls)}>
            {s.icon}
            <span>
              <span className="block text-2xl font-extrabold text-ink">{s.value}</span>
              <span className="block text-sm font-semibold text-ink-2">{s.label}</span>
            </span>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Card>
            <CardHeader
              icon={<Inbox className="size-5" />}
              title={t("waiting")}
              action={
                items.length > 0 ? (
                  <Button variant="ghost" size="sm" onClick={() => void run(markRead, [undefined])}>
                    {t("markAll")}
                  </Button>
                ) : undefined
              }
            />
            {items.length === 0 ? (
              <EmptyState
                icon={<CheckCircle2 className="size-7" />}
                title={t("waitingEmpty")}
                desc={t("waitingEmptyDesc")}
                action={
                  <Link href={href("/tree/")} className="font-semibold text-primary">
                    {t("gsAdd")}
                  </Link>
                }
              />
            ) : (
              <ul className="divide-y divide-line">
                {items.map((it) => (
                  <li key={it.n.id}>
                    <Link
                      href={href(it.href)}
                      onClick={() => void run(markRead, [it.n.id])}
                      className="flex min-h-14 items-center gap-3 py-2.5"
                    >
                      <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl [&>svg]:size-5", it.tone)}>{it.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-ink">{it.text}</span>
                        <span className="block text-xs text-ink-3">{rel(it.n.createdAt)}</span>
                      </span>
                      <ChevronRight className="flip-rtl size-4 text-ink-3" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {mapData.length > 0 && (
            <section aria-label={t("circlesMap")}>
              <CirclesMap data={mapData} />
            </section>
          )}
        </div>

        <div className="space-y-5">
          {incoming.length > 0 && (
            <Card>
              <CardHeader icon={<UserPlus className="size-5" />} title={tn("requests")} action={<span className="rounded-full bg-mint px-2.5 py-0.5 text-sm font-bold text-deep">{incoming.length}</span>} />
              <ul className="space-y-2">
                {incoming.slice(0, 4).map((r) => {
                  const p = personOfAccount(w, r.proposedBy);
                  return (
                    <li key={r.id} className="flex items-center gap-3">
                      <Avatar id={p?.id ?? r.id} name={p?.displayName ?? null} size={40} />
                      <span className="min-w-0 flex-1 truncate font-semibold">{p?.displayName}</span>
                      <Link href={href(`/requests/?id=${r.id}`)} className="rounded-lg bg-primary px-3 py-1.5 text-sm font-semibold text-white">
                        {t("open")}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
          <Card>
            <CardHeader icon={<Rocket className="size-5" />} title={t("gettingStarted")} />
            <ol className="space-y-1">
              {checklist.map((c) => (
                <li key={c.label}>
                  <Link href={href(c.href)} className="flex min-h-11 items-center gap-3 rounded-xl px-1 hover:bg-surface-2">
                    {c.done ? <CheckCircle2 className="size-6 text-teal" aria-hidden /> : <CircleIcon className="size-6 text-line" aria-hidden />}
                    <span className={cx("flex-1 font-semibold", c.done && "text-ink-2 line-through decoration-teal/50")}>{c.label}</span>
                    <ChevronRight className="flip-rtl size-4 text-ink-3" aria-hidden />
                  </Link>
                </li>
              ))}
            </ol>
          </Card>
          {install && (
            <Card className="brand-gradient border-0 text-white">
              <div className="flex items-center gap-3">
                <Download className="size-7 shrink-0" aria-hidden />
                <div className="flex-1">
                  <p className="font-bold">{t("install")}</p>
                  <p className="text-sm opacity-90">{t("installDesc")}</p>
                </div>
                <Button variant="secondary" size="sm" onClick={() => install.prompt().then(() => setInstall(null))}>
                  {t("installBtn")}
                </Button>
              </div>
            </Card>
          )}
          <div className="flex items-center gap-3 rounded-2xl bg-mint/50 p-4 font-bold text-deep dark:bg-mint dark:text-ink">
            <Lock className="size-6 shrink-0" aria-hidden /> {t("onlyYou")}
          </div>
        </div>
      </div>
    </>
  );
}
