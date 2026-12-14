"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Inbox, Pencil, ShieldCheck, X, Send, Clock, CheckCircle2 } from "lucide-react";
import { AppShell } from "../AppShell";
import { Avatar, Badge, Button, Card, EmptyState, Field, PageHeader, Segmented, Select, cx } from "../ui";
import { KinshipText } from "../shared";
import { useMe, useOp, useRelTime } from "@/lib/hooks";
import * as L from "@/lib/demo/logic";
import { removeRelationship, respondRelationship } from "@/lib/ops";
import type { RelType, Relationship, World } from "@/lib/model";

const TYPES: RelType[] = ["parent", "sibling", "spouse", "friend", "colleague", "neighbor", "other"];

/** The kinship the link would create once confirmed (computed on a scratch copy). */
function wouldBe(w: World, me: string, r: Relationship) {
  const draft = structuredClone(w);
  const d = draft.relationships.find((x) => x.id === r.id)!;
  d.status = "confirmed";
  const proposer = L.personOfAccount(draft, r.proposedBy);
  const mine = L.personOfAccount(draft, me);
  const target = proposer && proposer.id !== mine?.id ? proposer.id : r.personA === mine?.id ? r.personB : r.personA;
  return L.labelFor(draft, me, target)?.label ?? null;
}

export default function RequestsScreen() {
  return (
    <AppShell>
      <RequestsInner />
    </AppShell>
  );
}

function RequestsInner() {
  const t = useTranslations("requests");
  const tr = useTranslations("rel");
  const tc = useTranslations("common");
  const { w, accountId } = useMe();
  const run = useOp();
  const rel = useRelTime();
  const params = useSearchParams();
  const [tab, setTab] = useState<"received" | "sent">("received");
  const [selected, setSelected] = useState<string | null>(params.get("id"));
  const [correct, setCorrect] = useState<RelType>("friend");
  if (!w || !accountId) return null;
  const incoming = L.incomingRequests(w, accountId);
  const sent = L.sentRequests(w, accountId);
  const invites = w.invites.filter((i) => i.createdBy === accountId && !i.usedAt && i.expiresAt > new Date().toISOString());
  const sel = incoming.find((r) => r.id === selected) ?? incoming[0] ?? null;

  const name = (id: string) => L.getPerson(w, id)?.displayName ?? tc("aRelative");
  const describe = (r: Relationship) =>
    r.type === "parent" ? t("linkParent", { a: name(r.personA), b: name(r.personB) }) : t("linkOther", { a: name(r.personA), b: name(r.personB), type: tr(r.type) });

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} icon={<Inbox className="size-6" />} />
      <Segmented
        className="mb-4"
        label={t("title")}
        value={tab}
        onChange={setTab}
        options={[
          { value: "received", label: t("received", { n: incoming.length }) },
          { value: "sent", label: t("sent", { n: sent.length + invites.length }) },
        ]}
      />
      {tab === "received" ? (
        incoming.length === 0 ? (
          <Card>
            <EmptyState icon={<CheckCircle2 className="size-7" />} title={t("emptyReceived")} />
          </Card>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1fr_400px]">
            <ul className="space-y-3">
              {incoming.map((r) => {
                const p = L.personOfAccount(w, r.proposedBy);
                const label = wouldBe(w, accountId, r);
                const active = sel?.id === r.id;
                return (
                  <li key={r.id}>
                    <Card className={cx("transition", active && "border-primary ring-2 ring-primary/25")}>
                      <button type="button" className="flex w-full items-start gap-3 text-start" onClick={() => setSelected(r.id)} aria-pressed={active}>
                        <Avatar id={p?.id ?? r.proposedBy} name={p?.displayName ?? null} size={56} />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start gap-2">
                            <span className="flex-1 font-bold">{t("wantsToConnect", { name: p?.displayName ?? tc("someone") })}</span>
                            <span className="shrink-0 text-xs text-ink-3">{rel(r.createdAt)}</span>
                          </span>
                          <span className="mt-1 block text-sm text-ink-2">
                            {t("proposed")}: <b className="text-ink">{describe(r)}</b>
                          </span>
                          {label && (
                            <span className="mt-1.5 inline-block">
                              <Badge tone="teal">
                                <KinshipText label={label} />
                              </Badge>
                            </span>
                          )}
                        </span>
                      </button>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button size="sm" icon={<Check className="size-4" />} onClick={() => void run(respondRelationship, [r.id, "confirm", undefined], t("confirmed"))}>
                          {t("confirm")}
                        </Button>
                        <Button size="sm" variant="outline" icon={<Pencil className="size-4" />} onClick={() => setSelected(r.id)}>
                          {t("edit")}
                        </Button>
                        <Button size="sm" variant="outline" icon={<X className="size-4" />} onClick={() => void run(respondRelationship, [r.id, "decline", undefined], t("declined"))}>
                          {t("decline")}
                        </Button>
                      </div>
                    </Card>
                  </li>
                );
              })}
              <li className="flex items-center gap-3 rounded-2xl bg-primary/8 p-4 font-semibold text-ink">
                <ShieldCheck className="size-6 shrink-0 text-primary" aria-hidden /> {t("rule")}
              </li>
            </ul>
            {sel && (
              <Card className="h-fit lg:sticky lg:top-24">
                <ReviewPanel r={sel} w={w} me={accountId} correct={correct} setCorrect={setCorrect} />
              </Card>
            )}
          </div>
        )
      ) : sent.length + invites.length === 0 ? (
        <Card>
          <EmptyState icon={<Send className="size-7" />} title={t("emptySent")} />
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {sent.map((r) => {
              const waitingFor = L.responders(w, r).map((a) => L.personOfAccount(w, a)?.displayName).filter(Boolean).join(", ");
              return (
                <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                  <Clock className="size-5 text-warning" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{describe(r)}</span>
                    <span className="block text-sm text-ink-2">{t("waitingFor", { name: waitingFor || tc("someone") })}</span>
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => void run(removeRelationship, [r.id])}>
                    {tc("cancel")}
                  </Button>
                </li>
              );
            })}
            {invites.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3">
                <Send className="flip-rtl size-5 text-primary" aria-hidden />
                <span className="flex-1 font-semibold">{t("inviteWaiting", { name: name(i.personId) })}</span>
                <span className="text-xs text-ink-3" dir="ltr">
                  {i.code}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}

