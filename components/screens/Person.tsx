"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Ban,
  Bell,
  CalendarHeart,
  Copy,
  Flag,
  Link2,
  Lock,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  Share2,
  Trash2,
  UserPlus,
  Waypoints,
  EyeOff,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "../AppShell";
import { Avatar, Button, Card, CardHeader, Chip, Dialog, EmptyState, LinkButtonClass, Notice, Select, StatusBadge, Textarea } from "../ui";
import { KinshipBlock, useCircleName } from "../shared";
import { useToast } from "../providers";
import { useAction, useHref, useMe, useRelTime } from "@/lib/hooks";
import * as L from "@/lib/demo/logic";
import { copyText, mailtoLink, openExternal, share, smsLink, telLink, whatsappLink } from "@/lib/platform";
import { siteOrigin } from "@/lib/config";
import type { Language, Relationship, World } from "@/lib/model";

export default function PersonScreen() {
  return (
    <AppShell>
      <PersonInner />
    </AppShell>
  );
}

function PersonInner() {
  const t = useTranslations("person");
  const tc = useTranslations("common");
  const tr = useTranslations("rel");
  const id = useSearchParams().get("id") ?? "";
  const { w, accountId, person: me } = useMe();
  const href = useHref();
  const router = useRouter();
  const run = useAction();
  const circleName = useCircleName();
  const rel = useRelTime();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");

  if (!w || !accountId || !me) return null;
  const p = L.getPerson(w, id);
  if (!p || !L.canSeePerson(w, accountId, p.id)) {
    return (
      <Card>
        <EmptyState icon={<Lock className="size-7" />} title={t("notFound")} action={<Link href={href("/people/")} className="font-semibold text-primary">{tc("back")}</Link>} />
      </Card>
    );
  }
  const isMe = p.id === me.id;
  const status = L.personStatus(w, accountId, p);
  const lf = isMe ? null : L.labelFor(w, accountId, p.id);
  const myCircles = w.circles.filter((c) => c.owner === accountId);
  const inCircle = (cid: string) => w.circleMembers.some((m) => m.circleId === cid && m.personId === p.id);
  const reveal = p.accountId ? w.reveals.find((r) => r.fromAccount === p.accountId && r.toAccount === accountId && r.expiresAt > new Date().toISOString()) : undefined;
  const contact = reveal ? L.getRevealedContact(w, accountId, reveal.id) : null;
  const reminder = w.reminders.find((r) => r.owner === accountId && r.personId === p.id);
  const isMyPlaceholder = !p.accountId && p.createdBy === accountId;
  const blocked = p.accountId ? w.blocks.some((b) => b.blocker === accountId && b.blocked === p.accountId) : false;
  const links = w.relationships.filter(
    (r) => r.status !== "declined" && (r.personA === p.id || r.personB === p.id) && !r.hiddenBy?.includes(accountId) && (r.status === "confirmed" || L.responders(w, r).includes(accountId) || r.proposedBy === accountId),
  );

  const handoff = (url: string) => {
    run((d, m) => L.logContact(d, m, p.id));
    openExternal(url);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      <div className="space-y-5">
        <Card className="relative overflow-hidden text-center">
          <div aria-hidden className="absolute inset-x-0 top-0 h-24 bg-gradient-to-br from-primary/15 via-teal/15 to-mint/40" />
          <div className="relative flex flex-col items-center pt-6">
            <Avatar id={p.id} name={p.displayName} size={112} minor={p.isMinor} deceased={p.isDeceased} ring />
            <h1 className="mt-3 text-2xl font-extrabold">{p.displayName}</h1>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              <StatusBadge status={status} />
              {p.isDeceased && <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold">{tc("deceased")}</span>}
              {p.isMinor && <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-xs font-semibold">{tc("minor")}</span>}
            </div>
            <p className="mt-2 text-sm text-ink-2">
              {[p.birthYear ? tc("born", { year: p.birthYear }) : null, p.city].filter(Boolean).join(" · ")}
            </p>
            {isMyPlaceholder && (
              <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-ink-3">
                <Lock className="size-3.5" aria-hidden /> {t("private")}
              </p>
            )}
          </div>
          {!isMe && (
            <div className="mt-5 flex flex-col gap-2">
              <Link href={href(`/relate/?with=${p.id}`)} className={LinkButtonClass("primary")}>
                <Waypoints className="size-5" /> {t("relate")}
              </Link>
            </div>
          )}
        </Card>

        {!isMe && (
          <Card>
            <CardHeader icon={<Phone className="size-5" />} title={t("contact")} />
            {contact ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  {(contact.channel === "call" || contact.channel === "whatsapp") && (
                    <Button variant="teal" icon={<Phone className="size-5" />} onClick={() => handoff(telLink(contact.value))}>
                      {t("call")}
                    </Button>
                  )}
                  {contact.channel === "whatsapp" && (
                    <Button icon={<MessageCircle className="size-5" />} onClick={() => handoff(whatsappLink(contact.value))}>
                      {t("whatsapp")}
                    </Button>
                  )}
                  {contact.channel === "email" && (
                    <Button icon={<Mail className="size-5" />} onClick={() => handoff(mailtoLink(contact.value))}>
                      {t("email")}
                    </Button>
                  )}
                </div>
                <p className="text-xs text-ink-3" dir="ltr">
                  {contact.value} · {rel(reveal!.expiresAt)}
                </p>
              </div>
            ) : (
              <p className="text-sm text-ink-2">{t("contactHidden")}</p>
            )}
          </Card>
        )}
      </div>

      <div className="space-y-5">
        {lf ? (
          <Card>
            <CardHeader icon={<Waypoints className="size-5" />} title={t("relation")} />
            <KinshipBlock label={lf.label} path={lf.path} me={me} large />
          </Card>
        ) : (
          !isMe && (
            <Notice icon={<Waypoints className="size-5" />} tone="primary">
              {t("noPath")}
            </Notice>
          )
        )}

        {isMyPlaceholder && !p.isMinor && <InvitePanel w={w} me={accountId} personId={p.id} name={p.displayName} fromName={me.displayName} />}

        {!isMe && (
          <Card>
            <CardHeader icon={<Link2 className="size-5" />} title={t("circles")} />
            <div className="flex flex-wrap gap-2">
              {myCircles.map((c) => (
                <Chip key={c.id} selected={inCircle(c.id)} onClick={() => run((d, m) => L.setCircleMember(d, m, c.id, p.id, !inCircle(c.id)))}>
                  {circleName(c)}
                </Chip>
              ))}
            </div>
          </Card>
        )}

        {!isMe && !p.isDeceased && (
          <Card>
            <CardHeader icon={<Bell className="size-5" />} title={t("remind")} />
            <div className="flex flex-wrap items-center gap-3">
              <Select
                aria-label={t("remind")}
                className="max-w-48"
                value={reminder?.everyDays ?? 0}
                onChange={(e) => {
                  const v = Number(e.target.value) as 0 | 7 | 14 | 30 | 60 | 90;
                  run((d, m) => L.setReminder(d, m, p.id, v || null), tc("saved"));
                }}
              >
                <option value={0}>{t("remindOff")}</option>
                {[7, 14, 30, 60, 90].map((n) => (
                  <option key={n} value={n}>
                    {t("remindEvery", { n })}
                  </option>
                ))}
              </Select>
              {reminder && (
                <>
                  <span className="text-sm text-ink-2">{t("remindNext", { date: reminder.nextDue })}</span>
                  <Button variant="secondary" size="sm" icon={<CheckCircle2 className="size-4" />} onClick={() => run((d, m) => L.logContact(d, m, p.id), tc("saved"))}>
                    {t("logContact")}
                  </Button>
                </>
              )}
            </div>
          </Card>
        )}

        <Card>
          <CardHeader icon={<CalendarHeart className="size-5" />} title={t("moment")} />
          <div className="flex flex-wrap gap-2">
            {(["birth", "marriage", "passing"] as const).map((k) => (
              <Button key={k} variant="outline" size="sm" onClick={() => run((d, m) => L.postMoment(d, m, k, p.id), t("momentPosted"))}>
                {t(`moment${k[0].toUpperCase()}${k.slice(1)}` as "momentBirth")}
              </Button>
            ))}
          </div>
        </Card>

        {links.length > 0 && (
          <Card>
            <CardHeader icon={<Link2 className="size-5" />} title={t("links")} />
            <ul className="divide-y divide-line">
              {links.map((r) => (
                <LinkRow key={r.id} r={r} w={w} me={accountId} personId={p.id} trLabel={tr(r.type)} />
              ))}
            </ul>
          </Card>
        )}

        {!isMe && (
          <Card>
            <CardHeader icon={<Ban className="size-5" />} title={t("manage")} />
            <div className="flex flex-wrap gap-2">
              {isMyPlaceholder && (
                <Button
                  variant="dangerSoft"
                  size="sm"
                  icon={<Trash2 className="size-4" />}
                  onClick={() => {
                    if (confirm(t("removePerson"))) {
                      run((d, m) => L.removePlaceholder(d, m, p.id));
                      router.push(href("/tree/"));
                    }
                  }}
                >
                  {t("removePerson")}
                </Button>
              )}
              {p.accountId && (
                <>
                  <Button
                    variant="dangerSoft"
                    size="sm"
                    icon={<Ban className="size-4" />}
                    onClick={() => (blocked ? run((d, m) => L.unblock(d, m, p.accountId!)) : confirm(t("block")) && run((d, m) => L.block(d, m, p.accountId!), t("blocked")))}
                  >
                    {blocked ? t("unblock") : t("block")}
                  </Button>
                  <Button variant="outline" size="sm" icon={<Flag className="size-4" />} onClick={() => setReporting(true)}>
                    {t("report")}
                  </Button>
                </>
              )}
            </div>
          </Card>
        )}
      </div>

      <Dialog open={reporting} onClose={() => setReporting(false)} title={t("report")}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (run((d, m) => L.report(d, m, { targetAccount: p.accountId ?? undefined, reason }), t("reported")) !== undefined) {
              setReporting(false);
              setReason("");
            }
          }}
        >
          <Textarea aria-label={t("reportReason")} placeholder={t("reportReason")} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button type="submit" className="w-full" disabled={!reason.trim()}>
            {t("report")}
          </Button>
        </form>
      </Dialog>
    </div>
  );
}

