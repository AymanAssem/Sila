"use client";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { Briefcase, Heart, List, Map as MapIcon, Pencil, Plus, Trash2, Users, UserPlus, Sparkles } from "lucide-react";
import { AppShell } from "../AppShell";
import { Avatar, Button, Card, Dialog, EmptyState, Input, PageHeader, Segmented } from "../ui";
import { CirclesMap } from "../CirclesMap";
import { PersonRowLink, useCircleName } from "../shared";
import { useAction, useMe } from "@/lib/hooks";
import { createCircle, deleteCircle, myPeople, renameCircle, setCircleMember } from "@/lib/demo/logic";
import type { Circle } from "@/lib/model";

const ICON: Record<Circle["kind"], React.ReactNode> = {
  family: <Users className="size-5" />,
  friends: <Heart className="size-5" />,
  work: <Briefcase className="size-5" />,
  custom: <Sparkles className="size-5" />,
};

export default function CirclesScreen() {
  return (
    <AppShell>
      <CirclesInner />
    </AppShell>
  );
}

function CirclesInner() {
  const t = useTranslations("circles");
  const tc = useTranslations("common");
  const { w, accountId } = useMe();
  const run = useAction();
  const name = useCircleName();
  const [view, setView] = useState<"map" | "list">("map");
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<Circle | null>(null);
  const [rename, setRename] = useState("");
  const [members, setMembers] = useState<Circle | null>(null);
  const people = useMemo(() => (w && accountId ? myPeople(w, accountId) : []), [w, accountId]);
  if (!w || !accountId) return null;
  const circles = w.circles.filter((c) => c.owner === accountId);
  const membersOf = (c: Circle) =>
    w.circleMembers
      .filter((m) => m.circleId === c.id)
      .map((m) => people.find((p) => p.person.id === m.personId))
      .filter((p): p is NonNullable<typeof p> => !!p);
  const overlap = people.filter((p) => p.circles.length > 1).length;

  return (
    <>
      <PageHeader
        title={t("title")}
        subtitle={t("subtitle")}
        actions={
          <>
            <Segmented
              label={t("map")}
              value={view}
              onChange={setView}
              options={[
                { value: "map", label: t("map"), icon: <MapIcon className="size-4" /> },
                { value: "list", label: t("list"), icon: <List className="size-4" /> },
              ]}
            />
            <Button icon={<Plus className="size-5" />} onClick={() => setCreating(true)}>
              {t("new")}
            </Button>
          </>
        }
      />
      {view === "map" && (
        <div className="mb-5">
          <CirclesMap data={circles.map((c) => ({ circle: c, members: membersOf(c).map((r) => r.person) }))} height={560} />
          <p className="mt-2 text-sm text-ink-2">{t("overlap", { n: overlap })}</p>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {circles.map((c) => {
          const ms = membersOf(c);
          return (
            <Card key={c.id}>
              <div className="mb-3 flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-mint/60 text-teal dark:bg-mint">{ICON[c.kind]}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate text-lg font-bold">{name(c)}</h2>
                  <p className="text-sm text-ink-2">{tc("people", { n: ms.length })}</p>
                </div>
                <Button variant="ghost" size="sm" aria-label={t("addMembers")} onClick={() => setMembers(c)}>
                  <UserPlus className="size-5" />
                </Button>
                {c.kind === "custom" && (
                  <>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t("rename")}
                      onClick={() => {
                        setEditing(c);
                        setRename(c.name);
                      }}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={tc("delete")}
                      onClick={() => {
                        if (confirm(t("deleteConfirm"))) run((d, me) => deleteCircle(d, me, c.id));
                      }}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </>
                )}
              </div>
              {ms.length === 0 ? (
                <p className="py-4 text-center text-sm text-ink-3">{t("empty")}</p>
              ) : (
                <div className="flex -space-x-2 rtl:space-x-reverse">
                  {ms.slice(0, 9).map((m) => (
                    <span key={m.person.id} className="rounded-full ring-2 ring-surface" title={m.person.displayName}>
                      <Avatar id={m.person.id} name={m.person.displayName} minor={m.person.isMinor} size={38} />
                    </span>
                  ))}
                  {ms.length > 9 && <span className="grid size-[38px] place-items-center rounded-full bg-surface-2 text-xs font-bold ring-2 ring-surface">+{ms.length - 9}</span>}
                </div>
              )}
              {view === "list" && ms.length > 0 && (
                <ul className="mt-3 divide-y divide-line">
                  {ms.map((m) => (
                    <li key={m.person.id}>
                      <PersonRowLink person={m.person} label={m.label} status={m.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          );
        })}
      </div>

      <Dialog open={creating} onClose={() => setCreating(false)} title={t("new")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (run((d, me) => createCircle(d, me, newName))) {
              setNewName("");
              setCreating(false);
            }
          }}
          className="space-y-3"
        >
          <Input aria-label={t("namePlaceholder")} placeholder={t("namePlaceholder")} value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} autoFocus />
          <Button type="submit" className="w-full" disabled={!newName.trim()}>
            {tc("save")}
          </Button>
        </form>
      </Dialog>

      <Dialog open={!!editing} onClose={() => setEditing(null)} title={t("rename")}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editing && run((d, me) => renameCircle(d, me, editing.id, rename)) !== undefined) setEditing(null);
          }}
          className="space-y-3"
        >
          <Input aria-label={t("namePlaceholder")} value={rename} onChange={(e) => setRename(e.target.value)} maxLength={40} autoFocus />
          <Button type="submit" className="w-full">
            {tc("save")}
          </Button>
        </form>
      </Dialog>

      <Dialog open={!!members} onClose={() => setMembers(null)} title={members ? `${t("members")} · ${name(members)}` : ""}>
        {people.length === 0 ? (
          <EmptyState icon={<Users className="size-7" />} title={t("empty")} />
        ) : (
          <ul className="divide-y divide-line">
            {people.map((p) => {
              const on = !!members && w.circleMembers.some((m) => m.circleId === members.id && m.personId === p.person.id);
              return (
                <li key={p.person.id}>
                  <label className="flex min-h-14 items-center gap-3">
                    <Avatar id={p.person.id} name={p.person.displayName} minor={p.person.isMinor} size={38} />
                    <span className="flex-1 font-semibold">{p.person.displayName}</span>
                    <input
                      type="checkbox"
                      className="size-5"
                      checked={on}
                      onChange={(e) => members && run((d, me) => setCircleMember(d, me, members.id, p.person.id, e.target.checked))}
                    />
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </Dialog>
    </>
  );
}
