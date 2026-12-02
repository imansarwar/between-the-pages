
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const genres = [
  "All Stories",
  "Fantasy",
  "Mystery",
  "Horror",
  "Romance",
  "Thriller",
  "Science Fiction",
  "Drama",
  "Adventure",
  "Short Stories",
  "Poetry",
];

type Story = {
  id: string;
  title: string;
  synopsis: string | null;
  slug: string;
  cover_image_url: string | null;
  created_at: string;
  genres: string[];
  chapterCount: number | null;
};

type StoryRow = {
  id: string;
  title: string;
  synopsis: string | null;
  slug: string;
  cover_image_url: string | null;
  created_at: string;
  story_genres?: {
    genres: { name: string } | { name: string }[] | null;
  }[];
};


type ReaderList = {
  id: string;
  name: string;
};


export default function ExplorePage() {
  const router = useRouter();

  const [stories, setStories] = useState<Story[]>([]);
  const [selectedGenre, setSelectedGenre] = useState("All Stories");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("Recently Added");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [userId, setUserId] = useState<string | null>(null);
  const [favouriteIds, setFavouriteIds] = useState<Set<string>>(new Set());
  const [favouriteBusyIds, setFavouriteBusyIds] = useState<Set<string>>(
    new Set()
  );
  const [favouriteMessage, setFavouriteMessage] = useState("");

const [readerLists, setReaderLists] = useState<ReaderList[]>([]);
const [listStoryIds, setListStoryIds] = useState<Record<string, string[]>>({});
const [activeListStoryId, setActiveListStoryId] = useState<string | null>(null);
const [listActionBusy, setListActionBusy] = useState<string | null>(null);
const [listMessage, setListMessage] = useState("");


  const loadStories = useCallback(async () => {
    setLoading(true);
    setError("");

    const { data, error: fetchError } = await supabase
      .from("stories")
      .select(`
        id,
        title,
        synopsis,
        slug,
        cover_image_url,
        created_at,
        story_genres (
          genres (
            name
          )
        )
      `)
      .eq("status", "published");

    if (fetchError) {
      console.error("Explore stories error:", fetchError);
      setError("We couldn't load the library. Please try again.");
      setStories([]);
      setLoading(false);
      return;
    }

    const rows = (data ?? []) as unknown as StoryRow[];

const chapterCounts: Record<string, number> = {};
let chapterCountAvailable = true;

if (rows.length > 0) {
  const { data: chapterRows, error: chapterError } = await supabase
    .from("chapters")
    .select("story_id")
    .eq("status", "published")
    .in(
      "story_id",
      rows.map((story) => story.id)
    );

  if (chapterError) {
    console.error("Chapter count loading error:", chapterError);
    chapterCountAvailable = false;
  } else {
    (chapterRows ?? []).forEach((chapter) => {
      chapterCounts[chapter.story_id] =
        (chapterCounts[chapter.story_id] || 0) + 1;
    });
  }
}

const formattedStories: Story[] = rows.map((story) => ({
  id: story.id,
  title: story.title,
  synopsis: story.synopsis,
  slug: story.slug,
  cover_image_url: story.cover_image_url,
  created_at: story.created_at,
  genres: (story.story_genres ?? []).flatMap((item) => {
    if (!item.genres) return [];

    return Array.isArray(item.genres)
      ? item.genres.map((genre) => genre.name)
      : [item.genres.name];
  }),
  chapterCount: chapterCountAvailable
    ? chapterCounts[story.id] ?? 0
    : null,
}));

setStories(formattedStories);
    setLoading(false);
  }, []);

  const loadFavourites = useCallback(async (currentUserId: string | null) => {
    setUserId(currentUserId);
    setFavouriteMessage("");

    if (!currentUserId) {
      setFavouriteIds(new Set());
      return;
    }

    const { data, error: favouriteError } = await supabase
      .from("favourites")
      .select("story_id")
      .eq("user_id", currentUserId);

    if (favouriteError) {
      console.error("Favourite loading error:", favouriteError);
      setFavouriteMessage(
        "We couldn't load your favourites. Please refresh the page."
      );
      setFavouriteIds(new Set());
      return;
    }

    setFavouriteIds(
      new Set((data ?? []).map((item) => item.story_id))
    );
  }, []);


const loadReaderLists = useCallback(async (currentUserId: string | null) => {
  setReaderLists([]);
  setListStoryIds({});

  if (!currentUserId) return;

  const { data: lists, error: listsError } = await supabase
    .from("reading_lists")
    .select("id, name")
    .eq("user_id", currentUserId)
    .order("created_at", { ascending: false });

  if (listsError) {
    console.error("Reading lists loading error:", listsError);
    setListMessage("We couldn't load your reading lists.");
    return;
  }

  setReaderLists(lists ?? []);

  if (!lists || lists.length === 0) return;

  const { data: items, error: itemsError } = await supabase
    .from("reading_list_items")
    .select("list_id, story_id")
    .in("list_id", lists.map((list) => list.id));

  if (itemsError) {
    console.error("Reading list items loading error:", itemsError);
    setListMessage("We couldn't load your saved stories.");
    return;
  }

  const grouped: Record<string, string[]> = {};

  (items ?? []).forEach((item) => {
    if (!grouped[item.list_id]) {
      grouped[item.list_id] = [];
    }

    grouped[item.list_id].push(item.story_id);
  });

  setListStoryIds(grouped);
}, []);



  useEffect(() => {
    loadStories();
  }, [loadStories]);

  useEffect(() => {
    let active = true;

    async function checkUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (active) {
        await loadFavourites(user?.id ?? null);
        await loadReaderLists(user?.id ?? null);
      }
    }

    checkUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) {
        loadFavourites(session?.user.id ?? null);
        loadReaderLists(session?.user.id ?? null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loadFavourites, loadReaderLists]);

  async function toggleFavourite(storyId: string) {
    if (!userId) {
      router.push("/login");
      return;
    }

    if (favouriteBusyIds.has(storyId)) return;

    const alreadyFavourite = favouriteIds.has(storyId);

    setFavouriteBusyIds((current) => {
      const updated = new Set(current);
      updated.add(storyId);
      return updated;
    });

    setFavouriteMessage("");

    let actionError;

    if (alreadyFavourite) {
      const { error } = await supabase
        .from("favourites")
        .delete()
        .eq("user_id", userId)
        .eq("story_id", storyId);

      actionError = error;
    } else {
      const { error } = await supabase.from("favourites").insert({
        user_id: userId,
        story_id: storyId,
      });

      actionError = error;
    }

    if (actionError) {
      console.error("Favourite update error:", actionError);
      setFavouriteMessage(
        "We couldn't update your favourites. Please try again."
      );
    } else {
      setFavouriteIds((current) => {
        const updated = new Set(current);

        if (alreadyFavourite) {
          updated.delete(storyId);
        } else {
          updated.add(storyId);
        }

        return updated;
      });
    }

    setFavouriteBusyIds((current) => {
      const updated = new Set(current);
      updated.delete(storyId);
      return updated;
    });
  }


async function toggleStoryInList(listId: string, storyId: string) {
  if (!userId) {
    router.push("/login");
    return;
  }

  const actionKey = `${listId}-${storyId}`;

  if (listActionBusy) return;

  setListActionBusy(actionKey);
  setListMessage("");

  const alreadyAdded = (listStoryIds[listId] || []).includes(storyId);

  let actionError;

  if (alreadyAdded) {
    const { error } = await supabase
      .from("reading_list_items")
      .delete()
      .eq("list_id", listId)
      .eq("story_id", storyId);

    actionError = error;
  } else {
    const { error } = await supabase
      .from("reading_list_items")
      .insert({
        list_id: listId,
        story_id: storyId,
      });

    actionError = error;
  }

  if (actionError) {
    console.error("Reading list update error:", actionError);
    setListMessage("We couldn't update this reading list. Please try again.");
  } else {
    setListStoryIds((current) => {
      const updated = { ...current };
      const existing = updated[listId] || [];

      updated[listId] = alreadyAdded
        ? existing.filter((id) => id !== storyId)
        : [...existing, storyId];

      return updated;
    });
  }

  setListActionBusy(null);
}


  const filteredStories = useMemo(() => {
    const searchText = search.trim().toLowerCase();

    return stories
      .filter((story) => {
        const matchesGenre =
          selectedGenre === "All Stories" ||
          story.genres.includes(selectedGenre);

        const matchesSearch =
          !searchText ||
          story.title.toLowerCase().includes(searchText) ||
          (story.synopsis ?? "").toLowerCase().includes(searchText);

        return matchesGenre && matchesSearch;
      })
      .sort((a, b) => {
  if (sort === "Most Chapters") {
    const difference =
      (b.chapterCount ?? -1) - (a.chapterCount ?? -1);

    if (difference !== 0) return difference;
  }

  if (sort === "Title: A to Z") {
      return a.title.localeCompare(b.title);
    }

    if (sort === "Title: Z to A") {
      return b.title.localeCompare(a.title);
    }

    return (
      new Date(b.created_at).getTime() -
      new Date(a.created_at).getTime()
    );
  });
  }, [stories, selectedGenre, search, sort]);

  return (
    <main className="explore-page">
      <section className="explore-hero">
        <p className="eyebrow">A WORLD OF WORDS AWAITS</p>
        <h1>
          Find your next <em>escape.</em>
        </h1>
        <p>
          Wander through different worlds, discover new voices,
          and find a story that feels like it was written for you.
        </p>
      </section>

      <section className="library-content">
        <div className="library-top">
          <div>
            <p className="eyebrow">THE COLLECTION</p>
            <h2>Explore the library</h2>
          </div>

          <span className="library-count">
            {stories.length === 1
              ? "ONE STORY IN THE LIBRARY"
              : `${stories.length} STORIES IN THE LIBRARY`}
          </span>
        </div>

        <div className="search-sort">
          <div className="search-box">
            <span>⌕</span>

            <input
              type="search"
              placeholder="Search story titles or descriptions..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search stories"
            />
          </div>
              <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort stories"
            >
              <option>Recently Added</option>
              <option>Most Chapters</option>
              <option>Title: A to Z</option>
              <option>Title: Z to A</option>
            </select>
        </div>

        <div className="genre-area">
          <p className="filter-label">BROWSE BY GENRE</p>

          <div className="genre-list">
            {genres.map((genre) => (
              <button
                key={genre}
                onClick={() => setSelectedGenre(genre)}
                className={
                  selectedGenre === genre
                    ? "genre-chip active"
                    : "genre-chip"
                }
                aria-pressed={selectedGenre === genre}
              >
                {genre}
              </button>
            ))}
          </div>
        </div>

        <div className="collection-heading">
          <div>
            <p className="eyebrow">YOUR NEXT FAVOURITE READ</p>
            <h2>
              {selectedGenre === "All Stories"
                ? "All stories"
                : selectedGenre}
            </h2>
          </div>

          <span>
            {filteredStories.length}{" "}
            {filteredStories.length === 1 ? "STORY" : "STORIES"}
          </span>
        </div>

        {favouriteMessage && (
          <p className="explore-favourite-message" role="alert">
            {favouriteMessage}
          </p>
        )}

        {loading ? (
          <div className="explore-loading">
            <span className="reader-loading-line" />
            <p>Gathering stories for you...</p>
          </div>
        ) : error ? (
          <div className="explore-message">
            <h3>Something went wrong.</h3>
            <p>{error}</p>

            <button
              className="explore-clear-filters"
              onClick={loadStories}
            >
              Try again
            </button>
          </div>
        ) : filteredStories.length > 0 ? (
          <div className="explore-story-grid">
            {filteredStories.map((story) => {
              const isFavourite = favouriteIds.has(story.id);
              const isBusy = favouriteBusyIds.has(story.id);

              return (
                <article
                  className="explore-story-card-wrap"
                  key={story.id}
                >
                  <Link
                    href={`/stories/${story.slug}`}
                    className="explore-story-card"
                  >
                    <div className="explore-story-cover">
                      {story.cover_image_url ? (
                        <img
                          src={story.cover_image_url}
                          alt={`${story.title} book cover`}
                        />
                      ) : (
                        <div className="explore-cover-placeholder">
                          <span>BETWEEN THE PAGES</span>
                          <h3>{story.title}</h3>
                        </div>
                      )}
                    </div>

                    <div className="explore-story-details">
                      <div className="explore-story-genres">
                        {story.genres.slice(0, 2).map((genre) => (
                          <span key={genre}>{genre}</span>
                        ))}
                      </div>

                      <h3>{story.title}</h3>

                      {story.chapterCount !== null && (
                        <p className="explore-story-meta">
                          {story.chapterCount}{" "}
                          {story.chapterCount === 1 ? "chapter" : "chapters"}
                        </p>
                      )}

                      {story.synopsis && (
                        <p>{story.synopsis}</p>
                      )}

                      <span className="explore-read-link">
                        Discover story <span>→</span>
                      </span>
                    </div>
                  </Link>

                  <button
                    type="button"
                    className={
                      isFavourite
                        ? "explore-favourite-button active"
                        : "explore-favourite-button"
                    }
                    onClick={() => toggleFavourite(story.id)}
                    disabled={isBusy}
                    aria-label={
                      isFavourite
                        ? `Remove ${story.title} from favourites`
                        : `Add ${story.title} to favourites`
                    }
                    aria-pressed={isFavourite}
                    title={
                      isFavourite
                        ? "Remove from favourites"
                        : "Add to favourites"
                    }
                  >
                    {isBusy ? "…" : isFavourite ? "♥" : "♡"}
                  </button>

<button
  type="button"
  className="explore-reading-list-button"
  onClick={() => {
    if (!userId) {
      router.push("/login");
      return;
    }

    setActiveListStoryId((current) =>
      current === story.id ? null : story.id
    );
    setListMessage("");
  }}
  aria-expanded={activeListStoryId === story.id}
>
  {activeListStoryId === story.id
    ? "Close lists"
    : "Add to list"}
</button>

{activeListStoryId === story.id && (
  <div className="explore-reading-list-panel">
    <h4>Save to a collection</h4>

    {readerLists.length === 0 ? (
      <div>
        <p>You haven't created any reading lists yet.</p>
        <Link href="/account">Create a reading list</Link>
      </div>
    ) : (
      readerLists.map((list) => {
        const added = (listStoryIds[list.id] || []).includes(story.id);
        const busy = listActionBusy === `${list.id}-${story.id}`;

        return (
          <button
            type="button"
            key={list.id}
            className="explore-reading-list-option"
            onClick={() => toggleStoryInList(list.id, story.id)}
            disabled={listActionBusy !== null}
          >
            <span>{list.name}</span>
            <span>
              {busy ? "Saving..." : added ? "Added — Remove" : "+ Add"}
            </span>
          </button>
        );
      })
    )}

    {listMessage && <p role="alert">{listMessage}</p>}
  </div>
)}

                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-library">
            <div className="empty-decoration">✧</div>

            <p className="eyebrow">
              {stories.length === 0
                ? "THE SHELVES ARE WAITING"
                : "A LITTLE QUIET HERE"}
            </p>

            <h3>
              {stories.length === 0 ? (
                <>
                  Something beautiful
                  <br />
                  is being written.
                </>
              ) : (
                <>
                  No stories found
                  <br />
                  just yet.
                </>
              )}
            </h3>

            <p>
              {stories.length === 0
                ? "Our collection is getting ready. Soon, you'll find stories here to read, love and return to."
                : "Try another search or choose a different genre to explore the library."}
            </p>

            {stories.length > 0 && (
              <button
                className="explore-clear-filters"
                onClick={() => {
                  setSearch("");
                  setSelectedGenre("All Stories");
                  setSort("Recently Added");
                }}
              >
                Clear filters
              </button>
            )}

            <span className="empty-note">
              Every great library begins with a story.
            </span>
          </div>
        )}
      </section>
    </main>
  );
}