function LinkRow({ r, w, me, personId, trLabel }: { r: Relationship; w: World; me: string; personId: string; trLabel: string }) {
  const t = useTranslations("person");
  const href = useHref();
  const run = useAction();
  const otherId = r.personA === personId ? r.personB : r.personA;
  const other = L.getPerson(w, otherId);
  const visible = other && L.canSeePerson(w, me, otherId);
  const mine = L.responders(w, r).includes(me);
  return (
    <li className="flex flex-wrap items-center gap-2 py-2.5">
      <span className="min-w-0 flex-1 text-sm">
        <b>{trLabel}</b> · {visible ? other!.displayName : "—"}
      </span>
      <StatusBadge status={r.status === "confirmed" ? "confirmed" : "pending"} />
      {r.status === "pending" && mine && (
        <Link href={href(`/requests/?id=${r.id}`)} className={LinkButtonClass("primary", "sm")}>
          {t("confirmLink")}
        </Link>
      )}
      <Button variant="ghost" size="sm" aria-label={t("hide")} title={t("hide")} onClick={() => run((d, m) => L.hideRelationship(d, m, r.id))}>
        <EyeOff className="size-4" />
      </Button>
      <Button variant="ghost" size="sm" aria-label={t("removeLink")} title={t("removeLink")} onClick={() => confirm(t("removeLink")) && run((d, m) => L.removeRelationship(d, m, r.id))}>
        <Trash2 className="size-4" />
      </Button>
    </li>
  );
}

