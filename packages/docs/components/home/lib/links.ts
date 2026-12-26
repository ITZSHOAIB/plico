import { gitConfig } from "@/lib/shared";

/** Kept out of "use client" files: a server component would get a stub instead of the text */
export const CREATE = "npm create plico@latest my-agent";
export const REPO = `https://github.com/${gitConfig.user}/${gitConfig.repo}`;
