"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Camera, CameraOff, QrCode, RefreshCw } from "lucide-react";
import QRCode from "qrcode";
import { AppShell } from "../AppShell";
import { Avatar, Button, Card, CardHeader, Input, Notice, PageHeader } from "../ui";
import { useHref, useMe, useOp } from "@/lib/hooks";
import * as ops from "@/lib/ops";
import * as L from "@/lib/demo/logic";
import { canScanQr, createWebDetector } from "@/lib/platform";
import { siteOrigin, IS_DEMO } from "@/lib/config";
import { DEMO_ACCOUNTS } from "@/lib/demo/seed";

export default function ScanScreen() {
  return (
    <AppShell>
      <ScanInner />
    </AppShell>
  );
}

/** Extracts the token from a scanned URL (…/relate/?token=XYZ) or a bare code. */
function tokenFrom(raw: string): string {
  try {
    const u = new URL(raw);
    return u.searchParams.get("token") ?? raw;
  } catch {
    return raw.trim();
  }
}

export function MyQr() {
  const t = useTranslations("scan");
  const locale = useLocale();
  const run = useOp();
  const { account } = useMe();
  const [src, setSrc] = useState("");
  const token = account?.qrToken;
  useEffect(() => {
    void run(ops.rotateQr, []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!token) return;
    QRCode.toDataURL(`${siteOrigin()}/${locale}/relate/?token=${token}`, { margin: 1, width: 480, color: { dark: "#083956", light: "#ffffff" } }).then(setSrc);
  }, [token, locale]);
  return (
    <Card>
      <CardHeader icon={<QrCode className="size-5" />} title={t("myQr")} desc={t("myQrDesc")} />
      <div className="mx-auto w-full max-w-64 rounded-2xl bg-white p-3 shadow-inner">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src ? <img src={src} alt={t("myQr")} className="aspect-square w-full" /> : <div className="aspect-square w-full animate-pulse rounded-xl bg-surface-2" />}
      </div>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-ink-3" dir="ltr">
        <RefreshCw className="size-3.5" aria-hidden /> {token}
      </p>
    </Card>
  );
}

function ScanInner() {
  const t = useTranslations("scan");
  const router = useRouter();
  const href = useHref();
  const { w, accountId } = useMe();
  const [code, setCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [supported, setSupported] = useState(true);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);

  useEffect(() => setSupported(canScanQr()), []);

  const stop = () => {
    stream.current?.getTracks().forEach((tr) => tr.stop());
    stream.current = null;
    setScanning(false);
  };
  useEffect(() => stop, []);

  const go = (raw: string) => {
    stop();
    router.push(href(`/relate/?token=${encodeURIComponent(tokenFrom(raw))}`));
  };

  const start = async () => {
    const detector = createWebDetector();
    if (!detector || !navigator.mediaDevices?.getUserMedia) return setSupported(false);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      stream.current = s;
      setScanning(true);
      requestAnimationFrame(async function loop() {
        if (!stream.current || !video.current) return;
        if (video.current.srcObject !== s) {
          video.current.srcObject = s;
          await video.current.play().catch(() => {});
        }
        try {
          const found = await detector.detect(video.current);
          if (found[0]?.rawValue) return go(found[0].rawValue);
        } catch {
          /* frame not ready */
        }
        setTimeout(() => requestAnimationFrame(loop), 250);
      });
    } catch {
      setSupported(false);
    }
  };

  const demo = IS_DEMO && w && accountId ? DEMO_ACCOUNTS.filter((d) => d.accountId !== accountId) : [];

  return (
    <>
      <PageHeader title={t("title")} subtitle={t("subtitle")} icon={<QrCode className="size-6" />} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="relative mb-4 grid aspect-square w-full place-items-center overflow-hidden rounded-2xl bg-deep">
            <video ref={video} className={scanning ? "size-full object-cover" : "hidden"} muted playsInline />
            {!scanning && <Camera className="size-16 text-white/40" aria-hidden />}
            <div aria-hidden className="pointer-events-none absolute inset-[18%] rounded-3xl border-4 border-teal/80" />
          </div>
          {supported ? (
            scanning ? (
              <Button variant="secondary" className="w-full" icon={<CameraOff className="size-5" />} onClick={stop}>
                {t("stop")}
              </Button>
            ) : (
              <Button className="w-full" icon={<Camera className="size-5" />} onClick={start}>
                {t("start")}
              </Button>
            )
          ) : (
            <Notice tone="warning">{t("noCamera")}</Notice>
          )}
          <form
            className="mt-4 flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (code.trim()) go(code);
            }}
          >
            <Input aria-label={t("paste")} placeholder={t("paste")} value={code} onChange={(e) => setCode(e.target.value)} dir="ltr" />
            <Button type="submit" disabled={!code.trim()}>
              {t("go")}
            </Button>
          </form>
          {demo.length > 0 && w && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-semibold text-ink-2">{t("demoCodes")}</p>
              <div className="flex flex-wrap gap-2">
                {demo.map((d) => {
                  const acc = L.getAccount(w, d.accountId);
                  if (!acc) return null;
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => go(acc.qrToken)}
                      className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface px-2 pe-3 text-sm font-semibold hover:bg-surface-2"
                    >
                      <Avatar id={`p_${d.key}`} name={d.name} size={28} />
                      {d.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </Card>
        <MyQr />
      </div>
    </>
  );
}
