import { useState } from "react";
import { Globe } from "lucide-react";

interface ExampleProps {
  text: string;
  translation: string;
  revealLabel: string;
}

export default function Example({ text, translation, revealLabel }: ExampleProps) {
  const [isExampleHovered, setIsExampleHovered] = useState(false);
  const [isIconFocused, setIsIconFocused] = useState(false);
  const [isTranslationVisible, setIsTranslationVisible] = useState(false);

  return (
    <li
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "6px 10px",
        margin: "0 -10px",
        borderRadius: 6,
        position: "relative",
        background: isExampleHovered ? "var(--color-surface-muted)" : "transparent",
        transition: "background-color 0.12s ease",
      }}
      onMouseEnter={() => setIsExampleHovered(true)}
      onMouseLeave={() => {
        setIsExampleHovered(false);
        setIsTranslationVisible(false);
      }}
    >
      <div style={{ color: "var(--color-text)" }}>{text}</div>
      <div style={{ flexShrink: 0 }} onMouseLeave={() => setIsTranslationVisible(false)}>
        <button
          type="button"
          aria-label={revealLabel}
          aria-expanded={isTranslationVisible}
          onMouseEnter={() => setIsTranslationVisible(true)}
          // iOS Safari doesn't focus buttons on tap, so also reveal on click
          onClick={() => setIsTranslationVisible(true)}
          onFocus={() => {
            setIsIconFocused(true);
            setIsTranslationVisible(true);
          }}
          onBlur={() => {
            setIsIconFocused(false);
            setIsTranslationVisible(false);
          }}
          style={{
            border: 0,
            background: "transparent",
            boxShadow: "none",
            padding: 3,
            color: "var(--color-text-muted)",
            // Faintly visible on touch devices (no hover), fully visible on hover/focus
            opacity: isExampleHovered || isIconFocused ? 1 : 0.35,
            transition: "opacity 0.15s",
          }}
        >
          <Globe size={13} aria-hidden="true" />
        </button>
        {isTranslationVisible && (
          <div
            role="tooltip"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: "calc(100% + 4px)",
              padding: "8px 12px",
              background: "#0f172a",
              color: "#fff",
              fontSize: 13,
              borderRadius: 8,
              boxShadow: "var(--shadow-lg)",
              zIndex: 10,
              maxWidth: "calc(100vw - 32px)",
              whiteSpace: "normal",
            }}
          >
            {translation}
          </div>
        )}
      </div>
    </li>
  );
}
