import { useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import "../App.css";

export default function Login({ online, sessionMessage }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submittingAction, setSubmittingAction] = useState("");
  const submittingRef = useRef(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submittingRef.current) return;

    const registering = event.nativeEvent.submitter?.value === "register";
    submittingRef.current = true;
    setError("");
    setMessage("");
    setSubmitting(true);
    setSubmittingAction(registering ? "register" : "signin");

    try {
      const { data, error: authError } = registering
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

      if (authError) {
        setError(!online
          ? "You’re offline. Reconnect and try again."
          : authError.message);
      } else if (registering && !data.session) {
        setMessage("Registration submitted. Email confirmation may be required.");
      }
    } catch {
      setError(online
        ? "Couldn’t complete your request. Check your connection and try again."
        : "You’re offline. Reconnect and try again.");
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
      setSubmittingAction("");
    }
  }

  return (
    <main className="page">
      <section className="welcome-card" aria-labelledby="login-title">
        <img
          className="auth-logo"
          src="/logo.png"
          alt="Task Desk logo"
          width="621"
          height="399"
        />
        <p className="eyebrow">Student planner</p>
        <h1 id="login-title">Welcome</h1>
        <p className="description">Sign in or register to continue.</p>
        <p className="offline-banner" role="status" aria-live="polite" aria-atomic="true">
          {!online ? "You’re offline. Reconnect to sign in or register." : ""}
        </p>
        <p className="session-message" role="status" aria-live="polite" aria-atomic="true">
          {sessionMessage}
        </p>
        <form onSubmit={handleSubmit}>
          <p>
            <label htmlFor="email">Email</label><br />
            <input id="email" name="email" type="email" autoComplete="email"
              spellCheck={false} aria-describedby={error ? "auth-error" : undefined} required
              value={email} onChange={(event) => setEmail(event.target.value)} />
          </p>
          <p>
            <label htmlFor="password">Password</label><br />
            <input id="password" name="password" type="password"
              autoComplete="current-password" aria-describedby={error ? "auth-error" : undefined}
              required minLength={6} value={password}
              onChange={(event) => setPassword(event.target.value)} />
          </p>
          {error && (
            <p id="auth-error" role="alert" aria-live="assertive" aria-atomic="true">
              {error}
            </p>
          )}
          <p className="auth-status" role="status" aria-live="polite" aria-atomic="true">
            {message}
          </p>
          <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
            {submittingAction === "register" ? "Registering…" : ""}
            {submittingAction === "signin" ? "Signing in…" : ""}
          </span>
          <button
            type="submit"
            value="signin"
            aria-disabled={submitting}
            aria-busy={submitting}
          >
            {submitting && submittingAction === "signin" ? "Signing in…" : "Sign in"}
          </button>
          <button
            type="submit"
            value="register"
            aria-disabled={submitting}
            aria-busy={submitting}
          >
            {submitting && submittingAction === "register" ? "Registering…" : "Register"}
          </button>
        </form>
      </section>
    </main>
  );
}
