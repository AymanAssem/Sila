"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { QrCode, Waypoints, UserPlus, SearchX } from "lucide-react";
import { AppShell } from "../AppShell";
import { Avatar, Button, Card, EmptyState, Input, LinkButtonClass, PageHeader } from "../ui";
import { KinshipBlock, PathChain, KinshipText } from "../shared";
import { useHref, useMe, useOp } from "@/lib/hooks";
import * as ops from "@/lib/ops";
import * as L from "@/lib/demo/logic";
import { storage } from "@/lib/platform";

export default function RelateScreen() {
  return (
    <AppShell>
      <RelateInner />
    </AppShell>
  );
}

function RelateInner() {
  const t = useTranslations("relate");
  const ts = useTranslations("scan");
  const tn = useTranslations("nav");
  const params = useSearchParams();
  const router = useRouter();
  const href = useHref();
  const run = useOp();
  const { w, accountId, person: me } = useMe();
  const [q, setQ] = useState("");
  const token = params.get("token");
  const withId = params.get("with");

  const target = useMemo(() => {
    if (!w || !accountId) return null;
    if (withId) return withId;
    if (token) {
      try {
        return L.scanRelate(w, accountId, token);
      } catch {
        return "invalid";
      }
    }
    return null;
  }, [w, accountId, withId, token]);

  useEffect(() => {
    if (target && target !== "invalid") storage.set("sila.explored", "1");
  }, [target]);

  if (!w || !accountId || !me) return null;
  const people = L.myPeople(w, accountId);

  if (!target) {
    const ql = q.trim().toLowerCase();
    const list = people.filter((p) => !ql || p.person.displayName.toLowerCase().includes(ql));
    return (
      <>
        <PageHeader
          title={t("title")}
          subtitle={t("subtitle")}
          icon={<Waypoints className="size-6" />}
          actions={
            <Link href={href("/scan/")} className={LinkButtonClass("outline")}>
              <QrCode className="size-5" /> {tn("scan")}
            </Link>
          }
        />
        <Card>
          <Input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("pick")} aria-label={t("pick")} className="mb-3" />
          <ul className="grid gap-2 sm:grid-cols-2">
            {list.map((r) => (
              <li key={r.person.id}>
                <button
                  type="button"
                  onClick={() => router.push(href(`/relate/?with=${r.person.id}`))}
                  className="flex w-full items-center gap-3 rounded-xl border border-line p-3 text-start hover:border-primary/40 hover:bg-surface-2/50"
                >
                  <Avatar id={r.person.id} name={r.person.displayName} minor={r.person.isMinor} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{r.person.displayName}</span>
                    <span className="block truncate text-sm text-ink-2">{r.label ? <KinshipText label={r.label} /> : "—"}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </>
    );
  }

  if (target === "invalid") {
    return (
      <Card>
        <EmptyState icon={<SearchX className="size-7" />} title={ts("invalid")} action={<Link className="font-semibold text-primary" href={href("/scan/")}>{tn("scan")}</Link>} />
      </Card>
    );
  }

  const p = L.getPerson(w, target);
  const res = L.labelFor(w, accountId, target);
  const visible = p && L.canSeePerson(w, accountId, target);
  const family = w.circles.find((c) => c.owner === accountId && c.kind === "family");
  const inMine = people.some((r) => r.person.id === target);

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} icon={<Waypoints className="size-6" />} />
      {!res ? (
        <Card>
          <EmptyState icon={<Waypoints className="size-7" />} title={t("noPath")} desc={t("noPathDesc")} />
        </Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
          <Card>
            <div className="mb-5 flex items-center gap-4">
              <Avatar id={target} name={visible ? p!.displayName : null} size={64} ring />
              <div className="min-w-0">
                <p className="truncate text-xl font-extrabold">{visible ? p!.displayName : "—"}</p>
                <p className="text-sm text-ink-2">{t("steps", { n: res.path.length })}</p>
              </div>
            </div>
            <KinshipBlock label={res.label} path={[]} me={me} large />
            {visible && !inMine && family && (
              <Button
                className="mt-5"
                icon={<UserPlus className="size-5" />}
                onClick={() => void run(ops.setCircleMember, [family.id, target, true])}
              >
                {t("addToTree")}
              </Button>
            )}
          </Card>
          <Card>
            <PathChain path={res.path} me={me} />
          </Card>
        </div>
      )}
    </>
  );
}
