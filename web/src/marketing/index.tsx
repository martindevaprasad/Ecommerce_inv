import type { ComponentType } from "react";
import { useLocation } from "react-router-dom";
import MarketingLayout from "./Layout";
import Home from "./pages/Home";
import Features from "./pages/Features";
import Weddings from "./pages/Weddings";
import Shoots from "./pages/Shoots";
import About from "./pages/About";




const PAGES: Record<string, ComponentType> = { "/": Home, "/features": Features, "/weddings": Weddings, "/shoots": Shoots, "/about": About };

/**
 * Public site shown before sign-in. Loaded as one lazy chunk (with GSAP and
 * anime.js) so none of it weighs on the app itself. The page is picked here
 * rather than by nested lazy routes so the layout's scroll effects always
 * find the page already rendered.
 */
export default function MarketingSite() {
  const { pathname } = useLocation();
  const Page = PAGES[pathname.replace(/\/+$/, "") || "/"] ?? Home;
  return (
    <MarketingLayout>
      <Page key={pathname} />
    </MarketingLayout>
  );
}
