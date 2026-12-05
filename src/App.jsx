import "./App.css";

function App() {
  return (
    <main className="page">
      <section className="welcome-card" aria-labelledby="page-title">
        <p className="eyebrow">Student Task Manager</p>
        <h1 id="page-title">Your study space is taking shape.</h1>
        <p className="description">
          This is the starting point for keeping your coursework organized.
          Task features will be added in a later phase.
        </p>
        <div className="status" role="status">
          <span className="status-dot" aria-hidden="true" />
          Deployed on Cloudflare
        </div>
      </section>
    </main>
  );
}

export default App;

