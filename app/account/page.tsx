
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { FormEvent } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

type BookmarkRow = {
  id: string;
  created_at: string;
  chapter: {
    id: string;
    chapter_number: number;
    title: string;
    story: {
      title: string;
      slug: string;
    } | null;
  } | null;
};


type ReadingListStory = {
  id: string;
  title: string;
  slug: string;
  cover_image_url: string | null;
};

type ReadingList = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
  storyCount: number;
  stories: ReadingListStory[];
};


type FavouriteRow = {
  story_id: string;
  created_at: string;
  story: {
    id: string;
    title: string;
    slug: string;
    synopsis: string | null;
    cover_image_url: string | null;
  } | null;
};

type ReadingProgressRow = {
  id: string;
  story_id: string;
  chapter_id: string | null;
  progress_percent: number;
  last_read_at: string;
  story: {
    title: string;
    slug: string;
  } | null;
  chapter: {
    chapter_number: number;
    title: string;
  } | null;
};

type NotificationRow = {
  id: string;
  story_id: string;
  chapter_id: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  story: {
    title: string;
    slug: string;
  } | null;
  chapter: {
    chapter_number: number;
    title: string;
  } | null;
};

export default function AccountPage() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);

  const [bookmarks, setBookmarks] = useState<BookmarkRow[]>([]);
  const [bookmarksLoading, setBookmarksLoading] = useState(true);
  const [bookmarkError, setBookmarkError] = useState("");

  const [readingLists, setReadingLists] = useState<ReadingList[]>([]);
  const [listsLoading, setListsLoading] = useState(true);
  const [listsError, setListsError] = useState("");
  const [listName, setListName] = useState("");
  const [listDescription, setListDescription] = useState("");
  const [creatingList, setCreatingList] = useState(false);
  const [editingListId, setEditingListId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingListId, setDeletingListId] = useState<string | null>(null);

  const [favourites, setFavourites] = useState<FavouriteRow[]>([]);
  const [readingProgress, setReadingProgress] = useState<ReadingProgressRow[]>([]);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
