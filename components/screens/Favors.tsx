"use client";
import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { HandHeart, Plus, CheckCircle2, Clock, XCircle, Hourglass } from "lucide-react";
import { AppShell } from "../AppShell";
import { Avatar, Badge, Card, EmptyState, LinkButtonClass, PageHeader, Segmented } from "../ui";
import { useHref, useMe, useRelTime } from "@/lib/hooks";
import { canSeeFavor, personOfAccount, visibleAnswers } from "@/lib/demo/logic";
import type { Favor, FavorStatus, World } from "@/lib/model";

export function FavorStatusBadge({ status }: { status: FavorStatus }) {
  const t = useTranslations("favors");
  const map = {
    open: { tone: "primary" as const, icon: <Clock className="size-3.5" aria-hidden /> },
    helped: { tone: "success" as const, icon: <CheckCircle2 className="size-3.5" aria-hidden /> },
    expired: { tone: "neutral" as const, icon: <Hourglass className="size-3.5" aria-hidden /> },
    cancelled: { tone: "danger" as const, icon: <XCircle className="size-3.5" aria-hidden /> },
  }[status];
  return (
    <Badge tone={map.tone} icon={map.icon}>
      {t(`status_${status}`)}
    </Badge>
  );
}

export default function FavorsScreen() {
  return (
    <AppShell>
      <FavorsInner />
    </AppShell>
  );
}

function FavorsInner() {
  const t = useTranslations("favors");
  const { w, accountId } = useMe();
  const href = useHref();
  const [tab, setTab] = useState<"mine" | "forMe">("mine");
  if (!w || !accountId) return null;
  const mine = w.favors.filter((f) => f.requester === accountId);
  const forMe = w.favors.filter((f) => f.requester !== accountId && canSeeFavor(w, accountId, f));
  const list = tab === "mine" ? mine : forMe;
  return (
    <>
      <PageHeader
        title={t("title")}
        icon={<HandHeart className="size-6" />}
        actions={
          <Link href={href("/ask/")} className={LinkButtonClass("primary")}>
            <Plus className="size-5" /> {t("new")}
          </Link>
        }
      />
      <Segmented
        className="mb-4"
        label={t("title")}
        value={tab}
        onChange={setTab}
        options={[
          { value: "mine", label: `${t("mine")} (${mine.length})` },
          { value: "forMe", label: `${t("forMe")} (${forMe.length})` },
        ]}
      />
      {list.length === 0 ? (
        <Card>
          <EmptyState
            icon={<HandHeart className="size-7" />}
            title={tab === "mine" ? t("emptyMine") : t("emptyForMe")}
            action={
              tab === "mine" ? (
                <Link href={href("/ask/")} className={LinkButtonClass("primary")}>
                  {t("new")}
                </Link>
              ) : undefined
            }
          />
        </Card>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {list.map((f) => (
            <li key={f.id}>
              <FavorCard f={f} w={w} me={accountId} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function FavorCard({ f, w, me }: { f: Favor; w: World; me: string }) {
  const t = useTranslations("favors");
  const tcat = useTranslations("category");
  const href = useHref();
  const rel = useRelTime();
  const requester = personOfAccount(w, f.requester);
  const answers = visibleAnswers(w, me, f);
  return (
    <Link href={href(`/favor/?id=${f.id}`)} className="block h-full rounded-2xl border border-line bg-surface p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40">
      <div className="mb-2 flex items-center gap-2">
        <Avatar id={requester?.id ?? f.requester} name={requester?.displayName ?? null} size={32} />
        <span className="min-w-0 flex-1 truncate text-sm font-semibold">{requester?.displayName}</span>
        <FavorStatusBadge status={f.status} />
      </div>
      <p dir="auto" className="line-clamp-3 text-start font-semibold text-ink">{f.body}</p>
      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-3">
        <span>{tcat(f.category)}</span>
        {f.city && <span>{f.city}</span>}
        {f.status === "open" && <span>{t("expires", { when: rel(f.expiresAt) })}</span>}
        {f.requester === me && <span>{t("answers", { n: answers.length })}</span>}
      </div>
    </Link>
  );
}
