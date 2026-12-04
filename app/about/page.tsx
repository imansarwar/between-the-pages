
import Link from "next/link";

export default function AboutPage() {
  return (
    <main className="about-page">
      <section className="about-hero">
        <p className="eyebrow">A LITTLE ABOUT US</p>
        <h1>
          More than a place
          <br />
          to <em>read.</em>
        </h1>
        <p>
          Some places are made of walls and windows.
          This one is made of words, imagination and stories.
        </p>
      </section>

      <section className="about-story">
        <div className="about-quote">
          <span>“</span>
          <p>
            There is something magical about finding a story
            that makes the rest of the world go quiet.
          </p>
          <small>THE HEART OF BETWEEN THE PAGES</small>
        </div>

        <div className="about-text">
          <p className="eyebrow">OUR LITTLE CORNER</p>
          <h2>A home for stories<br />and the people who love them.</h2>

          <p>
            Between the Pages was created from a simple love
            of storytelling — the kind that takes you somewhere
            else, introduces you to unforgettable characters,
            and leaves a little piece of itself behind.
          </p>

          <p>
            We believe stories deserve a place where they can
            be discovered, enjoyed and remembered. A place
            where readers can wander through different genres,
            find new favourites and return to the worlds they love.
          </p>

          <p>
            Whether you come here for a little mystery, an
            unfamiliar world, a quiet moment or an unexpected
            adventure, we hope you find something that stays
            with you.
          </p>
        </div>
      </section>

      <section className="about-values">
        <p className="eyebrow">WHAT MAKES THIS PLACE</p>
        <h2>Made for the love of <em>stories.</em></h2>

        <div className="values-grid">
          <article>
            <span>01</span>
            <h3>Discover</h3>
            <p>Find stories across different genres and discover worlds you never knew you needed.</p>
          </article>

          <article>
            <span>02</span>
            <h3>Get lost</h3>
            <p>Enjoy a peaceful reading experience designed around the joy of reading.</p>
          </article>

          <article>
            <span>03</span>
            <h3>Remember</h3>
            <p>Save your favourites, keep your place and return whenever you wish.</p>
          </article>
        </div>
      </section>

      <section className="about-ending">
        <p className="eyebrow">YOUR STORY STARTS HERE</p>
        <h2>Make yourself<br /><em>at home.</em></h2>
        <Link href="/explore" className="primary-button">
          Explore the library <span>→</span>
        </Link>
      </section>
    </main>
  );
}
