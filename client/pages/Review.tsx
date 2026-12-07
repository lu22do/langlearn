import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { ISnippet, SnippetState } from "../../server/models/Snippet.js";
import Example from "../components/Example";
import StateSelector, { StateBadge } from "../components/StateSelector";
import { Eye, ChevronLeft, ChevronRight, RefreshCw, ExternalLink } from "lucide-react";
import { useLocalization } from "../contexts/LocalizationContext";
import { apiFetch, updateSnippetState } from "../lib/api";

type SnippetType = Omit<ISnippet, keyof Document> & { _id?: string };
type ReviewPhase = "empty" | "context" | "examples" | "translation";

function shuffleSnippets<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getNextPhase(phase: ReviewPhase): ReviewPhase {
  switch (phase) {
    case "empty":
      return "context";
    case "context":
      return "examples";
    case "examples":
    default:
      return "translation";
  }
}

function getPreviousPhase(phase: ReviewPhase): ReviewPhase {
  switch (phase) {
    case "translation":
      return "examples";
    case "examples":
      return "context";
    case "context":
      return "empty";
    case "empty":
    default:
      return "empty";
  }
}

export default function Review() {
  const { t } = useLocalization();
  const navigate = useNavigate();
  const [snippets, setSnippets] = useState<SnippetType[]>([]);
  const [reviewQueue, setReviewQueue] = useState<SnippetType[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [phase, setPhase] = useState<ReviewPhase>("empty");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSnippets = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await apiFetch("/api/snippets?state=new,still%20learning");
      if (!response.ok) {
        throw new Error("Failed to load snippets");
      }

      const data: SnippetType[] = await response.json();
      const shuffled = shuffleSnippets(data).slice(0, Math.min(data.length, 10));
      setSnippets(shuffled);
      setReviewQueue(shuffled);
      setActiveIndex(0);
      setPhase("empty");
    } catch (err: any) {
      setError(err?.message ?? t.learn.failedToLoad);
    } finally {
      setLoading(false);
    }
  }, [t.learn.failedToLoad]);

  useEffect(() => {
    loadSnippets();
  }, [loadSnippets]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!reviewQueue.length || loading) {
        return;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        setPhase((current) => getNextPhase(current));
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        setPhase((current) => getPreviousPhase(current));
      }

      if (event.key === "ArrowRight") {
        event.preventDefault();
        goToNextSnippet();
      }

      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goToPreviousSnippet();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [loading, reviewQueue.length]);

  const currentSnippet = reviewQueue[activeIndex];
  const [updatingState, setUpdatingState] = useState(false);

  const handleStateChange = async (newState: SnippetState) => {
    if (!currentSnippet?._id) return;
    setUpdatingState(true);
    setError(null);
    try {
      await updateSnippetState(currentSnippet._id, newState);
      setReviewQueue((queue) =>
        queue.map((s) => (s._id === currentSnippet._id ? { ...s, state: newState } : s))
      );
    } catch (err: any) {
      setError(err?.message);
    } finally {
      setUpdatingState(false);
    }
  };

  const goToNextSnippet = () => {
    if (!reviewQueue.length) {
      return;
    }

    setActiveIndex((current) => (current + 1) % reviewQueue.length);
    setPhase("empty");
  };

  const goToPreviousSnippet = () => {
    if (!reviewQueue.length) {
      return;
    }

    setActiveIndex((current) => (current - 1 + reviewQueue.length) % reviewQueue.length);
    setPhase("empty");
  };

  const renderDetailBody = () => {
    if (!currentSnippet) {
      return <p className="muted">{t.common.loading}</p>;
    }

    switch (phase) {
      case "context":
        return (
          <p style={{ margin: 0, color: "#334155" }}>
            {currentSnippet.sourceContext || t.learn.noContext}
          </p>
        );
      case "examples":
        return currentSnippet.examples && currentSnippet.examples.length > 0 ? (
          <ul className="example-list">
            {currentSnippet.examples.map((example, index) => (
              <Example
                key={`${example.example}-${index}`}
                text={example.example}
                translation={example.translation}
                revealLabel={t.snippetCard.hoverToReveal}
              />
            ))}
          </ul>
        ) : (
          <p className="muted" style={{ margin: 0 }}>{t.learn.noExamples}</p>
        );
      case "translation":
        return (
          <p style={{ margin: 0, fontSize: 17, fontWeight: 500 }}>
            {currentSnippet.translation || t.learn.noTranslation}
          </p>
        );
      case "empty":
      default:
        return null;
    }
  };

  const phaseButtons: Array<{ key: ReviewPhase; label: string }> = [
    { key: "context", label: t.learn.revealContext },
    { key: "examples", label: t.learn.revealExamples },
    { key: "translation", label: t.learn.revealTranslation },
  ];

  return (
    <section className="page" style={{ maxWidth: 760 }}>
      <div className="page-header row row-between" style={{ alignItems: "flex-end" }}>
        <div>
          <h1>{t.learn.title}</h1>
          <p>{t.learn.subtitle}</p>
        </div>
        <button onClick={loadSnippets} disabled={loading}>
          <RefreshCw size={15} aria-hidden="true" />
          {loading ? t.common.loading : t.common.refresh}
        </button>
      </div>

      {loading && <p className="muted">{t.common.loading}</p>}

      {error && <div className="alert alert-error">{error}</div>}

      {!loading && !error && reviewQueue.length > 0 && currentSnippet && (
        <div>
          <div className="row row-between" style={{ marginBottom: 8 }}>
            <span className="text-sm muted">
              {t.learn.progress} {activeIndex + 1} / {reviewQueue.length}
            </span>
            <StateBadge state={currentSnippet.state || "new"} />
          </div>
          <div className="progress" style={{ marginBottom: 16 }}>
            <div style={{ width: `${((activeIndex + 1) / reviewQueue.length) * 100}%` }} />
          </div>

          <div className="card flashcard">
            <span className="snippet-section-label">{t.learn.rawText}</span>
            <div className="flashcard-term">{currentSnippet.rawText}</div>

            {phase !== "empty" && (
              <div className="snippet-section" style={{ marginTop: 16 }}>
                <span className="snippet-section-label">
                  {phase === "context" && t.learn.context}
                  {phase === "examples" && t.learn.examples}
                  {phase === "translation" && t.learn.translation}
                </span>
                {renderDetailBody()}
              </div>
            )}
          </div>

          <div className="row" style={{ marginTop: 14 }}>
            {phaseButtons.map(({ key, label }) => (
              <button
                key={key}
                onClick={() => setPhase(key)}
                className={phase === key ? "btn-primary" : ""}
                aria-pressed={phase === key}
              >
                <Eye size={15} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          <hr className="divider" style={{ margin: "20px 0" }} />

          <div className="row row-between" style={{ gap: 12 }}>
            <div className="row">
              <button onClick={goToPreviousSnippet}>
                <ChevronLeft size={16} aria-hidden="true" />
                {t.learn.previousSnippet}
              </button>
              <button onClick={goToNextSnippet}>
                {t.learn.nextSnippet}
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
            <div className="row">
              <StateSelector
                currentState={currentSnippet.state || "new"}
                onChange={handleStateChange}
                disabled={updatingState}
              />
              {currentSnippet._id && (
                <button
                  type="button"
                  onClick={() => navigate(`/snippets/${currentSnippet._id}`)}
                  title={t.snippet.title}
                >
                  {t.learn.openSnippet}
                  <ExternalLink size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
          <p className="kbd-hint hide-mobile" style={{ marginTop: 16 }}>{t.learn.keyboardHint}</p>
        </div>
      )}

      {!loading && !error && reviewQueue.length === 0 && (
        <div className="empty-state">{t.learn.noSnippets}</div>
      )}
    </section>
  );
}