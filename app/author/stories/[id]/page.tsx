
"use client";

import { Suspense, useEffect, useState } from "react";
import type { FormEvent, ChangeEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Story = {
  id: string;
  title: string;
  slug: string;
  synopsis: string | null;
  epigraph: string | null;
  status: string;
  cover_image_url: string | null;
  cover_background_url: string | null;
};

type Chapter = {
  id: string;
  chapter_number: number;
  title: string;
  content: string;
  status: string;
};

function StoryWorkspace() {
  const params = useParams<{ id: string }>();
  const storyId = params.id;
  const router = useRouter();

  const [story, setStory] = useState<Story | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);

  const [loading, setLoading] = useState(true);
  const [savingStory, setSavingStory] = useState(false);
  const [savingChapter, setSavingChapter] = useState(false);
  const [savingCover, setSavingCover] = useState(false);

  const [storyTitle, setStoryTitle] = useState("");
const [synopsis, setSynopsis] = useState("");
const [epigraph, setEpigraph] = useState("");

  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterContent, setChapterContent] = useState("");
  const [showChapterEditor, setShowChapterEditor] = useState(false);

  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState("");
  const [backgroundFile, setBackgroundFile] = useState<File | null>(null);
  const [backgroundPreview, setBackgroundPreview] = useState("");
  const [savingBackground, setSavingBackground] = useState(false);
  const [publishing, setPublishing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadWorkspace() {
      setLoading(true);
      setError("");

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

      const { data: storyData, error: storyError } = await supabase
        .from("stories")
        .select("id, title, slug, synopsis, epigraph, status, cover_image_url, cover_background_url")
        .eq("id", storyId)
        .single();

      if (storyError || !storyData) {
        setError("We couldn't find this story or you don't have access.");
        setLoading(false);
        return;
      }

      const { data: chapterData, error: chapterError } = await supabase
        .from("chapters")
        .select("id, chapter_number, title, content, status")
        .eq("story_id", storyId)
        .order("chapter_number", { ascending: true });

      if (chapterError) {
        setError("We couldn't load the chapters.");
        setLoading(false);
        return;
      }

      setStory(storyData);
      setStoryTitle(storyData.title);
      setSynopsis(storyData.synopsis ?? "");
      setEpigraph(storyData.epigraph ?? "");
      setChapters(chapterData ?? []);
      setLoading(false);
    }

    loadWorkspace();
  }, [storyId, router]);

  useEffect(() => {
    if (!coverFile) {
      setCoverPreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(coverFile);
    setCoverPreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [coverFile]);

    // NEW: background preview
  useEffect(() => {
    if (!backgroundFile) {
      setBackgroundPreview("");
      return;
    }

    const previewUrl = URL.createObjectURL(backgroundFile);
    setBackgroundPreview(previewUrl);

    return () => URL.revokeObjectURL(previewUrl);
  }, [backgroundFile]);
  

  async function saveStory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!story || !storyTitle.trim()) {
      setError("Please enter a story title.");
      return;
    }

    setSavingStory(true);
    setError("");
    setSuccess("");

    const { data, error: updateError } = await supabase
      .from("stories")
      .update({
        title: storyTitle.trim(),
        synopsis: synopsis.trim() || null,
        epigraph: epigraph.trim() || null,
      })
      .eq("id", story.id)
      .select("id, title, slug, synopsis, epigraph, status, cover_image_url, cover_background_url")
      .single();

    if (updateError) {
      setError("We couldn't save your story details.");
    } else {
      setStory(data);
      setSuccess("Story details saved successfully.");
    }

    setSavingStory(false);
  }

 
