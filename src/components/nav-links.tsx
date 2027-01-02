"use client";

import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import posthog from "posthog-js";
import { useState } from "react";
import { NAV_LINKS, RESUME_URL, SOCIAL_LINKS } from "@/lib/nav";

/**
 * Sticky site header. Desktop: name, a pill of section links with the current
 * one filled, and a résumé button. Mobile: name and a Menu button that opens a
 * full-screen list of sections in large serif type.
 */
export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-[rgb(8_8_8/0.78)] backdrop-blur-xl backdrop-saturate-150">
      <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between gap-6 px-5 sm:px-8">
        <Link href="/" onClick={close} className="group flex items-center gap-2.5" aria-label="Kshitiz Kamal, home">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-highlight font-serif text-[0.95rem] italic text-background transition-transform duration-300 group-hover:rotate-[-12deg]">
            K
          </span>
          <span className="font-serif text-lg tracking-tight whitespace-nowrap">
            Kshitiz Kamal
          </span>
        </Link>

        <nav aria-label="Main navigation" className="hidden md:block">
          <ul className="flex items-center gap-0.5 rounded-full border border-border bg-[rgb(16_16_16/0.6)] p-1 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
            {NAV_LINKS.map((item) => {
              const active = pathname.startsWith(item.link);
              return (
                <li key={item.link}>
                  <Link
                    href={item.link}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-1.5 rounded-full py-1.5 pl-2.5 pr-3.5 text-sm transition-colors ${
                      active
                        ? "bg-[var(--border-strong)] text-foreground"
                        : "text-muted hover:bg-accent hover:text-foreground"
                    }`}
                  >
                    {/* Always rendered so tab widths don't change with the active one. */}
                    <span
                      className={`h-1.5 w-1.5 rounded-full transition-colors ${active ? "bg-highlight" : "bg-transparent"}`}
                      aria-hidden="true"
                    />
                    {item.name}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <a
          href={RESUME_URL}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() => posthog.capture("resume_opened", { location: "header" })}
          className="hidden items-center gap-1 rounded-full border border-border px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-wider text-muted transition-colors hover:border-highlight hover:text-highlight lg:inline-flex"
        >
          Résumé
          <ArrowUpRight size={13} />
        </a>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          className="flex items-center gap-2 rounded-full border border-border px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-wider text-muted md:hidden"
        >
          <span className="relative block h-2 w-3" aria-hidden="true">
            <span className={`absolute left-0 h-px w-3 bg-current transition-all ${open ? "top-1 rotate-45" : "top-0"}`} />
            <span className={`absolute left-0 h-px w-3 bg-current transition-all ${open ? "top-1 -rotate-45" : "top-2"}`} />
          </span>
          {open ? "Close" : "Menu"}
        </button>
      </div>

      {open && (
        <div id="mobile-menu" className="h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-background px-5 pb-10 md:hidden">
          <nav aria-label="Main navigation">
            <ul>
              {NAV_LINKS.map((item, i) => {
                const active = pathname.startsWith(item.link);
                return (
                  <li key={item.link} className="rise border-b border-border" style={{ "--i": i } as React.CSSProperties}>
                    <Link
                      href={item.link}
                      onClick={close}
                      aria-current={active ? "page" : undefined}
                      className="flex items-baseline gap-4 py-5"
                    >
                      <span className="font-mono text-xs text-highlight">{item.index}</span>
                      <span className={`font-serif text-4xl tracking-tight ${active ? "italic text-highlight" : ""}`}>
                        {item.name}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className="mt-8 flex flex-wrap gap-2">
            {[{ name: "Résumé", link: RESUME_URL }, ...SOCIAL_LINKS].map((item) => (
              <a
                key={item.name}
                href={item.link}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() =>
                  item.link === RESUME_URL
                    ? posthog.capture("resume_opened", { location: "mobile_menu" })
                    : posthog.capture("social_profile_clicked", { platform: item.name, location: "mobile_menu" })
                }
                className="inline-flex items-center gap-1 rounded-full border border-border px-3.5 py-1.5 font-mono text-[0.7rem] uppercase tracking-wider text-muted"
              >
                {item.name}
                <ArrowUpRight size={13} />
              </a>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
