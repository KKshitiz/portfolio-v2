import { SOCIALS } from "@/lib/socials";

/** Main sections. `index` is the number shown in the nav and on each page's header. */
export const NAV_LINKS = [
  { name: "Writing", link: "/blogs", index: "01" },
  { name: "Micro", link: "/micro", index: "02" },
  { name: "Projects", link: "/projects", index: "03" },
  { name: "Health", link: "/health", index: "04" },
  { name: "Socials", link: "/socials", index: "05" },
  { name: "About", link: "/about", index: "06" },
] as const;

export const RESUME_URL = "https://resume.kshitizkamal.in";

/** Footer, menu and About page links, from the single list in src/lib/socials.ts. */
export const SOCIAL_LINKS = SOCIALS.map((s) => ({ name: s.label, link: s.url }));

export function navIndex(link: string): string {
  return NAV_LINKS.find((item) => item.link === link)?.index ?? "00";
}