async function changePublicationStatus() {
  if (!story) return;

  const isPublishing = story.status !== "published";

  if (isPublishing && chapters.length === 0) {
    setError("Please create at least one chapter before publishing your story.");
    return;
  }

  const confirmed = window.confirm(
    isPublishing
      ? "Publish this story and all its chapters? Readers will be able to see it."
      : "Unpublish this story? It will no longer appear in the public story library."
  );

  if (!confirmed) return;

  setPublishing(true);
  setError("");
  setSuccess("");

  if (isPublishing) {
    // First, publish the story.
    const { data, error: storyError } = await supabase
      .from("stories")
      .update({ status: "published" })
      .eq("id", story.id)
      .select("id, title, slug, synopsis, epigraph, status, cover_image_url, cover_background_url")
      .single();

    if (storyError) {
      setError("We couldn't publish your story. Please try again.");
      setPublishing(false);
      return;
    }

    // Now publish all chapters.
    // The story is already published, so the notification trigger can run.
    const { data: updatedChapters, error: chapterError } = await supabase
      .from("chapters")
      .update({ status: "published" })
      .eq("story_id", story.id)
      .select("id");

    if (chapterError || updatedChapters?.length !== chapters.length) {
      // Restore the story and chapter statuses if publishing fails.
      await supabase
        .from("stories")
        .update({ status: "draft" })
        .eq("id", story.id);

      await Promise.all(
        chapters.map((chapter) =>
          supabase
            .from("chapters")
            .update({ status: chapter.status })
            .eq("id", chapter.id)
        )
      );

      setError("We couldn't publish all chapters. Please try again.");
      setPublishing(false);
      return;
    }

    setStory(data);
    setChapters((current) =>
      current.map((chapter) => ({ ...chapter, status: "published" }))
    );

    setSuccess("Your story is now published and visible to readers.");
  } else {
    // Unpublish the story first so it disappears from the public library.
    const { data, error: storyError } = await supabase
      .from("stories")
      .update({ status: "draft" })
      .eq("id", story.id)
      .select("id, title, slug, synopsis, epigraph, status, cover_image_url, cover_background_url")
      .single();

    if (storyError) {
      setError("We couldn't unpublish your story. Please try again.");
      setPublishing(false);
      return;
    }

    setStory(data);

    // Return all chapters to draft.
    const { data: updatedChapters, error: chapterError } = await supabase
      .from("chapters")
      .update({ status: "draft" })
      .eq("story_id", story.id)
      .select("id");

    if (chapterError || updatedChapters?.length !== chapters.length) {
      setError("The story is now hidden, but we couldn't update every chapter status.");
      setPublishing(false);
      return;
    }

    setChapters((current) =>
      current.map((chapter) => ({ ...chapter, status: "draft" }))
    );

    setSuccess("Your story has been unpublished and returned to draft.");
  }

  setPublishing(false);
}


  function handleCoverSelection(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setError("Please choose a JPG, PNG or WebP image.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Your cover image must be smaller than 5 MB.");
      event.target.value = "";
      return;
    }

    setCoverFile(file);
  }


    function handleBackgroundSelection(
    event: ChangeEvent<HTMLInputElement>
    ) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
        setError("Please choose a JPG, PNG or WebP background image.");
        event.target.value = "";
        return;
    }

    if (file.size > 5 * 1024 * 1024) {
        setError("Your background image must be smaller than 5 MB.");
        event.target.value = "";
        return;
    }

    setBackgroundFile(file);
    }


  function getCoverStoragePath(url: string) {
    const marker = "/storage/v1/object/public/story-covers/";
    const markerIndex = url.indexOf(marker);

    if (markerIndex === -1) return null;

    return decodeURIComponent(url.substring(markerIndex + marker.length));
  }

  async function uploadCover() {
    if (!story || !coverFile) {
      setError("Please choose a cover image first.");
      return;
    }

    setSavingCover(true);
    setError("");
    setSuccess("");

    const extension = coverFile.type === "image/jpeg"
      ? "jpg"
      : coverFile.type === "image/png"
        ? "png"
        : "webp";

    const filePath = `${story.id}/cover-${Date.now()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("story-covers")
      .upload(filePath, coverFile, {
        cacheControl: "3600",
        upsert: false,
        contentType: coverFile.type,
      });

    if (uploadError) {
      setError(`Cover upload failed: ${uploadError.message}`);
      setSavingCover(false);
      return;
    }

    const { data: publicUrlData } = supabase.storage
      .from("story-covers")
      .getPublicUrl(filePath);

    const newCoverUrl = publicUrlData.publicUrl;

    const { data: updatedStory, error: updateError } = await supabase
      .from("stories")
      .update({ cover_image_url: newCoverUrl })
      .eq("id", story.id)
      .select("id, title, slug, synopsis, epigraph, status, cover_image_url, cover_background_url")
      .single();

    if (updateError) {
      await supabase.storage.from("story-covers").remove([filePath]);
      setError("The image uploaded, but we couldn't save it to your story.");
      setSavingCover(false);
      return;
    }

    if (story.cover_image_url) {
      const oldPath = getCoverStoragePath(story.cover_image_url);

      if (oldPath) {
        await supabase.storage.from("story-covers").remove([oldPath]);
      }
    }

    setStory(updatedStory);
    setCoverFile(null);
    setSuccess("Your story cover has been uploaded successfully.");
    setSavingCover(false);
  }

  async function removeCover() {
    if (!story?.cover_image_url) return;

    const confirmed = window.confirm(
      "Are you sure you want to remove this story cover?"
    );

    if (!confirmed) return;

    setSavingCover(true);
    setError("");
    setSuccess("");

    const oldPath = getCoverStoragePath(story.cover_image_url);

    const { data, error: updateError } = await supabase
      .from("stories")
      .update({ cover_image_url: null })
      .eq("id", story.id)
      .select("id, title, slug, synopsis, epigraph, status, cover_image_url, cover_background_url")
      .single();

    if (updateError) {
      setError("We couldn't remove the story cover.");
      setSavingCover(false);
      return;
    }

    if (oldPath) {
      await supabase.storage.from("story-covers").remove([oldPath]);
    }

    setStory(data);
    setCoverFile(null);
    setSuccess("Story cover removed successfully.");
    setSavingCover(false);
  }


async function uploadBackground() {
  if (!story || !backgroundFile) {
    setError("Please choose a background image first.");
    return;
  }

  setSavingBackground(true);
  setError("");
  setSuccess("");

  const extension =
    backgroundFile.type === "image/jpeg"
      ? "jpg"
      : backgroundFile.type === "image/png"
        ? "png"
        : "webp";

  const filePath = `${story.id}/background-${Date.now()}.${extension}`;

  const { error: uploadError } = await supabase.storage
    .from("story-covers")
    .upload(filePath, backgroundFile, {
      cacheControl: "3600",
      upsert: false,
      contentType: backgroundFile.type,
    });

  if (uploadError) {
    setError(`Background upload failed: ${uploadError.message}`);
    setSavingBackground(false);
    return;
  }

  const { data: publicUrlData } = supabase.storage
    .from("story-covers")
    .getPublicUrl(filePath);

  const newBackgroundUrl = publicUrlData.publicUrl;

  const { data: updatedStory, error: updateError } = await supabase
    .from("stories")
    .update({ cover_background_url: newBackgroundUrl })
    .eq("id", story.id)
    .select(
      "id, title, slug, synopsis, epigraph, status, cover_image_url, cover_background_url"
    )
    .single();

  if (updateError) {
    await supabase.storage.from("story-covers").remove([filePath]);
    setError("The image uploaded, but we couldn't save it to your story.");
    setSavingBackground(false);
    return;
  }

  if (story.cover_background_url) {
    const oldPath = getCoverStoragePath(story.cover_background_url);

    if (oldPath) {
      await supabase.storage.from("story-covers").remove([oldPath]);
    }
  }

  setStory(updatedStory);
  setBackgroundFile(null);
  setSuccess("Your story background has been uploaded successfully.");
  setSavingBackground(false);
}

async function removeBackground() {
  if (!story?.cover_background_url) return;

  const confirmed = window.confirm(
    "Are you sure you want to remove this background image?"
  );

  if (!confirmed) return;

  setSavingBackground(true);
  setError("");
  setSuccess("");

  const oldPath = getCoverStoragePath(story.cover_background_url);

  const { data, error: updateError } = await supabase
    .from("stories")
    .update({ cover_background_url: null })
    .eq("id", story.id)
    .select(
      "id, title, slug, synopsis, epigraph, status, cover_image_url, cover_background_url"
    )
    .single();

  if (updateError) {
    setError("We couldn't remove the background image.");
    setSavingBackground(false);
    return;
  }

  if (oldPath) {
    await supabase.storage.from("story-covers").remove([oldPath]);
  }

  setStory(data);
  setBackgroundFile(null);
  setSuccess("Story background removed successfully.");
  setSavingBackground(false);
}


  function openNewChapter() {
    setEditingChapterId(null);
    setChapterTitle("");
    setChapterContent("");
    setShowChapterEditor(true);
    setError("");
    setSuccess("");
  }

  function openChapter(chapter: Chapter) {
    setEditingChapterId(chapter.id);
    setChapterTitle(chapter.title);
    setChapterContent(chapter.content);
    setShowChapterEditor(true);
    setError("");
    setSuccess("");
  }

  async function changeChapterPublicationStatus(chapter: Chapter) {
  if (!story) return;

  const isPublishing = chapter.status !== "published";

  if (isPublishing && story.status !== "published") {
    setError("Please publish the story before publishing an individual chapter.");
    return;
  }

  const nextStatus = isPublishing ? "published" : "draft";

  setError("");
  setSuccess("");

  const { data, error: updateError } = await supabase
    .from("chapters")
    .update({ status: nextStatus })
    .eq("id", chapter.id)
    .eq("story_id", story.id)
    .select("id, chapter_number, title, content, status")
    .single();

  if (updateError) {
    console.error("Chapter publication error:", updateError);
    setError(
      isPublishing
        ? "We couldn't publish this chapter. Please try again."
        : "We couldn't unpublish this chapter. Please try again."
    );
    return;
  }

  setChapters((current) =>
    current.map((item) =>
      item.id === data.id ? data : item
    )
  );

  setSuccess(
    isPublishing
      ? `Chapter ${String(chapter.chapter_number).padStart(2, "0")} is now published.`
      : `Chapter ${String(chapter.chapter_number).padStart(2, "0")} has been returned to draft.`
  );
}

 async function saveChapter(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();

  if (!chapterTitle.trim()) {
    setError("Please enter a chapter title.");
    return;
  }

  setSavingChapter(true);
  setError("");
  setSuccess("");

  if (editingChapterId) {
    const { data, error: updateError } = await supabase
      .from("chapters")
      .update({
        title: chapterTitle.trim(),
        content: chapterContent,
      })
      .eq("id", editingChapterId)
      .eq("story_id", storyId)
      .select("id, chapter_number, title, content, status")
      .single();

    if (updateError) {
      setError("We couldn't save this chapter.");
    } else {
      setChapters((current) =>
        current.map((chapter) =>
          chapter.id === data.id ? data : chapter
        )
      );
      setSuccess("Chapter saved successfully.");
    }
  } else {
    const nextNumber =
      chapters.length > 0
        ? Math.max(...chapters.map((chapter) => chapter.chapter_number)) + 1
        : 1;

    const { data, error: insertError } = await supabase
      .from("chapters")
      .insert({
        story_id: storyId,
        chapter_number: nextNumber,
        title: chapterTitle.trim(),
        content: chapterContent,
        status: "draft",
      })
      .select("id, chapter_number, title, content, status")
      .single();

    if (insertError) {
      setError("We couldn't create this chapter.");
    } else {
      setChapters((current) => [...current, data]);

      // Clear and close the form after creating a new chapter.
      setEditingChapterId(null);
      setChapterTitle("");
      setChapterContent("");
      setShowChapterEditor(false);

      setSuccess(
        `Chapter ${String(data.chapter_number).padStart(2, "0")} created successfully. It is currently a draft.`
      );
    }
  }

  setSavingChapter(false);
}

  if (loading) {
    return (
      <main className="author-workspace">
        <div className="author-loading">
          <span className="reader-loading-line" />
        </div>
      </main>
    );
  }

  if (!story) {
    return (
      <main className="author-workspace">
        <div className="workspace-message">
          <h2>Story unavailable</h2>
          <p>{error}</p>
          <Link href="/author">Return to dashboard</Link>
        </div>
      </main>
    );
  }

  return (
    <main className="author-workspace">
      <div className="workspace-back">
        <Link href="/author">← Back to author dashboard</Link>
      </div>

      <section className="workspace-heading">
        <p className="eyebrow">YOUR WRITING WORKSPACE</p>
        <h1>
          Manage your <em>story</em>
        </h1>
        <p>Everything about this story, gathered in one quiet place.</p>
        <span className={`author-status ${story.status === "published" ? "published" : "draft"}`}>
          {story.status}
        </span>
      </section>

      {error && <p className="author-error workspace-alert">{error}</p>}
      {success && <p className="workspace-success">{success}</p>}

      <section className="workspace-details workspace-publication">
  <div className="workspace-section-heading">
    <p className="eyebrow">YOUR STORY'S VISIBILITY</p>
    <h2>Publication</h2>
    <p>
      Control whether your story is available to readers on Between the Pages.
    </p>
  </div>

  <div className="publication-status-row">
    <div>
      <span className="publication-label">Current status</span>
      <span
        className={`author-status ${
          story.status === "published" ? "published" : "draft"
        }`}
      >
        {story.status}
      </span>
    </div>

    <span className="publication-chapter-count">
      {chapters.length} {chapters.length === 1 ? "chapter" : "chapters"}
    </span>
  </div>

  {story.status === "published" ? (
    <>
      <p className="workspace-editor-note">
        Your story is live. Readers can discover it in Explore Stories.
      </p>

      <button
        type="button"
        className="author-secondary-button"
        onClick={changePublicationStatus}
        disabled={publishing}
      >
        {publishing ? "Unpublishing..." : "Unpublish story"}
      </button>
    </>
  ) : (
    <>
      <p className="workspace-editor-note">
        Your story is currently a draft and is not listed in the public library.
        Publishing will make the story and all its chapters available to readers.
      </p>

      <button
        type="button"
        className="author-primary-button"
        onClick={changePublicationStatus}
        disabled={publishing || chapters.length === 0}
      >
        {publishing ? "Publishing..." : "Publish story"}
      </button>

      {chapters.length === 0 && (
        <p className="workspace-editor-note">
          Add at least one chapter before publishing.
        </p>
      )}
    </>
  )}
</section>

      <section className="workspace-details">
        <div className="workspace-section-heading">
          <p className="eyebrow">STORY INFORMATION</p>
          <h2>Story details</h2>
        </div>

        <form onSubmit={saveStory} className="workspace-form">
          <label htmlFor="workspace-title">Story title</label>
          <input
            id="workspace-title"
            value={storyTitle}
            onChange={(event) => setStoryTitle(event.target.value)}
            required
          />

          <label htmlFor="workspace-epigraph">Story epigraph</label>
<textarea
  id="workspace-epigraph"
  value={epigraph}
  onChange={(event) => setEpigraph(event.target.value)}
  placeholder="Write a meaningful line that captures the heart of your story..."
  rows={3}
/>

<label htmlFor="workspace-synopsis">Subtitle or description</label>
<textarea
  id="workspace-synopsis"
  value={synopsis}
  onChange={(event) => setSynopsis(event.target.value)}
  rows={4}
/>

          <button
            type="submit"
            className="author-primary-button"
            disabled={savingStory}
          >
            {savingStory ? "Saving..." : "Save story details"}
          </button>
        </form>
      </section>

      <section className="workspace-cover">
        <div className="workspace-section-heading">
          <p className="eyebrow">THE FIRST IMPRESSION</p>
          <h2>Story cover</h2>
          <p>Choose the image readers will see when they discover your story.</p>
        </div>

        {coverPreview ? (
          <div className="workspace-cover-preview">
            <img src={coverPreview} alt="Selected story cover preview" />
            <span>New image preview</span>
          </div>
        ) : story.cover_image_url ? (
          <div className="workspace-cover-preview">
            <img src={story.cover_image_url} alt={`${story.title} cover`} />
            <span>Current story cover</span>
          </div>
        ) : (
          <div className="workspace-cover-empty">
            <p>No cover image has been added yet.</p>
          </div>
        )}

        <div className="workspace-cover-controls">
          <label htmlFor="story-cover-upload" className="author-secondary-button">
            Choose image
          </label>

          <input
            id="story-cover-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleCoverSelection}
            disabled={savingCover}
          />

          {coverFile && (
            <span className="workspace-cover-filename">
              {coverFile.name}
            </span>
          )}
        </div>

        <p className="workspace-editor-note">
          Accepted formats: JPG, PNG and WebP. Maximum file size: 5 MB.
        </p>

        <div className="workspace-editor-actions">
          <button
            type="button"
            className="author-primary-button"
            onClick={uploadCover}
            disabled={!coverFile || savingCover}
          >
            {savingCover ? "Uploading..." : "Upload and save cover"}
          </button>

          {story.cover_image_url && (
            <button
              type="button"
              className="author-secondary-button"
              onClick={removeCover}
              disabled={savingCover}
            >
              Remove current cover
            </button>
          )}
        </div>
      </section>


      <section className="workspace-cover workspace-background">
        <div className="workspace-section-heading">
          <p className="eyebrow">THE WORLD OF YOUR STORY</p>
          <h2>Story background</h2>
          <p>
            Upload a wide landscape image to create the atmosphere
            behind your story details.
          </p>
        </div>

        {backgroundPreview ? (
          <div className="workspace-background-preview">
            <img
              src={backgroundPreview}
              alt="Selected story background preview"
            />
            <span>New background preview</span>
          </div>
        ) : story.cover_background_url ? (
          <div className="workspace-background-preview">
            <img
              src={story.cover_background_url}
              alt={`${story.title} background`}
            />
            <span>Current story background</span>
          </div>
        ) : (
          <div className="workspace-background-empty">
            <p>No background image has been added yet.</p>
          </div>
        )}

        <div className="workspace-cover-controls">
          <label
            htmlFor="story-background-upload"
            className="author-secondary-button"
          >
            Choose background
          </label>

          <input
            id="story-background-upload"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleBackgroundSelection}
            disabled={savingBackground}
          />

          {backgroundFile && (
            <span className="workspace-cover-filename">
              {backgroundFile.name}
            </span>
          )}
        </div>

        <p className="workspace-editor-note">
          Recommended dimensions: 1600 × 600 pixels.
          Accepted formats: JPG, PNG and WebP. Maximum file size: 5 MB.
        </p>

        <div className="workspace-editor-actions">
          <button
            type="button"
            className="author-primary-button"
            onClick={uploadBackground}
            disabled={!backgroundFile || savingBackground}
          >
            {savingBackground ? "Uploading..." : "Upload and save background"}
          </button>

          {story.cover_background_url && (
            <button
              type="button"
              className="author-secondary-button"
              onClick={removeBackground}
              disabled={savingBackground}
            >
              Remove background
            </button>
          )}
        </div>
      </section>


      <section className="workspace-chapters">
        <div className="workspace-section-heading workspace-chapter-heading">
          <div>
            <p className="eyebrow">THE STORY UNFOLDS</p>
            <h2>Chapters</h2>
            <p>{chapters.length} chapters in this story</p>
          </div>

          <button
            className="author-primary-button"
            onClick={openNewChapter}
          >
            + Add chapter
          </button>
        </div>

        {chapters.length === 0 ? (
          <div className="author-empty-state">
            <h3>Your first chapter is waiting.</h3>
            <p>Create a chapter and begin writing your story.</p>
            <button
              className="author-primary-button"
              onClick={openNewChapter}
            >
              Create first chapter
            </button>
          </div>
        ) : (
          <div className="workspace-chapter-list">
            {chapters.map((chapter) => (
              <article className="workspace-chapter-card" key={chapter.id}>
                <div className="workspace-chapter-info">
                  <span>
                    CHAPTER {String(chapter.chapter_number).padStart(2, "0")}
                  </span>
                  <h3>{chapter.title}</h3>
                  <small>{chapter.status}</small>
                </div>

                <div className="workspace-editor-actions">
  <button
    type="button"
    className="author-secondary-button"
    onClick={() => openChapter(chapter)}
  >
    Edit chapter
  </button>

  <button
    type="button"
    className={
      chapter.status === "published"
        ? "author-secondary-button"
        : "author-primary-button"
    }
    onClick={() => changeChapterPublicationStatus(chapter)}
  >
    {chapter.status === "published"
      ? "Unpublish chapter"
      : "Publish chapter"}
  </button>
</div>
              </article>
            ))}
          </div>
        )}
      </section>

      {showChapterEditor && (
        <section className="workspace-editor">
          <div className="workspace-section-heading">
            <p className="eyebrow">
              {editingChapterId ? "CHAPTER EDITOR" : "A NEW CHAPTER"}
            </p>
            <h2>
              {editingChapterId ? "Edit chapter" : "Write a chapter"}
            </h2>
          </div>

          <form onSubmit={saveChapter} className="workspace-form">
            <label htmlFor="chapter-title">Chapter title</label>
            <input
              id="chapter-title"
              value={chapterTitle}
              onChange={(event) => setChapterTitle(event.target.value)}
              placeholder="Enter chapter title"
              required
            />

            <label htmlFor="chapter-content">Chapter text</label>
            <textarea
              id="chapter-content"
              className="workspace-writing-area"
              value={chapterContent}
              onChange={(event) => setChapterContent(event.target.value)}
              placeholder="Begin writing your chapter here. Leave a blank line between paragraphs."
              rows={18}
            />

            <p className="workspace-editor-note">
              Leave a blank line between paragraphs. Your text will appear
              with those paragraph breaks in the reader.
            </p>

            <div className="workspace-editor-actions">
              <button
                type="submit"
                className="author-primary-button"
                disabled={savingChapter}
              >
                {savingChapter ? "Saving..." : "Save chapter"}
              </button>

              <button
                type="button"
                className="author-secondary-button"
                onClick={() => {
                  setEditingChapterId(null);
                  setChapterTitle("");
                  setChapterContent("");
                  setShowChapterEditor(false);
                  setError("");
                  setSuccess("");
                }}
              >
                Close editor
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="workspace-preview">
        <Link href={`/stories/${story.slug}`} className="author-secondary-button">
          Preview story
        </Link>
      </div>
    </main>
  );
}

function WorkspaceFallback() {
  return (
    <main className="author-workspace">
      <div className="author-loading">
        <span className="reader-loading-line" />
      </div>
    </main>
  );
}

export default function AuthorStoryPage() {
  return (
    <Suspense fallback={<WorkspaceFallback />}>
      <StoryWorkspace />
    </Suspense>
  );
}
