"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Flag, Forward, HandHeart, Lock, Mail, MessageCircle, Phone, Users, X, Lightbulb, Timer } from "lucide-react";
import { AppShell } from "../AppShell";
import { Avatar, Button, Card, CardHeader, Dialog, EmptyState, Notice, Textarea, cx } from "../ui";
import { FavorStatusBadge } from "./Favors";
import { KinshipText } from "../shared";
import { useToast } from "../providers";
import { useHref, useMe, useOp, useRelTime, useRevealedContact } from "@/lib/hooks";
import * as ops from "@/lib/ops";
import * as L from "@/lib/demo/logic";
import { mailtoLink, openExternal, share, telLink, whatsappLink } from "@/lib/platform";
import { siteOrigin } from "@/lib/config";
import type { FavorAnswerKind } from "@/lib/model";

export default function FavorScreen() {
  return (
    <AppShell>
      <FavorInner />
    </AppShell>
  );
}

function FavorInner() {
  const t = useTranslations("favor");
  const tf = useTranslations("favors");
  const tcat = useTranslations("category");
  const tc = useTranslations("common");
  const locale = useLocale();
  const id = useSearchParams().get("id") ?? "";
  const { w, accountId } = useMe();
  const href = useHref();
  const run = useOp();
  const toast = useToast();
  const rel = useRelTime();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const revealId = (accountId && w?.reveals.find((r) => r.favorId === id && r.toAccount === accountId)?.id) || null;
  const contact = useRevealedContact(revealId);
  if (!w || !accountId) return null;
  const f = w.favors.find((x) => x.id === id);
  if (!f || !L.canSeeFavor(w, accountId, f))
    return (
      <Card>
        <EmptyState icon={<Lock className="size-7" />} title={t("notFound")} action={<Link className="font-semibold text-primary" href={href("/favors/")}>{tc("back")}</Link>} />
      </Card>
    );

  const isRequester = f.requester === accountId;
  const requester = L.personOfAccount(w, f.requester);
  const requesterLabel = requester && !isRequester ? L.labelFor(w, accountId, requester.id)?.label : null;
  const answers = L.visibleAnswers(w, accountId, f);
  const myAnswer = w.favorAnswers.find((a) => a.favorId === f.id && a.responder === accountId)?.answer;
  const recipients = w.favorRecipients.filter((r) => r.favorId === f.id).length;
  const helper = f.helper ? L.personOfAccount(w, f.helper) : null;
  const reveal = w.reveals.find((r) => r.favorId === f.id && r.toAccount === accountId);
  const me = L.getAccount(w, accountId)!;

  const answer = (a: FavorAnswerKind) => void run(ops.answerFavor, [f.id, a], t("answered"));
  const forward = async () => {
    const url = `${siteOrigin()}/${locale}/favor/?id=${f.id}`;
    const r = await share(t("forwardText", { body: f.body, url }), url);
    if (r === "copied") toast(tc("copied"));
  };
  const handoff = (url: string) => {
    if (helper) void run(ops.logContact, [helper.id]);
    openExternal(url);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Card>
        <div className="mb-4 flex items-center gap-3">
          <Avatar id={requester?.id ?? f.requester} name={requester?.displayName ?? null} size={48} />
          <div className="min-w-0 flex-1">
            <p className="truncate font-bold">{isRequester ? tc("you") : t("from", { name: requester?.displayName ?? tc("someone") })}</p>
            <p className="truncate text-sm text-ink-2">
              {requesterLabel ? <KinshipText label={requesterLabel} /> : null}
              {requesterLabel ? " · " : ""}
              {rel(f.createdAt)}
            </p>
          </div>
          <FavorStatusBadge status={f.status} />
        </div>
        <p dir="auto" className="text-start text-xl font-bold leading-relaxed text-ink">{f.body}</p>
        <div className="mt-4 flex flex-wrap gap-2 text-sm text-ink-2">
          <span className="rounded-full bg-surface-2 px-3 py-1 font-semibold">{tcat(f.category)}</span>
          {f.city && <span className="rounded-full bg-surface-2 px-3 py-1 font-semibold">{f.city}</span>}
          {f.status === "open" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 font-semibold">
              <Timer className="size-4" aria-hidden /> {tf("expires", { when: rel(f.expiresAt) })}
            </span>
          )}
          {isRequester && (
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-3 py-1 font-semibold">
              <Users className="size-4" aria-hidden /> {t("audience", { n: recipients })}
            </span>
          )}
        </div>
      </Card>

      {/* Hand-off: only during the 24h reveal (requester side) */}
      {isRequester && reveal && (
        <Card className="border-teal/40">
          <CardHeader icon={<Phone className="size-5" />} title={t("handoff", { name: helper?.displayName ?? tc("someone") })} desc={contact ? t("handoffNote", { when: rel(reveal.expiresAt) }) : t("handoffExpired")} />
          {contact && (
            <div className="flex flex-wrap gap-2">
              {contact.channel !== "email" && (
                <Button variant="teal" icon={<Phone className="size-5" />} onClick={() => handoff(telLink(contact.value))}>
                  {contact.value}
                </Button>
              )}
              {contact.channel === "whatsapp" && (
                <Button icon={<MessageCircle className="size-5" />} onClick={() => handoff(whatsappLink(contact.value))}>
                  WhatsApp
                </Button>
              )}
              {contact.channel === "email" && (
                <Button icon={<Mail className="size-5" />} onClick={() => handoff(mailtoLink(contact.value))}>
                  {contact.value}
                </Button>
              )}
            </div>
          )}
        </Card>
      )}
      {isRequester && f.status === "helped" && !reveal && <Notice>{t("handoffExpired")}</Notice>}

      {isRequester ? (
        <Card>
          <CardHeader icon={<HandHeart className="size-5" />} title={t("answersTitle")} desc={t("answersNote")} />
          {answers.length === 0 ? (
            <p className="py-4 text-center text-sm text-ink-2">{t("noAnswers")}</p>
          ) : (
            <ul className="divide-y divide-line">
              {answers.map((a) => {
                const p = L.personOfAccount(w, a.responder);
                const chosen = f.helper === a.responder;
                return (
                  <li key={a.responder} className="flex flex-wrap items-center gap-3 py-3">
                    <Avatar id={p?.id ?? a.responder} name={p?.displayName ?? null} size={42} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{p?.displayName ?? tc("someone")}</p>
                      <p className={cx("text-sm font-semibold", a.answer === "can_help" ? "text-success" : "text-primary")}>
                        {a.answer === "can_help" ? <Check className="me-1 inline size-4" aria-hidden /> : <Lightbulb className="me-1 inline size-4" aria-hidden />}
                        {t(a.answer)} · <span className="font-normal text-ink-3">{rel(a.createdAt)}</span>
                      </p>
                    </div>
                    {chosen ? (
                      <span className="rounded-full bg-success-bg px-3 py-1 text-sm font-bold text-success">{t("chosen")}</span>
                    ) : (
                      f.status === "open" && (
                        <Button size="sm" onClick={() => void run(ops.chooseHelper, [f.id, a.responder])}>
                          {t("choose")}
                        </Button>
                      )
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {f.helper && f.status === "open" && <Notice tone="primary">{t("waitingReveal", { name: helper?.displayName ?? tc("someone") })}</Notice>}
          {f.status === "open" && (
            <Button variant="dangerSoft" className="mt-4" icon={<X className="size-4" />} onClick={() => void run(ops.cancelFavor, [f.id], t("cancelled"))}>
              {t("cancel")}
            </Button>
          )}
        </Card>
      ) : (
        <>
          {f.helper === accountId && f.status === "open" ? (
            <Card className="border-teal/40">
              <CardHeader icon={<HandHeart className="size-5" />} title={t("chosen")} desc={t("chosenYou", { name: requester?.displayName ?? tc("someone") })} />
              <div className="grid gap-2 sm:grid-cols-3">
                <Button variant="teal" icon={<Phone className="size-5" />} disabled={!me.contacts.phone} onClick={() => void run(ops.revealContact, [f.id, "call"], t("revealed"))}>
                  {t("revealCall")}
                </Button>
                <Button icon={<MessageCircle className="size-5" />} disabled={!me.contacts.whatsapp && !me.contacts.phone} onClick={() => void run(ops.revealContact, [f.id, "whatsapp"], t("revealed"))}>
                  {t("revealWhatsapp")}
                </Button>
                <Button variant="outline" icon={<Mail className="size-5" />} disabled={!me.contacts.email} onClick={() => void run(ops.revealContact, [f.id, "email"], t("revealed"))}>
                  {t("revealEmail")}
                </Button>
              </div>
            </Card>
          ) : (
            f.status === "open" && (
              <Card>
                <CardHeader icon={<HandHeart className="size-5" />} title={t("yourAnswer")} />
                <div className="grid gap-2 sm:grid-cols-3">
                  {(["can_help", "know_someone", "not_me"] as const).map((a) => (
                    <Button key={a} variant={myAnswer === a ? (a === "not_me" ? "secondary" : "primary") : "outline"} aria-pressed={myAnswer === a} onClick={() => answer(a)} size="lg">
                      {t(a)}
                    </Button>
                  ))}
                </div>
                {myAnswer === "know_someone" && (
                  <Button variant="secondary" className="mt-3" icon={<Forward className="flip-rtl size-4" />} onClick={forward}>
                    {t("forward")}
                  </Button>
                )}
              </Card>
            )
          )}
          <Button variant="ghost" size="sm" icon={<Flag className="size-4" />} onClick={() => setReporting(true)}>
            {t("report")}
          </Button>
        </>
      )}

      <Dialog open={reporting} onClose={() => setReporting(false)} title={t("report")}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            if ((await run(ops.report, [{ targetFavor: f.id, targetAccount: f.requester, reason }])).ok) {
              setReporting(false);
              setReason("");
            }
          }}
        >
          <Textarea aria-label={t("report")} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button type="submit" className="w-full" disabled={!reason.trim()}>
            {t("report")}
          </Button>
        </form>
      </Dialog>
    </div>
  );
}
