import type { Metadata, Viewport } from "next";
import { Geist_Mono, Rubik } from "next/font/google";
import { CookieConsent } from "@/components/layout/CookieConsent";
import { PushPrompt } from "@/components/layout/PushPrompt";
import { ServiceWorkerRegister } from "@/components/layout/ServiceWorkerRegister";
import { siteConfig } from "@/lib/site";
import { themeInitScript } from "@/lib/theme-script";
import { GoogleTagManager } from "@next/third-parties/google";
import "./globals.css";

const rubik = Rubik({
  variable: "--font-rubik",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: siteConfig.name + " - Free Online Games", template: `%s | ${siteConfig.name}` },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  appleWebApp: { capable: true, title: siteConfig.name, statusBarStyle: "default" },
  openGraph: {
    type: "website",
    siteName: siteConfig.name,
    locale: "en_US",
    title: siteConfig.name,
    description: siteConfig.description,
  },
  twitter: { card: "summary_large_image" },
  other: {
    "google-adsense-account": "ca-pub-1127577145184018",
  },
  ...(siteConfig.indexable ? {} : { robots: { index: false, follow: false } }),
};

export const viewport: Viewport = {
  themeColor: siteConfig.themeColor,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: the script below adds data-theme to <html> before React starts.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${rubik.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <ServiceWorkerRegister />
        <CookieConsent />
        <PushPrompt />
      </body>
      {siteConfig.indexable && <GoogleTagManager gtmId="GTM-K2GJ4MMK" />}
    </html>
  );
}
