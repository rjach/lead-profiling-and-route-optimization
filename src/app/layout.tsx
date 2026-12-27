import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/shell/providers";
import { THEME_COLOR, getBootScript } from "@/components/shell/shell-config";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Rounds", template: "%s · Rounds" },
  description:
    "Plan field sales visits from one office: find leads nearby, assign them to reps and order each day's route.",
  applicationName: "Rounds",
  // Lets iPhones open the installed app full screen; the manifest does the same for Android.
  appleWebApp: { capable: true, title: "Rounds", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR.dark },
  ],
};

const ALLOW_QUERY_OVERRIDES = process.env.NODE_ENV !== "production";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The pre-paint script and next-themes set attributes on <html> before React hydrates.
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: getBootScript(ALLOW_QUERY_OVERRIDES) }} />
      </head>
      <body className="min-h-full">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
