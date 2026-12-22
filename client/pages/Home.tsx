import React, { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import type { SnippetAnalysis, ISnippet } from "../../server/models/Snippet.js";
import { useSettings } from "../contexts/SettingsContext";
import { useLocalization } from "../contexts/LocalizationContext";
import { apiFetch } from "../lib/api";
import SnippetCard from "../components/SnippetCard";
import { Sparkles, Save, CircleHelp } from "lucide-react";

type Snippet = Pick<ISnippet, 'rawText' | 'languageCode' | 'sourceContext'> & { _id?: string };

interface PendingSnippetWithAnalysis extends Snippet, SnippetAnalysis { }

export default function Home() {
  const { t } = useLocalization();
  const navigate = useNavigate();
  const [prompt, setPrompt] = useState("");
  const [selection, setSelection] = useState<{ start: number; end: number } | null>(null);
  const [editedText, setEditedText] = useState("");
  const [pendingSnippet, setPendingSnippet] = useState<PendingSnippetWithAnalysis | null>(null);
  const [saving, setSaving] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const { settings } = useSettings();

  const MAX_CHARS = 20000;
  const charCount = prompt.length;

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    if (text.length <= MAX_CHARS) {
      setPrompt(text);
      setSelection(null);
      setError(null);
    }
  };

  const handleTextSelect = useCallback(() => {
    const textarea = textAreaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    if (typeof start === "number" && typeof end === "number" && start !== end) {
      setSelection({ start, end });
      setError(null);
    }
  }, []);

  useEffect(() => {
    const handleSelectionChange = () => {
      const textarea = textAreaRef.current;
      if (!textarea) return;

      if (document.activeElement === textarea) {
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;

        if (typeof start === "number" && typeof end === "number" && start !== end) {
          setSelection({ start, end });
          setError(null);
        }
      }
    };

    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
    };
  }, []);

  const createSnippet = async () => {
    if (!selection || !prompt) {
      setError(t.home.selectTextFirst);
      return;
    }

    const rawText = editedText.trim();

    if (!rawText) {
      setError(t.home.selectedTextEmpty);
      return;
    }

    setAnalyzing(true);
    setError(null);

    try {
      const res = await apiFetch("/api/snippets/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: rawText,
          context: prompt,
          learning_language: settings.learningLanguageCode,
          base_language: settings.baseLanguageCode,
          ui_language: settings.UILanguageCode,
        }),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.error ?? `Server returned ${res.status}`);
      }

      const data = await res.json();

      const newSnippet: PendingSnippetWithAnalysis = {
        rawText,
        languageCode: settings.learningLanguageCode,
        sourceContext: prompt,
        ...data.analysis
      };

      console.log("Analyzed snippet:", newSnippet);
      setPendingSnippet(newSnippet);
      setSelection(null);
      setSuccess(`${t.home.snippetAnalyzed}: "${rawText}"`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err: any) {
      setError(err?.message ?? t.home.failedToAnalyze);
    } finally {
      setAnalyzing(false);
    }
  };

  const saveSnippet = async (snippet: PendingSnippetWithAnalysis) => {
    setSaving(true);
    setError(null);

    try {
      const res = await apiFetch("/api/snippets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(snippet),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message ?? `Server returned ${res.status}`);
      }

      const saved = await res.json();
      setSuccess(`${t.home.snippetSaved}: "${saved.rawText}"`);
      setTimeout(() => setSuccess(null), 3000);

      setPendingSnippet(null);
    } catch (err: any) {
      setError(err?.message ?? t.home.failedToSave);
    } finally {
      setSaving(false);
    }
  };

  const selectedText = selection ? prompt.substring(selection.start, selection.end) : "";

  // Pre-fill the editable snippet text whenever the selection changes
  useEffect(() => {
    setEditedText(selectedText.trim());
  }, [selectedText]);

  return (
    <section className="page">
      <div className="page-header row row-between" style={{ alignItems: "flex-end" }}>
        <div>
          <h1>{t.home.title}</h1>
          <p>{t.home.subtitle}</p>
        </div>
        <button type="button" onClick={() => navigate("/help")}>
          <CircleHelp size={15} aria-hidden="true" />
          {t.help.button}
        </button>
      </div>

      <div className="prompt-box" style={{ marginBottom: 20 }}>
        <textarea
          ref={textAreaRef}
          value={prompt}
          onChange={handleTextChange}
          onSelect={handleTextSelect}
          onMouseUp={handleTextSelect}
          onKeyUp={handleTextSelect}
          onTouchEnd={() => {
            handleTextSelect();
            setTimeout(handleTextSelect, 150);
          }}
          placeholder={t.home.placeholder}
        />
        <div className="text-xs" style={{ marginTop: 6, textAlign: "right", color: charCount > MAX_CHARS * 0.9 ? "var(--color-danger)" : "var(--color-text-subtle)" }}>
          {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()} {t.home.characters}
        </div>
      </div>

      {selection && selectedText && (
        <div className="selection-bar">
          <label htmlFor="snippet-text">{t.home.selected}</label>
          <input
            id="snippet-text"
            type="text"
            value={editedText}
            maxLength={500}
            onChange={(e) => setEditedText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !analyzing && editedText.trim()) {
                e.preventDefault();
                createSnippet();
              }
            }}
          />
          <button
            onClick={createSnippet}
            disabled={analyzing || !editedText.trim()}
            className="btn-primary"
          >
            <Sparkles size={15} aria-hidden="true" />
            {analyzing ? t.home.analyzing : t.home.createSnippet}
          </button>
        </div>
      )}

      {error && <div className="alert alert-error">{error}</div>}

      {success && <div className="alert alert-success">{success}</div>}

      {pendingSnippet && (
        <div>
          <div className="section-header">
            <h2>{t.home.pendingSnippet}</h2>
          </div>

          <SnippetCard snippet={pendingSnippet} saving={saving} />

          <div className="row" style={{ marginTop: 14 }}>
            <button
              onClick={() => saveSnippet(pendingSnippet)}
              disabled={saving}
              className="btn-primary"
            >
              <Save size={15} aria-hidden="true" />
              {saving ? t.common.saving : t.home.saveSnippet}
            </button>
            <button onClick={() => setPendingSnippet(null)} className="btn-ghost">
              {t.common.cancel}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}