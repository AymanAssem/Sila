"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Bell,
  HandHeart,
  Home,
  Inbox,
  Languages,
  Network,
  QrCode,
  ShieldCheck,
  UserRound,
  Users,
  WifiOff,
  FlaskConical,
} from "lucide-react";
import { Avatar, PageLoading, cx } from "./ui";
import { Wordmark } from "./ui/Logo";
import { useHref, useMe, useOnline } from "@/lib/hooks";
import { incomingRequests } from "@/lib/demo/logic";
import { IS_DEMO } from "@/lib/config";

function CirclesIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className} aria-hidden>
      <circle cx="9" cy="12" r="6" />
      <circle cx="15" cy="12" r="6" />
    </svg>
  );
}

type NavItem = { href: string; key: string; icon: ReactNode; badge?: number };

export function LanguageSwitch({ className }: { className?: string }) {
  const locale = useLocale();
  const pathname = usePathname();
  const t = useTranslations("common");
  const other = locale === "ar" ? "en" : "ar";
  const target = (pathname || `/${locale}/`).replace(new RegExp(`^/${locale}(?=/|$)`), `/${other}`);
  const search = typeof window !== "undefined" ? window.location.search : "";
  return (
    <Link
      href={`${target}${search}`}
      hrefLang={other}
      className={cx("inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold", className)}
      onClick={() => {
        try {
          localStorage.setItem("sila.lang", other);
        } catch {}
      }}
    >
      <Languages className="size-4" aria-hidden />
      <span lang={other}>{t("switchLang")}</span>
    </Link>
  );
}

/**
 * Authenticated app chrome: 240px sidebar on desktop, bottom tabs on mobile.
 * Redirects to Welcome when signed out and to Onboarding when the profile is missing.
 */
