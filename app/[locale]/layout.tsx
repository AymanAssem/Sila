import { notFound } from "next/navigation";
import { Providers } from "@/components/providers";
import { LOCALES, type Locale } from "@/lib/config";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

export const dynamicParams = false;
export function generateStaticParams() {
  return LOCALES.map((locale) => ({ locale }));
}

const MESSAGES = { ar, en } as const;

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!LOCALES.includes(locale as Locale)) notFound();
  return (
    <Providers locale={locale} messages={MESSAGES[locale as Locale]}>
      {children}
    </Providers>
  );
}
