"use client";

import { useEffect } from "react";

/**
 * Drives the dealt moments on the marketing pages. Each moves only while its own
 * section is on screen, and both rest fully lit under prefers-reduced-motion.
 * - [data-words]: the statement's words light up in reading order as the section scrolls past.
 *   The words only dim once this script runs (it adds .is-live), so without script the
 *   statement reads at full contrast.
 * - [data-steps]: a line fills along the claim steps, lighting each step as it is reached.
 */
export function Moments() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const words = Array.from(document.querySelectorAll<HTMLElement>("[data-words]"));
    const steps = Array.from(document.querySelectorAll<HTMLElement>("[data-steps]"));
    words.forEach((block) => block.classList.add("is-live"));

    // 0 when the section's top reaches the bottom of the screen, 1 when its middle reaches the middle
    const progress = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      const start = window.innerHeight;
      const end = window.innerHeight / 2 - r.height / 2;
      return Math.min(1, Math.max(0, (start - r.top) / (start - end)));
    };

    let frame = 0;
    const update = () => {
      frame = 0;
      for (const block of words) {
        const spans = block.querySelectorAll("span");
        const lit = Math.round(progress(block) * spans.length);
        spans.forEach((s, i) => s.classList.toggle("is-lit", i < lit));
      }
      for (const block of steps) {
        const p = progress(block);
        block.style.setProperty("--p", p.toFixed(3));
        const items = block.querySelectorAll<HTMLElement>(".o-step");
        items.forEach((item, i) => item.style.setProperty("--on", p >= i / items.length ? "1" : "0"));
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      cancelAnimationFrame(frame);
      words.forEach((block) => block.classList.remove("is-live"));
    };
  }, []);

  return null;
}

/**
 * The society directory's regions are <details> elements, rendered open so every name shows
 * without script. On a phone (under 640px) they fold up, so the list is six rows to tap
 * instead of 40 names to scroll; from 640px they stay open and the region names can't fold them.
 */
export function RegionDisclosure() {
  useEffect(() => {
    const regions = Array.from(document.querySelectorAll<HTMLDetailsElement>("details[data-region]"));
    if (!regions.length) return;
    const wide = window.matchMedia("(min-width: 640px)");
    const summaries = regions.map((d) => d.querySelector("summary")).filter((s): s is HTMLElement => !!s);
    // From 640px the region names are plain headings: open, not foldable, out of the tab order
    const apply = () => {
      regions.forEach((d) => { d.open = wide.matches; });
      summaries.forEach((s) => { s.tabIndex = wide.matches ? -1 : 0; });
    };
    const keepOpen = (e: Event) => { if (wide.matches) e.preventDefault(); };

    apply();
    wide.addEventListener("change", apply);
    summaries.forEach((s) => s.addEventListener("click", keepOpen));
    return () => {
      wide.removeEventListener("change", apply);
      summaries.forEach((s) => s.removeEventListener("click", keepOpen));
    };
  }, []);

  return null;
}
