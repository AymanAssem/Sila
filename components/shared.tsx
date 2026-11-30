"use client";
import Link from "next/link";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, Calculator, ChevronDown, ChevronRight } from "lucide-react";
import type { KinshipLabel } from "@/lib/kinship";
import { KINSHIP } from "@/lib/kinship";
import type { Circle, Person } from "@/lib/model";
import type { NodeStatus, PathNode } from "@/lib/demo/logic";
import { Avatar, StatusBadge, cx } from "./ui";
import { useHref } from "@/lib/hooks";

export function useCircleName() {
  const t = useTranslations("circleKind");
  return (c: Circle) => (c.kind === "custom" ? c.name : t(c.kind));
}

/** Primary label in the UI language; the other language shown smaller. */
export function KinshipText({ label, className }: { label: KinshipLabel; className?: string }) {
  const locale = useLocale();
  const primary = locale === "ar" ? label.ar : label.en;
  return <span className={className}>{primary}</span>;
}

export function CalculatedTag() {
  const t = useTranslations("common");
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-primary">
      <Calculator className="size-3" aria-hidden /> {t("calculated")}
    </span>
  );
}

export function PathChain({ path, me }: { path: PathNode[]; me: Person }) {
  const t = useTranslations("relate");
  const tc = useTranslations("common");
  const href = useHref();
  return (
    <ol className="relative flex flex-col items-stretch gap-0">
      <li className="flex items-center gap-3 rounded-2xl bg-primary/8 p-3">
        <Avatar id={me.id} name={me.displayName} size={40} ring />
        <span className="font-bold">{t("you")}</span>
      </li>
      {path.map((n, i) => (
        <li key={`${n.personId}${i}`} className="flex flex-col">
          <div className="flex items-center gap-2 py-1.5 ps-6 text-xs font-semibold text-ink-3">
            <ArrowDown className="size-4 text-teal" aria-hidden />
            {t(`step_${n.step}`)}
          </div>
          {n.name ? (
            <Link href={href(`/person/?id=${n.personId}`)} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3 hover:border-primary/40">
              <Avatar id={n.personId} name={n.name} size={40} />
              <span className="font-semibold">{n.name}</span>
            </Link>
          ) : (
            <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-surface-2/60 p-3 text-ink-2">
              <Avatar id={n.personId} name={null} size={40} />
              <span className="font-semibold italic">{tc("aRelative")}</span>
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Label + Calculated tag + expandable path (plan §6.7). */
export function KinshipBlock({ label, path, me, large }: { label: KinshipLabel; path: PathNode[]; me: Person; large?: boolean }) {
  const tc = useTranslations("common");
  const tr = useTranslations("relate");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const eg = label.code ? KINSHIP[label.code]?.arEg : undefined;
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <span className={cx("font-extrabold text-ink", large ? "text-3xl" : "text-lg")} lang={locale}>
          {locale === "ar" ? label.ar : label.en}
        </span>
        <CalculatedTag />
      </div>
      <p className="mt-1 text-sm text-ink-2" lang={locale === "ar" ? "en" : "ar"} dir={locale === "ar" ? "ltr" : "rtl"}>
        {locale === "ar" ? label.en : label.ar}
      </p>
      {eg && (
        <p className="mt-0.5 text-xs text-ink-3">
          {tr("egyptian")}: <span lang="ar">{eg}</span>
        </p>
      )}
      {path.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="mt-2 inline-flex min-h-9 items-center gap-1 text-sm font-semibold text-primary"
          >
            <ChevronDown className={cx("size-4 transition-transform", open && "rotate-180")} aria-hidden />
            {open ? tc("hidePath") : tc("showPath")} · {tr("steps", { n: path.length })}
          </button>
          {open && (
            <div className="mt-2">
              <PathChain path={path} me={me} />
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function PersonRowLink({
  person,
  label,
  status,
  sub,
  right,
}: {
  person: Person;
  label?: KinshipLabel | null;
  status?: NodeStatus;
  sub?: string;
  right?: React.ReactNode;
}) {
  const href = useHref();
  const tc = useTranslations("common");
  return (
    <div className="flex items-center gap-3 py-2.5">
      <Link href={href(`/person/?id=${person.id}`)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl">
        <Avatar id={person.id} name={person.displayName} minor={person.isMinor} deceased={person.isDeceased} size={46} />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-bold text-ink">{person.displayName}</span>
          <span className="block truncate text-sm text-ink-2">
            {label ? <KinshipText label={label} /> : sub}
            {label && sub ? ` · ${sub}` : ""}
            {person.isDeceased ? ` · ${tc("deceased")}` : ""}
          </span>
        </span>
      </Link>
      {status && <StatusBadge status={status} />}
      {right}
      <ChevronRight className="flip-rtl size-4 shrink-0 text-ink-3" aria-hidden />
    </div>
  );
}
