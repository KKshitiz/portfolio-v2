import type { Metadata } from "next";
import { buildMetadata, ogImagePath } from "@/lib/seo";
import { PageHeader } from "@/components/page-header";
import { PostList } from "@/components/post-list";
import { getAllBlogPosts } from "@/lib/content";

export const metadata: Metadata = buildMetadata({
  title: "Writing",
  description:
    "Essays by Kshitiz Kamal on software engineering, mobile and web development, design, and the craft of building things.",
  path: "/blogs",
  image: ogImagePath("page", "blogs"),
});

export default function BlogsPage() {
  const posts = getAllBlogPosts();

  return (
    <section data-wide>
      <PageHeader
        section="/blogs"
        label={`Writing · ${posts.length} ${posts.length === 1 ? "essay" : "essays"}`}
        title="Writing"
        intro="Essays and notes on software, design, and technology."
      />

      {posts.length === 0 ? (
        <p className="text-muted">No posts yet.</p>
      ) : (
        <PostList posts={posts} />
      )}
    </section>
  );
}
