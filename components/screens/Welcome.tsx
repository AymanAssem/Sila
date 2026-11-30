"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, Briefcase, Heart, HandHeart, Layers, Network, ShieldCheck, Users, PhoneCall, MessageSquareOff } from "lucide-react";
import { Wordmark, LogoMark } from "../ui/Logo";
import { LinkButtonClass } from "../ui";
import { LanguageSwitch } from "../AppShell";
import { useAction, useHref, useMe } from "@/lib/hooks";
import { signIn } from "@/lib/demo/logic";
import { DEMO_ACCOUNTS } from "@/lib/demo/seed";
import { IS_DEMO } from "@/lib/config";

export default function WelcomeScreen() {
  const t = useTranslations("landing");
  const tb = useTranslations("brand");
  const tm = useTranslations("me");
  const href = useHref();
  const router = useRouter();
  const run = useAction();
  const { account, person, ready } = useMe();

  useEffect(() => {
    if (ready && account && person) router.replace(href("/"));
  }, [ready, account, person, router, href]);

  const exploreDemo = () => {
    if (run((w) => signIn(w, DEMO_ACCOUNTS[0].phone))) router.push(href("/"));
  };

  return (
    <div className="min-h-dvh overflow-x-hidden bg-canvas">
      <header className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-5">
        <Wordmark />
        <div className="flex-1" />
        <nav className="hidden items-center gap-1 md:flex">
          <a href="#how" className="rounded-xl px-3 py-2 font-semibold text-ink-2 hover:bg-surface-2">
            {t("how")}
          </a>
          <a href="#privacy" className="rounded-xl px-3 py-2 font-semibold text-ink-2 hover:bg-surface-2">
            {t("privacy")}
          </a>
        </nav>
        <LanguageSwitch className="text-ink-2 hover:bg-surface-2" />
        <Link href={href("/signin/")} className={`${LinkButtonClass("outline", "sm")} hidden sm:inline-flex`}>
          {t("signIn")}
        </Link>
        <Link href={href("/signin/")} className={LinkButtonClass("primary", "sm")}>
          {t("getStarted")}
        </Link>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-6 lg:grid-cols-[1.05fr_1fr] lg:pt-12">
          <div>
            <h1 className="text-[2.6rem] font-extrabold leading-[1.08] tracking-tight text-ink sm:text-6xl">
              {t("heroA")}
              <br />
              <span className="text-primary">{t("heroB")}</span>
              <br />
              <span className="text-primary">{t("heroC")}</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-2 sm:text-xl">{t("lead")}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href={href("/signin/")} className={LinkButtonClass("primary", "lg")}>
                {t("create")} <ArrowRight className="flip-rtl size-5" aria-hidden />
              </Link>
              {IS_DEMO && (
                <button type="button" onClick={exploreDemo} className={LinkButtonClass("outline", "lg")}>
                  {t("explore")}
                </button>
              )}
            </div>
            <p className="mt-4 text-sm font-semibold text-ink-3">{t("platforms")}</p>
          </div>
          <HeroCircles />
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-14 md:grid-cols-3" aria-label={tb("tagline")}>
          {[
            { icon: <Layers className="size-8" />, title: t("pillar1"), desc: t("pillar1Desc") },
            { icon: <LogoMark size={40} />, title: t("pillar2"), desc: t("pillar2Desc") },
            { icon: <HandHeart className="size-8" />, title: t("pillar3"), desc: t("pillar3Desc") },
          ].map((p) => (
            <div key={p.title} className="flex gap-4 rounded-2xl border border-line bg-surface p-5 shadow-sm">
              <div className="text-primary">{p.icon}</div>
              <div>
                <h2 className="text-lg font-extrabold">{p.title}</h2>
                <p className="mt-1 text-ink-2">{p.desc}</p>
              </div>
            </div>
          ))}
        </section>

        <section id="how" className="bg-surface py-14">
          <div className="mx-auto max-w-6xl px-4">
            <h2 className="mb-8 text-3xl font-extrabold">{t("stepsTitle")}</h2>
            <ol className="grid gap-6 md:grid-cols-3">
              {[
                { n: "01", icon: <Users className="size-6" />, title: t("step1"), desc: t("step1Desc") },
                { n: "02", icon: <Network className="size-6" />, title: t("step2"), desc: t("step2Desc") },
                { n: "03", icon: <PhoneCall className="size-6" />, title: t("step3"), desc: t("step3Desc") },
              ].map((s) => (
                <li key={s.n} className="rounded-2xl bg-canvas p-5">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="grid size-11 place-items-center rounded-full bg-primary font-extrabold text-white">{s.n}</span>
                    <span className="text-teal">{s.icon}</span>
                  </div>
                  <h3 className="text-lg font-bold">{s.title}</h3>
                  <p className="mt-1 text-ink-2">{s.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="privacy" className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-2">
          <div className="rounded-3xl bg-sidebar p-7 text-white">
            <ShieldCheck className="mb-3 size-10 text-teal" aria-hidden />
            <h2 className="text-2xl font-extrabold">{t("privacy")}</h2>
            <ul className="mt-4 space-y-3 text-sidebar-ink">
              <PrivacyRules />
            </ul>
          </div>
          <div className="rounded-3xl border border-line bg-surface p-7">
            <MessageSquareOff className="mb-3 size-10 text-action" aria-hidden />
            <h2 className="text-2xl font-extrabold">{t("notChat")}</h2>
            <p className="mt-3 text-lg text-ink-2">{t("notChatDesc")}</p>
            <p className="mt-6 text-2xl font-extrabold text-gradient">{tb("tagline")}</p>
          </div>
        </section>
      </main>

      <footer className="border-t border-line py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-4 text-sm text-ink-2">
          <Wordmark size="sm" />
          <span className="flex-1">{t("footer")}</span>
          <Link href={href("/legal/privacy/")} className="font-semibold hover:text-primary">
            {tm("privacyPolicy")}
          </Link>
          <Link href={href("/legal/terms/")} className="font-semibold hover:text-primary">
            {tm("terms")}
          </Link>
        </div>
      </footer>
    </div>
  );
}

function PrivacyRules() {
  const t = useTranslations("privacy");
  return (
    <>
      {["rule1", "rule2", "rule3"].map((k) => (
        <li key={k} className="flex gap-2">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden />
          {t(k)}
        </li>
      ))}
    </>
  );
}

function HeroCircles() {
  const tk = useTranslations("circleKind");
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[520px]" aria-hidden>
      <div className="absolute inset-[6%] rounded-full border border-dashed border-teal/40" />
      <div className="absolute start-[25%] top-[6%] grid size-[50%] place-items-center rounded-full bg-gradient-to-br from-primary/25 to-primary/5 backdrop-blur">
        <span className="-mt-[30%] flex flex-col items-center font-bold text-deep">
          <Users className="mb-1 size-8" />
          {tk("family")}
        </span>
      </div>
      <div className="absolute start-[8%] top-[36%] grid size-[50%] place-items-center rounded-full bg-gradient-to-br from-[#3A7BFF]/25 to-[#3A7BFF]/5">
        <span className="-ms-[25%] mt-[15%] flex flex-col items-center font-bold text-deep">
          <Heart className="mb-1 size-8" />
          {tk("friends")}
        </span>
      </div>
      <div className="absolute end-[8%] top-[36%] grid size-[50%] place-items-center rounded-full bg-gradient-to-br from-teal/30 to-mint/30">
        <span className="-me-[25%] mt-[15%] flex flex-col items-center font-bold text-deep">
          <Briefcase className="mb-1 size-8" />
          {tk("work")}
        </span>
      </div>
      <div className="absolute start-1/2 top-[49%] grid size-24 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-white shadow-xl rtl:translate-x-1/2 dark:bg-surface">
        <LogoMark size={64} />
      </div>
      {[
        [8, 22],
        [86, 18],
        [92, 52],
        [80, 86],
        [16, 80],
        [48, 96],
      ].map(([x, y], i) => (
        <span
          key={i}
          className="absolute grid size-11 place-items-center rounded-full border border-line bg-surface text-primary shadow-md"
          style={{ insetInlineStart: `${x}%`, top: `${y}%`, transform: "translate(-50%,-50%)" }}
        >
          <Users className="size-5" />
        </span>
      ))}
    </div>
  );
}
