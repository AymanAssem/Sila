import type { Metadata, Viewport } from "next";
import "@fontsource/cairo/400.css";
import "@fontsource/cairo/600.css";
import "@fontsource/cairo/700.css";
import "@fontsource/cairo/800.css";
import "@fontsource/plus-jakarta-sans/400.css";
import "@fontsource/plus-jakarta-sans/600.css";
import "@fontsource/plus-jakarta-sans/700.css";
import "@fontsource/plus-jakarta-sans/800.css";
import "./globals.css";
import { BASE_PATH } from "@/lib/config";

export const metadata: Metadata = {
  title: { default: "SILA | صِلَة", template: "%s · SILA | صِلَة" },
  description:
    "Sila — a private space to know your family, see how you're related, and reach the right person. صِلَة: اعرف ناسك واوصل للشخص المناسب.",
  applicationName: "SILA | صِلَة",
  manifest: `${BASE_PATH}/manifest.webmanifest`,
  icons: {
    icon: [{ url: `${BASE_PATH}/icons/icon.svg`, type: "image/svg+xml" }, { url: `${BASE_PATH}/icons/icon-192.png`, sizes: "192x192" }],
    apple: `${BASE_PATH}/icons/apple-touch-icon.png`,
  },
  appleWebApp: { capable: true, title: "SILA", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F5FAFC" },
    { media: "(prefers-color-scheme: dark)", color: "#0B1622" },
  ],
};

// Runs before paint: language direction from the URL, theme from storage.
const boot = `(function(){try{var b=${JSON.stringify(BASE_PATH)};var p=location.pathname.slice(b.length);var l=p.indexOf('/en')===0?'en':'ar';var h=document.documentElement;h.lang=l;h.dir=l==='ar'?'rtl':'ltr';var t=localStorage.getItem('sila.theme');if(t==='dark'||t==='light')h.setAttribute('data-theme',t);}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
      </head>
      <body className="min-h-dvh antialiased">{children}</body>
    </html>
  );
}
