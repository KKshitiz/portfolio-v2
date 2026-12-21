import { navIndex } from "@/lib/nav";

/** Editorial page opener: numbered kicker, oversized serif title, italic standfirst. */
export function PageHeader({
  section,
  label,
  title,
  intro,
  children,
}: {
  /** Nav link this page belongs to, for its number (e.g. "/blogs" → 01). */
  section: string;
  label?: string;
  title: string;
  intro?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-12 sm:mb-16">
      <p className="kicker rise">
        <b>{navIndex(section)}</b>&nbsp;&nbsp;{label ?? title}
      </p>
      <h1
        className="rise mt-5 font-serif text-[clamp(2.75rem,8vw,5.25rem)] leading-[0.95] tracking-[-0.035em]"
        style={{ "--i": 1 } as React.CSSProperties}
      >
        {title}
        <span className="text-highlight">.</span>
      </h1>
      {intro && (
        <p
          className="rise mt-6 max-w-xl font-serif text-xl italic leading-snug text-muted sm:text-2xl"
          style={{ "--i": 2 } as React.CSSProperties}
        >
          {intro}
        </p>
      )}
      {children}
    </header>
  );
}

export function rise(i: number): React.CSSProperties {
  return { "--i": i } as React.CSSProperties;
}
