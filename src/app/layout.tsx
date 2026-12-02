import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { themeScript } from "@/components/ThemeToggle";
import { ServiceWorker } from "@/components/ServiceWorker";
import { AuthRedirect } from "@/components/AuthRedirect";
import { LocaleProvider } from "@/lib/i18n/client";
import { getLocale } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/core";
import "./globals.css";

// Fonts are vendored in ./fonts so builds don't download anything (next/font/google fetches at
// build time). Plus Jakarta Sans (OFL, see fonts/PlusJakartaSans-OFL.txt) is a variable font: one
// file covers every weight. It has no Japanese glyphs; those come from the system CJK fonts listed
// in globals.css, which avoids shipping a multi-megabyte Japanese font to every learner.
// (next/font options must be literals, hence the repeated path.)
const body = localFont({ src: "./fonts/PlusJakartaSans-latin-wght.woff2", variable: "--font-body", weight: "200 800", display: "swap" });
const display = localFont({ src: "./fonts/PlusJakartaSans-latin-wght.woff2", variable: "--font-display", weight: "200 800", display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return {
    title: translate(locale, "LingoLoop — learn Spanish & Japanese through stories, videos & conversation"),
    description: translate(locale, "An AI-powered language immersion platform. Watch, read, play and talk — one adaptive engine personalizes everything."),
    applicationName: "LingoLoop",
    appleWebApp: { capable: true, title: "LingoLoop", statusBarStyle: "default" },
    formatDetection: { telephone: false },
    icons: { icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#eef0fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0a1a" },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const locale = await getLocale();
  return (
    <html lang={locale} suppressHydrationWarning className={`${body.variable} ${display.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-dvh antialiased">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
        <ServiceWorker />
        <AuthRedirect />
      </body>
    </html>
  );
}
