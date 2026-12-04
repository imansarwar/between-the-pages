
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";

export default function ReaderProfilePage() {
  const router = useRouter();

  const [user, setUser] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let mounted = true;

    async function loadProfile() {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (!mounted) return;

      if (userError || !user) {
        router.replace("/login");
        return;
      }

      setUser(user);

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("display_name, avatar_url")
        .eq("id", user.id)
        .maybeSingle();

      if (!mounted) return;

      if (profileError) {
        setErrorMessage("We couldn't load your profile. Please try again.");
        setLoading(false);
        return;
      }

      if (profile) {
        setDisplayName(profile.display_name || "");
        setAvatarUrl(profile.avatar_url || "");
      } else {
        const suggestedName =
          user.user_metadata?.display_name ||
          user.user_metadata?.full_name ||
          user.email?.split("@")[0] ||
          "";

        setDisplayName(suggestedName);
      }

      setLoading(false);
    }

    loadProfile();

    return () => {
      mounted = false;
    };
  }, [router]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user) return;

    const cleanedName = displayName.trim();
    const cleanedAvatarUrl = avatarUrl.trim();

    if (!cleanedName) {
      setErrorMessage("Please enter a display name.");
      return;
    }

    setSaving(true);
    setErrorMessage("");
    setSuccessMessage("");

    const { error } = await supabase.from("profiles").upsert(
      {
        id: user.id,
        display_name: cleanedName,
        avatar_url: cleanedAvatarUrl || null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    setSaving(false);

    if (error) {
      setErrorMessage(
        "We couldn't save your profile. Please try again."
      );
      return;
    }

    setSuccessMessage("Your profile has been saved successfully.");
  }

  if (loading) {
    return (
      <main className="account-loading">
        <p>Preparing your profile...</p>
      </main>
    );
  }

  if (!user) return null;

  return (
    <main className="profile-page">
      <div className="profile-container">
        <Link href="/account" className="profile-back">
          ← Back to my library
        </Link>

        <header className="profile-heading">
          <span className="dashboard-eyebrow">A LITTLE SPACE OF YOUR OWN</span>
          <h1>Your <em>profile.</em></h1>
          <p>
            Make this little corner feel like yours. You can change your
            details whenever you like.
          </p>
        </header>

        <section className="profile-card">
          <div className="profile-avatar">
            {displayName.trim().charAt(0).toUpperCase() || "R"}
          </div>

          <div className="profile-card-intro">
            <h2>{displayName.trim() || "Your reader name"}</h2>
            <p>{user.email}</p>
          </div>

          <form className="profile-form" onSubmit={handleSave}>
            <div className="profile-field">
              <label htmlFor="profile-name">Display name</label>
              <input
                id="profile-name"
                type="text"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="What should we call you?"
                maxLength={50}
                required
              />
              <span className="profile-field-hint">
                This is the name shown around your reader account.
              </span>
            </div>

            <div className="profile-field">
              <label htmlFor="profile-email">Email address</label>
              <input
                id="profile-email"
                type="email"
                value={user.email || ""}
                readOnly
                disabled
              />
              <span className="profile-field-hint">
                Your sign-in email is managed by your account.
              </span>
            </div>

            <div className="profile-field">
              <label htmlFor="profile-avatar">Profile picture URL</label>
              <input
                id="profile-avatar"
                type="url"
                value={avatarUrl}
                onChange={(event) => setAvatarUrl(event.target.value)}
                placeholder="https://example.com/your-picture.jpg"
              />
              <span className="profile-field-hint">
                Optional. We can add direct picture uploads later.
              </span>
            </div>

            {errorMessage && (
              <div className="account-message account-error">
                {errorMessage}
              </div>
            )}

            {successMessage && (
              <div className="account-message account-success">
                {successMessage}
              </div>
            )}

            <button
              type="submit"
              className="profile-save"
              disabled={saving}
            >
              {saving ? "Saving profile..." : "Save changes"}
            </button>
          </form>
        </section>

        <p className="profile-note">
          Your profile belongs to you. Only your own account can update
          these details.
        </p>
      </div>
    </main>
  );
}
