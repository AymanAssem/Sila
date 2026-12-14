"use client";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { AlertTriangle, HandHeart, Phone, Siren, Users } from "lucide-react";
import { AppShell } from "../AppShell";
import { Button, Card, Chip, Field, Input, Notice, PageHeader, Segmented, Textarea } from "../ui";
import { useCircleName } from "../shared";
import { useHref, useMe, useOp } from "@/lib/hooks";
import * as ops from "@/lib/ops";
import { favorAudience, uid } from "@/lib/demo/logic";
import { detectSensitive } from "@/lib/validation/sensitive";
import { favorSchema } from "@/lib/validation/schemas";
import type { FavorCategory } from "@/lib/model";
import { openExternal, telLink } from "@/lib/platform";

const CATS: FavorCategory[] = ["local_help", "travel", "work", "paperwork", "other"];

export default function AskScreen() {
  return (
    <AppShell>
      <AskInner />
    </AppShell>
  );
}

function AskInner() {
  const t = useTranslations("ask");
  const tcat = useTranslations("category");
  const tex = useTranslations("expiry");
  const te = useTranslations("errors");
  const { w, accountId } = useMe();
  const run = useOp();
  const router = useRouter();
  const href = useHref();
  const circleName = useCircleName();
  const requestId = useRef(uid("req"));
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<FavorCategory>("local_help");
  const [city, setCity] = useState("");
  const [circleIds, setCircleIds] = useState<string[]>([]);
  const [degree, setDegree] = useState<"1" | "2">("1");
  const [expiresIn, setExpiresIn] = useState<"6h" | "24h" | "3d">("24h");
  const [confirmSensitive, setConfirmSensitive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const audience = useMemo(
    () => (w && accountId ? favorAudience(w, accountId, circleIds, degree === "2" ? 2 : 1) : []),
    [w, accountId, circleIds, degree],
  );
  if (!w || !accountId) return null;
  const circles = w.circles.filter((c) => c.owner === accountId);
  const sensitive = detectSensitive(body);
  const openCount = w.favors.filter((f) => f.requester === accountId && f.status === "open").length;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = favorSchema.safeParse({ body, category, city, maxDegree: degree === "2" ? 2 : 1, circleIds, expiresIn });
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      setError(field === "circleIds" ? te("favor_no_audience") : te("favor_body"));
      return;
    }
    if (sensitive.length && !confirmSensitive) {
      setConfirmSensitive(true);
      return;
    }
    setError(null);
    const res = await run(ops.createFavor, [{ ...parsed.data, maxDegree: parsed.data.maxDegree as 1 | 2, requestId: requestId.current }], t("sent"));
    if (res.ok) router.push(href(`/favor/?id=${res.value}`));
  };

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} icon={<HandHeart className="size-6" />} />
      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <Card>
          <form onSubmit={submit} className="space-y-5" noValidate>
            <Field label={t("body")} htmlFor="body" error={error} hint={t("counter", { n: body.length })}>
              <Textarea
                id="body"
                maxLength={280}
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  setConfirmSensitive(false);
                }}
                placeholder={t("bodyPlaceholder")}
              />
            </Field>
            {sensitive.length > 0 && (
              <Notice tone="warning" icon={<AlertTriangle className="size-5" />}>
                {t("sensitive", { kinds: sensitive.map((k) => t(`sensitive_${k}`)).join("، ") })}
              </Notice>
            )}
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">{t("category")}</legend>
              <div className="flex flex-wrap gap-2">
                {CATS.map((c) => (
                  <Chip key={c} selected={category === c} onClick={() => setCategory(c)}>
                    {tcat(c)}
                  </Chip>
                ))}
              </div>
            </fieldset>
            <Field label={t("city")} htmlFor="city">
              <Input id="city" value={city} onChange={(e) => setCity(e.target.value)} maxLength={60} />
            </Field>
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">{t("audience")}</legend>
              <div className="mb-3 flex flex-wrap gap-2">
                {circles.map((c) => {
                  const on = circleIds.includes(c.id);
                  return (
                    <Chip key={c.id} selected={on} icon={<Users className="size-4" />} onClick={() => setCircleIds(on ? circleIds.filter((x) => x !== c.id) : [...circleIds, c.id])}>
                      {circleName(c)}
                    </Chip>
                  );
                })}
              </div>
              <Segmented
                label={t("audience")}
                value={degree}
                onChange={setDegree}
                options={[
                  { value: "1", label: t("degree1") },
                  { value: "2", label: t("degree2") },
                ]}
              />
            </fieldset>
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold">{t("expiry")}</legend>
              <Segmented
                label={t("expiry")}
                value={expiresIn}
                onChange={setExpiresIn}
                options={(["6h", "24h", "3d"] as const).map((v) => ({ value: v, label: tex(v) }))}
              />
            </fieldset>
            <div className="rounded-2xl bg-mint/40 p-4 dark:bg-mint/50">
              <p className="font-bold text-deep dark:text-ink">{t("preview", { n: audience.length })}</p>
              <p className="mt-1 text-sm text-ink-2">{t("previewNote")}</p>
            </div>
            {openCount >= 3 && <Notice tone="warning">{t("limit")}</Notice>}
            <Button type="submit" size="lg" className="w-full" disabled={openCount >= 3} variant={confirmSensitive ? "danger" : "primary"}>
              {confirmSensitive ? t("sendAnyway") : t("send")}
            </Button>
          </form>
        </Card>
        <div className="space-y-4">
          <Card className="border-danger/30 bg-danger-bg">
            <div className="mb-3 flex items-center gap-2 font-bold text-danger">
              <Siren className="size-5" aria-hidden /> {t("emergency")}
            </div>
            <p className="mb-3 text-sm text-ink-2">{t("emergencyDesc")}</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="danger" icon={<Phone className="size-4" />} onClick={() => openExternal(telLink("122"))}>
                {t("police")}
              </Button>
              <Button variant="danger" icon={<Phone className="size-4" />} onClick={() => openExternal(telLink("123"))}>
                {t("ambulance")}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
