import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useConfig } from '../context/ConfigContext';
import { api } from '../services/api';
import type { Explore, ExploreSchema } from '../types';
import { Icon } from '../components/Icon';

export default function SchemaPage() {
  const { isConfigured } = useConfig();
  const [explores, setExplores] = useState<Explore[]>([]);
  const [picked, setPicked] = useState<Explore | null>(null);
  const [schema, setSchema] = useState<ExploreSchema | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');

  useEffect(() => {
    if (!isConfigured) return;
    api.listExplores().then(({ items }) => setExplores(items)).catch((e) => setErr(e.message));
  }, [isConfigured]);

  useEffect(() => {
    if (!picked) return;
    setLoading(true); setErr(null); setSchema(null);
    api.exploreSchema(picked.model, picked.explore)
      .then(setSchema)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, [picked]);

  const matches = (s: string) => !q || s.toLowerCase().includes(q.toLowerCase());

  if (!isConfigured) {
    return (
      <div className="empty">
        <h2>Not configured</h2>
        <Link className="btn btn-primary" to="/configure">Open Configure</Link>
      </div>
    );
  }

  return (
    <div className="schema-page">
      <div className="page-head">
        <div>
          <h1>Schema browser</h1>
          <p className="muted">Inspect the LookML fields the agent grounds on. Pick an Explore to see its dimensions, measures, and joins.</p>
        </div>
        <input className="search" placeholder="Search fields..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {err && <div className="card error">{err}</div>}

      <div className="schema-grid">
        <aside className="schema-list card">
          <div className="strong" style={{ marginBottom: 8 }}>Explores</div>
          {explores.map((e) => (
            <button
              key={`${e.model}.${e.explore}`}
              className={`schema-list-item ${picked?.model === e.model && picked?.explore === e.explore ? 'active' : ''}`}
              onClick={() => setPicked(e)}
            >
              <Icon name="compass" size={13} />
              <div>
                <div>{e.label || e.explore}</div>
                <div className="muted small">{e.model}</div>
              </div>
            </button>
          ))}
        </aside>

        <section className="schema-detail card">
          {!picked && <div className="muted">Select an Explore on the left.</div>}
          {loading && <div className="muted">Loading schema...</div>}
          {schema && (
            <>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <h2 style={{ marginBottom: 2 }}>{schema.label || schema.name}</h2>
                  <div className="muted small">{picked!.model}.{picked!.explore}</div>
                </div>
                <div className="row gap">
                  <span className="chip-sm">{schema.fields.dimensions.length} dimensions</span>
                  <span className="chip-sm">{schema.fields.measures.length} measures</span>
                  <span className="chip-sm">{schema.joins.length} joins</span>
                </div>
              </div>
              {schema.description && <p className="muted mt-2">{schema.description}</p>}

              <h3 className="mt-2">Dimensions</h3>
              <FieldTable items={schema.fields.dimensions.filter((f) => matches(f.name) || matches(f.label || ''))} />

              <h3 className="mt-2">Measures</h3>
              <FieldTable items={schema.fields.measures.filter((f) => matches(f.name) || matches(f.label || ''))} />

              <h3 className="mt-2">Joins</h3>
              <ul>
                {schema.joins.map((j) => <li key={j.name}>{j.name} <span className="muted small">({j.type}, {j.relationship})</span></li>)}
                {schema.joins.length === 0 && <li className="muted">None</li>}
              </ul>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function FieldTable({ items }: { items: Array<{ name: string; label?: string; type?: string; description?: string }> }) {
  if (items.length === 0) return <div className="muted small">None matching.</div>;
  return (
    <div className="datatable-wrap">
      <table className="datatable">
        <thead>
          <tr><th>Name</th><th>Label</th><th>Type</th><th>Description</th></tr>
        </thead>
        <tbody>
          {items.map((f) => (
            <tr key={f.name}>
              <td><code>{f.name}</code></td>
              <td>{f.label || '—'}</td>
              <td className="muted">{f.type || '—'}</td>
              <td className="muted small">{f.description || ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
