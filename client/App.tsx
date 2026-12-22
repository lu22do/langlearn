import "./css/index.css";

import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, NavLink } from "react-router-dom";
import { House, BookOpen, Layers, CircleHelp, Settings as SettingsIcon, Languages, LogOut } from "lucide-react";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { SettingsProvider } from "./contexts/SettingsContext";
import { LocalizationProvider } from "./contexts/LocalizationContext";
import { useLocalization } from "./contexts/LocalizationContext";
import Home from "./pages/Home";
import SnippetList from "./pages/SnippetList";
import Snippet from "./pages/Snippet";
import Review from "./pages/Review";
import Quiz from "./pages/Quiz";
import Settings from "./pages/Settings";
import Help from "./pages/Help";

function AppContent() {
  const { t } = useLocalization();
  const { user, loading: authLoading, accessDenied, error: authError, isConfigured, signInWithGoogle, signOut } = useAuth();

  if (authLoading) {
    return (
      <div className="center-screen">
        <p className="muted">{t.common.loading}</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="center-screen">
        <div className="card signin-card">
          <span className="brand-mark">
            <Languages size={26} aria-hidden="true" />
          </span>
          <h1 style={{ fontSize: 24 }}>LangLearn</h1>
          <p className="muted" style={{ marginBottom: 28 }}>
            Sign in with your Google account to save snippets and track your learning progress.
          </p>
          {!isConfigured ? (
            <div className="alert alert-error" style={{ textAlign: "left" }}>
              Firebase is not configured. Set <code>VITE_FIREBASE_API_KEY</code>,{" "}
              <code>VITE_FIREBASE_AUTH_DOMAIN</code>, and{" "}
              <code>VITE_FIREBASE_PROJECT_ID</code> in your <code>.env</code> file.
            </div>
          ) : (
            <button onClick={signInWithGoogle} className="btn-lg btn-block">
              <GoogleLogo />
              Sign in with Google
            </button>
          )}
          {authError && (
            <div className="alert alert-error" style={{ marginTop: 16, marginBottom: 0 }}>{authError}</div>
          )}
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="center-screen">
        <div className="card signin-card">
          <span className="brand-mark">
            <Languages size={26} aria-hidden="true" />
          </span>
          <h1 style={{ fontSize: 24 }}>LangLearn</h1>
          <div className="alert alert-error" style={{ textAlign: "left" }}>
            The account <strong>{user.email}</strong> is not authorized to use this app.
          </div>
          <button onClick={signOut} className="btn-lg btn-block">
            <LogOut size={17} aria-hidden="true" />
            Sign out and use another account
          </button>
        </div>
      </div>
    );
  }

  const displayName = user.displayName || user.email || "";
  
  // Sidebar component (local)
  const Sidebar: React.FC = () => {
    const activeClass = ({ isActive }: { isActive: boolean }) =>
      "nav-link" + (isActive ? " active" : "");
    return (
      <aside className="app-sidebar">
        <div>
          <div className="app-sidebar-brand">
            <span className="brand-mark">
              <Languages size={17} aria-hidden="true" />
            </span>
            LangLearn
          </div>
          <nav className="app-nav">
            <NavLink to="/" className={activeClass} end>
              <House size={17} aria-hidden="true" />
              {t.nav.home}
            </NavLink>
            <NavLink to="/snippets" className={activeClass}>
              <BookOpen size={17} aria-hidden="true" />
              {t.nav.snippets}
            </NavLink>
            <NavLink to="/review" className={activeClass}>
              <Layers size={17} aria-hidden="true" />
              {t.nav.learn}
            </NavLink>
            <NavLink to="/quiz" className={activeClass}>
              <CircleHelp size={17} aria-hidden="true" />
              {t.nav.quiz}
            </NavLink>
            <NavLink to="/settings" className={activeClass}>
              <SettingsIcon size={17} aria-hidden="true" />
              {t.nav.settings}
            </NavLink>
          </nav>
        </div>

        <div className="app-sidebar-footer">
          {user.photoURL ? (
            <img className="avatar" src={user.photoURL} alt="" referrerPolicy="no-referrer" />
          ) : (
            <span className="avatar" aria-hidden="true">
              {displayName.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="app-sidebar-user" title={displayName}>
            {displayName}
          </div>
          <button
            onClick={signOut}
            className="btn-ghost btn-icon"
            title="Sign out"
            aria-label="Sign out"
          >
            <LogOut size={17} aria-hidden="true" />
          </button>
        </div>
      </aside>
    );
  };

  // Layout: sidebar + content area
  return (
    <BrowserRouter>
      <div className="app-shell">
        <Sidebar />
        <main className="app-main">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/snippets" element={<SnippetList />} />
            <Route path="/snippets/:id" element={<Snippet />} />
            <Route path="/review" element={<Review />} />
            <Route path="/quiz" element={<Quiz />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/help" element={<Help />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <LocalizationProvider>
          <AppContent />
        </LocalizationProvider>
      </SettingsProvider>
    </AuthProvider>
  );
}

export default App;

function GoogleLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

// render merged entry (replaces client/main.tsx)
const rootEl = document.getElementById("root") as HTMLElement;
ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
