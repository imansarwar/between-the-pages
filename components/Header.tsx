
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function Header() {
  const [user, setUser] = useState<any>(null);
  const [isAuthor, setIsAuthor] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    async function loadUser() {
      const { data } = await supabase.auth.getUser();
      setUser(data.user);

      if (data.user) {
        const { data: author } = await supabase
          .from("author_accounts")
          .select("user_id")
          .eq("user_id", data.user.id)
          .maybeSingle();

        setIsAuthor(!!author);
      } else {
        setIsAuthor(false);
      }
    }

    loadUser();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadUser();
    });

    return () => subscription.unsubscribe();
  }, [pathname]);

  async function handleSignOut() {
    await supabase.auth.signOut();
    setUser(null);
    setIsAuthor(false);
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  }

  return (
    <header className="site-header">
      <Link href="/" className="logo" onClick={() => setMenuOpen(false)}>
        Between <span>the Pages</span>
      </Link>

      <button
        className="mobile-menu-toggle"
        onClick={() => setMenuOpen(!menuOpen)}
        aria-label="Toggle navigation"
        aria-expanded={menuOpen}
      >
        {menuOpen ? "Close" : "Menu"}
      </button>

      <nav className={`navigation ${menuOpen ? "navigation-open" : ""}`}>
        <Link href="/" onClick={() => setMenuOpen(false)}>
          Home
        </Link>

        <Link href="/explore" onClick={() => setMenuOpen(false)}>
          Explore Stories
        </Link>

        <Link href="/about" onClick={() => setMenuOpen(false)}>
          About
        </Link>

        {user ? (
          <>
            <Link href="/account" onClick={() => setMenuOpen(false)}>
              My Account
            </Link>

            {isAuthor && (
              <Link href="/author" onClick={() => setMenuOpen(false)}>
                Author Dashboard
              </Link>
            )}

            <button
              className="header-button"
              onClick={handleSignOut}
            >
              Sign Out
            </button>
          </>
        ) : (
          <Link
            href="/login"
            className="header-button"
            onClick={() => setMenuOpen(false)}
          >
            Reader Login
          </Link>
        )}
      </nav>
    </header>
  );
}
