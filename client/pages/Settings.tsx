import React, { useState, useEffect } from "react";
import { LANGUAGES } from "../../shared/constants/languages";
import { useLocalization } from "../contexts/LocalizationContext";
import { apiFetch } from "../lib/api";
import { Save, RotateCcw } from "lucide-react";

interface SettingsData {
  _id?: string;
  baseLanguageCode: string;
  UILanguageCode: string;
  learningLanguageCode: string;
}

export default function Settings() {
  const { t } = useLocalization();
  const [settings, setSettings] = useState<SettingsData>({
    baseLanguageCode: "en",
    UILanguageCode: "en",
    learningLanguageCode: "de",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch("/api/settings");
      if (!res.ok) throw new Error(`Server returned ${res.status}`);
      const data = await res.json();
      setSettings(data);
    } catch (err: any) {
      setError(err?.message ?? t.settings.failedToLoad);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await apiFetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });

      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.message ?? `Server returned ${res.status}`);
      }

      const updated = await res.json();
      setSettings(updated);
      setSuccess(t.settings.settingsSaved);
      setTimeout(() => setSuccess(null), 3000);
      
      // Reload page to apply new UI language
      window.location.reload();
    } catch (err: any) {
      setError(err?.message ?? t.settings.failedToSave);
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field: keyof SettingsData, value: string) => {
    setSettings({ ...settings, [field]: value });
  };

  if (loading) {
    return (
      <section className="page page-narrow">
        <div className="page-header">
          <h1>{t.settings.title}</h1>
        </div>
        <p className="muted">{t.common.loading}</p>
      </section>
    );
  }

  const fields: Array<{ key: keyof SettingsData; label: string; hint: string }> = [
    { key: "learningLanguageCode", label: t.settings.learningLanguage, hint: t.settings.learningLanguageDesc },
    { key: "baseLanguageCode", label: t.settings.baseLanguage, hint: t.settings.baseLanguageDesc },
    { key: "UILanguageCode", label: t.settings.uiLanguage, hint: t.settings.uiLanguageDesc },
  ];

  return (
    <section className="page page-narrow">
      <div className="page-header">
        <h1>{t.settings.title}</h1>
        <p>{t.settings.subtitle}</p>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {success && <div className="alert alert-success">{success}</div>}

      <div className="card">
        {fields.map(({ key, label, hint }) => (
          <div className="field" key={key}>
            <label className="field-label" htmlFor={`setting-${key}`}>{label}</label>
            <p className="field-hint">{hint}</p>
            <select
              id={`setting-${key}`}
              value={settings[key] as string}
              onChange={(e) => handleChange(key, e.target.value)}
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>
        ))}

        <hr className="divider" style={{ margin: "4px 0 18px" }} />

        <div className="row">
          <button onClick={handleSave} disabled={saving} className="btn-primary">
            <Save size={15} aria-hidden="true" />
            {saving ? t.common.saving : t.settings.saveSettings}
          </button>
          <button onClick={fetchSettings} disabled={saving} className="btn-ghost">
            <RotateCcw size={15} aria-hidden="true" />
            {t.settings.reset}
          </button>
        </div>
      </div>
    </section>
  );
}