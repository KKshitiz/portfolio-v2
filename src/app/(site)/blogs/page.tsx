import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { PostList } from "@/components/post-list";
import { getAllBlogPosts } from "@/lib/content";

export const metadata: Metadata = {
  title: "Writing",
  description: "Essays and notes on software, design, and technology.",
};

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
