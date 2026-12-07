import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { createTask, deleteTask, listTasks, toggleTask } from "../lib/tasks";
import "../App.css";

export default function Dashboard({ session, online }) {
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
  const creatingRef = useRef(false);
  const loggingOutRef = useRef(false);
  const taskTitleInputRef = useRef(null);
  const tasksHeadingRef = useRef(null);
  const refreshTasksRef = useRef(null);
  const onlineRef = useRef(online);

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
          setLoadError(onlineRef.current
            ? "Couldn’t load your tasks. Check your connection and try again."
            : "You’re offline. Reconnect, then try loading your tasks again.");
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

  useEffect(() => {
    const wasOnline = onlineRef.current;
    onlineRef.current = online;
    if (online && !wasOnline) {
      void refreshTasksRef.current?.();
    }
  }, [online]);

  function setTaskSaving(taskId, isSaving) {
    const nextSavingTaskIds = new Set(savingTaskIdsRef.current);
    if (isSaving) nextSavingTaskIds.add(taskId);
    else nextSavingTaskIds.delete(taskId);
    savingTaskIdsRef.current = nextSavingTaskIds;
    setSavingTaskIds(nextSavingTaskIds);
  }

  async function handleCreate(event) {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || creatingRef.current) return;

    creatingRef.current = true;
    setCreateError("");
    setCreating(true);

    try {
      await createTask(trimmedTitle);
      setTitle("");
      taskTitleInputRef.current?.focus();
      void refreshTasksRef.current?.();
    } catch {
      setCreateError(online
        ? "Couldn’t save this task. Check your connection and try again."
        : "You’re offline. Reconnect and try saving this task again.");
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }

  async function handleToggle(task) {
    if (savingTaskIdsRef.current.has(task.id)) return;
    setTaskActionError("");
    setTaskSaving(task.id, true);

    try {
      const updatedTask = await toggleTask(task.id, !task.completed);
      setTasks((currentTasks) => currentTasks.map((currentTask) => (
        currentTask.id === updatedTask.id ? updatedTask : currentTask
      )));
      void refreshTasksRef.current?.();
    } catch {
      setTaskActionError(online
        ? `Couldn’t update “${task.title}”. Check your connection and try again.`
        : `You’re offline. Reconnect and try updating “${task.title}” again.`);
    } finally {
      setTaskSaving(task.id, false);
    }
  }

  async function handleDelete(task) {
    if (savingTaskIdsRef.current.has(task.id)) return;
    if (!window.confirm(`Delete "${task.title}"? This cannot be undone.`)) return;
    if (savingTaskIdsRef.current.has(task.id)) return;

    setTaskActionError("");
    setTaskSaving(task.id, true);

    try {
      await deleteTask(task.id);
      tasksHeadingRef.current?.focus();
      setTasks((currentTasks) => currentTasks.filter(
        (currentTask) => currentTask.id !== task.id,
      ));
      void refreshTasksRef.current?.();
    } catch {
      setTaskActionError(online
        ? `Couldn’t delete “${task.title}”. Check your connection and try again.`
        : `You’re offline. Reconnect and try deleting “${task.title}” again.`);
    } finally {
      setTaskSaving(task.id, false);
    }
  }

  async function handleLogout() {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    setLogoutError("");
    setLoggingOut(true);
    try {
      const { error: authError } = await supabase.auth.signOut();
      if (authError) {
        setLogoutError(online
          ? "Couldn’t log out. Check your connection and try again."
          : "You’re offline. Reconnect and try logging out again.");
      }
    } catch {
      setLogoutError(online
        ? "Couldn’t log out. Check your connection and try again."
        : "You’re offline. Reconnect and try logging out again.");
    } finally {
      loggingOutRef.current = false;
      setLoggingOut(false);
    }
  }

  const completedCount = tasks.filter((task) => task.completed).length;
  const pendingCount = tasks.length - completedCount;
  const savingTaskTitle = tasks.find((task) => savingTaskIds.has(task.id))?.title;
  const userName = session.user.email?.split("@")[0] || "Student";

  return (
    <div className="dashboard-shell">
      <a className="skip-link" href="#dashboard-main">Skip to main content</a>
      <aside className="dashboard-sidebar" aria-label="Account navigation">
        <header className="dashboard-brand brand">
          <div className="brand-logo-frame">
            <img
              className="brand-logo"
              src="/logo.png"
              alt="Task Desk logo"
              width="621"
              height="399"
            />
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
            aria-disabled={loggingOut}
            aria-busy={loggingOut}
          >
            {loggingOut ? "Logging out…" : "Log out"}
          </button>
          {logoutError && (
            <p className="inline-error" role="alert" aria-live="assertive" aria-atomic="true">
              {logoutError}
            </p>
          )}
        </div>
      </aside>

      <main className="dashboard-main" id="dashboard-main" tabIndex="-1">
        <p className="offline-banner" role="status" aria-live="polite" aria-atomic="true">
          {!online
            ? "You’re offline. Reconnect before creating, updating, or deleting tasks."
            : ""}
        </p>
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
                name="title"
                type="text"
                maxLength={100}
                required
                autoComplete="off"
                ref={taskTitleInputRef}
                aria-describedby={createError
                  ? "task-title-hint task-title-error"
                  : "task-title-hint"}
                placeholder="e.g. Review chapter 4…"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
                <button
                  className="button button-primary"
                  type="submit"
                  disabled={!title.trim()}
                  aria-disabled={creating || !title.trim()}
                  aria-busy={creating}
                >
                  {creating ? "Adding…" : "Add Task"}
                </button>
              </div>
              {createError && (
                <p className="inline-error" id="task-title-error" role="alert"
                  aria-live="assertive" aria-atomic="true">
                  {createError}
                </p>
              )}
              <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
                {creating ? "Adding task…" : ""}
              </span>
            </form>
          </section>

          <section className="panel tasks-panel" aria-labelledby="tasks-title">
            <div className="section-heading tasks-heading">
              <div>
                <p className="section-kicker">Your schedule</p>
                <h2 id="tasks-title" ref={tasksHeadingRef} tabIndex="-1">My Tasks</h2>
              </div>
              {!loading && !loadError && (
                <span className="task-count" aria-label={`${tasks.length} tasks`}>
                  {tasks.length}
                </span>
              )}
            </div>

            {loading && (
              <div className="state-message loading-message" role="status"
                aria-live="polite" aria-atomic="true">
                <span className="loading-spinner" aria-hidden="true" />
                <span>Loading your tasks…</span>
              </div>
            )}

            {!loading && loadError && (
              <div className="state-message error-message" role="alert"
                aria-live="assertive" aria-atomic="true">
                <p>{loadError}</p>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => {
                    tasksHeadingRef.current?.focus();
                    void refreshTasksRef.current?.();
                  }}
                >
                  Retry loading tasks
                </button>
              </div>
            )}

            {taskActionError && (
              <p className="task-action-error" role="alert"
                aria-live="assertive" aria-atomic="true">{taskActionError}</p>
            )}

            <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
              {savingTaskTitle ? `Saving task: ${savingTaskTitle}` : ""}
            </span>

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
                    aria-busy={savingTaskIds.has(task.id)}
                  >
                    <button
                      className="completion-button"
                      type="button"
                      onClick={() => void handleToggle(task)}
                      aria-disabled={savingTaskIds.has(task.id)}
                      aria-busy={savingTaskIds.has(task.id)}
                      aria-pressed={task.completed}
                      aria-label={savingTaskIds.has(task.id)
                        ? `Saving task: ${task.title}`
                        : `${task.completed ? "Mark task pending" : "Mark task completed"}: ${task.title}`}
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
                      aria-disabled={savingTaskIds.has(task.id)}
                      aria-busy={savingTaskIds.has(task.id)}
                      aria-label={savingTaskIds.has(task.id)
                        ? `Saving task: ${task.title}`
                        : `Delete task: ${task.title}`}
                    >
                      {savingTaskIds.has(task.id) ? "Saving…" : "Delete"}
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
