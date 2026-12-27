import type { Metadata } from "next";
import { PromptClient } from "@/components/prompt-client";
import { Provider } from "@/components/provider";
import { appName, homeImageUrl, siteUrl } from "@/lib/shared";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "remark-prompt/styles.css";
import "./global.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: "Plico docs", template: "%s | Plico" },
  description:
    "A TypeScript library for building AI agents with just a few files: instructions in Markdown, tools in TypeScript.",
  // Next adds app/favicon.ico itself; listing icons here replaces the app/icon.svg convention.
  icons: { icon: { url: "/icon.svg", type: "image/svg+xml" }, apple: "/apple-icon.png" },
  openGraph: { siteName: appName, locale: "en_US", images: homeImageUrl },
  twitter: { card: "summary_large_image", images: homeImageUrl },
};

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="flex flex-col min-h-screen">
        <Provider>{children}</Provider>
        <PromptClient />
      </body>
    </html>
  );
}
