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

  const completedCount = tasks.filter((task) => task.completed).length;
  const pendingCount = tasks.length - completedCount;
  const userName = session.user.email?.split("@")[0] || "Student";

  return (
    <div className="dashboard-shell">
      <aside className="dashboard-sidebar" aria-label="Account navigation">
        <header className="brand">
          <span className="brand-mark" aria-hidden="true">T</span>
          <div>
            <p className="brand-name">Task Desk</p>
            <p className="brand-caption">Student planner</p>
          </div>
        </header>

        <div className="account-panel">
          <div className="account-avatar" aria-hidden="true">
            {userName.charAt(0).toUpperCase()}
          </div>
          <div className="account-copy">
            <span className="account-name">{userName}</span>
            <span className="account-email">{session.user.email}</span>
          </div>
          <button
            className="button button-secondary logout-button"
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
          >
            {loggingOut ? "Logging out..." : "Log out"}
          </button>
          {logoutError && <p className="inline-error" role="alert">{logoutError}</p>}
        </div>
      </aside>

      <main className="dashboard-main">
        <section className="dashboard-intro" aria-labelledby="dashboard-title">
          <p className="eyebrow">Dashboard</p>
          <h1 id="dashboard-title">Good to see you, {userName}.</h1>
          <p className="dashboard-description">
            Keep your study day focused, one task at a time.
          </p>
        </section>

        <section className="stats-grid" aria-label="Task summary">
          <article className="stat-card stat-total">
            <span className="stat-label">Total tasks</span>
            <strong className="stat-value">{tasks.length}</strong>
            <span className="stat-note">On your list</span>
          </article>
          <article className="stat-card stat-completed">
            <span className="stat-label">Completed</span>
            <strong className="stat-value">{completedCount}</strong>
            <span className="stat-note">Finished tasks</span>
          </article>
          <article className="stat-card stat-pending">
            <span className="stat-label">Pending</span>
            <strong className="stat-value">{pendingCount}</strong>
            <span className="stat-note">Still to do</span>
          </article>
        </section>

        <div className="dashboard-content">
          <section className="panel add-task-panel" aria-labelledby="add-task-title">
            <div className="section-heading">
              <div>
                <p className="section-kicker">New task</p>
                <h2 id="add-task-title">Add Task</h2>
              </div>
            </div>
            <form className="task-form" onSubmit={handleCreate}>
              <div className="field-group">
                <label htmlFor="task-title">What do you need to do?</label>
                <span className="field-hint" id="task-title-hint">
                  Keep it short and specific.
                </span>
              </div>
              <div className="task-form-row">
              <input
                id="task-title"
                type="text"
                maxLength={100}
                required
                aria-describedby={createError
                  ? "task-title-hint task-title-error"
                  : "task-title-hint"}
                placeholder="e.g. Review chapter 4"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
                <button
                  className="button button-primary"
                  type="submit"
                  disabled={creating || !title.trim()}
                >
                  {creating ? "Adding..." : "Add Task"}
                </button>
              </div>
              {createError && (
                <p className="inline-error" id="task-title-error" role="alert">
                  {createError}
                </p>
              )}
            </form>
          </section>

          <section className="panel tasks-panel" aria-labelledby="tasks-title">
            <div className="section-heading tasks-heading">
              <div>
                <p className="section-kicker">Your schedule</p>
                <h2 id="tasks-title">My Tasks</h2>
              </div>
              {!loading && !loadError && (
                <span className="task-count" aria-label={`${tasks.length} tasks`}>
                  {tasks.length}
                </span>
              )}
            </div>

            {loading && (
              <div className="state-message loading-message" role="status">
                <span className="loading-spinner" aria-hidden="true" />
                <span>Loading your tasks...</span>
              </div>
            )}

            {!loading && loadError && (
              <div className="state-message error-message" role="alert">
                <p>{loadError}</p>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void refreshTasksRef.current?.()}
                >
                  Try again
                </button>
              </div>
            )}

            {taskActionError && (
              <p className="task-action-error" role="alert">{taskActionError}</p>
            )}

            {!loading && !loadError && tasks.length === 0 && (
              <div className="state-message empty-message">
                <span className="empty-icon" aria-hidden="true">+</span>
                <h3>Your task list is clear</h3>
                <p>Add your first task above and give today a plan.</p>
              </div>
            )}

            {!loading && !loadError && tasks.length > 0 && (
              <ul className="task-list">
                {tasks.map((task) => (
                  <li
                    className={`task-item${task.completed ? " task-item-completed" : ""}`}
                    key={task.id}
                  >
                    <button
                      className="completion-button"
                      type="button"
                      onClick={() => void handleToggle(task)}
                      disabled={savingTaskIds.has(task.id)}
                      aria-pressed={task.completed}
                      aria-label={`${task.completed ? "Mark pending" : "Mark completed"}: ${task.title}`}
                    >
                      <span aria-hidden="true">{task.completed ? "✓" : ""}</span>
                    </button>
                    <div className="task-copy">
                      <span className="task-title">{task.title}</span>
                      <span className="task-status">
                        {task.completed ? "Completed" : "Pending"}
                      </span>
                    </div>
                    <button
                      className="button button-text delete-button"
                      type="button"
                      onClick={() => void handleDelete(task)}
                      disabled={savingTaskIds.has(task.id)}
                      aria-label={`Delete ${task.title}`}
                    >
                      {savingTaskIds.has(task.id) ? "Saving..." : "Delete"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
