import { useEffect, useState } from "react";
import { supabase } from "./lib/supabase";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";

function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Restore the session and listen for authentication changes.
    supabase.auth.getSession().then(({ data, error }) => {
      if (error) console.error("Could not restore session:", error);
      setSession(data.session);
      setLoading(false);
    }).catch((error) => {
      console.error("Could not restore session:", error);
      setLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => setSession(session),
    );
    return () => subscription.unsubscribe();
  }, []);

  if (loading) return <h2>Loading...</h2>;
  if (!session) return <Login />;
  return <Dashboard key={session.user.id} session={session} />;
}

export default App;
