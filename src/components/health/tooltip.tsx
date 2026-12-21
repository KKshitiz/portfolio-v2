"use client";

import { useEffect, useRef } from "react";

/**
 * One shared tooltip for every chart on the health page.
 *
 * Marks carry their text in a `data-tip` attribute ("value\nlabel\n…"); the
 * first line is shown strong, the rest muted. Works on hover and keyboard
 * focus. Text is inserted with textContent, never as HTML.
 *
 * Marks for one calendar day also carry `data-date`. Hovering one marks the
 * same day in every other chart with `is-synced`, which CSS turns into a
 * guide line plus that chart's `data-value`.
 */
export function HealthTooltip() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const tip = ref.current;
    if (!tip) return;

    let current: Element | null = null;
    let synced: Element[] = [];

    const sync = (target: Element | null) => {
      const date = target?.closest("[data-date]")?.getAttribute("data-date") ?? null;
      synced.forEach((el) => el.classList.remove("is-synced"));
      synced = date
        ? [...document.querySelectorAll(`[data-health-root] [data-date="${CSS.escape(date)}"]`)].filter(
            (el) => !el.contains(target) && !target!.contains(el)
          )
        : [];
      synced.forEach((el) => el.classList.add("is-synced"));
    };

    const render = (text: string) => {
      tip.replaceChildren(
        ...text.split("\n").map((line, i) => {
          const row = document.createElement("div");
          row.textContent = line;
          row.className = i === 0 ? "text-foreground font-medium" : "text-muted";
          return row;
        })
      );
    };

    const place = (x: number, y: number) => {
      const { width, height } = tip.getBoundingClientRect();
      const left = Math.min(Math.max(8, x - width / 2), window.innerWidth - width - 8);
      const top = y - height - 14 < 8 ? y + 18 : y - height - 14;
      tip.style.transform = `translate(${left}px, ${top}px)`;
    };

    const show = (target: Element, x: number, y: number) => {
      const text = target.getAttribute("data-tip");
      if (!text) return;
      if (target !== current) {
        current = target;
        render(text);
        sync(target);
      }
      tip.style.opacity = "1";
      place(x, y);
    };

    const hide = () => {
      current = null;
      tip.style.opacity = "0";
      sync(null);
    };

    const onMove = (event: PointerEvent) => {
      const target = (event.target as Element | null)?.closest("[data-tip]");
      if (target) show(target, event.clientX, event.clientY);
      else if (current) hide();
    };

    const onFocus = (event: FocusEvent) => {
      const target = (event.target as Element | null)?.closest("[data-tip]");
      if (!target) return;
      const box = target.getBoundingClientRect();
      show(target, box.left + box.width / 2, box.top);
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerdown", onMove, { passive: true });
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", hide);
    window.addEventListener("scroll", hide, { passive: true });
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerdown", onMove);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", hide);
      window.removeEventListener("scroll", hide);
    };
  }, []);

  return (
    <div
      ref={ref}
      role="tooltip"
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-50 max-w-xs rounded-md border border-border bg-card px-2.5 py-1.5 text-xs leading-snug shadow-lg opacity-0 transition-opacity duration-100"
    />
  );
}