const [notificationsLoading, setNotificationsLoading] = useState(true);
const [clearingNotifications, setClearingNotifications] = useState(false);
const [notificationsError, setNotificationsError] = useState("");
  const [progressLoading, setProgressLoading] = useState(true);
  const [progressError, setProgressError] = useState("");
  const [favouritesLoading, setFavouritesLoading] = useState(true);
  const [favouritesError, setFavouritesError] = useState("");
  const [removingFavouriteId, setRemovingFavouriteId] = useState<string | null>(null);

  async function loadBookmarks(userId: string) {
    setBookmarksLoading(true);
    setBookmarkError("");

    const { data, error } = await supabase
      .from("bookmarks")
      .select(`
        id,
        created_at,
        chapter:chapters!bookmarks_chapter_id_fkey (
          id,
          chapter_number,
          title,
          story:stories!chapters_story_id_fkey (
            title,
            slug
          )
        )
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Bookmark loading error:", error);
      setBookmarkError(
        "We couldn't load your bookmarks. Please refresh and try again."
      );
      setBookmarks([]);
    } else {
      setBookmarks((data ?? []) as unknown as BookmarkRow[]);
    }

    setBookmarksLoading(false);
  }

 
async function loadReadingLists(userId: string) {
  setListsLoading(true);
  setListsError("");

  const { data, error } = await supabase
    .from("reading_lists")
    .select("id, name, description, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Reading lists loading error:", error);
    setListsError("We couldn't load your reading lists. Please try again.");
    setReadingLists([]);
    setListsLoading(false);
    return;
  }

  const lists = data ?? [];

  if (lists.length === 0) {
    setReadingLists([]);
    setListsLoading(false);
    return;
  }

  const listIds = lists.map((list) => list.id);

  const { data: items, error: itemsError } = await supabase
    .from("reading_list_items")
    .select(`
      list_id,
      story_id,
      story:stories!reading_list_items_story_id_fkey (
        id,
        title,
        slug,
        cover_image_url
      )
    `)
    .in("list_id", listIds);

  if (itemsError) {
    console.error("Reading list items loading error:", itemsError);
    setListsError(
      "Your lists loaded, but we couldn't load their stories."
    );
    setReadingLists(
      lists.map((list) => ({
        ...list,
        storyCount: 0,
        stories: [],
      }))
    );
    setListsLoading(false);
    return;
  }

  const groupedStories: Record<string, ReadingListStory[]> = {};

  (items ?? []).forEach((item: any) => {
    if (!groupedStories[item.list_id]) {
      groupedStories[item.list_id] = [];
    }

    if (item.story) {
      groupedStories[item.list_id].push(item.story);
    }
  });

  setReadingLists(
    lists.map((list) => ({
      ...list,
      stories: groupedStories[list.id] || [],
      storyCount: (groupedStories[list.id] || []).length,
    }))
  );

  setListsLoading(false);
}


  async function loadFavourites(userId: string) {
    setFavouritesLoading(true);
    setFavouritesError("");

    const { data, error } = await supabase
      .from("favourites")
      .select(`
        story_id,
        created_at,
        story:stories!favourites_story_id_fkey (
          id,
          title,
          slug,
          synopsis,
          cover_image_url
        )
      `)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Favourites loading error:", error);
      setFavouritesError(
        "We couldn't load your favourites. Please try again."
      );
      setFavourites([]);
    } else {
      setFavourites((data ?? []) as unknown as FavouriteRow[]);
    }

    setFavouritesLoading(false);
  }

  async function loadReadingProgress(userId: string) {
  setProgressLoading(true);
  setProgressError("");

  const { data, error } = await supabase
    .from("reading_progress")
    .select(`
      id,
      story_id,
      chapter_id,
      progress_percent,
      last_read_at,
      story:stories!reading_progress_story_id_fkey (
        title,
        slug
      ),
      chapter:chapters!reading_progress_chapter_id_fkey (
        chapter_number,
        title
      )
    `)
    .eq("user_id", userId)
    .order("last_read_at", { ascending: false });

  if (error) {
    console.error("Reading progress loading error:", error);
    setProgressError("We couldn't load your reading activity. Please try again.");
    setReadingProgress([]);
  } else {
    setReadingProgress((data ?? []) as unknown as ReadingProgressRow[]);
  }

  setProgressLoading(false);
}

async function loadNotifications(userId: string) {
  setNotificationsLoading(true);
  setNotificationsError("");

  const { data, error } = await supabase
    .from("notifications")
    .select(`
      id,
      story_id,
      chapter_id,
      title,
      message,
      is_read,
      created_at,
      story:stories!notifications_story_id_fkey (
        title,
        slug
      ),
      chapter:chapters!notifications_chapter_id_fkey (
        chapter_number,
        title
      )
    `)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Notifications loading error:", error);
    setNotificationsError(
      "We couldn't load your notifications. Please try again."
    );
    setNotifications([]);
  } else {
    setNotifications((data ?? []) as unknown as NotificationRow[]);
  }

  setNotificationsLoading(false);
}

async function handleClearNotifications() {
  if (!user || notifications.length === 0 || clearingNotifications) return;

  const confirmed = window.confirm(
    "Clear all your notifications? This cannot be undone."
  );

  if (!confirmed) return;

  setClearingNotifications(true);
  setNotificationsError("");

  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("user_id", user.id);

  if (error) {
    console.error("Notification deletion error:", error);
    setNotificationsError(
      "We couldn't clear your notifications. Please try again."
    );
  } else {
    setNotifications([]);
  }

  setClearingNotifications(false);
}

async function handleOpenNotification(notification: NotificationRow) {
  if (!user) return;

  if (!notification.is_read) {
    const { error } = await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("id", notification.id)
      .eq("user_id", user.id);

    if (error) {
      console.error("Notification update error:", error);
      setNotificationsError(
        "We couldn't update this notification. Please try again."
      );
      return;
    }

    setNotifications((current) =>
      current.map((item) =>
        item.id === notification.id
          ? { ...item, is_read: true }
          : item
      )
    );
  }

  if (notification.story?.slug) {
    router.push(
      `/stories/${notification.story.slug}?chapter=${notification.chapter_id}`
    );
  }
}

  useEffect(() => {
    let mounted = true;

    async function checkUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!mounted) return;

      if (!user) {
        router.replace("/login");
        return;
      }

      setUser(user);
      setLoading(false);

      await Promise.all([
        loadBookmarks(user.id),
        loadReadingLists(user.id),
        loadFavourites(user.id),
        loadReadingProgress(user.id),
        loadNotifications(user.id),
      ]);
    }

    checkUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;

      if (!session?.user) {
        router.replace("/login");
      } else {
        setUser(session.user);
        setLoading(false);
        loadBookmarks(session.user.id);
        loadReadingLists(session.user.id);
        loadFavourites(session.user.id);
        loadReadingProgress(session.user.id);
        loadNotifications(session.user.id);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [router]);

  async function handleCreateList(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !listName.trim()) return;

    setCreatingList(true);
    setListsError("");

    const { error } = await supabase.from("reading_lists").insert({
      user_id: user.id,
      name: listName.trim(),
      description: listDescription.trim() || null,
    });

    if (error) {
      console.error("Reading list creation error:", error);
      setListsError("We couldn't create your list. Please try again.");
    } else {
      setListName("");
      setListDescription("");
      await loadReadingLists(user.id);
    }

    setCreatingList(false);
  }

  function startEditing(list: ReadingList) {
    setEditingListId(list.id);
    setEditName(list.name);
    setEditDescription(list.description || "");
    setListsError("");
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user || !editingListId || !editName.trim()) return;

    setSavingEdit(true);
    setListsError("");

    const { error } = await supabase
      .from("reading_lists")
      .update({
        name: editName.trim(),
        description: editDescription.trim() || null,
      })
      .eq("id", editingListId)
      .eq("user_id", user.id);

    if (error) {
      console.error("Reading list update error:", error);
      setListsError("We couldn't update this list. Please try again.");
    } else {
      setEditingListId(null);
      await loadReadingLists(user.id);
    }

    setSavingEdit(false);
  }

  async function handleDeleteList(listId: string) {
    if (!user) return;

    const confirmed = window.confirm(
      "Are you sure you want to delete this reading list?"
    );

    if (!confirmed) return;

    setDeletingListId(listId);
    setListsError("");

    const { error: itemsError } = await supabase
      .from("reading_list_items")
      .delete()
      .eq("list_id", listId);

    if (itemsError) {
      console.error("Reading list items deletion error:", itemsError);
      setListsError(
        "We couldn't delete this list's contents. Please try again."
      );
      setDeletingListId(null);
      return;
    }

    const { error } = await supabase
      .from("reading_lists")
      .delete()
      .eq("id", listId)
      .eq("user_id", user.id);

    if (error) {
      console.error("Reading list deletion error:", error);
      setListsError("We couldn't delete this list. Please try again.");
    } else {
      if (editingListId === listId) {
        setEditingListId(null);
      }
      await loadReadingLists(user.id);
    }

    setDeletingListId(null);
  }


async function handleRemoveStoryFromList(
  listId: string,
  storyId: string
) {
  if (!user) return;

  const { error } = await supabase
    .from("reading_list_items")
    .delete()
    .eq("list_id", listId)
    .eq("story_id", storyId);

  if (error) {
    console.error("Remove story from list error:", error);
    setListsError("We couldn't remove this story. Please try again.");
    return;
  }

  await loadReadingLists(user.id);
}


  async function handleRemoveFavourite(storyId: string) {
    if (!user) return;

    const confirmed = window.confirm(
      "Remove this story from your favourites?"
    );

    if (!confirmed) return;

    setRemovingFavouriteId(storyId);
    setFavouritesError("");

    const { error } = await supabase
      .from("favourites")
      .delete()
      .eq("user_id", user.id)
      .eq("story_id", storyId);

    if (error) {
      console.error("Favourite removal error:", error);
      setFavouritesError(
        "We couldn't remove this favourite. Please try again."
      );
    } else {
      setFavourites((current) =>
        current.filter((item) => item.story_id !== storyId)
      );
    }

    setRemovingFavouriteId(null);
  }

  async function handleSignOut() {
    setSigningOut(true);

    const { error } = await supabase.auth.signOut();

    if (error) {
      setSigningOut(false);
      alert("We couldn't sign you out. Please try again.");
      return;
    }

    router.replace("/");
    router.refresh();
  }

  if (loading || !user) {
    return (
      <main className="account-loading">
        <p>Opening your little corner...</p>
      </main>
    );
  }

  const displayName =
    user.user_metadata?.display_name ||
    user.user_metadata?.full_name ||
    user.email?.split("@")[0] ||
    "Reader";

  return (
    <main className="dashboard-page">
      <section className="dashboard-welcome">
        <div>
          <span className="dashboard-eyebrow">YOUR PERSONAL LIBRARY</span>
          <h1>
            Welcome to your <em>corner.</em>
          </h1>
          <p>
            A little space for the stories you read, love and want to
            remember.
          </p>
        </div>

        <div className="dashboard-account">
          <span className="dashboard-avatar">
            {displayName.charAt(0).toUpperCase()}
          </span>
          <div>
            <strong>{displayName}</strong>
            <span>{user.email}</span>
          </div>
        </div>
      </section>

      <nav className="dashboard-navigation">
        <Link href="/account/profile">My profile</Link>
        <a href="#reading">Reading activity</a>
        <a href="#notifications">
          Notifications
          {notifications.filter((item) => !item.is_read).length > 0 &&
            ` (${notifications.filter((item) => !item.is_read).length})`}
        </a>
        <a href="#bookmarks">Bookmarks</a>
        <a href="#favourites">Favourites</a>
        <a href="#lists">My lists</a>
      </nav>

      <section
  className="dashboard-section dashboard-notifications-section"
  id="notifications"
>
  <div className="dashboard-section-heading">
    <div>
      <h2>Your notifications</h2>
      <p>
        Updates whenever a story you're following has a new chapter.
      </p>
    </div>

    <div className="dashboard-notification-actions">
  {notifications.filter((item) => !item.is_read).length > 0 && (
    <span className="dashboard-notification-count">
      {notifications.filter((item) => !item.is_read).length} unread
    </span>
  )}

  {notifications.length > 0 && (
    <button
      type="button"
      className="dashboard-clear-notifications"
      onClick={handleClearNotifications}
      disabled={clearingNotifications}
    >
      {clearingNotifications ? "Clearing..." : "Clear notifications"}
    </button>
  )}
</div>
  </div>

  {notificationsLoading ? (
    <div className="dashboard-empty">
      <p>Checking for new chapters...</p>
    </div>
  ) : notificationsError ? (
    <div className="dashboard-empty">
      <p>{notificationsError}</p>
      <button
        type="button"
        onClick={() => loadNotifications(user.id)}
      >
        Try again
      </button>
    </div>
  ) : notifications.length === 0 ? (
    <div className="dashboard-empty">
  
      <h3>No new chapter updates yet.</h3>
      <p>
        Follow a story using the bell icon on its reading page.
        When its author publishes another chapter, you'll find
        the update waiting here.
      </p>
      <Link href="/explore" className="dashboard-link">
        Explore stories
      </Link>
    </div>
  ) : (
    <div className="dashboard-notification-list">
      {notifications.map((notification) => (
        <article
          className={`dashboard-notification-item ${
            notification.is_read ? "is-read" : "is-unread"
          }`}
          key={notification.id}
        >
          <div className="dashboard-notification-item-top">
            <span>
              {notification.is_read
                ? "CHAPTER UPDATE"
                : "NEW CHAPTER"}
            </span>

            <time>
              {new Date(notification.created_at).toLocaleDateString(
                undefined,
                {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                }
              )}
            </time>
          </div>

          <h3>{notification.title}</h3>

          <p>{notification.message}</p>

          {notification.story?.slug && (
            <button
              type="button"
              className="dashboard-link dashboard-notification-link"
              onClick={() => handleOpenNotification(notification)}
            >
              Read chapter →
            </button>
          )}
        </article>
      ))}
    </div>
  )}
</section>

      <section className="dashboard-section" id="reading">
        <div className="dashboard-section-heading">
          <div>
            <span className="dashboard-eyebrow">
              PICK UP WHERE YOU LEFT OFF
            </span>
            <h2>Your reading activity</h2>
          </div>
        </div>

       {progressLoading ? (
  <div className="dashboard-empty">
    <p>Loading your reading journey...</p>
  </div>
) : progressError ? (
  <div className="dashboard-empty">
    <p>{progressError}</p>
    <button
      type="button"
      onClick={() => loadReadingProgress(user.id)}
    >
      Try again
    </button>
  </div>
) : readingProgress.length === 0 ? (
  <div className="dashboard-empty">
    <h3>Your reading journey begins here.</h3>
    <p>
      Stories you read and your chapter progress will appear here,
      ready for you whenever you return.
    </p>
    <Link href="/explore" className="dashboard-link">
      Explore stories
    </Link>
  </div>
) : (
  <div className="dashboard-reading-list">
    {readingProgress.map((item) => (
      <article
        className="dashboard-reading-item"
        key={item.id}
      >
        <div className="dashboard-reading-item-top">
          <span>CONTINUE READING</span>
          <time>
            {new Date(item.last_read_at).toLocaleDateString(
              undefined,
              {
                day: "numeric",
                month: "short",
                year: "numeric",
              }
            )}
          </time>
        </div>

        <h3>{item.story?.title || "Your story"}</h3>

        <p>
          {item.chapter
            ? `Chapter ${item.chapter.chapter_number} — ${item.chapter.title}`
            : "Reading progress"}
        </p>

        <div className="dashboard-reading-progress-track">
          <div
            className="dashboard-reading-progress-fill"
            style={{
              width: `${Math.min(
                100,
                Math.max(0, Number(item.progress_percent))
              )}%`,
            }}
          />
        </div>

        <span className="dashboard-reading-percentage">
          {Math.round(Number(item.progress_percent))}% completed
        </span>

        {item.story?.slug && (
          <Link
            href={`/stories/${item.story.slug}?chapter=${item.chapter_id ?? ""}`}
            className="dashboard-link"
          >
            Continue reading
          </Link>
        )}
      </article>
    ))}
  </div>
)}
      </section>

      <div className="dashboard-grid">
        <section
          className="dashboard-section dashboard-small-section"
          id="bookmarks"
        >
          <span className="dashboard-eyebrow">SAVED FOR LATER</span>
          <h2>Your bookmarks</h2>
          <p>
            Keep your favourite passages and reading notes close at hand.
            All the chapters you've saved, gathered in one place.
          </p>

          {bookmarksLoading ? (
            <div className="dashboard-bookmark-empty">
              Loading your bookmarks...
            </div>
          ) : bookmarkError ? (
            <div className="dashboard-bookmark-error">
              {bookmarkError}
              <button
                type="button"
                onClick={() => loadBookmarks(user.id)}
              >
                Try again
              </button>
            </div>
          ) : bookmarks.length === 0 ? (
            <div className="dashboard-bookmark-empty">
             
              <h3>No bookmarks just yet.</h3>
              <p>
                When you save a chapter while reading, it will be waiting
                for you here.
              </p>
              <Link href="/explore" className="dashboard-link">
                Explore stories
              </Link>
            </div>
          ) : (
            <div className="dashboard-bookmark-list">
              {bookmarks.map((bookmark) => (
                <article
                  className="dashboard-bookmark-item"
                  key={bookmark.id}
                >
                  <div className="dashboard-bookmark-item-top">
                    <span>
                      CHAPTER {bookmark.chapter?.chapter_number ?? ""}
                    </span>
                    <time>
                      {new Date(bookmark.created_at).toLocaleDateString(
                        undefined,
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                    </time>
                  </div>

                  <h3>{bookmark.chapter?.title || "Saved chapter"}</h3>

                  <p className="dashboard-bookmark-story">
                    {bookmark.chapter?.story?.title || "Story"}
                  </p>

                  {bookmark.chapter?.story?.slug && (
                    <Link
                      href={`/stories/${bookmark.chapter.story.slug}`}
                      className="dashboard-link"
                    >
                      Return to story
                    </Link>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section
          className="dashboard-section dashboard-small-section"
          id="favourites"
        >
          <span className="dashboard-eyebrow">THE STORIES YOU LOVE</span>
          <h2>Your favourites</h2>
          <p>
            All the stories you fall in love with, gathered in one place.
          </p>

          {favouritesLoading ? (
            <div className="dashboard-bookmark-empty">
              Loading your favourites...
            </div>
          ) : favouritesError ? (
            <div className="dashboard-bookmark-error">
              {favouritesError}
              <button
                type="button"
                onClick={() => loadFavourites(user.id)}
              >
                Try again
              </button>
            </div>
          ) : favourites.length === 0 ? (
            <div className="dashboard-bookmark-empty">
          
              <h3>No favourites just yet.</h3>
              <p>
                When you find a story you love, save it as a favourite and
                it will appear here.
              </p>
              <Link href="/explore" className="dashboard-link">
                Explore stories
              </Link>
            </div>
          ) : (
            <div className="dashboard-bookmark-list">
              {favourites.map((favourite) => (
                <article
                  className="dashboard-bookmark-item"
                  key={favourite.story_id}
                >
                  <div className="dashboard-bookmark-item-top">
                    <span>FAVOURITE STORY</span>
                    <time>
                      {new Date(favourite.created_at).toLocaleDateString(
                        undefined,
                        {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        }
                      )}
                    </time>
                  </div>

                  <h3>
                    {favourite.story?.title || "Story"}
                  </h3>

                  {favourite.story?.synopsis && (
                    <p className="dashboard-bookmark-story">
                      {favourite.story.synopsis}
                    </p>
                  )}

                  {favourite.story?.slug && (
                    <Link
                      href={`/stories/${favourite.story.slug}`}
                      className="dashboard-link"
                    >
                      Read story
                    </Link>
                  )}

                  <button
                    type="button"
                    className="dashboard-favourite-remove"
                    onClick={() =>
                      handleRemoveFavourite(favourite.story_id)
                    }
                    disabled={
                      removingFavouriteId === favourite.story_id
                    }
                  >
                    {removingFavouriteId === favourite.story_id
                      ? "Removing..."
                      : "Remove from favourites"}
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      <section
        className="dashboard-section dashboard-lists-section"
        id="lists"
      >
        <div className="dashboard-section-heading">
          <div>
            <span className="dashboard-eyebrow">YOUR OWN COLLECTIONS</span>
            <h2>Personal reading lists</h2>
            <p>
              Create little collections for the stories you want to keep
              together.
            </p>
          </div>
        </div>

        <form className="reading-list-create" onSubmit={handleCreateList}>
          <div className="reading-list-form-heading">
            <span>CREATE A NEW COLLECTION</span>
            <p>
              Give your collection a name and, if you like, a description.
            </p>
          </div>

          <label htmlFor="new-list-name">List name</label>
          <input
            id="new-list-name"
            type="text"
            value={listName}
            onChange={(event) => setListName(event.target.value)}
            placeholder="e.g. Stories for quiet evenings"
            maxLength={60}
            required
          />

          <label htmlFor="new-list-description">
            Description <span>(optional)</span>
          </label>
          <textarea
            id="new-list-description"
            value={listDescription}
            onChange={(event) => setListDescription(event.target.value)}
            placeholder="A little note about this collection..."
            rows={3}
            maxLength={250}
          />

          <button
            type="submit"
            className="reading-list-create-button"
            disabled={creatingList || !listName.trim()}
          >
            {creatingList ? "Creating your list..." : "Create reading list"}
          </button>
        </form>

        {listsError && (
          <div className="reading-list-error">
            {listsError}
            <button
              type="button"
              onClick={() => loadReadingLists(user.id)}
            >
              Try again
            </button>
          </div>
        )}

        {listsLoading ? (
          <div className="reading-list-empty">
            Loading your collections...
          </div>
        ) : readingLists.length === 0 ? (
          <div className="reading-list-empty">
         
            <h3>Your collections will live here.</h3>
            <p>
              Create your first reading list above. You can add stories to
              it once the story library is ready.
            </p>
          </div>
        ) : (
          <div className="reading-list-grid">
            {readingLists.map((list) => (
              <article className="reading-list-card" key={list.id}>
                {editingListId === list.id ? (
                  <form
                    className="reading-list-edit-form"
                    onSubmit={handleSaveEdit}
                  >
                    <span className="reading-list-card-eyebrow">
                      EDIT COLLECTION
                    </span>

                    <label htmlFor={`edit-name-${list.id}`}>
                      List name
                    </label>
                    <input
                      id={`edit-name-${list.id}`}
                      value={editName}
                      onChange={(event) => setEditName(event.target.value)}
                      maxLength={60}
                      required
                    />

                    <label htmlFor={`edit-description-${list.id}`}>
                      Description
                    </label>
                    <textarea
                      id={`edit-description-${list.id}`}
                      value={editDescription}
                      onChange={(event) =>
                        setEditDescription(event.target.value)
                      }
                      rows={3}
                      maxLength={250}
                    />

                    <div className="reading-list-actions">
                      <button
                        type="submit"
                        className="reading-list-save-button"
                        disabled={savingEdit || !editName.trim()}
                      >
                        {savingEdit ? "Saving..." : "Save changes"}
                      </button>
                      <button
                        type="button"
                        className="reading-list-cancel-button"
                        onClick={() => setEditingListId(null)}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="reading-list-card-top">
                      <span className="reading-list-card-eyebrow">
                        PERSONAL COLLECTION
                      </span>
                      <span className="reading-list-count">
                        {list.storyCount}{" "}
                        {list.storyCount === 1 ? "story" : "stories"}
                      </span>
                    </div>

                    <h3>{list.name}</h3>

                    <p className="reading-list-description">
                      {list.description ||
                        "A collection of stories saved just for you."}
                    </p>


<div className="reading-list-stories">
  {list.stories.length === 0 ? (
    <p className="reading-list-no-stories">
      No stories in this collection yet.
    </p>
  ) : (
    list.stories.map((story) => (
      <div className="reading-list-story-item" key={story.id}>
        <Link href={`/stories/${story.slug}`}>
          {story.title}
        </Link>

        <button
          type="button"
          onClick={() =>
            handleRemoveStoryFromList(list.id, story.id)
          }
          aria-label={`Remove ${story.title} from ${list.name}`}
        >
          Remove
        </button>
      </div>
    ))
  )}
</div>


                    <div className="reading-list-card-actions">
                      <button
                        type="button"
                        onClick={() => startEditing(list)}
                      >
                        Edit list
                      </button>
                      <button
                        type="button"
                        className="reading-list-delete"
                        onClick={() => handleDeleteList(list.id)}
                        disabled={deletingListId === list.id}
                      >
                        {deletingListId === list.id
                          ? "Deleting..."
                          : "Delete"}
                      </button>
                    </div>
                  </>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="dashboard-account-footer">
        <div>
          <span className="dashboard-eyebrow">YOUR ACCOUNT</span>
          <h2>A home that is yours.</h2>
          <p>Signed in as {user.email}</p>
        </div>

        <button
          type="button"
          className="dashboard-signout"
          onClick={handleSignOut}
          disabled={signingOut}
        >
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </section>
    </main>
  );
}
