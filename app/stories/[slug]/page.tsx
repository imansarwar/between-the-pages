
"use client";

import { useState, useEffect, useRef, useMemo, Suspense } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Story = {
  id: string;
  title: string;
  synopsis: string | null;
  epigraph: string | null;
  cover_image_url: string | null;
  cover_background_url: string | null;
};

type Chapter = {
  id: string;
  chapter_number: number;
  title: string;
  content: string;
};

type BookmarkSymbol =
  | "flower"
  | "heart"
  | "moon"
  | "stars"
  | "butterfly"
  | "sparkle";

type PendingRestore = {
  chapterId: string;
  percentage: number;
};

const bookmarkSymbols: {
  id: BookmarkSymbol;
  character: string;
  label: string;
}[] = [
  { id: "flower", character: "✿", label: "Flower" },
  { id: "heart", character: "♡", label: "Heart" },
  { id: "moon", character: "☾", label: "Moon" },
  { id: "stars", character: "✦", label: "Stars" },
  { id: "butterfly", character: "ʚଓ", label: "Butterfly" },
  { id: "sparkle", character: "✧", label: "Sparkle" },
];

function chapterLabel(number: number) {
  const words = [
    "ONE", "TWO", "THREE", "FOUR", "FIVE",
    "SIX", "SEVEN", "EIGHT", "NINE", "TEN",
  ];

  return `CHAPTER ${words[number - 1] ?? number}`;
}

// Divide chapter paragraphs into individual reading pages.
function paginateParagraphs(
  paragraphs: string[],
  maxCharacters: number
): string[][] {
  const pages: string[][] = [];
  let currentPage: string[] = [];
  let currentLength = 0;

  const addChunk = (chunk: string) => {
    const chunkLength = chunk.length + 100;

    if (
      currentPage.length > 0 &&
      currentLength + chunkLength > maxCharacters
    ) {
      pages.push(currentPage);
      currentPage = [];
      currentLength = 0;
    }

    currentPage.push(chunk);
    currentLength += chunkLength;
  };

  paragraphs.forEach((paragraph) => {
    const words = paragraph.split(/\s+/);
    let chunk = "";

    words.forEach((word) => {
      const nextChunk = chunk ? `${chunk} ${word}` : word;

      if (chunk && nextChunk.length > maxCharacters) {
        addChunk(chunk);
        chunk = word;
      } else {
        chunk = nextChunk;
      }
    });

    if (chunk) {
      addChunk(chunk);
    }
  });

  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  return pages.length > 0 ? pages : [[""]];
}

