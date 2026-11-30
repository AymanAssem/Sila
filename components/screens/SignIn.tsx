"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Phone, ArrowRight, Info } from "lucide-react";
import { Wordmark } from "../ui/Logo";
import { Button, Field, Input, Notice } from "../ui";
import { LanguageSwitch } from "../AppShell";
import { useAction, useHref, useMe } from "@/lib/hooks";
import { getAccount, signIn } from "@/lib/demo/logic";
import { DEMO_ACCOUNTS, DEMO_OTP } from "@/lib/demo/seed";
import { phoneSchema } from "@/lib/validation/schemas";
import { IS_DEMO } from "@/lib/config";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.9-5.5 3.9-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.3 14.6 2.3 12 2.3 6.7 2.3 2.4 6.6 2.4 12s4.3 9.7 9.6 9.7c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z" />
    </svg>
  );
}
function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
      <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9-1.2-1.8-3.1-2-3.7-2-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9-1.7 0-3.3 1-4.2 2.6-1.8 3.1-.5 7.7 1.3 10.2.9 1.2 1.9 2.6 3.2 2.6 1.3-.1 1.8-.8 3.3-.8 1.6 0 2 .8 3.4.8 1.4 0 2.3-1.3 3.1-2.5 1-1.4 1.4-2.8 1.4-2.9 0 0-2.7-1-2.7-4.1zM13.9 5c.7-.9 1.2-2 1-3.2-1 0-2.3.7-3 1.6-.7.8-1.2 2-1.1 3.1 1.2.1 2.3-.6 3.1-1.5z" />
    </svg>
  );
}

export default function SignInScreen() {
  const t = useTranslations("auth");
  const tl = useTranslations("legal");
  const tc = useTranslations("common");
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const href = useHref();
  const run = useAction();
  const { w, ready, account, person } = useMe();
  const [step, setStep] = useState<"choose" | "phone" | "code">("choose");
  const [phone, setPhone] = useState("+20 ");
  const [normalized, setNormalized] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  const go = (accId: string) => {
    const hasPerson = !!(w && getAccount(w, accId)?.personId);
    if (next) router.push(href(next));
    else router.push(href(hasPerson ? "/" : "/onboarding/"));
  };

  useEffect(() => {
    if (ready && account && person && !next) router.replace(href("/"));
  }, [ready, account, person, next, router, href]);

  const sendCode = (e: React.FormEvent) => {
    e.preventDefault();
    const r = phoneSchema.safeParse(phone);
    if (!r.success) return setError(t("invalidPhone"));
    setError(null);
    setNormalized(r.data);
    setStep("code");
  };

  const verify = (e: React.FormEvent) => {
    e.preventDefault();
    if (code.trim() !== DEMO_OTP) return setError(t("invalidCode", { code: DEMO_OTP }));
    const acc = run((d) => signIn(d, normalized));
    if (acc) go(acc.id);
  };

  const provider = () => {
    const fake = `+2015${Math.floor(10_000_000 + Math.random() * 89_999_999)}`;
    const acc = run((d) => signIn(d, fake));
    if (acc) go(acc.id);
  };

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="mx-auto flex w-full max-w-6xl items-center px-4 py-5">
        <Link href={href("/welcome/")} aria-label="SILA">
          <Wordmark size="sm" />
        </Link>
        <div className="flex-1" />
        <LanguageSwitch className="text-ink-2 hover:bg-surface-2" />
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 pb-16 pt-4">
        <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-xl shadow-deep/5 sm:p-8">
          <div aria-hidden className="pointer-events-none absolute -end-16 -top-16 size-48 rounded-full bg-gradient-to-br from-primary/15 to-teal/20" />
          <h1 className="relative text-2xl font-extrabold">{t("title")}</h1>
          <p className="relative mt-1 text-ink-2">{t("subtitle")}</p>

          {step === "choose" && (
            <div className="relative mt-6 space-y-3">
              <Button variant="outline" className="w-full justify-start" size="lg" icon={<GoogleIcon />} onClick={provider}>
                <span className="flex-1 text-start">{t("google")}</span>
                <ArrowRight className="flip-rtl size-4" aria-hidden />
              </Button>
              <Button variant="primary" className="w-full justify-start !bg-deep" size="lg" icon={<AppleIcon />} onClick={provider}>
                <span className="flex-1 text-start">{t("apple")}</span>
                <ArrowRight className="flip-rtl size-4" aria-hidden />
              </Button>
              <Button variant="outline" className="w-full justify-start" size="lg" icon={<Phone className="size-5 text-primary" />} onClick={() => setStep("phone")}>
                <span className="flex-1 text-start">{t("phone")}</span>
                <ArrowRight className="flip-rtl size-4" aria-hidden />
              </Button>
              {IS_DEMO && (
                <>
                  <Notice icon={<Info className="size-4" />}>{t("providerDemo")}</Notice>
                  <div className="flex items-center gap-3 py-1 text-xs font-semibold text-ink-3">
                    <span className="h-px flex-1 bg-line" />
                    {t("or")}
                    <span className="h-px flex-1 bg-line" />
                  </div>
                  <Button
                    variant="teal"
                    size="lg"
                    className="w-full"
                    onClick={() => {
                      const acc = run((d) => signIn(d, DEMO_ACCOUNTS[0].phone));
                      if (acc) go(acc.id);
                    }}
                  >
                    {t("demoAs")}
                  </Button>
                </>
              )}
            </div>
          )}

          {step === "phone" && (
            <form onSubmit={sendCode} className="relative mt-6 space-y-4" noValidate>
              <Field label={t("phoneLabel")} hint={t("phoneHint")} error={error} htmlFor="phone">
                <Input
                  id="phone"
                  inputMode="tel"
                  autoComplete="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoFocus
                />
              </Field>
              <Button type="submit" size="lg" className="w-full">
                {t("sendCode")}
              </Button>
              <Button variant="ghost" className="w-full" onClick={() => setStep("choose")}>
                {tc("back")}
              </Button>
            </form>
          )}

          {step === "code" && (
            <form onSubmit={verify} className="relative mt-6 space-y-4" noValidate>
              <p className="text-sm text-ink-2">{t("codeSent", { phone: normalized })}</p>
              {IS_DEMO && <Notice icon={<Info className="size-4" />}>{t("demoCode", { code: DEMO_OTP })}</Notice>}
              <Field label={t("codeLabel")} error={error} htmlFor="otp">
                <Input
                  id="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  dir="ltr"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  className="text-center text-2xl tracking-[0.5em]"
                  autoFocus
                />
              </Field>
              <Button type="submit" size="lg" className="w-full" disabled={code.length !== 6}>
                {t("verify")}
              </Button>
              <Button variant="ghost" className="w-full" onClick={() => setStep("phone")}>
                {t("changeNumber")}
              </Button>
            </form>
          )}
          <p className="relative mt-6 text-center text-xs text-ink-3">
            {t("terms")}{" "}
            <Link className="underline" href={href("/legal/terms/")}>
              {tl("termsTitle")}
            </Link>{" "}
            ·{" "}
            <Link className="underline" href={href("/legal/privacy/")}>
              {tl("privacyTitle")}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
