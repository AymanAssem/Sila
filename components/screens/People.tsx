"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus, Search, Users } from "lucide-react";
import { AppShell } from "../AppShell";
import { Button, Card, Chip, EmptyState, Input, PageHeader } from "../ui";
import { PersonRowLink, useCircleName } from "../shared";
import { AddRelativeDialog } from "../AddRelativeDialog";
import { useMe } from "@/lib/hooks";
import { myPeople } from "@/lib/demo/logic";

export default function PeopleScreen() {
  return (
    <AppShell>
      <PeopleInner />
    </AppShell>
  );
}

function PeopleInner() {
  const t = useTranslations("people");
  const ts = useTranslations("status");
  const { w, accountId } = useMe();
  const circleName = useCircleName();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<string>("all");
  const [adding, setAdding] = useState(false);
  const rows = useMemo(() => (w && accountId ? myPeople(w, accountId) : []), [w, accountId]);
  if (!w || !accountId) return null;
  const circles = w.circles.filter((c) => c.owner === accountId);
  const ql = q.trim().toLowerCase();
  const shown = rows.filter((r) => {
    if (ql && !r.person.displayName.toLowerCase().includes(ql) && !(r.label && (r.label.ar.includes(q.trim()) || r.label.en.toLowerCase().includes(ql)))) return false;
    if (filter === "all") return true;
    if (filter === "pending") return r.status === "pending" || r.status === "invited";
    if (filter === "confirmed") return r.status === "confirmed";
    return r.circles.some((c) => c.id === filter);
  });

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <Button icon={<Plus className="size-5" />} onClick={() => setAdding(true)}>
            {t("add")}
          </Button>
        }
      />
      <div className="mb-4 flex flex-col gap-3">
        <label className="relative block">
          <span className="sr-only">{t("find")}</span>
          <Search className="pointer-events-none absolute start-3.5 top-1/2 size-5 -translate-y-1/2 text-ink-3" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("find")} className="ps-11" type="search" />
        </label>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label={t("filterAll")}>
          <Chip selected={filter === "all"} onClick={() => setFilter("all")}>
            {t("filterAll")}
          </Chip>
          {circles.map((c) => (
            <Chip key={c.id} selected={filter === c.id} onClick={() => setFilter(c.id)}>
              {circleName(c)}
            </Chip>
          ))}
          <Chip selected={filter === "confirmed"} onClick={() => setFilter("confirmed")}>
            {ts("confirmed")}
          </Chip>
          <Chip selected={filter === "pending"} onClick={() => setFilter("pending")}>
            {ts("pending")}
          </Chip>
        </div>
      </div>
      <Card>
        {shown.length === 0 ? (
          <EmptyState icon={<Users className="size-7" />} title={t("empty")} desc={t("emptyDesc")} />
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((r) => (
              <li key={r.person.id}>
                <PersonRowLink person={r.person} label={r.label} status={r.status} sub={r.circles.map(circleName).join(" · ")} />
              </li>
            ))}
          </ul>
        )}
      </Card>
      <AddRelativeDialog open={adding} onClose={() => setAdding(false)} candidates={rows.map((r) => r.person)} />
    </>
  );
}
