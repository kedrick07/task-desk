import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { createTask, deleteTask, listTasks, toggleTask } from "../lib/tasks";
import "../App.css";

export default function Dashboard({ session }) {
  const [tasks, setTasks] = useState([]);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [createError, setCreateError] = useState("");
  const [taskActionError, setTaskActionError] = useState("");
  const [logoutError, setLogoutError] = useState("");
  const [creating, setCreating] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [savingTaskIds, setSavingTaskIds] = useState(() => new Set());
  const savingTaskIdsRef = useRef(new Set());
  const refreshTasksRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let requestId = 0;
    const userId = session.user.id;

    async function loadTasks() {
      if (cancelled) return;
      const currentRequestId = ++requestId;
      setLoading(true);
      setLoadError("");

      try {
        const userTasks = await listTasks();
        if (!cancelled && currentRequestId === requestId) {
          setTasks(userTasks);
        }
      } catch {
        if (!cancelled && currentRequestId === requestId) {
          setTasks([]);
          setLoadError("Unable to load tasks. Please try again.");
        }
      } finally {
        if (!cancelled && currentRequestId === requestId) setLoading(false);
      }
    }

    refreshTasksRef.current = loadTasks;
    void loadTasks();

    const channel = supabase
      .channel(`tasks:${userId}`, { config: { private: true } })
      .on("broadcast", { event: "task_changed" }, () => {
        void loadTasks();
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") void loadTasks();
      });

    return () => {
      cancelled = true;
      if (refreshTasksRef.current === loadTasks) refreshTasksRef.current = null;
      void supabase.removeChannel(channel);
    };
  }, [session.user.id]);

  function setTaskSaving(taskId, isSaving) {
    const nextSavingTaskIds = new Set(savingTaskIdsRef.current);
    if (isSaving) nextSavingTaskIds.add(taskId);
    else nextSavingTaskIds.delete(taskId);
    savingTaskIdsRef.current = nextSavingTaskIds;
    setSavingTaskIds(nextSavingTaskIds);
  }

  async function handleCreate(event) {
    event.preventDefault();
    setCreateError("");
    setCreating(true);

    try {
      await createTask(title.trim());
      setTitle("");
      void refreshTasksRef.current?.();
    } catch {
      setCreateError("Unable to save task. Please try again.");
    } finally {
      setCreating(false);
    }
  }

  async function handleToggle(task) {
    setTaskActionError("");
    setTaskSaving(task.id, true);

    try {
      const updatedTask = await toggleTask(task.id, !task.completed);
      setTasks((currentTasks) => currentTasks.map((currentTask) => (
        currentTask.id === updatedTask.id ? updatedTask : currentTask
      )));
      void refreshTasksRef.current?.();
    } catch {
      setTaskActionError("Unable to update task. Please try again.");
    } finally {
      setTaskSaving(task.id, false);
    }
  }

  async function handleDelete(task) {
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;

    setTaskActionError("");
    setTaskSaving(task.id, true);

    try {
      await deleteTask(task.id);
      setTasks((currentTasks) => currentTasks.filter(
        (currentTask) => currentTask.id !== task.id,
      ));
      void refreshTasksRef.current?.();
    } catch {
      setTaskActionError("Unable to delete task. Please try again.");
    } finally {
      setTaskSaving(task.id, false);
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
          {loading && <p role="status">Loading tasks...</p>}
          {!loading && loadError && (
            <p role="alert">
              {loadError}{" "}
              <button type="button" onClick={() => void refreshTasksRef.current?.()}>
                Retry
              </button>
            </p>
          )}
          {taskActionError && <p role="alert">{taskActionError}</p>}
          {!loading && !loadError && tasks.length === 0 && <p>No tasks yet.</p>}
          {!loading && !loadError && tasks.length > 0 && (
            <ul>
              {tasks.map((task) => (
                <li key={task.id}>
                  <span>{task.title} — {task.completed ? "Completed" : "Pending"}</span>{" "}
                  <button
                    type="button"
                    onClick={() => void handleToggle(task)}
                    disabled={savingTaskIds.has(task.id)}
                    aria-pressed={task.completed}
                  >
                    {savingTaskIds.has(task.id)
                      ? "Saving..."
                      : task.completed
                        ? "Mark pending"
                        : "Mark completed"}
                  </button>{" "}
                  <button
                    type="button"
                    onClick={() => void handleDelete(task)}
                    disabled={savingTaskIds.has(task.id)}
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </section>
    </main>
  );
}
