
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Story = {
  id: string;
  title: string;
  slug: string;
  synopsis: string | null;
  cover_image_url: string | null;
};

export default function Home() {
  const [stories, setStories] = useState<Story[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadStories() {
      const { data, error } = await supabase
        .from("stories")
        .select("id, title, slug, synopsis, cover_image_url")
        .eq("status", "published")
        .limit(3);

      if (!error && data) {
        setStories(data);
      }

      setLoading(false);
    }

    loadStories();
  }, []);

  return (
    <main className="home">
      <section className="hero" id="home">
        <div className="hero-content">
          <p className="eyebrow">A LITTLE CORNER OF THE WORLD</p>

          <h1>
            Every story
            <br />
            deserves a <em>home.</em>
          </h1>

          <p className="hero-description">
            A quiet place for stories, imagination and the beautiful
            worlds we discover between the pages.
          </p>

          <Link href="/explore" className="primary-button">
            Discover stories <span>→</span>
          </Link>

          <p className="hero-note">
            Read slowly. Feel deeply. Stay awhile.
          </p>
        </div>

        
        <div className="hero-art">
          <img
            src="https://gqemcfwurdvffpwzkuhc.supabase.co/storage/v1/object/public/story-covers/Somewhere%20Between%20Dreams%20Book.png"
            alt="Between the Pages — Somewhere between dreams"
            className="home-hero-image"
          />
        </div>

      </section>

      <section className="welcome-strip" id="about">
        <p>NOT JUST A READING SPACE</p>
        <span>—</span>
        <p>A PLACE TO GET LOST IN WORDS</p>
        <span>—</span>
        <p>MADE FOR THE LOVE OF STORIES</p>
      </section>

      <section className="library-section" id="library">
        <div className="section-heading">
          <div>
            <p className="eyebrow">FIND YOUR NEXT ESCAPE</p>
            <h2>
              The story <em>shelf.</em>
            </h2>
          </div>

          <p className="section-description">
            Different worlds, different voices.
            <br />
            There is something here waiting for you.
          </p>
        </div>

        {loading ? (
          <div className="home-library-loading">
            <span />
          </div>
        ) : stories.length > 0 ? (
          <>
            <div className="story-grid">
              {stories.map((story, index) => (
                <Link
                  href={`/stories/${story.slug}`}
                  className="story-card home-story-card"
                  key={story.id}
                >
                  <div className="home-story-cover">
                    {story.cover_image_url ? (
                      <img
                        src={story.cover_image_url}
                        alt={`${story.title} book cover`}
                      />
                    ) : (
                      <div className="home-story-cover-placeholder">
                        <span>BETWEEN THE PAGES</span>
                        <h3>{story.title}</h3>
                        <span>AN ORIGINAL STORY</span>
                      </div>
                    )}
                  </div>

                  <p className="story-category">
                    {String(index + 1).padStart(2, "0")} / A STORY TO DISCOVER
                  </p>

                  <h3 className="story-name">{story.title}</h3>

                  <p className="story-description">
                    {story.synopsis || "A new world is waiting to be discovered."}
                  </p>

                  <span className="home-story-read">
                    Read story →
                  </span>
                </Link>
              ))}
            </div>

            <div className="home-library-link">
              <Link href="/explore">Explore the entire library →</Link>
            </div>
          </>
        ) : (
          <div className="home-empty-library">
            <span className="home-empty-decoration">✧</span>
            <p className="eyebrow">A LIBRARY IN THE MAKING</p>
            <h3>
              Every beautiful collection
              <br />
              begins with one story.
            </h3>
            <p>
              New worlds are finding their way here.
              Come back soon and discover something wonderful.
            </p>
            <Link href="/explore" className="home-empty-link">
              Wander through the library →
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
