import React from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { useLocalization } from "../contexts/LocalizationContext";

export default function Help() {
  const { t } = useLocalization();
  const navigate = useNavigate();

  const listStyle: React.CSSProperties = {
    paddingLeft: 20,
    display: "flex",
    flexDirection: "column",
    gap: 8,
  };

  return (
    <section className="page" style={{ maxWidth: 760 }}>
      <button
        type="button"
        onClick={() => navigate("/")}
        className="btn-ghost back-link"
        style={{ marginLeft: -10 }}
      >
        <ArrowLeft size={16} aria-hidden="true" />
        {t.help.backToHome}
      </button>

      <div className="page-header">
        <h1>{t.help.title}</h1>
        <p>{t.help.subtitle}</p>
      </div>

      <div className="stack">
        <div className="card">
          <h2>{t.help.whatIsSnippetTitle}</h2>
          <ul style={listStyle}>
            {t.help.whatIsSnippetPoints.map((point, index) => (
              <li key={index}>{point}</li>
            ))}
          </ul>
        </div>

        <div className="card">
          <h2>{t.help.howToCreateTitle}</h2>
          <ol style={listStyle}>
            {t.help.howToCreatePoints.map((point, index) => (
              <li key={index}>{point}</li>
            ))}
          </ol>
        </div>

        <div className="card">
          <h2>{t.help.practiceTitle}</h2>
          <ul style={listStyle}>
            {t.help.practicePoints.map((point, index) => (
              <li key={index}>{point}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
