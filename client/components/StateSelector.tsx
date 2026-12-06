import React from "react";
import type { SnippetState } from "../../server/models/Snippet.js";
import { useLocalization } from "../contexts/LocalizationContext";

const STATE_CLASS: Record<SnippetState, string> = {
  new: "new",
  "still learning": "learning",
  known: "known",
};

function useStateLabels(): Record<SnippetState, string> {
  const { t } = useLocalization();
  return {
    new: t.state.new,
    "still learning": t.state.stillLearning,
    known: t.state.known,
  };
}

interface StateBadgeProps {
  state?: SnippetState;
  compact?: boolean;
}

export function StateBadge({ state = "new" }: StateBadgeProps) {
  const labels = useStateLabels();
  return <span className={`badge badge-${STATE_CLASS[state] ?? "new"}`}>{labels[state] ?? state}</span>;
}

interface StateSelectorProps {
  currentState?: SnippetState;
  onChange?: (newState: SnippetState) => void;
  disabled?: boolean;
  compact?: boolean;
}

const STATES: SnippetState[] = ["new", "still learning", "known"];

export default function StateSelector({
  currentState = "new",
  onChange,
  disabled = false,
  compact = false,
}: StateSelectorProps) {
  const labels = useStateLabels();

  return (
    <div className={`segmented${compact ? " segmented-sm" : ""}`} role="radiogroup">
      {STATES.map((state) => {
        const isActive = currentState === state;
        return (
          <button
            key={state}
            type="button"
            role="radio"
            aria-checked={isActive}
            disabled={disabled}
            className={`state-${STATE_CLASS[state]}${isActive ? " is-active" : ""}`}
            onClick={() => {
              if (!isActive && onChange) onChange(state);
            }}
          >
            {labels[state]}
          </button>
        );
      })}
    </div>
  );
}
