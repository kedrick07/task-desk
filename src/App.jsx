import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(() => navigator.onLine);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [sessionMessage, setSessionMessage] = useState("");

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotionPreference = () => setReducedMotion(motionPreference.matches);

    motionPreference.addEventListener("change", updateMotionPreference);
    return () => motionPreference.removeEventListener("change", updateMotionPreference);
  }, []);

  useEffect(() => {
    function updateOnlineStatus() {
      setOnline(navigator.onLine);
    }

    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);
    return () => {
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
    };
  }, []);

  useEffect(() => {
    // Restore the session and listen for authentication changes.
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error("Could not restore session:", error);
        setSessionMessage("Your session couldn’t be restored. Sign in again to continue.");
      }
      setSession(data.session);
      setLoading(false);
    }).catch((error) => {
      console.error("Could not restore session:", error);
      setSessionMessage("Your session couldn’t be restored. Sign in again to continue.");
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, nextSession) => {
        setSession(nextSession);
        if (event === "SIGNED_OUT") {
          setSessionMessage("Your session ended. Sign in again to continue.");
        } else if (nextSession) {
          setSessionMessage("");
        }
      },
    );
    return () => subscription.unsubscribe();
  }, []);

  return (
    <>
      <div className="app-backdrop" aria-hidden="true">
        {!reducedMotion && (
          <video
            className="background-video"
            src="/background.mp4"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-hidden="true"
          />
        )}
      </div>
      <div className="app-content">
        {loading ? (
          <main className="page">
            <div className="session-loading" role="status" aria-live="polite" aria-atomic="true">
              <span className="loading-spinner" aria-hidden="true" />
              <span>Restoring your session…</span>
            </div>
          </main>
        ) : !session ? (
          <Login online={online} sessionMessage={sessionMessage} />
        ) : (
          <Dashboard
            key={session.user.id}
            session={session}
            online={online}
          />
        )}
      </div>
    </>
  );
}

export default App;
