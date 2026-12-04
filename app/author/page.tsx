
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Story = {
  id: string;
  title: string;
  slug: string;
  synopsis: string | null;
  status: string;
  created_at: string;
  cover_image_url: string | null;
  chapter_count: number;
};

export default function AuthorDashboard() {
  const router = useRouter();

  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [storySearch, setStorySearch] = useState("");
  const [storyFilter, setStoryFilter] = useState("All Stories");

  const [title, setTitle] = useState("");
  const [synopsis, setSynopsis] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        router.replace("/login");
        return;
      }

      const { data: authorAccess, error: authorAccessError } = await supabase
  .from("author_accounts")
  .select("user_id")
  .eq("user_id", user.id)
  .maybeSingle();

if (authorAccessError || !authorAccess) {
  router.replace("/account");
  return;
}

      const { data, error: storiesError } = await supabase
        .from("stories")
        .select(
          "id, title, slug, synopsis, status, created_at, cover_image_url"
        )
        .order("created_at", { ascending: false });

      if (storiesError) {
        setError("We couldn't load your stories. Please try again.");
        setLoading(false);
        return;
      }

      const { data: chapterRows, error: chapterError } = await supabase
        .from("chapters")
        .select("story_id");

      if (chapterError) {
        setError("We couldn't load your chapter counts.");
        setLoading(false);
        return;
      }

      const chapterCounts: Record<string, number> = {};

      (chapterRows ?? []).forEach((chapter) => {
        chapterCounts[chapter.story_id] =
          (chapterCounts[chapter.story_id] ?? 0) + 1;
      });

      setStories(
        (data ?? []).map((story) => ({
          ...story,
          chapter_count: chapterCounts[story.id] ?? 0,
        }))
      );

      setLoading(false);
    }

    loadDashboard();
  }, [router]);

  const draftCount = stories.filter(
    (story) => story.status === "draft"
  ).length;

  const publishedCount = stories.filter(
    (story) => story.status === "published"
  ).length;

  const totalChapters = stories.reduce(
    (total, story) => total + story.chapter_count,
    0
  );

  const filteredStories = stories.filter((story) => {
  const matchesSearch = story.title
    .toLowerCase()
    .includes(storySearch.trim().toLowerCase());

  const matchesStatus =
    storyFilter === "All Stories" ||
    story.status === storyFilter.toLowerCase();

  return matchesSearch && matchesStatus;
});

  function createSlug(value: string) {
    return value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
  }

  async function handleCreateStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!title.trim()) {
      setError("Please enter a story title.");
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    const slug = createSlug(title);

    const { data, error: insertError } = await supabase
      .from("stories")
      .insert({
        title: title.trim(),
        slug,
        synopsis: synopsis.trim() || null,
        status: "draft",
      })
      .select(
        "id, title, slug, synopsis, status, created_at, cover_image_url"
      )
      .single();

    if (insertError) {
      setError(
        insertError.code === "23505"
          ? "A story with this title or URL already exists. Please use a different title."
          : "We couldn't create your story. Please check your author access and try again."
      );
      setSaving(false);
      return;
    }

    setStories((current) => [
      { ...data, chapter_count: 0 },
      ...current,
    ]);

    setTitle("");
    setSynopsis("");
    setShowForm(false);
    setSaving(false);

    router.push(`/author/stories/${data.id}`);
  }

  async function togglePublication(story: Story) {
    const isPublishing = story.status !== "published";

    if (isPublishing && story.chapter_count === 0) {
      setError("Add at least one chapter before publishing this story.");
      setSuccess("");
      return;
    }

    const confirmed = window.confirm(
      isPublishing
        ? `Publish "${story.title}" and all its chapters?`
        : `Unpublish "${story.title}"? It will no longer appear in the public library.`
    );

    if (!confirmed) return;

    setPublishingId(story.id);
    setError("");
    setSuccess("");

    if (isPublishing) {
      const { data: updatedChapters, error: chapterError } = await supabase
        .from("chapters")
        .update({ status: "published" })
        .eq("story_id", story.id)
        .select("id");

      if (
        chapterError ||
        updatedChapters?.length !== story.chapter_count
      ) {
        setError("We couldn't publish all chapters. Please try again.");
        setPublishingId(null);
        return;
      }

      const { error: storyError } = await supabase
        .from("stories")
        .update({ status: "published" })
        .eq("id", story.id);

      if (storyError) {
        await supabase
          .from("chapters")
          .update({ status: "draft" })
          .eq("story_id", story.id);

        setError("We couldn't publish this story. Please try again.");
        setPublishingId(null);
        return;
      }

      setStories((current) =>
        current.map((item) =>
          item.id === story.id
            ? { ...item, status: "published" }
            : item
        )
      );

      setSuccess(`"${story.title}" is now published.`);
    } else {
      const { error: storyError } = await supabase
        .from("stories")
        .update({ status: "draft" })
        .eq("id", story.id);

      if (storyError) {
        setError("We couldn't unpublish this story. Please try again.");
        setPublishingId(null);
        return;
      }

      const { data: updatedChapters, error: chapterError } = await supabase
        .from("chapters")
        .update({ status: "draft" })
        .eq("story_id", story.id)
        .select("id");

      if (
        chapterError ||
        updatedChapters?.length !== story.chapter_count
      ) {
        setError(
          "The story is now unpublished, but some chapter statuses could not be updated."
        );
        setStories((current) =>
          current.map((item) =>
            item.id === story.id
              ? { ...item, status: "draft" }
              : item
          )
        );
        setPublishingId(null);
        return;
      }

      setStories((current) =>
        current.map((item) =>
          item.id === story.id
            ? { ...item, status: "draft" }
            : item
        )
      );

      setSuccess(`"${story.title}" has been unpublished.`);
    }

    setPublishingId(null);
  }

  if (loading) {
    return (
      <main className="author-dashboard">
        <div className="author-loading">
          <span className="reader-loading-line" />
        </div>
      </main>
    );
  }

  return (
    <main className="author-dashboard">
      <section className="author-welcome">
        <div>
          <p className="eyebrow">YOUR PRIVATE WORKSPACE</p>
          <h1>
            The Author's <em>Corner</em>
          </h1>
          <p>
            A quiet place to create, organise and share the stories
            you want the world to read.
          </p>
        </div>

        <button
          className="author-primary-button"
          onClick={() => {
            setShowForm(!showForm);
            setError("");
            setSuccess("");
          }}
        >
          {showForm ? "Close form" : "+ Create a story"}
        </button>
      </section>

      {error && <p className="author-error">{error}</p>}
      {success && <p className="workspace-success">{success}</p>}

      <section className="author-stat-grid">
        <div className="author-stat-card">
          <span>TOTAL STORIES</span>
          <strong>{stories.length}</strong>
          <p>Your creative collection</p>
        </div>

        <div className="author-stat-card">
          <span>IN PROGRESS</span>
          <strong>{draftCount}</strong>
          <p>Stories still being written</p>
        </div>

        <div className="author-stat-card">
          <span>PUBLISHED</span>
          <strong>{publishedCount}</strong>
          <p>Stories available to readers</p>
        </div>

        <div className="author-stat-card">
          <span>TOTAL CHAPTERS</span>
          <strong>{totalChapters}</strong>
          <p>Across your story collection</p>
        </div>
      </section>

      {showForm && (
        <section className="author-create-panel">
          <p className="eyebrow">A NEW BEGINNING</p>
          <h2>Create a story</h2>
          <p className="author-form-intro">
            Start with a title. You can add chapters and other details
            afterwards.
          </p>

          <form onSubmit={handleCreateStory}>
            <label htmlFor="story-title">Story title</label>
            <input
              id="story-title"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Give your story a name"
              required
            />

            <label htmlFor="story-synopsis">Subtitle or description</label>
            <textarea
              id="story-synopsis"
              value={synopsis}
              onChange={(event) => setSynopsis(event.target.value)}
              placeholder="A few words about your story..."
              rows={4}
            />

            <button
              type="submit"
              className="author-primary-button"
              disabled={saving}
            >
              {saving ? "Creating..." : "Create draft"}
            </button>
          </form>
        </section>
      )}

      <section className="author-stories-section">
        <div className="author-section-heading">
          <div>
            <p className="eyebrow">YOUR COLLECTION</p>
            <h2>Your stories</h2>
          </div>

          <span>{stories.length} stories</span>
        </div>

        <div className="author-library-controls">
  <input
    type="search"
    placeholder="Search your stories..."
    value={storySearch}
    onChange={(event) => setStorySearch(event.target.value)}
    aria-label="Search your stories"
  />

  <select
    value={storyFilter}
    onChange={(event) => setStoryFilter(event.target.value)}
    aria-label="Filter stories by publication status"
  >
    <option value="All Stories">All Stories</option>
    <option value="draft">Drafts</option>
    <option value="published">Published</option>
  </select>

  <span>
    Showing {filteredStories.length} of {stories.length} stories
  </span>
</div>

        {stories.length === 0 ? (
          <div className="author-empty-state">
            <h3>Your first story begins here.</h3>
            <p>
              Create a story and start building your own little
              library of worlds and characters.
            </p>
            <button
              className="author-primary-button"
              onClick={() => setShowForm(true)}
            >
              Create your first story
            </button>
          </div>
      ) : filteredStories.length === 0 ? (
  <div className="author-empty-state">
    <h3>No matching stories found.</h3>
    <p>
      Try another title or change the publication filter.
    </p>

    <button
      className="author-secondary-button"
      onClick={() => {
        setStorySearch("");
        setStoryFilter("All Stories");
      }}
    >
      Clear search and filters
    </button>
  </div>
) : (
  <div className="author-story-list">
    {filteredStories.map((story) => (
              <article className="author-story-card author-story-card-enhanced" key={story.id}>
                {story.cover_image_url ? (
                  <img
                    src={story.cover_image_url}
                    alt={`${story.title} cover`}
                    className="author-story-thumbnail"
                  />
                ) : (
                  <div className="author-story-thumbnail author-story-thumbnail-empty">
                    No cover
                  </div>
                )}

                <div className="author-story-details">
                  <span
                    className={`author-status ${
                      story.status === "published" ? "published" : "draft"
                    }`}
                  >
                    {story.status}
                  </span>

                  <h3>{story.title}</h3>

                  {story.synopsis && <p>{story.synopsis}</p>}

                  <div className="author-story-metadata">
                    <span>
                      {story.chapter_count}{" "}
                      {story.chapter_count === 1 ? "chapter" : "chapters"}
                    </span>
                    <span>
                      Created{" "}
                      {new Date(story.created_at).toLocaleDateString("en", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                </div>

                <div className="author-story-actions author-story-actions-enhanced">
                  <Link
                    href={`/author/stories/${story.id}`}
                    className="author-primary-button"
                  >
                    Edit story
                  </Link>

                  <Link
                    href={`/stories/${story.slug}`}
                    className="author-secondary-button"
                  >
                    Preview
                  </Link>

                  <button
                    type="button"
                    className={
                      story.status === "published"
                        ? "author-secondary-button"
                        : "author-publish-button"
                    }
                    onClick={() => togglePublication(story)}
                    disabled={publishingId === story.id}
                  >
                    {publishingId === story.id
                      ? "Please wait..."
                      : story.status === "published"
                        ? "Unpublish"
                        : "Publish"}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="author-dashboard-footer">
        BETWEEN THE PAGES · YOUR SPACE TO CREATE
      </div>
    </main>
  );
}
