import { useState } from "react";
import { supabase } from "../lib/supabase";
import "../App.css";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const registering = event.nativeEvent.submitter?.value === "register";
    setError("");
    setMessage("");
    setSubmitting(true);

    try {
      const { data, error: authError } = registering
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

      if (authError) {
        setError(authError.message);
      } else if (registering && !data.session) {
        setMessage("Registration submitted. Email confirmation may be required.");
      }
    } catch {
      setError("Unable to complete your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page">
      <section className="welcome-card" aria-labelledby="login-title">
        <p className="eyebrow">Student Task Manager</p>
        <h1 id="login-title">Welcome</h1>
        <p className="description">Sign in or register to continue.</p>
        <form onSubmit={handleSubmit}>
          <p>
            <label htmlFor="email">Email</label><br />
            <input id="email" type="email" autoComplete="email" required
              value={email} onChange={(event) => setEmail(event.target.value)} />
          </p>
          <p>
            <label htmlFor="password">Password</label><br />
            <input id="password" type="password" autoComplete="current-password"
              required minLength={6} value={password}
              onChange={(event) => setPassword(event.target.value)} />
          </p>
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
          <button type="submit" value="signin" disabled={submitting}>Sign in</button>{" "}
          <button type="submit" value="register" disabled={submitting}>Register</button>
        </form>
      </section>
    </main>
  );
}