function InvitePanel({ w, me, personId, name, fromName }: { w: World; me: string; personId: string; name: string; fromName: string }) {
  const t = useTranslations("person");
  const tc = useTranslations("common");
  const locale = useLocale() as Language;
  const run = useAction();
  const toast = useToast();
  const inv = w.invites.find((i) => i.personId === personId && !i.usedAt && i.expiresAt > new Date().toISOString());
  const url = inv ? L.inviteUrl(inv.code, locale, siteOrigin()) : "";
  const urlOther = inv ? L.inviteUrl(inv.code, locale === "ar" ? "en" : "ar", siteOrigin()) : "";
  // Bilingual WhatsApp text (plan M4).
  const textAr = `${fromName} أضافك إلى عائلته على صِلَة. أكّد صلة القرابة: ${locale === "ar" ? url : urlOther}`;
  const textEn = `${fromName} added you to their family on Sila. Confirm how you're related: ${locale === "en" ? url : urlOther}`;
  const text = `${textAr}\n\n${textEn}`;
  return (
    <Card id="invite">
      <CardHeader icon={<UserPlus className="size-5" />} title={t("invite")} desc={t("inviteDesc", { name })} />
      {!inv ? (
        <Button icon={<UserPlus className="size-5" />} onClick={() => run((d, m) => L.createInvite(d, m, personId))}>
          {t("invite")}
        </Button>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2">
            <code className="min-w-0 flex-1 truncate text-sm" dir="ltr">
              {url}
            </code>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Button variant="teal" size="sm" icon={<MessageCircle className="size-4" />} onClick={() => openExternal(whatsappLink("", text))}>
              {t("whatsapp")}
            </Button>
            <Button variant="outline" size="sm" icon={<MessageSquare className="size-4" />} onClick={() => openExternal(smsLink(text))}>
              {t("sms")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<Copy className="size-4" />}
              onClick={async () => {
                if ((await copyText(url)) === "copied") toast(tc("copied"));
              }}
            >
              {tc("copy")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<Share2 className="size-4" />}
              onClick={async () => {
                if ((await share(text, url)) === "copied") toast(tc("copied"));
              }}
            >
              {tc("share")}
            </Button>
          </div>
          <p className="text-xs text-ink-3" dir="ltr">
            {inv.code}
          </p>
        </div>
      )}
    </Card>
  );
}
