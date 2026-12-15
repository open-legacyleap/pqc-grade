"use client";

import { useEffect } from "react";

// Tiny over-hero header sync (change marketing-wow-site, design D2):
// marks the shared header active while the root hero band still sits behind
// it. Progressive enhancement: the server-rendered header defaults to the
// solid white bar, so with JS disabled it stays legible on every route.
export function HeroHeaderSync({
  headerId = "site-header",
  heroSelector = "[data-hero]",
}: {
  headerId?: string;
  heroSelector?: string;
}) {
  useEffect(() => {
    const header = document.getElementById(headerId);
    const hero = document.querySelector<HTMLElement>(heroSelector);
    if (!header || !hero) return;

    const setActive = (active: boolean) => {
      header.setAttribute("data-hero-active", active ? "true" : "false");
    };

    const headerHeight = header.getBoundingClientRect().height || 64;
    const heroStillBehindHeader = () =>
      hero.getBoundingClientRect().bottom > headerHeight;

    setActive(heroStillBehindHeader());

    if (typeof IntersectionObserver === "undefined") {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        setActive(Boolean(entry?.isIntersecting));
      },
      // Shrink the top of the viewport by the header height so the header
      // switches to solid exactly when the hero bottom passes beneath it.
      { rootMargin: "-64px 0px 0px 0px", threshold: 0 },
    );

    observer.observe(hero);
    return () => observer.disconnect();
  }, [headerId, heroSelector]);

  return null;
}
