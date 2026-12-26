import type { Metadata } from "next";
import { Hero } from "@/components/home/hero/hero";
import { Backend } from "@/components/home/sections/backend";
import { CodingAgent, Start } from "@/components/home/sections/closing";
import { Grow } from "@/components/home/sections/grow";
import { STEPS } from "@/components/home/sections/grow-files";
import { HOSTS } from "@/components/home/sections/hosts";
import { Models } from "@/components/home/sections/models";
import { configFor, MODELS } from "@/components/home/sections/models-data";
import { Replay } from "@/components/home/sections/replay";
import { Status } from "@/components/home/sections/status";
import { Studio } from "@/components/home/sections/studio";
import { Tests } from "@/components/home/sections/tests";
import { Wait } from "@/components/home/sections/wait";
import { Code } from "@/components/home/ui/code";
import { appName, gitConfig, homeImageUrl, siteUrl } from "@/lib/shared";

const title = "Plico: build AI agents with just a few files";
const description =
  "A TypeScript library for building AI agents. Write the instructions in Markdown and the tools in TypeScript. Approvals, saved history and tests are built in.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: appName,
    locale: "en_US",
    title,
    description,
    images: homeImageUrl,
  },
  twitter: { card: "summary_large_image", title, description, images: homeImageUrl },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "Plico",
  description,
  url: siteUrl,
  applicationCategory: "DeveloperApplication",
  operatingSystem: "Node.js 22.18 or later",
  codeRepository: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  license: "https://www.apache.org/licenses/LICENSE-2.0",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
};

const steps = STEPS.map((step) => <Code key={step.label} lang={step.lang} code={step.code} />);
const models = MODELS.map((model) => <Code key={model.id} lang="ts" code={configFor(model)} />);
const hosts = HOSTS.map((host) => <Code key={host.label} lang="ts" code={host.code} />);

export default function HomePage() {
  return (
    <>
      <script
        type="application/ld+json"
        // biome-ignore lint/security/noDangerouslySetInnerHtml: static JSON-LD built from our own content
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Hero />
      <Grow code={steps} />
      <Models code={models} />
      <Tests />
      <Wait />
      <Studio />
      <Replay />
      <Backend code={hosts} />
      <CodingAgent />
      <Status />
      <Start />
    </>
  );
}
