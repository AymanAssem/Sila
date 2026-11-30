"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Check, Lock, MailOpen, X } from "lucide-react";
import { Wordmark } from "../ui/Logo";
import { Avatar, Button, EmptyState, LinkButtonClass, Notice } from "../ui";
import { KinshipText } from "../shared";
import { LanguageSwitch } from "../AppShell";
import { useAction, useHref, useMe } from "@/lib/hooks";
import * as L from "@/lib/demo/logic";
import { useToast } from "../providers";

export default function InviteScreen() {
  const t = useTranslations("invite");
  const tp = useTranslations("privacy");
  const code = useSearchParams().get("code") ?? "";
  const { w, account } = useMe();
  const href = useHref();
  const router = useRouter();
  const run = useAction();
  const toast = useToast();
  const [dismissed, setDismissed] = useState(false);

  const inv = w ? L.findInvite(w, code) : undefined;
  const inviter = w && inv ? L.personOfAccount(w, inv.createdBy) : undefined;
  const placeholder = w && inv ? L.getPerson(w, inv.personId) : undefined;
  const label = w && inv && placeholder ? L.labelFor(w, inv.createdBy, placeholder.id)?.label : undefined;
  const problem = !w ? null : !inv ? "notFound" : inv.usedAt ? "used" : inv.expiresAt <= new Date().toISOString() ? "expired" : null;

  const claim = () => {
    const p = run((d, m) => L.claimInvite(d, m, code), t("claimed", { name: inviter?.displayName ?? "" }));
    if (p) router.push(href(account?.isAdultConfirmed ? "/requests/" : "/onboarding/"));
  };

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="mx-auto flex w-full max-w-6xl items-center px-4 py-5">
        <Link href={href("/welcome/")}>
          <Wordmark size="sm" />
        </Link>
        <div className="flex-1" />
        <LanguageSwitch className="text-ink-2 hover:bg-surface-2" />
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-16">
        <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 text-center shadow-xl shadow-deep/5 sm:p-8">
          <div aria-hidden className="absolute inset-x-0 top-0 h-28 bg-gradient-to-br from-primary/15 via-teal/15 to-mint/40" />
          {!w ? null : problem ? (
            <EmptyState icon={<MailOpen className="size-7" />} title={t(problem as "notFound")} />
          ) : dismissed ? (
            <EmptyState icon={<Check className="size-7" />} title={t("notMeDone")} />
          ) : (
            <div className="relative">
              <p className="pt-2 text-sm font-bold uppercase tracking-wide text-primary">{t("title")}</p>
              <div className="mt-4 flex justify-center">
                <Avatar id={inviter?.id ?? "x"} name={inviter?.displayName ?? null} size={84} ring />
              </div>
              <h1 className="mt-3 text-xl font-extrabold">{t("byLine", { name: inviter?.displayName ?? "" })}</h1>
              {label && placeholder && (
                <div className="mt-4 rounded-2xl bg-surface-2/70 p-4">
                  <p className="text-sm text-ink-2">{t("claimAs")}</p>
                  <p className="mt-1 text-lg font-bold">{placeholder.displayName}</p>
                  <p className="text-ink-2">
                    <KinshipText label={label} /> · {inviter?.displayName}
                  </p>
                </div>
              )}
              <div className="mt-6 flex flex-col gap-2">
                {account ? (
                  <Button size="lg" icon={<Check className="size-5" />} onClick={claim}>
                    {t("confirm")}
                  </Button>
                ) : (
                  <Link href={href(`/signin/?next=${encodeURIComponent(`/invite/?code=${code}`)}`)} className={LinkButtonClass("primary", "lg")}>
                    {t("signInToConfirm")}
                  </Link>
                )}
                <Button
                  variant="ghost"
                  icon={<X className="size-4" />}
                  onClick={() => {
                    setDismissed(true);
                    toast(t("notMeDone"));
                  }}
                >
                  {t("notMe")}
                </Button>
              </div>
              <div className="mt-5 text-start">
                <Notice icon={<Lock className="size-4" />}>{tp("rule2")}</Notice>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
