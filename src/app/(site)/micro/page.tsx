import type { Metadata } from "next";
import { buildMetadata, ogImagePath } from "@/lib/seo";
import { Suspense } from "react";
import { MicroList } from "@/components/micro-list";
import { PageHeader } from "@/components/page-header";
import { getAllMicroPosts, getTagCounts } from "@/lib/content";

export const metadata: Metadata = buildMetadata({
  title: "Micro",
  description:
    "Short notes, thoughts and quick updates from Kshitiz Kamal: what I'm building, reading and learning.",
  path: "/micro",
  image: ogImagePath("page", "micro"),
});

export default function MicroPage() {
  const posts = getAllMicroPosts();
  const tags = getTagCounts(posts);

  return (
    <section data-wide>
      <PageHeader
        section="/micro"
        label="Micro · the notebook"
        title="Micro"
        intro="Short thoughts and quick updates."
      />

      {posts.length === 0 ? (
        <p className="text-muted">Nothing here yet.</p>
      ) : (
        // MicroList reads the ?tag= param via useSearchParams, which needs a
        // Suspense boundary for the page to stay statically rendered.
        <Suspense fallback={null}>
          <MicroList posts={posts} tags={tags} />
        </Suspense>
      )}
    </section>
  );
}
