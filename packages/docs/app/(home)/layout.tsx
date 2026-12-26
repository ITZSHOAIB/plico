import "@fontsource-variable/host-grotesk";
import type { ReactNode } from "react";
import { Footer } from "@/components/home/ui/footer";
import { Header } from "@/components/home/ui/header";
import "@/components/home/styles/base.css";
import "@/components/home/styles/controls.css";
import "@/components/home/styles/agent.css";
import "@/components/home/styles/hero-chat.css";
import "@/components/home/styles/hero.css";
import "@/components/home/styles/hero-short.css";
import "@/components/home/styles/build.css";
import "@/components/home/styles/trust.css";
import "@/components/home/styles/inside.css";
import "@/components/home/styles/film.css";
import "@/components/home/styles/app.css";
import "@/components/home/styles/closing.css";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="plico-home">
      <Header />
      <main>{children}</main>
      <Footer />
    </div>
  );
}
