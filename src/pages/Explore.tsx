import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useConfig } from '../context/ConfigContext';
import { api } from '../services/api';
import type { Explore } from '../types';
import { Icon } from '../components/Icon';

export default function ExplorePage() {
  const { config, save, isConfigured } = useConfig();
  const [items, setItems] = useState<Explore[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    setLoading(true);
    setErr(null);
    try {
      const { items } = await api.listExplores();
      setItems(items);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (isConfigured) reload(); }, [isConfigured]);

  const picked = (m: string, e: string) =>
    !!config?.conversational.explores.find((x) => x.model === m && x.explore === e);

  const toggle = async (e: Explore) => {
    if (!config) return;
    const list = picked(e.model, e.explore)
      ? config.conversational.explores.filter((x) => !(x.model === e.model && x.explore === e.explore))
      : [...config.conversational.explores, { model: e.model, explore: e.explore, label: e.label }];
    if (list.length > 5) { alert('Max 5 Explores per agent.'); return; }
    await save({ ...config, conversational: { ...config.conversational, explores: list } });
  };

  if (!isConfigured) {
    return (
      <div className="empty">
        <h2>Not configured</h2>
        <Link className="btn btn-primary" to="/configure">Open Configure →</Link>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Looker Explores</h1>
          <p className="muted">
            The agent grounds answers in your LookML semantic layer. Pick up to 5 Explores to scope each chat.
          </p>
        </div>
        <button className="btn" onClick={reload} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</button>
      </div>

      {err && <div className="error card">{err}</div>}

      <div className="grid">
        {items.map((e) => (
          <button
            key={`${e.model}.${e.explore}`}
            className={`card explore-card ${picked(e.model, e.explore) ? 'picked' : ''}`}
            onClick={() => toggle(e)}
          >
            <div className="explore-name">{e.label || e.explore}</div>
            <div className="muted small">{e.model} · {e.explore}</div>
            {e.description && <div className="explore-desc">{e.description}</div>}
            <div className="explore-cta">
              {picked(e.model, e.explore) ? (<><Icon name="check" size={12} /> Selected</>) : 'Add to agent'}
            </div>
          </button>
        ))}
        {!loading && items.length === 0 && <div className="muted">No Explores returned.</div>}
      </div>
    </div>
  );
}
