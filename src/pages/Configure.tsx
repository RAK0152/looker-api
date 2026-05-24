import { useEffect, useState } from 'react';
import { useConfig } from '../context/ConfigContext';
import { api } from '../services/api';
import type { AppConfig, Explore, TestStatus } from '../types';
import { Icon } from '../components/Icon';

const SECTION = (t: string, sub?: string) => (
  <div className="section-header">
    <h2>{t}</h2>
    {sub && <p className="muted">{sub}</p>}
  </div>
);

export default function ConfigurePage() {
  const { config, refresh, save } = useConfig();
  const [form, setForm] = useState<AppConfig | null>(config);
  const [savingState, setSavingState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [testing, setTesting] = useState(false);
  const [status, setStatus] = useState<TestStatus | null>(null);
  const [explores, setExplores] = useState<Explore[]>([]);
  const [exploresErr, setExploresErr] = useState<string | null>(null);

  useEffect(() => { if (config) setForm(config); }, [config]);

  const set = (path: string, value: any) => {
    setForm((f) => {
      if (!f) return f;
      const next: any = structuredClone(f);
      const keys = path.split('.');
      let cur = next;
      for (let i = 0; i < keys.length - 1; i += 1) cur = cur[keys[i]];
      cur[keys[keys.length - 1]] = value;
      return next;
    });
  };

  const handleSave = async () => {
    if (!form) return;
    setSavingState('saving');
    try {
      await save(form);
      setSavingState('saved');
      setTimeout(() => setSavingState('idle'), 1500);
    } catch (e) {
      console.error(e);
      setSavingState('error');
    }
  };

  const handleTest = async () => {
    setTesting(true);
    try {
      // save first so the server uses latest creds
      if (form) await save(form);
      const s = await api.testConfig();
      setStatus(s);
    } catch (e: any) {
      setStatus({
        adc: { ok: false, error: e.message },
        looker: { ok: false, error: e.message },
        gcp: { ok: false, error: e.message },
      });
    } finally { setTesting(false); }
  };

  const handleListExplores = async () => {
    setExploresErr(null);
    try {
      const { items } = await api.listExplores();
      setExplores(items);
    } catch (e: any) {
      setExploresErr(e.message);
    }
  };

  const toggleExplore = (e: Explore) => {
    if (!form) return;
    const exists = form.conversational.explores.find((x) => x.model === e.model && x.explore === e.explore);
    if (exists) {
      set('conversational.explores', form.conversational.explores.filter(
        (x) => !(x.model === e.model && x.explore === e.explore)));
    } else {
      if (form.conversational.explores.length >= 5) {
        alert('A data agent can connect to at most 5 Explores.');
        return;
      }
      set('conversational.explores', [...form.conversational.explores, { model: e.model, explore: e.explore, label: e.label }]);
    }
  };

  if (!form) return <div className="muted">Loading config…</div>;

  return (
    <div className="configure">
      <div className="page-head">
        <div>
          <h1>Configure</h1>
          <p className="muted">
            Wire up Application Default Credentials, your GCP project, and your Looker instance.
            Settings are stored at <code>{form._path}</code>.
          </p>
        </div>
        <div className="row gap">
          <button className="btn btn-ghost" onClick={() => refresh()}>Reload</button>
          <button className="btn" onClick={handleTest} disabled={testing}>
            {testing ? 'Testing…' : 'Test connection'}
          </button>
          <button className="btn btn-primary btn-with-icon" onClick={handleSave} disabled={savingState === 'saving'}>
            {savingState === 'saved' && <Icon name="check" size={14} />}
            <span>{savingState === 'saving' ? 'Saving' : savingState === 'saved' ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>

      {status && (
        <div className="card status">
          <div className={`status-row ${status.adc.ok ? 'ok' : 'err'}`}>
            <span className="status-key">ADC</span>
            <span>
              {status.adc.ok
                ? `OK · ${status.adc.credentialType || 'auth'} · project: ${status.adc.projectId || '—'}`
                : `FAIL · ${status.adc.error}`}
            </span>
          </div>
          <div className={`status-row ${status.gcp.ok ? 'ok' : 'err'}`}>
            <span className="status-key">GCP project</span>
            <span>{status.gcp.ok ? 'set' : status.gcp.error}</span>
          </div>
          <div className={`status-row ${status.looker.ok ? 'ok' : 'err'}`}>
            <span className="status-key">Looker SDK</span>
            <span>
              {status.looker.ok
                ? `OK · ${status.looker.user?.email}`
                : `FAIL · ${status.looker.error}${status.looker.details?.code ? ` (${status.looker.details.code}${status.looker.details.where ? ' @ ' + status.looker.details.where : ''})` : ''}`}
            </span>
          </div>
          {!status.looker.ok && status.looker.details?.hints?.length ? (
            <ul className="status-hints">
              {status.looker.details.hints.map((h, i) => <li key={i}>{h}</li>)}
            </ul>
          ) : null}
        </div>
      )}

      <div className="card panel">
        {SECTION('Application Default Credentials',
          'Run `gcloud auth application-default login`, or paste a service-account JSON path. The proxy uses it to call geminidataanalytics.googleapis.com.')}
        <div className="form-row">
          <label>Service account key path (optional)</label>
          <input
            placeholder="/path/to/sa-key.json (leave empty to use gcloud ADC)"
            value={form.gcp.adcPath}
            onChange={(e) => set('gcp.adcPath', e.target.value)}
          />
        </div>
        <details className="muted small">
          <summary>What is ADC?</summary>
          <p>
            Application Default Credentials is the standard way Google client libraries find
            credentials. On a developer machine, <code>gcloud auth application-default login</code>
            writes a token to <code>~/.config/gcloud/application_default_credentials.json</code>.
            In production, this app falls back to a service-account JSON via the path above or the
            <code> GOOGLE_APPLICATION_CREDENTIALS</code> env var.
          </p>
        </details>
      </div>

      <div className="card panel">
        {SECTION('Google Cloud project', 'Where your BigQuery data lives and where Gemini billing accrues.')}
        <div className="form-grid">
          <div className="form-row">
            <label>Project ID</label>
            <input value={form.gcp.projectId} onChange={(e) => set('gcp.projectId', e.target.value)} placeholder="my-gcp-project" />
          </div>
          <div className="form-row">
            <label>Location</label>
            <input value={form.gcp.location} onChange={(e) => set('gcp.location', e.target.value)} placeholder="us-central1" />
          </div>
          <div className="form-row">
            <label>BigQuery dataset</label>
            <input value={form.bigquery.dataset} onChange={(e) => set('bigquery.dataset', e.target.value)} placeholder="analytics" />
          </div>
          <div className="form-row">
            <label>Default table (optional)</label>
            <input value={form.bigquery.table} onChange={(e) => set('bigquery.table', e.target.value)} placeholder="orders" />
          </div>
        </div>
        <div className="muted small">
          Required APIs: <code>geminidataanalytics.googleapis.com</code>, <code>bigquery.googleapis.com</code>,
          <code> cloudaicompanion.googleapis.com</code>. IAM roles for the principal: BigQuery Data Viewer,
          BigQuery User, Looker Instance User.
        </div>
      </div>

      <div className="card panel">
        {SECTION('Looker instance', 'API3 credentials from Looker → Admin → Users → "Edit Keys".')}
        <div className="form-grid">
          <div className="form-row full">
            <label>Base URL</label>
            <input value={form.looker.baseUrl} onChange={(e) => set('looker.baseUrl', e.target.value)} placeholder="https://yourcompany.cloud.looker.com" />
          </div>
          <div className="form-row">
            <label>Client ID</label>
            <input value={form.looker.clientId} onChange={(e) => set('looker.clientId', e.target.value)} placeholder="xxxxxxxxxxxxxxxxxxxx" />
          </div>
          <div className="form-row">
            <label>Client secret</label>
            <input type="password" value={form.looker.clientSecret} onChange={(e) => set('looker.clientSecret', e.target.value)} placeholder="•••••••••••••••" />
          </div>
          <div className="form-row">
            <label>API version</label>
            <input value={form.looker.apiVersion} onChange={(e) => set('looker.apiVersion', e.target.value)} placeholder="4.0" />
          </div>
          <div className="form-row">
            <label>Verify SSL</label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={form.looker.verifySsl !== false}
                onChange={(e) => set('looker.verifySsl', e.target.checked)}
              />
              <span className="muted small">Disable only for self-hosted Looker with a self-signed cert.</span>
            </label>
          </div>
          <div className="form-row full">
            <label>Embed secret (optional)</label>
            <input type="password" value={form.looker.embedSecret} onChange={(e) => set('looker.embedSecret', e.target.value)} placeholder="for signed embed URLs" />
          </div>
        </div>
        <details className="muted small">
          <summary>Base URL examples</summary>
          <ul>
            <li>Looker-hosted SaaS: <code>https://yourco.cloud.looker.com</code> (port 443, implicit)</li>
            <li>Self-hosted / Looker original: <code>https://looker.yourco.com:19999</code></li>
            <li>Looker (Google Cloud core): <code>https://yourinstance.looker.app</code></li>
          </ul>
          <p>Test connection → "Looker SDK" surfaces the exact network error (ENOTFOUND, ECONNREFUSED, CERT_HAS_EXPIRED, etc.). "fetch failed" alone means the host could not be reached — usually a wrong URL, a missing port, VPN not connected, or TLS cert rejected.</p>
        </details>
      </div>

      <div className="card panel">
        {SECTION('Looker Explores (data sources)',
          'Pick up to 5 Explores. Conversational Analytics will use these as the grounding set for every chat turn.')}
        <div className="row gap">
          <button className="btn btn-ghost" onClick={handleListExplores}>Load Explores from Looker</button>
          {exploresErr && <span className="error">{exploresErr}</span>}
        </div>
        {explores.length > 0 && (
          <div className="explore-grid">
            {explores.map((e) => {
              const picked = form.conversational.explores.some((x) => x.model === e.model && x.explore === e.explore);
              return (
                <button
                  key={`${e.model}.${e.explore}`}
                  className={`explore-card ${picked ? 'picked' : ''}`}
                  onClick={() => toggleExplore(e)}
                >
                  <div className="explore-name">{e.label || e.explore}</div>
                  <div className="muted small">{e.model} · {e.explore}</div>
                  {e.description && <div className="explore-desc">{e.description}</div>}
                </button>
              );
            })}
          </div>
        )}

        {form.conversational.explores.length > 0 && (
          <div className="picked-list">
            <div className="muted small">Selected ({form.conversational.explores.length}/5):</div>
            {form.conversational.explores.map((e) => (
              <span className="chip" key={`${e.model}.${e.explore}`}>
                {e.model}.{e.explore}
                <button className="chip-x" onClick={() => toggleExplore({ ...e, label: e.label || '', description: '' } as Explore)}>
                  <Icon name="x" size={10} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="card panel">
        {SECTION('Agent instructions', 'System prompt prepended to every turn. Keep it concise.')}
        <textarea
          rows={4}
          value={form.conversational.systemInstructions}
          onChange={(e) => set('conversational.systemInstructions', e.target.value)}
        />
      </div>
    </div>
  );
}

