import type { Metadata } from "next";

// The CMS admin must never show up in search, even if a link to it leaks.
export const metadata: Metadata = {
  title: "Keystatic",
  robots: { index: false, follow: false },
};

// Deliberately isolated from the (site) route group: the site's globals.css
// (Tailwind preflight + theme tokens) would otherwise override Keystatic's
// own admin UI styling.
export default function KeystaticLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
