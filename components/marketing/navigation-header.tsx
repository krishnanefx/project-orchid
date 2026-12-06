"use client";

import { useState, useCallback, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import type { Route } from "next";

const links = [
  { href: "/#societies", label: "Societies" },
  { href: "/leaders", label: "For committees" },
  { href: "/#questions", label: "Questions" },
  { href: "/#ukssc", label: "UKSSC" },
];

/**
 * The site nav. `hideJoinWhileHeroAction`: on phones, hide Join while the hero's own Join button is
 * on screen. `quietJoin`: an outlined Join, for pages whose own form has the one filled button.
 */
export function NavigationHeader({ hideJoinWhileHeroAction = false, quietJoin = false }: { hideJoinWhileHeroAction?: boolean; quietJoin?: boolean }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const pathname = usePathname();
  const [heroActionVisible, setHeroActionVisible] = useState(hideJoinWhileHeroAction);
  useEffect(() => {
    if (!hideJoinWhileHeroAction) return;
    const target = document.querySelector("[data-hero-action]");
    if (!target) { setHeroActionVisible(false); return; }
    const io = new IntersectionObserver(([entry]) => setHeroActionVisible(entry.isIntersecting), { rootMargin: "-64px 0px 0px 0px" });
    io.observe(target);
    return () => io.disconnect();
  }, [hideJoinWhileHeroAction]);

  return (
    <header className="sticky top-0 z-50 bg-background border-b border-outline-variant">
      <div className="flex items-center gap-3 sm:gap-6 max-w-container-max mx-auto px-gutter h-16">
        <Link href={"/" as Route} className="flex items-center gap-3 mr-auto min-h-11" aria-label="Orchid home">
          <Image src="/media/ukssc/ukssc-crest.png" alt="" width={30} height={28} className="h-7 w-auto" />
          <span className="font-display text-[1.25rem] font-semibold tracking-[-0.03em] text-primary">Orchid</span>
        </Link>

        <nav aria-label="Main" className="hidden lg:flex items-center gap-7">
          {links.map(({ href, label }) => (
            <a key={href} href={href} aria-current={href === pathname ? "page" : undefined} className={`o-link inline-flex items-center min-h-11 text-on-surface ${href === pathname ? "o-link--on font-medium text-primary" : ""}`}>
              {label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3 sm:gap-4">
          <Link href="/login" aria-current={pathname === "/login" ? "page" : undefined} className={`o-link hidden sm:inline-flex items-center min-h-11 ${pathname === "/login" ? "o-link--on font-medium text-primary" : "text-on-surface"}`}>
            Log in
          </Link>
          {/* No Join button on the Join page itself */}
          {pathname !== "/register" && (
            <Link href="/register" className={`o-button ${quietJoin ? "o-button--line" : "o-button--solid"} whitespace-nowrap ${heroActionVisible ? "max-sm:hidden" : ""}`}>
              Join Orchid
            </Link>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            className="lg:hidden min-h-11 font-medium text-on-surface"
          >
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>

      {open && (
        <nav id="mobile-nav" aria-label="Main" className="lg:hidden fixed inset-x-0 top-16 bottom-0 bg-background px-gutter py-4">
          {[...links, { href: "/login", label: "Log in" }].map(({ href, label }) => (
            <a key={href} href={href} onClick={close} className="flex items-center min-h-14 border-b border-outline-variant text-[1.25rem] text-on-surface">
              {label}
            </a>
          ))}
        </nav>
      )}
    </header>
  );
}
