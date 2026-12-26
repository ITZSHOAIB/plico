import type { BaseLayoutProps } from "fumadocs-ui/layouts/shared";
import { Logo } from "./logo";
import { appName, gitConfig } from "./shared";

function Brand() {
  return (
    <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
      <Logo className="size-6" />
      {appName}
    </span>
  );
}

export function baseOptions(): BaseLayoutProps {
  return {
    nav: {
      title: <Brand />,
    },
    githubUrl: `https://github.com/${gitConfig.user}/${gitConfig.repo}`,
  };
}
