import React, { useState, useEffect, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { ISnippet, SnippetState } from "../../server/models/Snippet.js";
import { useLocalization } from "../contexts/LocalizationContext";
import { useSettings } from "../contexts/SettingsContext";
import { apiFetch } from "../lib/api";
import { parseCsv, looksLikeHeaderRow, rowsToSnippets } from "../lib/csv";
import { StateBadge } from "../components/StateSelector";
import { Search, RefreshCw, Trash2, Upload } from "lucide-react";

type Snippet = Omit<ISnippet, keyof Document> & { _id?: string };

const ALL_STATES: SnippetState[] = ["new", "still learning", "known"];

// Case- and accent-insensitive normalization ("école" matches "ecole", "über" matches "uber")
function normalizeForSearch(value?: string): string {
  return (value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export default function SnippetList() {
  const { t } = useLocalization();
  const { settings } = useSettings();
  const navigate = useNavigate();
  const [savedSnippets, setSavedSnippets] = useState<Snippet[]>([]);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [selectedStates, setSelectedStates] = useState<SnippetState[]>(["new", "still learning"]);
  const [query, setQuery] = useState("");

  // CSV import state
  const [showImport, setShowImport] = useState(false);
  const [csvRows, setCsvRows] = useState<string[][]>([]);
  const [skipHeader, setSkipHeader] = useState(false);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const previewSnippets = useMemo(
    () => rowsToSnippets(csvRows, skipHeader),
    [csvRows, skipHeader]
  );

  const normalizedQuery = normalizeForSearch(query.trim());
  const filteredSnippets = useMemo(() => {
    if (!normalizedQuery) return savedSnippets;
    return savedSnippets.filter((s) =>
      [s.rawText, s.lemma, s.translation].some((field) => normalizeForSearch(field).includes(normalizedQuery))
    );
  }, [savedSnippets, normalizedQuery]);

  const stateLabels: Record<SnippetState, string> = {
    new: t.state.new,
    "still learning": t.state.stillLearning,
    known: t.state.knownArchived,
  };

  const toggleState = (state: SnippetState) => {
    setSelectedStates((current) =>
      current.includes(state) ? current.filter((s) => s !== state) : [...current, state]
    );
  };

  // Close the filter dropdown when clicking outside of it
  const filterRef = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const el = filterRef.current;
      if (el && el.open && !el.contains(event.target as Node)) {
        el.open = false;
      }
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  // Fetch saved snippets on mount and when the filter changes
  useEffect(() => {
    fetchSnippets();
  }, [selectedStates]);

  const fetchSnippets = async () => {
    if (selectedStates.length === 0) {
      setSavedSnippets([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/snippets?state=${encodeURIComponent(selectedStates.join(","))}`);
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const data = await res.json();
      setSavedSnippets(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message ?? t.snippetList.failedToLoad);
    } finally {
      setLoading(false);
    }
  };

  const deleteSnippet = async (id?: string) => {
    if (!id) return;

    setSaving(true);
    setError(null);
    try {
      const res = await apiFetch(`/api/snippets/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      setSuccess(t.snippetList.snippetDeleted);
      setTimeout(() => setSuccess(null), 3000);
      await fetchSnippets();
    } catch (err: any) {
      setError(err?.message ?? t.snippetList.failedToDelete);
    } finally {
      setSaving(false);
    }
  };

  const handleCardClick = (id?: string) => {
    if (id) {
      navigate(`/snippets/${id}`);
    }
  };

  const getPreviewText = (snippet: Snippet) => {
    const context = snippet.sourceContext?.trim();
    if (context) return context;

    const firstExample = snippet.examples?.find((example) => example?.example?.trim());
    return firstExample?.example?.trim() || "";
  };

  const resetImport = () => {
    setCsvRows([]);
    setSkipHeader(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleCsvFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      resetImport();
      return;
    }
    setError(null);
    try {
      const text = await file.text();
      const parsed = parseCsv(text);
      setCsvRows(parsed);
      setSkipHeader(parsed.length > 0 && looksLikeHeaderRow(parsed[0]));
    } catch (err: any) {
      setError(err?.message ?? t.snippetList.failedToImport);
      resetImport();
    }
  };

  const handleImportSubmit = async () => {
    if (previewSnippets.length === 0) return;
    setImporting(true);
    setError(null);
    try {
      const res = await apiFetch("/api/snippets/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          snippets: previewSnippets,
          languageCode: settings.learningLanguageCode,
        }),
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message ?? `Server returned ${res.status}`);
      }
      const data = await res.json();
      const summary =
        data.skipped > 0
          ? `${data.imported}, ${data.skipped} ${t.snippetList.duplicatesSkipped}`
          : `${data.imported}`;
      setSuccess(`${t.snippetList.importSuccess} (${summary})`);
      setTimeout(() => setSuccess(null), 4000);
      resetImport();
      setShowImport(false);
      if (data.imported > 0) {
        if (!selectedStates.includes("new")) {
          setSelectedStates((prev) => ["new", ...prev]);
        } else {
          await fetchSnippets();
        }
      }
    } catch (err: any) {
      setError(err?.message ?? t.snippetList.failedToImport);
    } finally {
      setImporting(false);
    }
  };

  return (
    <section className="page page-wide">
      <div className="page-header row row-between" style={{ alignItems: "flex-end" }}>
        <div>
          <h1>{t.snippetList.title}</h1>
          <p>{t.snippetList.subtitle}</p>
        </div>
        <button
          onClick={() => {
            setShowImport((open) => {
              if (open) resetImport();
              return !open;
            });
          }}
        >
          <Upload size={15} aria-hidden="true" />
          {t.snippetList.importCsv}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {success && <div className="alert alert-success">{success}</div>}

      {showImport && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="section-header" style={{ marginBottom: 4 }}>
            <h2>{t.snippetList.importTitle}</h2>
          </div>
          <p className="field-hint" style={{ marginBottom: 14 }}>
            {t.snippetList.importHint}
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleCsvFileChange}
          />

          {csvRows.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div className="row row-between" style={{ marginBottom: 10 }}>
                <span className="text-sm" style={{ fontWeight: 600 }}>
                  {previewSnippets.length} {t.snippetList.readyToImport}
                </span>
                <label className="row" style={{ gap: 6, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={skipHeader}
                    onChange={(e) => setSkipHeader(e.target.checked)}
                  />
                  {t.snippetList.skipHeaderRow}
                </label>
              </div>

              {previewSnippets.length > 0 && (
                <div className="table-wrapper" style={{ boxShadow: "none" }}>
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{t.snippetList.snippet}</th>
                        <th>{t.snippetCard.context}</th>
                        <th>{t.snippetCard.translation}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {previewSnippets.slice(0, 5).map((item, idx) => (
                        <tr key={idx}>
                          <td style={{ fontWeight: 600 }}>{item.rawText}</td>
                          <td className="muted">
                            <div className="cell-truncate">{item.sourceContext || "—"}</div>
                          </td>
                          <td>{item.translation || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          <div className="row" style={{ marginTop: 16 }}>
            <button
              onClick={handleImportSubmit}
              disabled={importing || previewSnippets.length === 0}
              className="btn-primary"
            >
              <Upload size={15} aria-hidden="true" />
              {importing
                ? t.snippetList.importing
                : previewSnippets.length > 0
                ? `${t.snippetList.importAction} (${previewSnippets.length})`
                : t.snippetList.importAction}
            </button>
            <button
              onClick={() => {
                resetImport();
                setShowImport(false);
              }}
              disabled={importing}
              className="btn-ghost"
            >
              {t.common.cancel}
            </button>
          </div>
        </div>
      )}

      {/* Toolbar: search + state filter + refresh */}
      <div className="row" style={{ marginBottom: 20, alignItems: "stretch" }}>
        <div className="search-input" style={{ flex: "1 1 260px" }}>
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setQuery("");
            }}
            placeholder={t.snippetList.searchPlaceholder}
            aria-label={t.snippetList.searchPlaceholder}
          />
        </div>
        <details ref={filterRef} className="dropdown" style={{ flex: "0 1 230px" }}>
          <summary aria-label={t.state.filterByState}>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {selectedStates.length === 0
                ? "—"
                : selectedStates.length === ALL_STATES.length
                ? t.state.all
                : ALL_STATES.filter((s) => selectedStates.includes(s)).map((s) => stateLabels[s]).join(", ")}
            </span>
          </summary>
          <ul>
            {ALL_STATES.map((state) => (
              <li key={state}>
                <label>
                  <input
                    type="checkbox"
                    checked={selectedStates.includes(state)}
                    onChange={() => toggleState(state)}
                  />
                  {stateLabels[state]}
                </label>
              </li>
            ))}
          </ul>
        </details>
        <button
          onClick={fetchSnippets}
          disabled={loading}
          className="btn-icon"
          style={{ padding: "0 10px" }}
          title={t.common.refresh}
          aria-label={t.common.refresh}
        >
          <RefreshCw size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Saved Snippets List */}
      <div>
        <div className="section-header">
          <h2>
            {t.snippetList.savedSnippets}{" "}
            <span className="muted" style={{ fontWeight: 500 }}>
              {normalizedQuery ? `${filteredSnippets.length} / ${savedSnippets.length}` : savedSnippets.length}
            </span>
          </h2>
        </div>

        {loading ? (
          <p className="muted">{t.common.loading}</p>
        ) : savedSnippets.length === 0 ? (
          <div className="empty-state">{t.snippetList.noSnippets}</div>
        ) : filteredSnippets.length === 0 ? (
          <div className="empty-state">{t.snippetList.noSearchResults}</div>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>{t.snippetList.snippet}</th>
                  <th>{t.state.state}</th>
                  <th className="hide-mobile">{t.snippetCard.contextOrExample}</th>
                  <th style={{ width: 48 }}></th>
                </tr>
              </thead>
              <tbody>
                {filteredSnippets.map((snippet) => {
                  const previewText = getPreviewText(snippet);
                  return (
                    <tr
                      key={snippet._id}
                      className="clickable"
                      onClick={() => handleCardClick(snippet._id)}
                    >
                      <td style={{ fontWeight: 600 }}>{snippet.rawText}</td>
                      <td>
                        <StateBadge state={snippet.state || "new"} />
                      </td>
                      <td className="hide-mobile muted">
                        <div className="cell-truncate">{previewText}</div>
                      </td>
                      <td onClick={(event) => event.stopPropagation()} style={{ textAlign: "right" }}>
                        <button
                          onClick={() => deleteSnippet(snippet._id)}
                          disabled={saving}
                          className="btn-ghost btn-icon"
                          title={t.common.delete}
                          aria-label={t.common.delete}
                        >
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}