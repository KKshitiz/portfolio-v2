import Link from "next/link";
import { NotFoundTracker } from "@/components/not-found-tracker";

export function NotFoundContent() {
  return (
    <section className="py-16 sm:py-24">
      <NotFoundTracker />
      <p className="kicker rise">
        <b>404</b>&nbsp;&nbsp;Page not found
      </p>
      <h1
        className="rise mt-5 font-serif text-[clamp(3rem,9vw,6rem)] leading-[0.95] tracking-[-0.035em]"
        style={{ "--i": 1 } as React.CSSProperties}
      >
        Lost the plot<span className="text-highlight">.</span>
      </h1>
      <p
        className="rise mt-6 max-w-md font-serif text-xl italic leading-snug text-muted"
        style={{ "--i": 2 } as React.CSSProperties}
      >
        This page doesn&apos;t exist. It may have been moved, or the link might be wrong.
      </p>
      <Link
        href="/"
        className="rise mt-10 inline-flex items-center gap-1.5 rounded-full bg-highlight px-4 py-2 font-mono text-[0.72rem] uppercase tracking-wider text-background transition-opacity hover:opacity-85"
        style={{ "--i": 3 } as React.CSSProperties}
      >
        ← Back home
      </Link>
    </section>
  );
}