function ReviewPanel({ r, w, me, correct, setCorrect }: { r: Relationship; w: World; me: string; correct: RelType; setCorrect: (t: RelType) => void }) {
  const t = useTranslations("requests");
  const tr = useTranslations("rel");
  const tc = useTranslations("common");
  const run = useOp();
  const p = L.personOfAccount(w, r.proposedBy);
  const label = wouldBe(w, me, r);
  const steps = [
    { label: t("stepSent"), done: true },
    { label: t("stepReview"), done: false, current: true },
    { label: t("stepBoth"), done: false },
  ];
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Avatar id={p?.id ?? r.proposedBy} name={p?.displayName ?? null} size={60} />
        <div>
          <p className="text-xl font-extrabold">{p?.displayName ?? tc("someone")}</p>
          <p className="text-sm text-ink-2">
            {t("proposed")}: {tr(r.type)}
          </p>
        </div>
      </div>
      <ol className="flex items-start">
        {steps.map((s, i) => (
          <li key={s.label} className="flex flex-1 flex-col items-center text-center">
            <div className="flex w-full items-center">
              <span className={cx("h-0.5 flex-1", i === 0 ? "bg-transparent" : steps[i - 1].done ? "bg-teal" : "bg-line")} />
              <span
                aria-current={s.current ? "step" : undefined}
                className={cx(
                  "grid size-8 place-items-center rounded-full border-2",
                  s.done ? "border-teal bg-teal text-white" : s.current ? "border-primary bg-surface text-primary" : "border-line bg-surface",
                )}
              >
                {s.done ? <Check className="size-4" /> : s.current ? <span className="size-3 rounded-full bg-primary" /> : null}
              </span>
              <span className={cx("h-0.5 flex-1", i === steps.length - 1 ? "bg-transparent" : "border-t-2 border-dashed border-line")} />
            </div>
            <span className={cx("mt-1.5 text-xs font-bold", s.current ? "text-primary" : s.done ? "text-teal" : "text-ink-3")}>{s.label}</span>
          </li>
        ))}
      </ol>
      {label && (
        <p className="rounded-xl bg-mint/40 p-3 text-sm font-semibold text-deep dark:bg-mint/50 dark:text-ink">
          {t("wouldBe", { label: "" })} <KinshipText label={label} />
        </p>
      )}
      <Field label={t("correctTo")} htmlFor="correct">
        <Select id="correct" value={correct} onChange={(e) => setCorrect(e.target.value as RelType)}>
          {TYPES.map((x) => (
            <option key={x} value={x}>
              {tr(x)}
            </option>
          ))}
        </Select>
      </Field>
      <div className="flex flex-col gap-2">
        <Button size="lg" icon={<Check className="size-5" />} onClick={() => void run(respondRelationship, [r.id, "confirm", undefined], t("confirmed"))}>
          {t("confirm")}
        </Button>
        <Button variant="outline" icon={<Pencil className="size-4" />} onClick={() => void run(respondRelationship, [r.id, "correct", correct], t("corrected"))}>
          {t("sendCorrection")}
        </Button>
        <Button variant="dangerSoft" icon={<X className="size-4" />} onClick={() => void run(respondRelationship, [r.id, "decline", undefined], t("declined"))}>
          {t("decline")}
        </Button>
      </div>
      <div className="rounded-2xl border border-line p-3">
        <p className="mb-2 text-sm font-bold">{t("linesTitle")}</p>
        <p className="flex items-center gap-3 text-sm">
          <svg width="44" height="6" aria-hidden>
            <line x1="0" y1="3" x2="44" y2="3" stroke="var(--primary)" strokeWidth="3" strokeDasharray="6 5" />
          </svg>
          {t("dashed")}
        </p>
        <p className="mt-1.5 flex items-center gap-3 text-sm">
          <svg width="44" height="6" aria-hidden>
            <line x1="0" y1="3" x2="44" y2="3" stroke="var(--teal)" strokeWidth="3" />
          </svg>
          {t("solid")}
        </p>
      </div>
    </div>
  );
}
