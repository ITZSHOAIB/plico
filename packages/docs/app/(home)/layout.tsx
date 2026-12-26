import "@fontsource-variable/archivo";
import "@fontsource-variable/doto";
import type { ReactNode } from "react";
import { Light } from "@/components/home/light/light";
import { Footer } from "@/components/home/ui/footer";
import { Header } from "@/components/home/ui/header";
import "@/components/home/styles/base.css";
import "@/components/home/styles/hero.css";
import "@/components/home/styles/sections.css";
import "@/components/home/styles/evidence.css";
import "@/components/home/styles/closing.css";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="plico-home">
      <Light />
      <Header />
      <main>{children}</main>
      <Footer />
    </div>
  );
}
