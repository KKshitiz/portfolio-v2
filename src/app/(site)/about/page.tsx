import { ArrowUpRight } from "lucide-react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import {
  absoluteUrl,
  breadcrumbSchema,
  buildMetadata,
  graph,
  ogImagePath,
  PERSON_ID,
  personSchema,
  WEBSITE_ID,
} from "@/lib/seo";
import { PageHeader, rise } from "@/components/page-header";
import { RESUME_URL, SOCIAL_LINKS } from "@/lib/nav";
import { TrackedLink } from "@/components/tracked-link";

export const metadata: Metadata = buildMetadata({
  title: "About",
  description:
    "About Kshitiz Kamal, a full-stack developer building mobile and web apps with Flutter, Next.js and TypeScript.",
  path: "/about",
  type: "profile",
  image: ogImagePath("page", "about"),
});

export default function AboutPage() {
  return (
    <section>
      <JsonLd
        data={graph(
          {
            "@type": "ProfilePage",
            url: absoluteUrl("/about"),
            name: "About Kshitiz Kamal",
            isPartOf: { "@id": WEBSITE_ID },
            mainEntity: { "@id": PERSON_ID },
          },
          {
            ...personSchema(),
            description:
              "Full-stack developer working across mobile and web, primarily with Flutter, Next.js and TypeScript.",
            knowsAbout: ["Flutter", "Dart", "Next.js", "React", "TypeScript", "Mobile app development", "Web development"],
          },
          breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "About", path: "/about" },
          ])
        )}
      />
      <PageHeader
        section="/about"
        title="About"
        intro="Full-stack developer, working across mobile and web."
      />
      <div className="prose prose-lead rise" style={rise(3)}>
        <p>
          Hi, I&apos;m Kshitiz Kamal &mdash; a full-stack developer who enjoys
          building useful software and writing about technology.
        </p>
        <p>
          I work across mobile and web, primarily with Flutter, Next.js, and
          TypeScript. When I&apos;m not coding I&apos;m usually reading,
          writing, or exploring new ideas.
        </p>
        <p>
          You can find my code on{" "}
          <TrackedLink
            event="social_profile_clicked"
            properties={{ platform: "GitHub", location: "about" }}
            href="https://github.com/KKshitiz"
            target="_blank"
            rel="noopener noreferrer"
          >
            GitHub
          </TrackedLink>
          , or browse what I&apos;ve been building on the{" "}
          <a href="/projects">projects</a> page.
        </p>
      </div>

      <ul className="rise mt-14 grid grid-cols-1 gap-3 sm:grid-cols-3" style={rise(4)}>
        {[
          { name: "Résumé", note: "PDF", link: RESUME_URL },
          ...SOCIAL_LINKS.map((s) => ({ ...s, note: s.name === "GitHub" ? "Code" : "Posts" })),
        ].map((item) => (
          <li key={item.name}>
            <TrackedLink
              event={item.link === RESUME_URL ? "resume_opened" : "social_profile_clicked"}
              properties={
                item.link === RESUME_URL ? { location: "about" } : { platform: item.name, location: "about" }
              }
              href={item.link}
              target="_blank"
              rel="noopener noreferrer"
              className="tile group h-full"
            >
              <div className="flex items-start justify-between">
                <span className="kicker">{item.note}</span>
                <ArrowUpRight
                  size={16}
                  className="text-subtle transition-all group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-highlight"
                />
              </div>
              <span className="mt-8 font-serif text-2xl tracking-tight transition-colors group-hover:text-highlight">
                {item.name}
              </span>
            </TrackedLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
