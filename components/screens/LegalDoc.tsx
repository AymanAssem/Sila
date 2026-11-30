"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { AlertTriangle } from "lucide-react";
import { Wordmark } from "../ui/Logo";
import { LanguageSwitch } from "../AppShell";
import { Notice } from "../ui";
import { useHref } from "@/lib/hooks";

export type Section = { h: string; p: string[] };

export function LegalDoc({ kind, ar, en }: { kind: "privacy" | "terms"; ar: Section[]; en: Section[] }) {
  const t = useTranslations("legal");
  const locale = useLocale();
  const href = useHref();
  const sections = locale === "ar" ? ar : en;
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="mx-auto flex max-w-3xl items-center px-4 py-5">
        <Link href={href("/")}>
          <Wordmark size="sm" />
        </Link>
        <div className="flex-1" />
        <LanguageSwitch className="text-ink-2 hover:bg-surface-2" />
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-16">
        <article className="rounded-3xl border border-line bg-surface p-6 sm:p-10">
          <h1 className="text-3xl font-extrabold">{kind === "privacy" ? t("privacyTitle") : t("termsTitle")}</h1>
          <p className="mt-1 text-sm text-ink-3">{t("updated", { date: "2026-11-30" })}</p>
          <div className="my-5">
            <Notice tone="warning" icon={<AlertTriangle className="size-5" />}>
              {t("draft")}
            </Notice>
          </div>
          {sections.map((s) => (
            <section key={s.h} className="mt-6">
              <h2 className="text-xl font-bold">{s.h}</h2>
              {s.p.map((x, i) => (
                <p key={i} className="mt-2 leading-relaxed text-ink-2">
                  {x}
                </p>
              ))}
            </section>
          ))}
        </article>
      </main>
    </div>
  );
}
