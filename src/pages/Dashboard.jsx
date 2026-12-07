import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { createTask, listTasks } from "../lib/tasks";
import "../App.css";

export default function Dashboard({ session }) {
  const [tasks, setTasks] = useState([]);
  const [tasksUserId, setTasksUserId] = useState(null);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [createError, setCreateError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [creating, setCreating] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function loadTasks() {
      setLoading(true);
      setLoadError("");

      try {
        const userTasks = await listTasks();
        if (!cancelled) {
          setTasks(userTasks);
          setTasksUserId(session.user.id);
        }
      } catch {
        if (!cancelled) {
          setTasksUserId(session.user.id);
          setLoadError("Unable to load tasks. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadTasks();
    return () => {
      cancelled = true;
    };
  }, [session.user.id, reloadKey]);

  async function handleCreate(event) {
    event.preventDefault();
    setCreateError("");
    setCreating(true);

    try {
      await createTask(title.trim());
      setTitle("");
      setReloadKey((key) => key + 1);
    } catch {
      setCreateError("Unable to save task. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  async function handleLogout() {
    setLogoutError("");
    setLoggingOut(true);
    try {
      const { error: authError } = await supabase.auth.signOut();
      if (authError) setLogoutError(authError.message);
    } catch {
      setLogoutError("Unable to log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }

  const showingCurrentUserTasks = tasksUserId === session.user.id;

  return (
    <main className="page">
      <section className="welcome-card" aria-labelledby="dashboard-title">
        <p className="eyebrow">Student Task Manager</p>
        <h1 id="dashboard-title">Dashboard</h1>
        <p className="description">Signed in as {session.user.email}</p>
        {logoutError && <p role="alert">{logoutError}</p>}
        <p>
          <button type="button" onClick={handleLogout} disabled={loggingOut}>
            {loggingOut ? "Logging out..." : "Logout"}
          </button>
        </p>
        <section aria-labelledby="add-task-title">
          <h2 id="add-task-title">Add a task</h2>
          <form onSubmit={handleCreate}>
            <p>
              <label htmlFor="task-title">Task title</label><br />
              <input
                id="task-title"
                type="text"
                maxLength={100}
                required
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
            </p>
            {createError && <p role="alert">{createError}</p>}
            <button type="submit" disabled={creating || !title.trim()}>
              {creating ? "Saving..." : "Add task"}
            </button>
          </form>
        </section>
        <section aria-labelledby="tasks-title">
          <h2 id="tasks-title">My tasks</h2>
          {(loading || !showingCurrentUserTasks) && <p role="status">Loading tasks...</p>}
          {!loading && showingCurrentUserTasks && loadError && (
            <p role="alert">
              {loadError}{" "}
              <button type="button" onClick={() => setReloadKey((key) => key + 1)}>
                Retry
              </button>
            </p>
          )}
          {!loading && showingCurrentUserTasks && !loadError && tasks.length === 0 && <p>No tasks yet.</p>}
          {!loading && showingCurrentUserTasks && !loadError && tasks.length > 0 && (
            <ul>
              {tasks.map((task) => (
                <li key={task.id}>
                  {task.title} — {task.completed ? "Completed" : "Pending"}
                </li>
              ))}
            </ul>
          )}
        </section>
      </section>
    </main>
  );
}
