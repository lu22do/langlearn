import React, { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Square, Trash2, Volume2 } from "lucide-react";
import type { ISnippet, SnippetAnalysis } from "../../server/models/Snippet.js";
import Example from "./Example";
import { useLocalization } from "../contexts/LocalizationContext";
import { isSpeechSynthesisSupported, speakText, stopSpeaking } from "../lib/speech";

type Snippet = Omit<ISnippet, keyof Document> & { _id?: string };

interface SnippetCardProps {
  snippet: Snippet | (Pick<ISnippet, 'rawText' | 'languageCode' | 'sourceContext'> & SnippetAnalysis & { _id?: string });
  onDelete?: (id?: string) => void;
  saving?: boolean;
}

export default function SnippetCard({ snippet, onDelete, saving }: SnippetCardProps) {
  const { t } = useLocalization();
  const [translationVisible, setTranslationVisible] = useState(false);
  const speechSupported = isSpeechSynthesisSupported();
  const [speaking, setSpeaking] = useState(false);
  const speakingRef = useRef(false);
  const utteranceIdRef = useRef(0);

  useEffect(() => {
    return () => {
      if (speakingRef.current) {
        utteranceIdRef.current += 1;
        speakingRef.current = false;
        setSpeaking(false);
        stopSpeaking();
      }
    };
  }, [snippet._id, snippet.rawText]);

  const handleToggleSpeak = () => {
    if (speaking) {
      utteranceIdRef.current += 1;
      speakingRef.current = false;
      setSpeaking(false);
      stopSpeaking();
      return;
    }

    const id = ++utteranceIdRef.current;
    const clearSpeaking = () => {
      if (utteranceIdRef.current === id) {
        speakingRef.current = false;
        setSpeaking(false);
      }
    };

    const started = speakText(snippet.rawText, snippet.languageCode, {
      onEnd: clearSpeaking,
      onError: clearSpeaking,
    });
    if (started) {
      speakingRef.current = true;
      setSpeaking(true);
    }
  };

  return (
    <div className="card">
      <div className="row row-between" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
        <div style={{ minWidth: 0 }}>
          <div className="snippet-title">{snippet.rawText}</div>
          <div className="snippet-meta">
            <span className="chip">
              {t.snippetCard.language}: {snippet.languageCode}
            </span>
            {'lemma' in snippet && snippet.lemma && (
              <span className="chip">
                {t.snippetCard.lemma}: {snippet.lemma}
              </span>
            )}
            {'partOfSpeech' in snippet && snippet.partOfSpeech && (
              <span className="chip">
                {t.snippetCard.pos}: {snippet.partOfSpeech}
              </span>
            )}
          </div>
        </div>

        <div className="snippet-actions">
          {onDelete && (
            <button
              type="button"
              onClick={() => onDelete(snippet._id)}
              disabled={saving}
              className="btn-danger btn-sm"
            >
              <Trash2 size={14} aria-hidden="true" />
              {t.common.delete}
            </button>
          )}
          <button
            type="button"
            onClick={handleToggleSpeak}
            disabled={!speechSupported || !snippet.rawText?.trim()}
            className={speaking ? "btn-primary btn-sm" : "btn-sm"}
            aria-pressed={speaking}
            title={!speechSupported ? t.snippetCard.speechUnsupported : undefined}
          >
            {speaking ? <Square size={14} aria-hidden="true" /> : <Volume2 size={14} aria-hidden="true" />}
            {speaking ? t.snippetCard.stop : t.snippetCard.listen}
          </button>
        </div>
      </div>

      {snippet.sourceContext && (
        <div className="snippet-section">
          <span className="snippet-section-label">{t.snippetCard.context}</span>
          <p>
            {snippet.sourceContext.length > 200
              ? snippet.sourceContext.substring(0, 200) + "…"
              : snippet.sourceContext}
          </p>
        </div>
      )}

      {/* AI-generated examples with hover translations */}
      {snippet.examples && snippet.examples.length > 0 && (
        <div className="snippet-section">
          <span className="snippet-section-label">{t.snippetCard.examples}</span>
          <ul className="example-list">
            {snippet.examples.map((ex, idx) => (
              <Example
                key={idx}
                text={ex.example}
                translation={ex.translation}
                revealLabel={t.snippetCard.hoverToReveal}
              />
            ))}
          </ul>
        </div>
      )}

      {snippet.contextualExplanation && (
        <div className="snippet-section">
          <span className="snippet-section-label">{t.snippetCard.contextualExplanation}</span>
          <p>{snippet.contextualExplanation}</p>
        </div>
      )}

      {snippet.explanations && (
        <div className="snippet-section">
          <span className="snippet-section-label">{t.snippetCard.grammarUsage}</span>
          <div className="markdown-content">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{snippet.explanations}</ReactMarkdown>
          </div>
        </div>
      )}

      {snippet.translation && (
        <div className="snippet-section">
          <span className="snippet-section-label">{t.snippetCard.translation}</span>
          <span
            className={`reveal${translationVisible ? "" : " is-hidden"}`}
            role="button"
            tabIndex={0}
            onMouseEnter={() => setTranslationVisible(true)}
            onMouseLeave={() => setTranslationVisible(false)}
            onClick={() => setTranslationVisible((v) => !v)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                setTranslationVisible((v) => !v);
              }
            }}
          >
            {translationVisible ? snippet.translation : t.snippetCard.hoverToReveal}
          </span>
        </div>
      )}

      {'createdAt' in snippet && snippet.createdAt && (
        <div className="text-xs subtle" style={{ paddingTop: 12, borderTop: "1px solid var(--color-border)" }}>
          {t.common.created}: {new Date(snippet.createdAt).toLocaleString()}
        </div>
      )}
    </div>
  );
}
