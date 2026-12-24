import { useEffect, useState } from "react";
import {
  BrowserRouter, Link, Navigate, Route, Routes, useLocation,
  useNavigate, useParams,
} from "react-router-dom";
import "./App.css";

const API = import.meta.env.VITE_API_URL || "";
const token = () => localStorage.getItem("token");
const authHeaders = () => ({ Authorization: `Bearer ${token()}` });

async function request(path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...authHeaders(),
      ...options.headers,
    },
  });
  const data = response.status === 204 ? null : await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.message || "Something went wrong. Please try again.");
  return data;
}

function Protected({ children }) {
  return token() ? children : <Navigate to="/" replace />;
}

function Shell({ children, user, onLogout }) {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const links = [
    { to: "/dashboard", label: "Overview" },
    { to: "/courses", label: "My subjects" },
  ];
  return (
    <div className="app-shell">
      <aside className={`sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <Link className="brand" to="/dashboard"><span className="brand-mark">S</span> StudyForge</Link>
        <p className="nav-caption">WORKSPACE</p>
        <nav>
          {links.map((item) => (
            <Link key={item.to} className={location.pathname === item.to ? "nav-link active" : "nav-link"} to={item.to} onClick={() => setMenuOpen(false)}>
              <span className="nav-dot" />{item.label}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="user-chip"><span className="avatar">{(user?.fullName || "S").slice(0, 1).toUpperCase()}</span><span><b>{user?.fullName || "Student"}</b><small>{user?.email || "Your workspace"}</small></span></div>
          <button className="logout-link" onClick={onLogout}>↪ Sign out</button>
        </div>
      </aside>
      {menuOpen && <button className="mobile-scrim" aria-label="Close menu" onClick={() => setMenuOpen(false)} />}
      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation">☰</button>
          <span className="topbar-label">Your learning space</span>
          <span className="topbar-user">{user?.fullName || "Welcome"}</span>
        </header>
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
}

function useCurrentUser() {
  const [user, setUser] = useState(null);
  useEffect(() => {
    if (!token()) return;
    request("/api/auth/me").then(setUser).catch(() => {
      localStorage.removeItem("token");
      window.location.href = "/";
    });
  }, []);
  return user;
}

function AuthPage({ register = false }) {
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError("");
    if (register && password !== confirm) return setError("Passwords do not match.");
    if (register && !terms) return setError("Please accept the terms to continue.");
    setBusy(true);
    try {
      if (register) {
        await request("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fullName, email, password }),
        });
        navigate("/", { state: { message: "Account created. Please sign in." } });
      } else {
        const data = await request("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        localStorage.setItem("token", data.token);
        navigate("/dashboard");
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-brand"><span className="brand-mark">S</span> StudyForge</div>
      <section className="auth-card">
        <p className="eyebrow">{register ? "GET STARTED" : "WELCOME BACK"}</p>
        <h1>{register ? "Create your account" : "Pick up where you left off."}</h1>
        <p className="muted">{register ? "Build a focused space for everything you're learning." : "Your notes, subjects and study plans are right here."}</p>
        <form onSubmit={submit} className="form-stack">
          {register && <label>Full name<input value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Your name" required /></label>}
          <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required /></label>
          <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" required minLength={6} /></label>
          {register && <label>Confirm password<input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} placeholder="Repeat your password" required /></label>}
          {register && <label className="check-label"><input type="checkbox" checked={terms} onChange={e => setTerms(e.target.checked)} /> I agree to the terms and conditions</label>}
          {error && <p className="alert error">{error}</p>}
          <button className="button primary full" disabled={busy}>{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
        </form>
        <p className="auth-switch">{register ? "Already have an account?" : "New to StudyForge?"} <Link to={register ? "/" : "/register"}>{register ? "Sign in" : "Create an account"}</Link></p>
      </section>
      <p className="auth-foot">A little progress, every day.</p>
    </div>
  );
}

function AppLayout({ children }) {
  const user = useCurrentUser();
  const navigate = useNavigate();
  function logout() {
    localStorage.removeItem("token");
    navigate("/", { replace: true });
  }
  return <Shell user={user} onLogout={logout}>{children}</Shell>;
}

function PageHeading({ eyebrow, title, description, action }) {
  return <div className="page-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p className="muted">{description}</p></div>{action}</div>;
}

function SubjectDialog({ onClose, onCreated }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try { await request("/api/subjects", { method: "POST", body: JSON.stringify({ name: name.trim() }) }); await onCreated(); onClose(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><form className="modal-card" onSubmit={submit}><button type="button" className="modal-close" onClick={onClose}>×</button><p className="eyebrow">NEW WORKSPACE</p><h2>Create a subject</h2><p className="muted">Keep related chapters and notes together.</p><label>Subject name<input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Linear Algebra" required /></label>{error && <p className="alert error">{error}</p>}<div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? "Creating…" : "Create subject"}</button></div></form></div>;
}

function ChapterDialog({ subjectId, onClose, onCreated }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try { await request(`/api/chapters/subject/${subjectId}`, { method: "POST", body: JSON.stringify({ name: name.trim() }) }); await onCreated(); onClose(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <div className="modal-backdrop" onMouseDown={e => e.target === e.currentTarget && onClose()}><form className="modal-card" onSubmit={submit}><button type="button" className="modal-close" onClick={onClose}>×</button><p className="eyebrow">NEW CHAPTER</p><h2>Add a chapter</h2><label>Chapter name<input autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Vector Spaces" required /></label>{error && <p className="alert error">{error}</p>}<div className="modal-actions"><button type="button" className="button secondary" onClick={onClose}>Cancel</button><button className="button primary" disabled={busy}>{busy ? "Creating…" : "Create chapter"}</button></div></form></div>;
}

function Dashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  async function load() { try { setDashboard(await request("/api/dashboard")); setError(""); } catch (err) { setError(err.message); } }
  useEffect(() => { load(); }, []);
  return <>
    <PageHeading eyebrow="OVERVIEW" title="Your study space" description="A clear view of what you're learning." action={<button className="button primary" onClick={() => setShowCreate(true)}>＋ New subject</button>} />
    {error && <p className="alert error">{error}</p>}
    <section className="welcome-panel"><div><p className="eyebrow light">KEEP THE MOMENTUM</p><h2>Small steps add up.</h2><p>Choose a subject and continue building your understanding, one chapter at a time.</p></div><div className="welcome-symbol">✳</div></section>
    <div className="stat-grid"><div className="stat-card"><span className="stat-icon">▦</span><p className="muted">Active subjects</p><strong>{dashboard?.activeSubjects ?? "—"}</strong></div><div className="stat-card"><span className="stat-icon">⌁</span><p className="muted">Your learning space</p><strong>Organized</strong></div></div>
    <div className="section-heading"><div><h2>Your subjects</h2><p className="muted">Pick up where you left off.</p></div><Link to="/courses" className="text-link">View all →</Link></div>
    {!dashboard ? <p className="empty-state">Loading your subjects…</p> : dashboard.subjects.length === 0 ? <div className="empty-card"><div className="empty-icon">＋</div><h3>Start with a subject</h3><p className="muted">Create your first subject to organize your study material.</p><button className="button primary" onClick={() => setShowCreate(true)}>Create subject</button></div> : <div className="card-grid">{dashboard.subjects.slice(0, 4).map((subject, i) => <Link className="subject-card" to={`/subjects/${subject._id}`} key={subject._id}><span className="subject-number">{String(i + 1).padStart(2, "0")}</span><h3>{subject.name}</h3><p className="muted">Open chapters and study materials</p><span className="card-arrow">↗</span></Link>)}</div>}
    {showCreate && <SubjectDialog onClose={() => setShowCreate(false)} onCreated={load} />}
  </>;
}

function Subjects() {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  async function load() { try { setSubjects(await request("/api/subjects")); setError(""); } catch (err) { setError(err.message); } finally { setLoading(false); } }
  useEffect(() => { load(); }, []);
  async function remove(id) {
    if (!window.confirm("Delete this subject and its chapters?")) return;
    try { await request(`/api/subjects/${id}`, { method: "DELETE" }); setSubjects(items => items.filter(x => x._id !== id)); }
    catch (err) { setError(err.message); }
  }
  return <>
    <PageHeading eyebrow="LIBRARY" title="My subjects" description="Everything you're learning, in one place." action={<button className="button primary" onClick={() => setShowCreate(true)}>＋ New subject</button>} />
    {error && <p className="alert error">{error}</p>}
    {loading ? <p className="empty-state">Loading subjects…</p> : subjects.length === 0 ? <div className="empty-card"><div className="empty-icon">▦</div><h3>No subjects yet</h3><p className="muted">Create a subject to start organizing your learning.</p><button className="button primary" onClick={() => setShowCreate(true)}>Create subject</button></div> : <div className="card-grid">{subjects.map((subject, i) => <div className="subject-card" key={subject._id}><Link to={`/subjects/${subject._id}`} className="subject-card-main"><span className="subject-number">{String(i + 1).padStart(2, "0")}</span><h3>{subject.name}</h3><p className="muted">View chapters and materials</p><span className="card-arrow">↗</span></Link><button className="delete-link" onClick={() => remove(subject._id)}>Delete subject</button></div>)}</div>}
    {showCreate && <SubjectDialog onClose={() => setShowCreate(false)} onCreated={load} />}
  </>;
}

function Chapters() {
  const { subjectId } = useParams();
  const [subject, setSubject] = useState(null);
  const [chapters, setChapters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  async function load() {
    try {
      const [s, c] = await Promise.all([request(`/api/subjects/${subjectId}`), request(`/api/chapters/subject/${subjectId}`)]);
      setSubject(s); setChapters(c); setError("");
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [subjectId]);
  async function remove(id) {
    if (!window.confirm("Delete this chapter?")) return;
    try { await request(`/api/chapters/${id}`, { method: "DELETE" }); setChapters(items => items.filter(x => x._id !== id)); }
    catch (err) { setError(err.message); }
  }
  return <>
    <div className="breadcrumbs"><Link to="/courses">My subjects</Link><span>/</span><span>{subject?.name || "Subject"}</span></div>
    <PageHeading eyebrow="SUBJECT" title={subject?.name || "Chapters"} description="Break this subject into focused chapters." action={<button className="button primary" onClick={() => setShowCreate(true)}>＋ New chapter</button>} />
    {error && <p className="alert error">{error}</p>}
    {loading ? <p className="empty-state">Loading chapters…</p> : chapters.length === 0 ? <div className="empty-card"><div className="empty-icon">▤</div><h3>No chapters yet</h3><p className="muted">Add your first chapter. StudyForge can generate a roadmap for it.</p><button className="button primary" onClick={() => setShowCreate(true)}>Add chapter</button></div> : <div className="chapter-list">{chapters.map((chapter, i) => <div className="chapter-row" key={chapter._id}><Link to={`/courses/${subjectId}/${chapter._id}`} className="chapter-main"><span className="chapter-index">{String(i + 1).padStart(2, "0")}</span><span><b>{chapter.name}</b><small>Open study roadmap and notes</small></span><span className="row-arrow">→</span></Link><button className="delete-link" onClick={() => remove(chapter._id)}>Delete</button></div>)}</div>}
    {showCreate && <ChapterDialog subjectId={subjectId} onClose={() => setShowCreate(false)} onCreated={load} />}
  </>;
}

function ChapterDetails() {
  const { subjectId, chapterId } = useParams();
  const [chapter, setChapter] = useState(null);
  const [subject, setSubject] = useState(null);
  const [topics, setTopics] = useState([]);
  const [resources, setResources] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState("");

  async function load() {
    setLoading(true); setError("");
    try {
      const [ch, sub, topicRows] = await Promise.all([
        request(`/api/chapters/${chapterId}`), request(`/api/subjects/${subjectId}`), request(`/api/topics/chapter/${chapterId}`),
      ]);
      setChapter(ch); setSubject(sub);
      let loadedTopics = topicRows;
      if (loadedTopics.length === 0) {
        try {
          await request(`/api/ai/generate/${chapterId}`, { method: "POST" });
          loadedTopics = await request(`/api/topics/chapter/${chapterId}`);
        } catch (err) {
          if (!err.message.toLowerCase().includes("already generated")) setError(`Roadmap generation: ${err.message}`);
          loadedTopics = await request(`/api/topics/chapter/${chapterId}`).catch(() => []);
        }
      }
      setTopics(loadedTopics);
      const [resourceRows, noteRows] = await Promise.all([
        request(`/api/resources/chapter/${chapterId}`), request(`/api/notes/chapter/${chapterId}`),
      ]);
      setResources(resourceRows); setNotes(noteRows);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, [chapterId, subjectId]);

  const done = topics.filter(t => t.completed).length;
  const progress = topics.length ? Math.round(done / topics.length * 100) : 0;

  function toggleTopic(id) {
    // The current backend exposes read-only topics, so completion is kept in this page session.
    setTopics(rows => rows.map(t => t._id === id ? { ...t, completed: !t.completed } : t));
  }

  async function upload(event) {
    const file = event.target.files?.[0]; if (!file) return;
    setBusy(true); setUploadError("");
    try {
      const body = new FormData(); body.append("file", file); body.append("title", file.name);
      await request(`/api/notes/chapter/${chapterId}`, { method: "POST", body });
      setNotes(await request(`/api/notes/chapter/${chapterId}`));
    } catch (err) { setUploadError(err.message); }
    finally { setBusy(false); event.target.value = ""; }
  }

  async function openNote(id) {
    try { const result = await request(`/api/notes/${id}/view`); window.open(result.url, "_blank", "noopener,noreferrer"); }
    catch (err) { setUploadError(err.message); }
  }
  async function deleteNote(id) {
    if (!window.confirm("Delete this note?")) return;
    try { await request(`/api/notes/${id}`, { method: "DELETE" }); setNotes(rows => rows.filter(n => n._id !== id)); }
    catch (err) { setUploadError(err.message); }
  }

  if (loading) return <p className="empty-state">Preparing your study space…</p>;
  if (!chapter || !subject) return <div className="empty-card"><h3>Chapter unavailable</h3><p className="muted">{error || "We couldn't load this chapter."}</p><Link className="button secondary" to={`/subjects/${subjectId}`}>Back to chapters</Link></div>;

  return <>
    <div className="breadcrumbs"><Link to="/courses">My subjects</Link><span>/</span><Link to={`/subjects/${subjectId}`}>{subject.name}</Link><span>/</span><span>{chapter.name}</span></div>
    <PageHeading eyebrow="STUDY SPACE" title={chapter.name} description={subject.name} />
    {error && <p className="alert warning">{error}</p>}
    <section className="progress-panel"><div><p className="eyebrow">YOUR PROGRESS</p><strong>{progress}%</strong><span className="muted">{done} of {topics.length} topics completed in this session</span></div><div className="progress-track"><span style={{ width: `${progress}%` }} /></div></section>
    <div className="study-grid">
      <section className="content-card"><div className="section-heading"><div><h2>Study roadmap</h2><p className="muted">Work through each topic at your pace.</p></div><span className="count-pill">{topics.length}</span></div>
        {topics.length ? <div className="topic-list">{topics.map((topic, i) => <button className={`topic-row ${topic.completed ? "topic-done" : ""}`} key={topic._id} onClick={() => toggleTopic(topic._id)}><span className="topic-check">{topic.completed ? "✓" : String(i + 1).padStart(2, "0")}</span><span>{topic.title}</span></button>)}</div> : <p className="empty-state">No roadmap topics found.</p>}
        <p className="hint-text">Topic completion is currently session-only because the backend doesn't provide a save-progress endpoint.</p>
      </section>
      <section className="content-card"><div className="section-heading"><div><h2>Resources</h2><p className="muted">Useful links for this chapter.</p></div><span className="count-pill">{resources.length}</span></div>
        {resources.length ? <div className="resource-list">{resources.map(r => <a key={r._id} href={r.url} target="_blank" rel="noreferrer"><span className="resource-symbol">↗</span><span><b>{r.title}</b><small>{r.url}</small></span></a>)}</div> : <p className="empty-state">No resources available yet.</p>}
      </section>
      <section className="content-card notes-card"><div className="section-heading"><div><h2>Your notes</h2><p className="muted">Upload and revisit your study files.</p></div><label className={`button primary upload-button ${busy ? "disabled" : ""}`}>{busy ? "Uploading…" : "＋ Upload note"}<input type="file" accept=".pdf,.png,.jpg,.jpeg" onChange={upload} disabled={busy} hidden /></label></div>
        {uploadError && <p className="alert error">{uploadError}</p>}
        {notes.length ? <div className="note-list">{notes.map(note => <div className="note-row" key={note._id}><span className="note-icon">PDF</span><button className="note-name" onClick={() => openNote(note._id)}>{note.title}</button><button className="delete-link" onClick={() => deleteNote(note._id)}>Delete</button></div>)}</div> : <p className="empty-state">No notes uploaded. Add a PDF or image to keep it here.</p>}
      </section>
    </div>
  </>;
}

function App() {
  return <BrowserRouter><Routes>
    <Route path="/" element={token() ? <Navigate to="/dashboard" replace /> : <AuthPage />} />
    <Route path="/register" element={<AuthPage register />} />
    <Route path="/home" element={<Navigate to="/dashboard" replace />} />
    <Route path="/dashboard" element={<Protected><AppLayout><Dashboard /></AppLayout></Protected>} />
    <Route path="/courses" element={<Protected><AppLayout><Subjects /></AppLayout></Protected>} />
    <Route path="/subjects/:subjectId" element={<Protected><AppLayout><Chapters /></AppLayout></Protected>} />
    <Route path="/courses/:subjectId/:chapterId" element={<Protected><AppLayout><ChapterDetails /></AppLayout></Protected>} />
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></BrowserRouter>;
}

export default App;
