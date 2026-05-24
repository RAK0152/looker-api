import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useConfig } from '../context/ConfigContext';
import { api } from '../services/api';
import type { Dashboard } from '../types';
import { Icon } from '../components/Icon';

export default function DashboardsPage() {
  const { isConfigured } = useConfig();
  const [items, setItems] = useState<Dashboard[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [view, setView] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    if (!isConfigured) return;
    let cancelled = false;
    setLoading(true);
    api.listDashboards()
      .then(({ items }) => { if (!cancelled) setItems(items); })
      .catch((e) => { if (!cancelled) setErr(e.message); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [isConfigured]);

  if (!isConfigured) {
    return (
      <div className="empty">
        <h2>Not configured yet</h2>
        <p className="muted">Add your GCP project and Looker credentials to load dashboards.</p>
        <Link className="btn btn-primary btn-with-icon" to="/configure">
          <Icon name="settings" size={14} /><span>Open Configure</span>
        </Link>
      </div>
    );
  }

  const filtered = items.filter((d) =>
    !q || (d.title + ' ' + d.description + ' ' + d.folder).toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="dashboards">
      <div className="page-head">
        <div>
          <h1>Dashboards</h1>
          <p className="muted">Loaded via the Looker SDK. Open one to embed it and chat about the data on screen.</p>
        </div>
        <div className="row gap">
          <button className={`iconbtn ${view === 'grid' ? 'on' : ''}`} title="Grid" onClick={() => setView('grid')}>
            <Icon name="grid" size={14} />
          </button>
          <button className={`iconbtn ${view === 'list' ? 'on' : ''}`} title="List" onClick={() => setView('list')}>
            <Icon name="list" size={14} />
          </button>
          <input className="search" placeholder="Search dashboards..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      {loading && <div className="muted">Loading dashboards...</div>}
      {err && <div className="error card">{err}</div>}

      {view === 'grid' ? (
        <div className="grid">
          {filtered.map((d) => (
            <Link to={`/dashboards/${d.id}`} className="card dash-card" key={d.id}>
              <div className="dash-thumb"><Icon name="dashboard" size={32} /></div>
              <div className="dash-body">
                <div className="dash-title">{d.title}</div>
                {d.folder && <div className="muted small">{d.folder}</div>}
                {d.description && <div className="dash-desc">{d.description}</div>}
              </div>
              <div className="dash-cta">Open with chat</div>
            </Link>
          ))}
        </div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <table className="datatable">
            <thead>
              <tr><th>Title</th><th>Folder</th><th>Description</th><th></th></tr>
            </thead>
            <tbody>
              {filtered.map((d) => (
                <tr key={d.id}>
                  <td><Link to={`/dashboards/${d.id}`}>{d.title}</Link></td>
                  <td className="muted">{d.folder || '—'}</td>
                  <td className="muted small">{d.description}</td>
                  <td><Link to={`/dashboards/${d.id}`} className="muted small">Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && filtered.length === 0 && <div className="muted">No dashboards match.</div>}
    </div>
  );
}
