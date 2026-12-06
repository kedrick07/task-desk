import { useState } from "react";
import { supabase } from "../lib/supabase";
import "../App.css";

export default function Dashboard({ session }) {
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleLogout() {
    setError("");
    setSubmitting(true);
    try {
      const { error: authError } = await supabase.auth.signOut();
      if (authError) setError(authError.message);
    } catch {
      setError("Unable to log out. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="page">
      <section className="welcome-card" aria-labelledby="dashboard-title">
        <p className="eyebrow">Student Task Manager</p>
        <h1 id="dashboard-title">Dashboard</h1>
        <p className="description">Signed in as {session.user.email}</p>
        {error && <p role="alert">{error}</p>}
        <p><button type="button" onClick={handleLogout} disabled={submitting}>Logout</button></p>
      </section>
    </main>
  );
}
