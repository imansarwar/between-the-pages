
import Link from "next/link";

export default function Footer() {
  return (
    <footer className="site-footer">
      <Link href="/" className="logo">
        Between <span>the Pages</span>
      </Link>

      <p>A home for the stories we carry.</p>

      <span>© 2026 Between the Pages</span>
    </footer>
  );
}
