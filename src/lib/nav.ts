/** Main sections. `index` is the number shown in the nav and on each page's header. */
export const NAV_LINKS = [
  { name: "Writing", link: "/blogs", index: "01" },
  { name: "Micro", link: "/micro", index: "02" },
  { name: "Projects", link: "/projects", index: "03" },
  { name: "Health", link: "/health", index: "04" },
  { name: "About", link: "/about", index: "05" },
] as const;

export const RESUME_URL = "https://resume.kshitizkamal.in";

export const SOCIAL_LINKS = [
  { name: "GitHub", link: "https://github.com/KKshitiz" },
  { name: "Twitter", link: "https://twitter.com/KKshitiz" },
] as const;

export function navIndex(link: string): string {
  return NAV_LINKS.find((item) => item.link === link)?.index ?? "00";
}
