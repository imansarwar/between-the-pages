
"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

export default function LoginPage() {
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  function changeMode(nextMode: "login" | "signup") {
    setMode(nextMode);
    setErrorMessage("");
    setSuccessMessage("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      if (mode === "signup") {
          const { data, error } = await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/`,
            },
          });

        if (error) throw error;

        if (data.session) {
          router.push("/");
          router.refresh();
        } else {
          setSuccessMessage(
            "Your account has been created. Please check your email for a confirmation link before signing in."
          );
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) throw error;

        router.push("/");
        router.refresh();
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="account-page">
      <section className="account-card">
        <Link href="/" className="account-back">
          ← Back to home
        </Link>

        <div className="account-heading">
          <span className="account-eyebrow">A LITTLE CORNER OF YOUR OWN</span>

          <h1>
            {mode === "login" ? (
              <>
                Welcome <em>back.</em>
              </>
            ) : (
              <>
                Your story <em>starts here.</em>
              </>
            )}
          </h1>

          <p>
            {mode === "login"
              ? "Sign in and return to the stories you love."
              : "Create your reader account and make yourself at home."}
          </p>
        </div>

        <div className="account-tabs">
          <button
            type="button"
            className={mode === "login" ? "active" : ""}
            onClick={() => changeMode("login")}
          >
            Sign In
          </button>

          <button
            type="button"
            className={mode === "signup" ? "active" : ""}
            onClick={() => changeMode("signup")}
          >
            Create Account
          </button>
        </div>

        <form className="account-form" onSubmit={handleSubmit}>
          <label htmlFor="account-email">Email address</label>

          <input
            id="account-email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />

          <label htmlFor="account-password">Password</label>

          <input
            id="account-password"
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            minLength={6}
            required
          />

          {mode === "signup" && (
            <p className="account-hint">
              Your password must contain at least 6 characters.
            </p>
          )}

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
            className="account-submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : mode === "login"
                ? "Sign In"
                : "Create My Account"}
          </button>
        </form>

        <p className="account-switch">
          {mode === "login" ? (
            <>
              New to Between the Pages?{" "}
              <button type="button" onClick={() => changeMode("signup")}>
                Create an account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button type="button" onClick={() => changeMode("login")}>
                Sign in
              </button>
            </>
          )}
        </p>

        <div className="account-decoration">
          BETWEEN THE PAGES · A HOME FOR STORIES
        </div>
      </section>
    </main>
  );
}