function ReaderContent() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();

  const slug = params.slug;
  const requestedChapterId = searchParams.get("chapter");

  const [story, setStory] = useState<Story | null>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [activeChapter, setActiveChapter] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [fontSize, setFontSize] = useState(19);
  const [theme, setTheme] = useState("light");
  const [showSettings, setShowSettings] = useState(false);
  const [showContents, setShowContents] = useState(false);

  // Scroll view is the default reading experience.
  const [readingView, setReadingView] = useState<"scroll" | "book">("scroll");
  const [bookPage, setBookPage] = useState(0);
  const [readerWidth, setReaderWidth] = useState(900);

  const [userId, setUserId] = useState<string | null>(null);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subscriptionLoading, setSubscriptionLoading] = useState(false);
  const [subscriptionMessage, setSubscriptionMessage] = useState("");

  const [bookmarkId, setBookmarkId] = useState<string | null>(null);
  const [isBookmarked, setIsBookmarked] = useState(false);

  const [bookSymbol, setBookSymbol] =
    useState<BookmarkSymbol>("flower");

  const [selectedSymbol, setSelectedSymbol] =
    useState<BookmarkSymbol>("flower");

  const [showBookmarkSelector, setShowBookmarkSelector] =
    useState(false);

  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [bookmarkMessage, setBookmarkMessage] = useState("");

  const [readingProgress, setReadingProgress] = useState(0);
  const [pendingRestore, setPendingRestore] =
    useState<PendingRestore | null>(null);

  const chapterRef = useRef<HTMLElement | null>(null);

  const progressSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  const currentChapter = chapters[activeChapter];

  // Prepare the chapter paragraphs.
  const paragraphs = useMemo(() => {
    return currentChapter
      ? currentChapter.content
          .split(/\n\s*\n/)
          .map((paragraph) => paragraph.trim())
          .filter(Boolean)
      : [];
  }, [currentChapter]);

  // Adjust page length for screen size and font size.
  const bookPages = useMemo(() => {
    const baseCharacters = readerWidth <= 650 ? 560 : 1150;

    const charactersPerPage = Math.max(
      350,
      Math.round(baseCharacters * (19 / fontSize))
    );

    return paginateParagraphs(paragraphs, charactersPerPage);
  }, [paragraphs, fontSize, readerWidth]);

  // Detect screen width for mobile pagination.
  useEffect(() => {
    const updateReaderWidth = () => {
      setReaderWidth(window.innerWidth);
    };

    updateReaderWidth();

    window.addEventListener("resize", updateReaderWidth);

    return () => {
      window.removeEventListener("resize", updateReaderWidth);
    };
  }, []);

  // Keep the current page within the available page range.
  useEffect(() => {
    setBookPage((page) =>
      Math.min(page, Math.max(0, bookPages.length - 1))
    );
  }, [bookPages.length]);

  // Load the story, chapters and the reader's saved progress.
  useEffect(() => {
    let cancelled = false;

    async function loadStory() {
      setLoading(true);
      setError("");

      const { data: storyData, error: storyError } = await supabase
        .from("stories")
        .select(
          "id, title, synopsis, epigraph, cover_image_url, cover_background_url"
        )
        .eq("slug", slug)
        .single();

      if (cancelled) return;

      if (storyError || !storyData) {
        setError(
          "This story is not available. If you are the author, please sign in to preview your draft."
        );
        setLoading(false);
        return;
      }

      const { data: chapterData, error: chapterError } = await supabase
        .from("chapters")
        .select("id, chapter_number, title, content")
        .eq("story_id", storyData.id)
        .order("chapter_number", { ascending: true });

      if (cancelled) return;

      if (chapterError) {
        setError("We couldn't load the chapters. Please refresh the page.");
        setLoading(false);
        return;
      }

      const loadedChapters = chapterData ?? [];

      setStory(storyData);
      setChapters(loadedChapters);

      if (loadedChapters.length === 0) {
        setActiveChapter(0);
        setLoading(false);
        return;
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (cancelled) return;

      setUserId(user?.id ?? null);

      let savedChapterId: string | null = null;
      let savedPercentage = 0;

      if (user) {
        const { data: progressData, error: progressError } =
          await supabase
            .from("reading_progress")
            .select("chapter_id, progress_percent")
            .eq("user_id", user.id)
            .eq("story_id", storyData.id)
            .maybeSingle();

        if (cancelled) return;

        if (progressError) {
          console.error(
            "Could not load reading progress:",
            progressError
          );
        } else if (progressData) {
          savedChapterId = progressData.chapter_id;
          savedPercentage = Number(progressData.progress_percent) || 0;
        }
      }

      let selectedIndex = 0;

      if (requestedChapterId) {
        const requestedIndex = loadedChapters.findIndex(
          (chapter) => chapter.id === requestedChapterId
        );

        if (requestedIndex !== -1) {
          selectedIndex = requestedIndex;
        }
      } else if (savedChapterId) {
        const savedIndex = loadedChapters.findIndex(
          (chapter) => chapter.id === savedChapterId
        );

        if (savedIndex !== -1) {
          selectedIndex = savedIndex;
        }
      }

      const selectedChapter = loadedChapters[selectedIndex];

      setActiveChapter(selectedIndex);
      setBookPage(0);

      const shouldRestorePosition =
        !!user &&
        !!savedChapterId &&
        selectedChapter.id === savedChapterId;

      if (shouldRestorePosition) {
        const percentage = Math.min(
          100,
          Math.max(0, savedPercentage)
        );

        setReadingProgress(percentage);

        setPendingRestore({
          chapterId: selectedChapter.id,
          percentage,
        });
      } else {
        setReadingProgress(0);
        setPendingRestore(null);
      }

      setLoading(false);
    }

    loadStory();

    return () => {
      cancelled = true;
    };
  }, [slug, requestedChapterId]);

  // Load the reader's bookmark and their chosen symbol for this book.
  useEffect(() => {
    if (!currentChapter || !story) return;

    const storyId = story.id;
    let cancelled = false;

    async function loadBookmark() {
      setBookmarkLoading(true);
      setBookmarkMessage("");

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (cancelled) return;

      setUserId(user?.id ?? null);

      if (!user) {
        setBookmarkId(null);
        setIsBookmarked(false);
        setBookSymbol("flower");
        setSelectedSymbol("flower");
        setBookmarkLoading(false);
        return;
      }

      const { data: styleData, error: styleError } = await supabase
        .from("story_bookmark_styles")
        .select("symbol")
        .eq("user_id", user.id)
        .eq("story_id", storyId)
        .maybeSingle();

      if (cancelled) return;

      let savedSymbol: BookmarkSymbol = "flower";

      if (styleError) {
        setBookmarkMessage("We couldn't load your bookmark style.");
      } else if (styleData?.symbol) {
        savedSymbol = styleData.symbol as BookmarkSymbol;
      }

      setBookSymbol(savedSymbol);
      setSelectedSymbol(savedSymbol);

      const { data: bookmarkData, error: bookmarkError } = await supabase
        .from("bookmarks")
        .select("id")
        .eq("user_id", user.id)
        .eq("chapter_id", currentChapter.id)
        .maybeSingle();

      if (cancelled) return;

      if (bookmarkError) {
        setBookmarkMessage("We couldn't load your saved bookmark.");
        setBookmarkId(null);
        setIsBookmarked(false);
      } else if (bookmarkData) {
        setBookmarkId(bookmarkData.id);
        setIsBookmarked(true);
      } else {
        setBookmarkId(null);
        setIsBookmarked(false);
      }

      setBookmarkLoading(false);
    }

    loadBookmark();

    return () => {
      cancelled = true;
    };
  }, [currentChapter, story]);

  // Check whether the signed-in reader is subscribed to this story.
  useEffect(() => {
    if (!story || !userId) {
      setIsSubscribed(false);
      return;
    }

    let cancelled = false;

    async function loadSubscription() {
      const { data, error } = await supabase
        .from("subscriptions")
        .select("id, is_active")
        .eq("user_id", userId)
        .eq("story_id", story!.id)
        .maybeSingle();

      if (cancelled) return;

      if (error) {
        console.error("Could not load story subscription:", error);
        setSubscriptionMessage(
          "We couldn't check your notification preference."
        );
        return;
      }

      setIsSubscribed(data?.is_active ?? false);
    }

    loadSubscription();

    return () => {
      cancelled = true;
    };
  }, [story, userId]);

  // Turn story notifications on or off.
  const toggleStorySubscription = async () => {
    if (!story || subscriptionLoading) return;

    setSubscriptionLoading(true);
    setSubscriptionMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setSubscriptionMessage("Please sign in to manage story notifications.");
      setSubscriptionLoading(false);
      return;
    }

    if (!user.email) {
      setSubscriptionMessage(
        "We couldn't retrieve your account email. Please try again."
      );
      setSubscriptionLoading(false);
      return;
    }

    if (isSubscribed) {
      const { error } = await supabase
        .from("subscriptions")
        .update({ is_active: false })
        .eq("user_id", user.id)
        .eq("story_id", story.id);

      if (error) {
        console.error("Unsubscribe error:", error);
        setSubscriptionMessage(
          "We couldn't turn off notifications. Please try again."
        );
      } else {
        setIsSubscribed(false);
        setSubscriptionMessage(
          "Notifications for this story have been turned off."
        );
      }
    } else {
      const { error } = await supabase
        .from("subscriptions")
        .upsert(
          {
            user_id: user.id,
            email: user.email,
            story_id: story.id,
            is_active: true,
          },
          {
            onConflict: "user_id,story_id",
          }
        );

      if (error) {
        console.error("Subscribe error:", error);
        setSubscriptionMessage(
          "We couldn't turn on notifications. Please try again."
        );
      } else {
        setIsSubscribed(true);
        setSubscriptionMessage(
          "You're subscribed. We'll let you know when a new chapter is available."
        );
      }
    }

    setSubscriptionLoading(false);
  };

  // Save the chosen symbol for this book and bookmark the current chapter.
  const saveChapterBookmark = async () => {
    if (!userId) {
      setBookmarkMessage("Please sign in to save your bookmarks.");
      return;
    }

    if (!currentChapter || !story || bookmarkLoading) return;

    setBookmarkLoading(true);
    setBookmarkMessage("");

    const { error: styleError } = await supabase
      .from("story_bookmark_styles")
      .upsert(
        {
          user_id: userId,
          story_id: story.id,
          symbol: selectedSymbol,
        },
        {
          onConflict: "user_id,story_id",
        }
      );

    if (styleError) {
      console.error("Bookmark style error:", styleError);

      setBookmarkMessage(
        `Bookmark error: ${styleError.message} (${styleError.code ?? "unknown code"})`
      );

      setBookmarkLoading(false);
      return;
    }

    setBookSymbol(selectedSymbol);

    if (!isBookmarked) {
      const { data, error: insertError } = await supabase
        .from("bookmarks")
        .insert({
          user_id: userId,
          chapter_id: currentChapter.id,
        })
        .select("id")
        .single();

      if (insertError) {
        setBookmarkMessage(
          "We couldn't save this chapter. Please try again."
        );
        setBookmarkLoading(false);
        return;
      }

      setBookmarkId(data.id);
      setIsBookmarked(true);
      setBookmarkMessage("Chapter added to your bookmarks.");
    } else {
      setBookmarkMessage(
        "Your book's bookmark symbol has been updated."
      );
    }

    setBookmarkLoading(false);
    setShowBookmarkSelector(false);
  };

  // Remove only the current chapter's bookmark.
  const removeChapterBookmark = async () => {
    if (!userId || !bookmarkId || bookmarkLoading) return;

    setBookmarkLoading(true);
    setBookmarkMessage("");

    const { error: deleteError } = await supabase
      .from("bookmarks")
      .delete()
      .eq("id", bookmarkId)
      .eq("user_id", userId);

    if (deleteError) {
      setBookmarkMessage(
        "We couldn't remove this bookmark. Please try again."
      );
    } else {
      setBookmarkId(null);
      setIsBookmarked(false);
      setBookmarkMessage("Chapter bookmark removed.");
    }

    setBookmarkLoading(false);
    setShowBookmarkSelector(false);
  };

  // Calculate reading progress in Scroll view.
  useEffect(() => {
    if (!currentChapter || readingView !== "scroll") return;

    const updateProgress = () => {
      const chapter = chapterRef.current;
      if (!chapter) return;

      const chapterTop =
        chapter.getBoundingClientRect().top + window.scrollY;

      const chapterHeight = chapter.scrollHeight;
      const viewportBottom = window.scrollY + window.innerHeight;
      const distanceRead = viewportBottom - chapterTop;

      const percentage = Math.round(
        Math.min(
          100,
          Math.max(0, (distanceRead / chapterHeight) * 100)
        )
      );

      setReadingProgress(percentage);
    };

    window.addEventListener("scroll", updateProgress);
    window.addEventListener("resize", updateProgress);

    updateProgress();

    return () => {
      window.removeEventListener("scroll", updateProgress);
      window.removeEventListener("resize", updateProgress);
    };
  }, [activeChapter, currentChapter, readingView]);

  // Restore the reader's previous scroll position.
  useEffect(() => {
    if (
      readingView !== "scroll" ||
      !pendingRestore ||
      !currentChapter ||
      pendingRestore.chapterId !== currentChapter.id
    ) {
      return;
    }

    const animationFrame = requestAnimationFrame(() => {
      const chapter = chapterRef.current;

      if (!chapter) return;

      const chapterTop =
        chapter.getBoundingClientRect().top + window.scrollY;

      const chapterHeight = chapter.scrollHeight;

      let targetPosition: number;

      if (pendingRestore.percentage <= 0) {
        targetPosition = chapterTop - 80;
      } else {
        targetPosition =
          chapterTop +
          (chapterHeight * pendingRestore.percentage) / 100 -
          window.innerHeight;
      }

      window.scrollTo({
        top: Math.max(0, targetPosition),
        behavior: "auto",
      });

      setReadingProgress(pendingRestore.percentage);
      setPendingRestore(null);
    });

    return () => {
      cancelAnimationFrame(animationFrame);
    };
  }, [pendingRestore, currentChapter, readingView]);

  // Update progress when the reader turns pages in Book view.
  useEffect(() => {
    if (readingView !== "book" || bookPages.length === 0) return;

    const percentage = Math.round(
      ((bookPage + 1) / bookPages.length) * 100
    );

    setReadingProgress(percentage);
  }, [readingView, bookPage, bookPages.length]);

  // Automatically save reading progress.
  useEffect(() => {
    if (!userId || !story || !currentChapter) return;

    if (progressSaveTimer.current) {
      clearTimeout(progressSaveTimer.current);
    }

    progressSaveTimer.current = setTimeout(async () => {
      const { error: saveError } = await supabase
        .from("reading_progress")
        .upsert(
          {
            user_id: userId,
            story_id: story.id,
            chapter_id: currentChapter.id,
            progress_percent: readingProgress,
            last_read_at: new Date().toISOString(),
          },
          {
            onConflict: "user_id,story_id",
          }
        );

      if (saveError) {
        console.error("Reading progress save error:", saveError);
      }
    }, 1200);

    return () => {
      if (progressSaveTimer.current) {
        clearTimeout(progressSaveTimer.current);
      }
    };
  }, [userId, story, currentChapter, readingProgress]);

  const goToChapter = (chapterIndex: number) => {
    if (chapterIndex < 0 || chapterIndex >= chapters.length) return;

    if (progressSaveTimer.current) {
      clearTimeout(progressSaveTimer.current);
    }

    setActiveChapter(chapterIndex);
    setBookPage(0);
    setReadingProgress(0);
    setPendingRestore(null);
    setShowContents(false);
    setShowSettings(false);
    setShowBookmarkSelector(false);
    setBookmarkMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const goToPreviousChapter = () => {
    goToChapter(activeChapter - 1);
  };

  const goToNextChapter = () => {
    goToChapter(activeChapter + 1);
  };

  const currentSymbol =
    bookmarkSymbols.find(
      (symbol) =>
        symbol.id ===
        (showBookmarkSelector ? selectedSymbol : bookSymbol)
    )?.character ?? "✿";

  const selectedSymbolChanged = selectedSymbol !== bookSymbol;

  if (loading) {
    return (
      <main className={`reader-page reader-${theme}`}>
        <div className="reader-loading" aria-label="Loading story">
          <span className="reader-loading-line" />
        </div>
      </main>
    );
  }

  if (error || !story || chapters.length === 0) {
    return (
      <main className="reader-page">
        <div className="reader-loading">
          <p className="eyebrow">BETWEEN THE PAGES</p>
          <h2>{error || "This story has no chapters yet."}</h2>
          <Link href="/explore" className="back-link">
            Back to library
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className={`reader-page reader-${theme}`}>
      <div className="reader-topbar">
        <Link href="/explore" className="back-link">
          ← Back to library
        </Link>

        <span className="reader-brand">BETWEEN THE PAGES</span>

        <div className="reader-topbar-actions">
          <button
            className="reader-settings-button"
            onClick={() => {
              setShowContents(!showContents);
              setShowSettings(false);
            }}
          >
            {showContents ? "Close contents" : "Contents"}
          </button>

          <button
            className="reader-settings-button"
            onClick={() => {
              setShowSettings(!showSettings);
              setShowContents(false);
            }}
          >
            Reading settings
          </button>

          {userId ? (
            <button
              className={`reader-notification-icon ${
                isSubscribed ? "subscribed" : ""
              }`}
              onClick={toggleStorySubscription}
              disabled={subscriptionLoading}
              title={
                subscriptionMessage ||
                (isSubscribed
                  ? "Turn off chapter notifications"
                  : "Notify me when a new chapter is available")
              }
              aria-label={
                isSubscribed
                  ? "Turn off chapter notifications"
                  : "Notify me when a new chapter is available"
              }
            >
              <svg
                viewBox="0 0 24 24"
                width="19"
                height="19"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                <path d="M10 21h4" />
              </svg>
              {isSubscribed && <span className="reader-notification-dot" />}
            </button>
          ) : (
            <Link
              href="/login"
              className="reader-notification-icon"
              title="Sign in to receive chapter notifications"
              aria-label="Sign in to receive chapter notifications"
            >
              <svg
                viewBox="0 0 24 24"
                width="19"
                height="19"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                <path d="M10 21h4" />
              </svg>
            </Link>
          )}
        </div>
      </div>

      {showContents && (
        <section className="reader-contents">
          <p className="reader-panel-eyebrow">STORY CONTENTS</p>
          <h2>{story.title}</h2>

          <div className="reader-chapter-list">
            {chapters.map((chapter, index) => (
              <button
                key={chapter.id}
                className={`reader-chapter-link ${
                  activeChapter === index ? "active" : ""
                }`}
                onClick={() => goToChapter(index)}
              >
                <span className="reader-chapter-number">
                  {String(chapter.chapter_number).padStart(2, "0")}
                </span>

                <span className="reader-chapter-title">
                  {chapter.title}
                  {activeChapter === index && (
                    <small>Currently reading</small>
                  )}
                </span>

                <span className="reader-chapter-arrow">Read →</span>
              </button>
            ))}
          </div>

          <p className="reader-panel-note">
            Select a chapter to start reading.
          </p>
        </section>
      )}

      {showSettings && (
        <div className="reader-settings">
          <div>
            <label>READING VIEW</label>

            <div className="reading-view-controls">
              <button
                className={readingView === "scroll" ? "active" : ""}
                onClick={() => setReadingView("scroll")}
                aria-pressed={readingView === "scroll"}
              >
                Scroll view
              </button>

              <button
                className={readingView === "book" ? "active" : ""}
                onClick={() => {
                  setBookPage(
                    Math.min(
                      bookPages.length - 1,
                      Math.floor(
                        (readingProgress / 100) * bookPages.length
                      )
                    )
                  );
                  setReadingView("book");
                }}
                aria-pressed={readingView === "book"}
              >
                Book view
              </button>
            </div>
          </div>

          <div>
            <label>TEXT SIZE</label>

            <div className="font-controls">
              <button
                onClick={() => setFontSize(Math.max(14, fontSize - 1))}
              >
                A−
              </button>

              <span>{fontSize}px</span>

              <button
                onClick={() => setFontSize(Math.min(30, fontSize + 1))}
              >
                A+
              </button>
            </div>
          </div>

          <div>
            <label>READING THEME</label>

            <div className="theme-controls">
              <button onClick={() => setTheme("light")}>Light</button>
              <button onClick={() => setTheme("sepia")}>Sepia</button>
              <button onClick={() => setTheme("dark")}>Dark</button>
            </div>
          </div>
        </div>
      )}

      <section className="reader-story-hero">
        {story.cover_background_url ? (
          <img
            className="reader-story-background"
            src={story.cover_background_url}
            alt=""
          />
        ) : (
          <div className="reader-story-background-placeholder" />
        )}

        <div className="reader-story-overlay" />

        <div className="reader-story-hero-inner">
          <div className="reader-book-wrap">
            {story.cover_image_url ? (
              <img
                className="reader-book-cover"
                src={story.cover_image_url}
                alt={`${story.title} book cover`}
              />
            ) : (
              <div className="reader-book-cover-placeholder">
                <span>BETWEEN THE PAGES</span>
                <p>{story.title}</p>
              </div>
            )}
          </div>

          <div className="reader-story-hero-copy">
            <p className="reader-hero-eyebrow">
              A STORY FROM THE LIBRARY
            </p>

            <h1>{story.title}</h1>

            {story.epigraph && (
              <p className="reader-hero-epigraph">
                “{story.epigraph}”
              </p>
            )}

            {story.synopsis && (
              <p className="reader-hero-synopsis">
                {story.synopsis}
              </p>
            )}
          </div>

          <div className="reader-hero-chapters">
            <svg
              viewBox="0 0 24 24"
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 7v14" />
              <path d="M3 18V5a2 2 0 0 1 2-2h4a3 3 0 0 1 3 3 3 3 0 0 1 3-3h4a2 2 0 0 1 2 2v13a1 1 0 0 1-1 1h-5a3 3 0 0 0-3 2 3 3 0 0 0-3-2H4a1 1 0 0 1-1-1Z" />
            </svg>

            <span>{chapters.length} chapters</span>
          </div>
        </div>
      </section>

      <div className="reader-progress">
        <div className="reader-progress-labels">
          <span>YOUR READING PROGRESS</span>
          <span>{readingProgress}%</span>
        </div>

        <div className="reader-progress-track">
          <div
            className="reader-progress-fill"
            style={{ width: `${readingProgress}%` }}
          />
        </div>
      </div>

      {readingView === "scroll" ? (
        <article
          className="reading-content"
          ref={chapterRef}
          key={currentChapter.id}
        >
          <div className="chapter-heading">
            <span>{chapterLabel(currentChapter.chapter_number)}</span>
            <h2>{currentChapter.title}</h2>
            <div />
          </div>

          <div
            className="chapter-text"
            style={{ fontSize: `${fontSize}px` }}
          >
            {paragraphs.map((paragraph, index) => (
              <p
                className={index === 0 ? "chapter-first" : ""}
                key={index}
              >
                {paragraph}
              </p>
            ))}
          </div>

          <div className="chapter-end">
            <span>✧</span>
            <p>
              End of {chapterLabel(currentChapter.chapter_number).toLowerCase()}
            </p>
          </div>

          <div className="reader-chapter-navigation">
            <button
              onClick={goToPreviousChapter}
              disabled={activeChapter === 0}
            >
              ← Previous chapter
            </button>

            <span>
              {activeChapter + 1} of {chapters.length}
            </span>

            <button
              onClick={goToNextChapter}
              disabled={activeChapter === chapters.length - 1}
            >
              Next chapter →
            </button>
          </div>

          {activeChapter === chapters.length - 1 && (
            <p className="reader-finished-note">
              You've reached the end of this story.
            </p>
          )}
        </article>
      ) : (
        <section className="reader-book-mode">
          <div className="reader-book-heading">
            <span>{chapterLabel(currentChapter.chapter_number)}</span>
            <h2>{currentChapter.title}</h2>
          </div>

          <div
            className="reader-book-page"
            key={`${currentChapter.id}-${bookPage}`}
          >
            <div
              className="reader-book-page-content"
              style={{ fontSize: `${fontSize}px` }}
            >
              {bookPages[bookPage]?.map((paragraph, index) => (
                <p
                  className={
                    bookPage === 0 && index === 0 ? "chapter-first" : ""
                  }
                  key={`${bookPage}-${index}`}
                >
                  {paragraph}
                </p>
              ))}
            </div>

            <div className="reader-book-page-number">
              {bookPage + 1}
            </div>
          </div>

          <div className="reader-book-navigation">
            <button
              onClick={() => setBookPage((page) => Math.max(0, page - 1))}
              disabled={bookPage === 0}
            >
              ← Previous page
            </button>

            <span>
              Page {bookPage + 1} of {bookPages.length}
            </span>

            <button
              onClick={() =>
                setBookPage((page) =>
                  Math.min(bookPages.length - 1, page + 1)
                )
              }
              disabled={bookPage >= bookPages.length - 1}
            >
              Next page →
            </button>
          </div>

          {bookPage === bookPages.length - 1 && (
            <div className="reader-book-chapter-end">
              <p>You've reached the end of this chapter.</p>

              <div className="reader-chapter-navigation">
                <button
                  onClick={goToPreviousChapter}
                  disabled={activeChapter === 0}
                >
                  ← Previous chapter
                </button>

                <span>
                  {activeChapter + 1} of {chapters.length}
                </span>

                <button
                  onClick={goToNextChapter}
                  disabled={activeChapter === chapters.length - 1}
                >
                  Next chapter →
                </button>
              </div>

              {activeChapter === chapters.length - 1 && (
                <p className="reader-finished-note">
                  You've reached the end of this story.
                </p>
              )}
            </div>
          )}
        </section>
      )}

      <div className="reader-bottom-note">
        BETWEEN THE PAGES · READ AT YOUR OWN PACE
      </div>

      {/* Floating bookmark button and selector */}
      <div className="floating-bookmark">
        {showBookmarkSelector && (
          <div className="floating-bookmark-panel">
            <div className="floating-bookmark-panel-heading">
              <div>
                <p className="floating-bookmark-eyebrow">
                  YOUR PERSONAL BOOKMARK
                </p>
                <h3>Choose your symbol</h3>
              </div>

              <button
                className="floating-bookmark-close"
                onClick={() => setShowBookmarkSelector(false)}
                aria-label="Close bookmark selector"
              >
                ×
              </button>
            </div>

            <p className="floating-bookmark-description">
              Your chosen symbol will be used for all your bookmarks in this book.
            </p>

            <div className="floating-bookmark-options">
              {bookmarkSymbols.map((symbol) => (
                <button
                  key={symbol.id}
                  className={`floating-bookmark-option ${
                    selectedSymbol === symbol.id ? "selected" : ""
                  }`}
                  onClick={() => setSelectedSymbol(symbol.id)}
                  aria-pressed={selectedSymbol === symbol.id}
                  title={symbol.label}
                >
                  <span>{symbol.character}</span>
                  <small>{symbol.label}</small>
                </button>
              ))}
            </div>

            <button
              className="floating-bookmark-save"
              onClick={saveChapterBookmark}
              disabled={
                bookmarkLoading ||
                (isBookmarked && !selectedSymbolChanged)
              }
            >
              {bookmarkLoading
                ? "Please wait..."
                : isBookmarked
                  ? selectedSymbolChanged
                    ? "Update book symbol"
                    : "Already bookmarked"
                  : "Save this chapter"}
            </button>

            {isBookmarked && (
              <button
                className="floating-bookmark-remove"
                onClick={removeChapterBookmark}
                disabled={bookmarkLoading}
              >
                Remove bookmark from this chapter
              </button>
            )}

            {bookmarkMessage && (
              <p className="floating-bookmark-message" role="status">
                {bookmarkMessage}
                {!userId && (
                  <>
                    {" "}
                    <Link href="/login">Sign in</Link>
                  </>
                )}
              </p>
            )}

            <p className="floating-bookmark-footnote">
              Your symbol is saved separately for each book.
            </p>
          </div>
        )}

        <button
          className={`floating-bookmark-button ${
            isBookmarked ? "is-bookmarked" : ""
          }`}
          onClick={() => {
            setBookmarkMessage("");
            setShowBookmarkSelector(!showBookmarkSelector);
          }}
          aria-label={
            showBookmarkSelector
              ? "Close bookmark selector"
              : isBookmarked
                ? "Manage chapter bookmark"
                : "Bookmark this chapter"
          }
          aria-expanded={showBookmarkSelector}
        >
          {bookmarkLoading ? (
            <span className="floating-bookmark-spinner" />
          ) : (
            <span>{isBookmarked ? currentSymbol : "♡"}</span>
          )}
        </button>
      </div>
    </main>
  );
}

function ReaderFallback() {
  return (
    <main className="reader-page">
      <div className="reader-loading" aria-label="Loading story">
        <span className="reader-loading-line" />
      </div>
    </main>
  );
}

export default function ReaderPage() {
  return (
    <Suspense fallback={<ReaderFallback />}>
      <ReaderContent />
    </Suspense>
  );
}