export function AppShell({ children, requireProfile = true }: { children: ReactNode; requireProfile?: boolean }) {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const { w, account, person, ready } = useMe();
  const href = useHref();
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const online = useOnline();

  useEffect(() => {
    if (!ready) return;
    if (!account) router.replace(href("/welcome/"));
    else if (requireProfile && !person) router.replace(href("/onboarding/"));
  }, [ready, account, person, requireProfile, router, href]);

  if (!ready || !account || (requireProfile && !person)) return <PageLoading />;

  const pending = w ? incomingRequests(w, account.id).length : 0;
  const unread = w ? w.notifications.filter((n) => n.accountId === account.id && !n.readAt).length : 0;

  const items: NavItem[] = [
    { href: "/", key: "home", icon: <Home className="size-5" />, badge: unread },
    { href: "/circles/", key: "circles", icon: <CirclesIcon className="size-5" /> },
    { href: "/people/", key: "people", icon: <Users className="size-5" /> },
    { href: "/tree/", key: "tree", icon: <Network className="size-5" /> },
    { href: "/requests/", key: "requests", icon: <Inbox className="size-5" />, badge: pending },
    { href: "/favors/", key: "favors", icon: <HandHeart className="size-5" /> },
    { href: "/scan/", key: "scan", icon: <QrCode className="size-5" /> },
  ];
  const lower: NavItem[] = [
    { href: "/me/#privacy", key: "privacy", icon: <ShieldCheck className="size-5" /> },
    { href: "/me/", key: "me", icon: <UserRound className="size-5" /> },
  ];
  const tabs: NavItem[] = [
    { href: "/", key: "home", icon: <Home className="size-6" />, badge: unread },
    { href: "/tree/", key: "tree", icon: <Network className="size-6" /> },
    { href: "/ask/", key: "ask", icon: <HandHeart className="size-6" /> },
    { href: "/people/", key: "people", icon: <Users className="size-6" />, badge: pending },
    { href: "/me/", key: "me", icon: <UserRound className="size-6" /> },
  ];

  const isActive = (p: string) => {
    const full = href(p.split("#")[0]);
    if (p === "/") return pathname === full || pathname === full.slice(0, -1);
    return pathname.startsWith(full) && !p.includes("#");
  };

  return (
    <div className="min-h-dvh lg:ps-64">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-primary focus:px-4 focus:py-2 focus:text-white">
        {t("skip")}
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-64 flex-col overflow-hidden bg-sidebar text-sidebar-ink lg:flex">
        <div className="px-6 pb-6 pt-7">
          <Link href={href("/")} aria-label="SILA">
            <Wordmark light />
          </Link>
        </div>
        <nav aria-label={t("main")} className="flex-1 space-y-1 overflow-y-auto px-3">
          {items.map((it) => (
            <SideLink key={it.key} item={it} label={t(it.key)} active={isActive(it.href)} href={href(it.href)} />
          ))}
          <div className="mx-3 my-4 h-px bg-white/15" />
          {lower.map((it) => (
            <SideLink key={it.key} item={it} label={t(it.key)} active={isActive(it.href)} href={href(it.href)} />
          ))}
        </nav>
        <div aria-hidden className="pointer-events-none absolute -bottom-24 -start-20 size-72 rounded-full border-[28px] border-teal/30" />
        <div className="relative px-4 pb-6">
          <Link
            href={href("/ask/")}
            className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white/10 font-semibold text-white hover:bg-white/15"
          >
            <HandHeart className="size-5" /> {t("ask")}
          </Link>
        </div>
      </aside>

      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-line/70 bg-canvas/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
          <Link href={href("/")} className="lg:hidden" aria-label="SILA">
            <Wordmark size="sm" />
          </Link>
          <div className="flex-1" />
          <LanguageSwitch className="text-ink-2 hover:bg-surface-2" />
          <Link href={href("/requests/")} className="relative grid size-11 place-items-center rounded-xl text-ink-2 hover:bg-surface-2" aria-label={`${t("requests")} (${pending})`}>
            <Bell className="size-5" />
            {pending + unread > 0 && <span className="absolute end-2.5 top-2.5 size-2.5 rounded-full bg-teal ring-2 ring-canvas" />}
          </Link>
          <Link href={href("/me/")} aria-label={t("me")} className="rounded-full">
            <Avatar id={person?.id ?? account.id} name={person?.displayName ?? null} size={38} />
          </Link>
        </div>
        {IS_DEMO && (
          <div className="flex items-center justify-center gap-2 bg-primary/8 px-4 py-1.5 text-center text-xs font-semibold text-primary">
            <FlaskConical className="size-3.5 shrink-0" aria-hidden /> {tc("demoBanner")}
          </div>
        )}
        {!online && (
          <div role="status" className="flex items-center justify-center gap-2 bg-warning-bg px-4 py-1.5 text-xs font-semibold text-warning">
            <WifiOff className="size-3.5" aria-hidden /> {tc("offline")}
          </div>
        )}
      </header>

      <main id="main" className="mx-auto max-w-6xl px-4 pb-28 pt-5 lg:pb-12 lg:pt-7">
        {children}
      </main>

      {/* Mobile bottom tabs */}
      <nav aria-label={t("main")} className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((it) => {
            const active = isActive(it.href);
            return (
              <li key={it.key}>
                <Link
                  href={href(it.href)}
                  aria-current={active ? "page" : undefined}
                  className={cx("relative flex min-h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold", active ? "text-primary" : "text-ink-3")}
                >
                  <span className={cx("grid h-8 w-14 place-items-center rounded-full transition-colors", active && "bg-primary/12")}>{it.icon}</span>
                  {t(it.key)}
                  {!!it.badge && (
                    <span className="absolute end-[22%] top-1.5 grid min-w-5 place-items-center rounded-full bg-action px-1 text-[10px] font-bold text-white">
                      {it.badge}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

function SideLink({ item, label, active, href }: { item: NavItem; label: string; active: boolean; href: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex min-h-12 items-center gap-3 rounded-xl px-4 font-semibold transition-colors",
        active ? "bg-primary text-white shadow-lg shadow-black/20" : "text-sidebar-ink hover:bg-white/8",
      )}
    >
      {item.icon}
      <span className="flex-1">{label}</span>
      {!!item.badge && <span className="grid min-w-6 place-items-center rounded-full bg-teal px-1.5 text-xs font-bold text-white">{item.badge}</span>}
    </Link>
  );
}
