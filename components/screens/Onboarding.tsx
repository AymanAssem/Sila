"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { Check, Lock, ShieldCheck, Users, UsersRound, Plus, Trash2 } from "lucide-react";
import { Wordmark } from "../ui/Logo";
import { Button, Field, Input, Segmented, cx } from "../ui";
import { LanguageSwitch } from "../AppShell";
import { useAction, useHref, useMe } from "@/lib/hooks";
import { addRelative, completeOnboarding, updateSettings } from "@/lib/demo/logic";
import { profileSchema } from "@/lib/validation/schemas";
import type { Gender, Language, Privacy } from "@/lib/model";
import { z } from "zod";

type ProfileForm = z.input<typeof profileSchema>;

export function PrivacyCards({ value, onChange }: { value: Privacy; onChange: (p: Privacy) => void }) {
  const t = useTranslations("privacy");
  const opts: Array<{ v: Privacy; icon: React.ReactNode }> = [
    { v: "only_me", icon: <Lock className="size-6" /> },
    { v: "confirmed", icon: <ShieldCheck className="size-6" /> },
    { v: "friends_of_friends", icon: <UsersRound className="size-6" /> },
  ];
  return (
    <div role="radiogroup" aria-label={t("confirmed")} className="grid gap-3">
      {opts.map((o) => {
        const on = value === o.v;
        return (
          <button
            key={o.v}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.v)}
            className={cx(
              "flex items-start gap-3 rounded-2xl border-2 p-4 text-start transition-colors",
              on ? "border-primary bg-primary/6" : "border-line bg-surface hover:border-primary/40",
            )}
          >
            <span className={cx("grid size-11 shrink-0 place-items-center rounded-xl", on ? "bg-primary text-white" : "bg-surface-2 text-ink-2")}>{o.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-bold text-ink">
                {t(o.v)} {on && <Check className="size-4 text-primary" aria-hidden />}
              </span>
              <span className="mt-0.5 block text-sm text-ink-2">{t(`${o.v}Desc`)}</span>
              <span className="mt-1 block text-xs text-ink-3">{t(`${o.v}Example`)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default function OnboardingScreen() {
  const t = useTranslations("onboarding");
  const tc = useTranslations("common");
  const locale = useLocale() as Language;
  const router = useRouter();
  const href = useHref();
  const run = useAction();
  const { ready, account, person } = useMe();
  const [stepState, setStep] = useState(0);
  const [privacy, setPrivacy] = useState<Privacy>("confirmed");
  const [father, setFather] = useState("");
  const [mother, setMother] = useState("");
  const [siblings, setSiblings] = useState<Array<{ name: string; gender: Gender }>>([]);

  useEffect(() => {
    if (ready && !account) router.replace(href("/signin/"));
  }, [ready, account, router, href]);
  const form = useForm<ProfileForm>({
    defaultValues: { displayName: "", gender: "male", birthYear: "", city: "", adult: false as unknown as true },
  });
  // Someone who already confirmed 18+ skips the profile step.
  const step = stepState === 0 && account?.isAdultConfirmed ? 1 : stepState;
  // A claimed invite already created the person: prefill it, but still ask for the 18+ confirmation.
  useEffect(() => {
    if (account?.isAdultConfirmed && stepState === 0) return;
    if (person && !form.getValues("displayName")) {
      form.reset({ displayName: person.displayName, gender: person.gender, birthYear: person.birthYear ? String(person.birthYear) : "", city: person.city ?? "", adult: false as unknown as true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [person?.id, account?.isAdultConfirmed]);

  const gender = useWatch({ control: form.control, name: "gender" });

  const submitProfile = form.handleSubmit((v) => {
    const res = profileSchema.safeParse(v);
    if (!res.success) {
      for (const issue of res.error.issues) form.setError(issue.path[0] as keyof ProfileForm, { message: issue.message });
      return;
    }
    const parsed = res.data;
    const ok = run((w, me) =>
      completeOnboarding(w, me, {
        displayName: parsed.displayName,
        gender: parsed.gender,
        birthYear: parsed.birthYear,
        city: parsed.city || null,
        language: locale,
        privacy,
        adult: parsed.adult,
      }),
    );
    if (ok) setStep(1);
  });

  const finish = () => {
    run((w, me) => {
      updateSettings(w, me, { privacy });
      const myPerson = w.accounts.find((a) => a.id === me)?.personId;
      if (!myPerson) return;
      if (father.trim()) addRelative(w, me, { anchorPersonId: myPerson, relation: "father", displayName: father });
      if (mother.trim()) addRelative(w, me, { anchorPersonId: myPerson, relation: "mother", displayName: mother });
      for (const s of siblings)
        if (s.name.trim()) addRelative(w, me, { anchorPersonId: myPerson, relation: s.gender === "male" ? "brother" : "sister", displayName: s.name });
    });
    router.push(href("/"));
  };

  const steps = [t("stepProfile"), t("stepPrivacy"), t("stepFamily")];
  const errors = form.formState.errors;

  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <header className="mx-auto flex w-full max-w-6xl items-center px-4 py-5">
        <Wordmark size="sm" />
        <div className="flex-1" />
        <LanguageSwitch className="text-ink-2 hover:bg-surface-2" />
      </header>
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-16">
        <ol className="mb-6 flex items-center gap-2" aria-label={t("welcome")}>
          {steps.map((s, i) => (
            <li key={s} className="flex flex-1 items-center gap-2">
              <span
                aria-current={i === step ? "step" : undefined}
                className={cx(
                  "grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold",
                  i < step ? "bg-teal text-white" : i === step ? "bg-primary text-white" : "border-2 border-line text-ink-3",
                )}
              >
                {i < step ? <Check className="size-4" /> : `0${i + 1}`}
              </span>
              <span className={cx("hidden text-sm font-semibold sm:block", i === step ? "text-ink" : "text-ink-3")}>{s}</span>
              {i < steps.length - 1 && <span className="h-0.5 flex-1 rounded bg-line" />}
            </li>
          ))}
        </ol>

        <div className="rounded-3xl border border-line bg-surface p-6 shadow-xl shadow-deep/5 sm:p-8">
          {step === 0 && (
            <form onSubmit={submitProfile} className="space-y-4" noValidate>
              <div>
                <h1 className="text-2xl font-extrabold">{t("profileTitle")}</h1>
                <p className="text-ink-2">{t("profileDesc")}</p>
              </div>
              <Field label={t("name")} htmlFor="name" error={errors.displayName && tc("error")}>
                <Input id="name" autoComplete="name" placeholder={t("namePlaceholder")} {...form.register("displayName")} />
              </Field>
              <Field label={t("gender")} hint={t("genderWhy")}>
                <Segmented
                  label={t("gender")}
                  value={gender}
                  onChange={(v) => form.setValue("gender", v)}
                  options={[
                    { value: "male", label: tc("male") },
                    { value: "female", label: tc("female") },
                  ]}
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={`${t("birthYear")} (${tc("optional")})`} htmlFor="by" error={errors.birthYear && tc("error")}>
                  <Input id="by" inputMode="numeric" dir="ltr" placeholder="1990" {...form.register("birthYear")} />
                </Field>
                <Field label={`${t("city")} (${tc("optional")})`} htmlFor="city">
                  <Input id="city" placeholder={t("cityPlaceholder")} {...form.register("city")} />
                </Field>
              </div>
              <label className="flex min-h-11 items-center gap-3 rounded-xl bg-surface-2/70 px-3">
                <input type="checkbox" className="size-5 accent-[var(--primary)]" {...form.register("adult")} />
                <span className="font-semibold">{t("adult")}</span>
              </label>
              {errors.adult && (
                <p role="alert" className="text-sm font-semibold text-danger">
                  {t("adultRequired")}
                </p>
              )}
              <Button type="submit" size="lg" className="w-full">
                {tc("continue")}
              </Button>
            </form>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold">{t("privacyTitle")}</h1>
                <p className="text-ink-2">{t("privacyDesc")}</p>
              </div>
              <PrivacyCards value={privacy} onChange={setPrivacy} />
              <Button size="lg" className="w-full" onClick={() => setStep(2)}>
                {tc("continue")}
              </Button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-extrabold">{t("familyTitle")}</h1>
                <p className="flex items-center gap-1.5 text-ink-2">
                  <Lock className="size-4" aria-hidden /> {t("familyDesc")}
                </p>
              </div>
              <Field label={t("fatherName")} htmlFor="father">
                <Input id="father" value={father} onChange={(e) => setFather(e.target.value)} />
              </Field>
              <Field label={t("motherName")} htmlFor="mother">
                <Input id="mother" value={mother} onChange={(e) => setMother(e.target.value)} />
              </Field>
              {siblings.map((s, i) => (
                <div key={i} className="flex items-end gap-2">
                  <div className="flex-1">
                    <Field label={t("siblingName")} htmlFor={`sib${i}`}>
                      <Input
                        id={`sib${i}`}
                        value={s.name}
                        onChange={(e) => setSiblings(siblings.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                      />
                    </Field>
                  </div>
                  <Segmented
                    label={t("gender")}
                    value={s.gender}
                    onChange={(g) => setSiblings(siblings.map((x, j) => (j === i ? { ...x, gender: g } : x)))}
                    options={[
                      { value: "male", label: tc("male") },
                      { value: "female", label: tc("female") },
                    ]}
                  />
                  <Button variant="ghost" aria-label={tc("remove")} onClick={() => setSiblings(siblings.filter((_, j) => j !== i))}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              ))}
              <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => setSiblings([...siblings, { name: "", gender: "male" }])}>
                {t("addSibling")}
              </Button>
              <div className="flex flex-col gap-2 pt-2 sm:flex-row">
                <Button size="lg" className="flex-1" icon={<Users className="size-5" />} onClick={finish}>
                  {t("finish")}
                </Button>
                <Button
                  size="lg"
                  variant="ghost"
                  onClick={() => {
                    run((w, me) => updateSettings(w, me, { privacy }));
                    router.push(href("/"));
                  }}
                >
                  {tc("skip")}
                </Button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
