import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { SiteHeader } from "@/components/nav-links";
import { TrackedLink } from "@/components/tracked-link";
import { NAV_LINKS, RESUME_URL, SOCIAL_LINKS } from "@/lib/nav";

/**
 * Site chrome. Shared by the (site) route group layout and the root
 * not-found page, which sits outside that group and would otherwise
 * render without header or footer.
 */
export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground font-sans antialiased">
      <SiteHeader />

      <div className="w-full max-w-5xl mx-auto px-5 sm:px-8 flex flex-col flex-1">
        <main className="site-main flex-1 pt-12 pb-24 sm:pt-16">{children}</main>

        <footer className="border-t border-border py-10">
          <div className="flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-serif text-2xl italic tracking-tight">
                Thanks for reading<span className="not-italic text-highlight">.</span>
              </p>
              <p className="mt-2 font-mono text-[0.7rem] uppercase tracking-wider text-subtle">
                &copy; {new Date().getFullYear()} Kshitiz Kamal
              </p>
            </div>
            <nav aria-label="Footer navigation">
              <ul className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-[0.7rem] uppercase tracking-wider text-subtle">
                {NAV_LINKS.map((item) => (
                  <li key={item.link}>
                    <Link href={item.link} className="transition-colors hover:text-highlight">
                      {item.name}
                    </Link>
                  </li>
                ))}
                {[{ name: "Résumé", link: RESUME_URL }, ...SOCIAL_LINKS].map((item) => (
                  <li key={item.name}>
                    <TrackedLink
                      event={item.link === RESUME_URL ? "resume_opened" : "social_profile_clicked"}
                      properties={
                        item.link === RESUME_URL
                          ? { location: "footer" }
                          : { platform: item.name, location: "footer" }
                      }
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-0.5 transition-colors hover:text-highlight"
                    >
                      {item.name}
                      <ArrowUpRight size={11} />
                    </TrackedLink>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </footer>
      </div>
    </div>
  );
}
