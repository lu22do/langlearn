import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import type { ISnippet, SnippetState } from "../../server/models/Snippet.js";
import { useLocalization } from "../contexts/LocalizationContext";
import { apiFetch, updateSnippetState } from "../lib/api";
import SnippetCard from "../components/SnippetCard";
import StateSelector from "../components/StateSelector";
import { ArrowLeft } from "lucide-react";

type SnippetType = Omit<ISnippet, keyof Document> & { _id?: string };

export default function Snippet() {
  const { t } = useLocalization();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [snippet, setSnippet] = useState<SnippetType | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (id) {
      fetchSnippet(id);
    }
  }, [id]);

  const fetchSnippet = async (snippetId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/snippets/${snippetId}`);
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error(t.snippet.notFound);
        }
        throw new Error(`Server returned ${res.status}`);
      }
      const data = await res.json();
      setSnippet(data);
    } catch (err: any) {
      setError(err?.message ?? t.snippet.failedToLoad);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (snippetId?: string) => {
    if (!snippetId) return;
    
    if (!confirm(t.snippet.confirmDelete)) {
      return;
    }

    setDeleting(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/snippets/${snippetId}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      // Navigate back to snippets list after successful deletion
      navigate("/snippets");
    } catch (err: any) {
      setError(err?.message ?? t.snippet.failedToDelete);
      setDeleting(false);
    }
  };

  const handleClose = () => {
    navigate("/snippets");
  };

  const [updatingState, setUpdatingState] = useState(false);
  const handleStateChange = async (newState: SnippetState) => {
    if (!snippet?._id) return;
    setUpdatingState(true);
    setError(null);
    try {
      const updated = await updateSnippetState(snippet._id, newState);
      setSnippet(updated);
    } catch (err: any) {
      setError(err?.message);
    } finally {
      setUpdatingState(false);
    }
  };

  const backButton = (
    <button onClick={handleClose} className="btn-ghost back-link" style={{ marginLeft: -10 }}>
      <ArrowLeft size={16} aria-hidden="true" />
      {t.snippet.backToSnippets}
    </button>
  );

  if (loading) {
    return (
      <section className="page">
        {backButton}
        <p className="muted">{t.common.loading}</p>
      </section>
    );
  }

  if (error || !snippet) {
    return (
      <section className="page">
        {backButton}
        <div className="alert alert-error">{error || t.snippet.notFound}</div>
      </section>
    );
  }

  return (
    <section className="page" style={{ maxWidth: 780 }}>
      {backButton}

      {error && <div className="alert alert-error">{error}</div>}

      <div className="row row-between" style={{ marginBottom: 14 }}>
        <span className="text-sm muted">{t.state.changeState}</span>
        <StateSelector
          currentState={snippet.state || "new"}
          onChange={handleStateChange}
          disabled={updatingState}
        />
      </div>
      <SnippetCard snippet={snippet} onDelete={handleDelete} saving={deleting} />
    </section>
  );
}