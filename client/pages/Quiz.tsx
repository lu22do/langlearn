import React, { useEffect, useState } from "react";
import type { SnippetState } from "../../server/models/Snippet.js";
import { useLocalization } from "../contexts/LocalizationContext";
import { apiFetch, updateSnippetState } from "../lib/api";
import StateSelector from "../components/StateSelector";
import { Sparkles, Check, X, ArrowRight } from "lucide-react";

type QuizQuestion = {
  rawText: string;
  question: string;
  choices: string[];
  answerIndex: number;
  explanation?: string;
  snippetId?: string;
  snippetState?: SnippetState;
};

export default function Quiz() {
  const { t } = useLocalization();
  const [loading, setLoading] = useState(false);
  const [quiz, setQuiz] = useState<QuizQuestion[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [score, setScore] = useState(0);

  const fetchQuiz = async () => {
    setLoading(true);
    setError(null);
    setQuiz([]);
    setIndex(0);
    setSelected(null);
    setScore(0);

    try {
      const res = await apiFetch('/api/quiz?size=5');
      if (!res.ok) throw new Error((await res.json()).message || 'Failed to fetch quiz');
      const data = await res.json();
      setQuiz(data.quiz || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load quiz');
    } finally {
      setLoading(false);
    }
  };

  const onSelect = (choiceIdx: number) => {
    if (selected !== null) return; // already answered
    setSelected(choiceIdx);
    const q = quiz[index];
    if (q && choiceIdx === q.answerIndex) setScore((s) => s + 1);
  };

  const next = () => {
    setSelected(null);
    setIndex((i) => i + 1);
  };

  const [updatingState, setUpdatingState] = useState(false);
  const handleStateChange = async (newState: SnippetState) => {
    const q = quiz[index];
    if (!q?.snippetId) return;
    setUpdatingState(true);
    try {
      await updateSnippetState(q.snippetId, newState);
      setQuiz((qs) => qs.map((item) => (item.snippetId === q.snippetId ? { ...item, snippetState: newState } : item)));
    } catch (err: any) {
      console.error("Failed to update snippet state:", err);
    } finally {
      setUpdatingState(false);
    }
  };

  const header = (
    <div className="page-header row row-between" style={{ alignItems: "flex-end" }}>
      <div>
        <h1>{t.quiz.title}</h1>
        <p>{t.quiz.subtitle}</p>
      </div>
      <button onClick={fetchQuiz} disabled={loading} className={quiz.length === 0 ? "btn-primary" : ""}>
        <Sparkles size={15} aria-hidden="true" />
        Generate quiz
      </button>
    </div>
  );

  if (loading) return <section className="page" style={{ maxWidth: 720 }}>{header}<p className="muted">{t.common.loading}</p></section>;
  if (error) return <section className="page" style={{ maxWidth: 720 }}>{header}<div className="alert alert-error">{error}</div></section>;
  if (!quiz || quiz.length === 0) {
    return <section className="page" style={{ maxWidth: 720 }}>{header}</section>;
  }

  if (index >= quiz.length) {
    return (
      <section className="page" style={{ maxWidth: 720 }}>
        {header}
        <div className="card" style={{ textAlign: "center", padding: 36 }}>
          <div className="muted text-sm">Your score</div>
          <div style={{ fontSize: 40, fontWeight: 700, letterSpacing: "-0.02em" }}>
            {score} / {quiz.length}
          </div>
        </div>
      </section>
    );
  }

  const cur = quiz[index];

  return (
    <section className="page" style={{ maxWidth: 720 }}>
      {header}

      <div className="row row-between" style={{ marginBottom: 8 }}>
        <span className="text-sm muted">
          {index + 1} / {quiz.length}
        </span>
        <span className="text-sm muted">
          {score} <Check size={13} aria-hidden="true" style={{ verticalAlign: "-2px" }} />
        </span>
      </div>
      <div className="progress" style={{ marginBottom: 16 }}>
        <div style={{ width: `${(index / quiz.length) * 100}%` }} />
      </div>

      <div className="card">
        <span className="chip" style={{ marginBottom: 10 }}>{cur.rawText}</span>
        <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 16 }}>{cur.question}</div>

        <div className="quiz-choices">
          {cur.choices.map((c, idx) => {
            const answered = selected !== null;
            const isSelected = selected === idx;
            const isCorrect = idx === cur.answerIndex;
            const stateClass = !answered
              ? ""
              : isCorrect
              ? " is-correct"
              : isSelected
              ? " is-wrong"
              : " is-dimmed";
            return (
              <button
                key={idx}
                onClick={() => onSelect(idx)}
                disabled={answered}
                className={`quiz-choice${stateClass}`}
              >
                {answered && isCorrect && <Check size={16} aria-hidden="true" />}
                {answered && isSelected && !isCorrect && <X size={16} aria-hidden="true" />}
                {c}
              </button>
            );
          })}
        </div>

        {selected !== null && (
          <div style={{ marginTop: 16 }}>
            <div className={`alert ${selected === cur.answerIndex ? "alert-success" : "alert-error"}`} style={{ marginBottom: 10 }}>
              <strong>
                {selected === cur.answerIndex ? 'Correct' : `Incorrect — Correct answer: ${cur.choices[cur.answerIndex]}`}
              </strong>
              {cur.explanation && <div style={{ marginTop: 4, color: "#334155" }}>{cur.explanation}</div>}
            </div>
            <div className="row row-between" style={{ gap: 12 }}>
              {cur.snippetId ? (
                <StateSelector
                  currentState={cur.snippetState || "new"}
                  onChange={handleStateChange}
                  disabled={updatingState}
                  compact
                />
              ) : <span />}
              <button onClick={next} className="btn-primary">
                Next
                <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}