"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Bell,
  Ban,
  Database,
  Download,
  FileText,
  FlaskConical,
  LogOut,
  Moon,
  Palette,
  Phone,
  ShieldCheck,
  Sun,
  Trash2,
  UserRound,
  Monitor,
  RotateCcw,
  Languages,
} from "lucide-react";
import { AppShell, LanguageSwitch } from "../AppShell";
import { Avatar, Button, Card, CardHeader, Dialog, Field, Input, Notice, Segmented, Toggle } from "../ui";
import { PrivacyCards } from "./Onboarding";
import { MyQr } from "./Scan";
import { useToast } from "../providers";
import { useAction, useHref, useMe } from "@/lib/hooks";
import * as L from "@/lib/demo/logic";
import { DEMO_ACCOUNTS, DEMO_OTP } from "@/lib/demo/seed";
import { resetDemo } from "@/lib/demo/store";
import { downloadJson, requestPushPermission, storage } from "@/lib/platform";
import { APP_VERSION, IS_DEMO } from "@/lib/config";

type Theme = "system" | "light" | "dark";

export default function MeScreen() {
  return (
    <AppShell>
      <MeInner />
    </AppShell>
  );
}

function MeInner() {
  const t = useTranslations("me");
  const tc = useTranslations("common");
  const to = useTranslations("onboarding");
  const tp = useTranslations("person");
  const locale = useLocale();
  const { w, account, person } = useMe();
  const run = useAction();
  const toast = useToast();
  const router = useRouter();
  const href = useHref();
  const [theme, setTheme] = useState<Theme>("system");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [contacts, setContacts] = useState({ phone: "", whatsapp: "", email: "" });
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [otp, setOtp] = useState("");

  useEffect(() => {
    const s = storage.get("sila.theme");
    setTheme(s === "light" || s === "dark" ? s : "system");
  }, []);
  useEffect(() => {
    if (person) {
      setName(person.displayName);
      setCity(person.city ?? "");
    }
    if (account) setContacts({ phone: account.contacts.phone ?? "", whatsapp: account.contacts.whatsapp ?? "", email: account.contacts.email ?? "" });
  }, [person?.id, account?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!w || !account || !person) return null;

  const applyTheme = (v: Theme) => {
    setTheme(v);
    if (v === "system") {
      storage.remove("sila.theme");
      document.documentElement.removeAttribute("data-theme");
    } else {
      storage.set("sila.theme", v);
      document.documentElement.setAttribute("data-theme", v);
    }
  };

  const blocked = w.blocks.filter((b) => b.blocker === account.id);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <div className="space-y-5">
        <Card>
          <div className="flex items-center gap-4">
            <Avatar id={person.id} name={person.displayName} size={72} ring />
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-2xl font-extrabold">{person.displayName}</h1>
              <p className="text-sm text-ink-2" dir="ltr">
                {account.contacts.phone}
              </p>
            </div>
          </div>
          <form
            className="mt-5 grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              run((d, m) => L.updatePerson(d, m, person.id, { displayName: name, city: city || null }), tc("saved"));
            }}
          >
            <Field label={to("name")} htmlFor="me-name">
              <Input id="me-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
            </Field>
            <Field label={to("city")} htmlFor="me-city">
              <Input id="me-city" value={city} onChange={(e) => setCity(e.target.value)} />
            </Field>
            <Button type="submit" variant="secondary" className="sm:col-span-2" icon={<UserRound className="size-4" />}>
              {tc("save")}
            </Button>
          </form>
        </Card>

        <section id="privacy" className="scroll-mt-24">
          <Card>
            <CardHeader icon={<ShieldCheck className="size-5" />} title={t("privacy")} desc={to("privacyDesc")} />
            <PrivacyCards value={account.privacy} onChange={(p) => run((d, m) => L.updateSettings(d, m, { privacy: p }), tc("saved"))} />
          </Card>
        </section>

        <Card>
          <CardHeader icon={<Phone className="size-5" />} title={t("contacts")} desc={t("contactsDesc")} />
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              run((d, m) => L.updateSettings(d, m, { contacts }), tc("saved"));
            }}
          >
            {(["phone", "whatsapp", "email"] as const).map((k) => (
              <Field key={k} label={t(k)} htmlFor={`c-${k}`}>
                <Input id={`c-${k}`} dir="ltr" type={k === "email" ? "email" : "tel"} value={contacts[k]} onChange={(e) => setContacts({ ...contacts, [k]: e.target.value })} />
              </Field>
            ))}
            <Button type="submit" variant="secondary" className="w-full">
              {tc("save")}
            </Button>
          </form>
        </Card>

        <MyQr />
      </div>

      <div className="space-y-5">
        <Card>
          <CardHeader icon={<Bell className="size-5" />} title={t("notifications")} />
          <div className="space-y-2">
            <Toggle
              label={t("notifPush")}
              checked={account.notify.push}
              onChange={async (v) => {
                if (v) {
                  const r = await requestPushPermission();
                  if (r === "unsupported") return toast(t("pushUnsupported"), "error");
                  if (r !== "granted") return;
                }
                run((d, m) => L.updateSettings(d, m, { notify: { ...account.notify, push: v } }));
              }}
            />
            <Toggle label={t("notifFavors")} checked={account.notify.favors} onChange={(v) => run((d, m) => L.updateSettings(d, m, { notify: { ...account.notify, favors: v } }))} />
            <Toggle label={t("notifReminders")} checked={account.notify.reminders} onChange={(v) => run((d, m) => L.updateSettings(d, m, { notify: { ...account.notify, reminders: v } }))} />
            <Toggle label={t("notifMoments")} checked={account.notify.moments} onChange={(v) => run((d, m) => L.updateSettings(d, m, { notify: { ...account.notify, moments: v } }))} />
          </div>
        </Card>

        <Card>
          <CardHeader icon={<Palette className="size-5" />} title={t("theme")} />
          <Segmented
            label={t("theme")}
            value={theme}
            onChange={applyTheme}
            options={[
              { value: "light", label: t("light"), icon: <Sun className="size-4" /> },
              { value: "dark", label: t("dark"), icon: <Moon className="size-4" /> },
              { value: "system", label: t("system"), icon: <Monitor className="size-4" /> },
            ]}
          />
          <div className="mt-4 flex items-center gap-3">
            <Languages className="size-5 text-ink-2" aria-hidden />
            <span className="flex-1 font-semibold">{tc("language")}</span>
            <LanguageSwitch className="border border-line text-ink hover:bg-surface-2" />
          </div>
        </Card>

        <Card>
          <CardHeader icon={<Ban className="size-5" />} title={t("blocked")} />
          {blocked.length === 0 ? (
            <p className="text-sm text-ink-2">{t("noneBlocked")}</p>
          ) : (
            <ul className="divide-y divide-line">
              {blocked.map((b) => {
                const p = L.personOfAccount(w, b.blocked);
                return (
                  <li key={b.blocked} className="flex items-center gap-3 py-2">
                    <Avatar id={p?.id ?? b.blocked} name={p?.displayName ?? null} size={36} />
                    <span className="flex-1 font-semibold">{p?.displayName}</span>
                    <Button size="sm" variant="outline" onClick={() => run((d, m) => L.unblock(d, m, b.blocked))}>
                      {tp("unblock")}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader icon={<Database className="size-5" />} title={t("data")} />
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => {
                const data = run((d, m) => L.exportMyData(d, m));
                if (data) downloadJson(`sila-export-${new Date().toISOString().slice(0, 10)}.json`, data);
              }}
              className="flex flex-col items-start gap-2 rounded-2xl border border-line p-4 text-start hover:bg-surface-2"
            >
              <Download className="size-6 text-teal" aria-hidden />
              <span className="font-bold">{t("export")}</span>
              <span className="text-xs text-ink-2">{t("exportDesc")}</span>
            </button>
            <button type="button" onClick={() => setDeleting(true)} className="flex flex-col items-start gap-2 rounded-2xl border border-danger/30 bg-danger-bg/50 p-4 text-start hover:bg-danger-bg">
              <Trash2 className="size-6 text-danger" aria-hidden />
              <span className="font-bold text-danger">{t("delete")}</span>
              <span className="text-xs text-ink-2">{t("deleteDesc")}</span>
            </button>
          </div>
        </Card>

        {IS_DEMO && (
          <Card className="border-primary/30">
            <CardHeader icon={<FlaskConical className="size-5" />} title={t("demoUsers")} desc={t("demoUsersDesc")} />
            <div className="flex flex-wrap gap-2">
              {DEMO_ACCOUNTS.filter((d) => L.getAccount(w, d.accountId)).map((d) => (
                <button
                  key={d.key}
                  type="button"
                  aria-pressed={d.accountId === account.id}
                  onClick={() => {
                    run((x) => L.signIn(x, d.phone));
                    router.push(href("/"));
                  }}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface px-2 pe-3 text-sm font-semibold hover:bg-surface-2 aria-pressed:border-primary aria-pressed:bg-primary/10"
                >
                  <Avatar id={`p_${d.key}`} name={d.name} size={28} />
                  {d.name}
                </button>
              ))}
            </div>
            <Button
              variant="ghost"
              className="mt-3"
              icon={<RotateCcw className="size-4" />}
              onClick={() => {
                resetDemo(true);
                toast(tc("resetDemo"));
              }}
            >
              {tc("resetDemo")}
            </Button>
          </Card>
        )}

        <Card>
          <CardHeader icon={<FileText className="size-5" />} title={t("legal")} />
          <div className="flex flex-col gap-1">
            <Link className="min-h-11 rounded-xl px-2 py-2.5 font-semibold hover:bg-surface-2" href={href("/legal/privacy/")}>
              {t("privacyPolicy")}
            </Link>
            <Link className="min-h-11 rounded-xl px-2 py-2.5 font-semibold hover:bg-surface-2" href={href("/legal/terms/")}>
              {t("terms")}
            </Link>
          </div>
          <p className="mt-2 text-xs text-ink-3">
            {t("version", { v: APP_VERSION })} · {locale.toUpperCase()}
          </p>
        </Card>

        <Button
          variant="outline"
          className="w-full"
          icon={<LogOut className="flip-rtl size-5" />}
          onClick={() => {
            run((d) => L.signOut(d));
            router.push(href("/welcome/"));
          }}
        >
          {t("signOut")}
        </Button>
      </div>

      <Dialog open={deleting} onClose={() => setDeleting(false)} title={t("delete")}>
        <div className="space-y-4">
          <Notice tone="danger">{t("deleteDesc")}</Notice>
          <Field label={t("deleteReauth")} hint={IS_DEMO ? `Demo OTP: ${DEMO_OTP}` : undefined} htmlFor="del-otp">
            <Input id="del-otp" inputMode="numeric" dir="ltr" maxLength={6} value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))} />
          </Field>
          <Field label={t("deleteConfirm")} htmlFor="del-confirm">
            <Input id="del-confirm" dir="ltr" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
          </Field>
          <Button
            variant="danger"
            className="w-full"
            disabled={confirmText !== "DELETE" || otp !== DEMO_OTP}
            icon={<Trash2 className="size-4" />}
            onClick={() => {
              if (run((d, m) => L.deleteMyAccount(d, m), t("deleted")) !== undefined) router.push(href("/welcome/"));
            }}
          >
            {t("delete")}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
