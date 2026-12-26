import type { Metadata } from "next";
import { SOURCES } from "@/components/home/hero/files";
import { Hero } from "@/components/home/hero/hero";
import { Flow } from "@/components/home/light/light";
import { Backend } from "@/components/home/sections/backend";
import { CodingAgent, Start } from "@/components/home/sections/closing";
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

const title = "Plico: the agent harness for TypeScript";
const description =
  "Bring prompts and tools; Plico handles the harness. Write the job in Markdown and the tools in TypeScript, and Plico gives your agent durable runs, an event log, approvals, artifacts, evals and a local Studio.";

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

const code = {
  agent: <Code lang="md" code={SOURCES.agent} />,
  asks: <Code lang="ts" code={SOURCES.asks} />,
  acts: <Code lang="ts" code={SOURCES.acts} />,
};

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
      <Hero code={code} />
      <Flow from={50} to={77} hot />
      <Wait />
      <Flow from={77} to={80} deep={330} />
      <Studio />
      <Replay />
      <Flow from={75} to={27} />
      <Tests />
      <Models code={models} />
      <Backend code={hosts} />
      <CodingAgent />
      <Status />
      <Flow from={50} to={50} />
      <Start />
    </>
  );
}
