import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useConfig } from '../context/ConfigContext';
import { api } from '../services/api';
import type { DataAgent } from '../types';
import { Icon } from '../components/Icon';

export default function DataAgentsPage() {
  const { config, isConfigured } = useConfig();
  const [items, setItems] = useState<DataAgent[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [agentId, setAgentId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [description, setDescription] = useState('');
  const [systemInstructions, setSystemInstructions] = useState('');
  const [creating, setCreating] = useState(false);

  const reload = async () => {
    if (!isConfigured) return;
    setLoading(true); setErr(null);
    try {
      const r = await api.listAgents();
      setItems(r.dataAgents || []);
    } catch (e: any) { setErr(e.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { reload(); /* eslint-disable-next-line */ }, [isConfigured]);

  const create = async () => {
    if (!agentId.trim()) return;
    setCreating(true); setErr(null);
    try {
      await api.createAgent({
        agentId: agentId.trim(),
        displayName: displayName.trim() || agentId.trim(),
        description,
        systemInstructions,
        explores: config?.conversational.explores || [],
      });
      setAgentId(''); setDisplayName(''); setDescription(''); setSystemInstructions('');
      await reload();
    } catch (e: any) { setErr(e.message); }
    finally { setCreating(false); }
  };

  const remove = async (name?: string) => {
    if (!name) return;
    const id = name.split('/').pop() || '';
    if (!confirm(`Delete data agent "${id}"?`)) return;
    try { await api.deleteAgent(id); await reload(); }
    catch (e: any) { setErr(e.message); }
  };

  if (!isConfigured) {
    return (
      <div className="empty">
        <h2>Not configured</h2>
        <Link className="btn btn-primary" to="/configure">Open Configure</Link>
      </div>
    );
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Data Agents</h1>
          <p className="muted">
            Persistent server-side agents. Each agent owns its system instructions, Explores, and is
            shareable across users and apps. Calls go to
            <code>projects/{config?.gcp.projectId}/locations/{config?.gcp.location}/dataAgents</code>.
          </p>
        </div>
        <button className="btn btn-with-icon" onClick={reload} disabled={loading}>
          <Icon name="refresh" size={14} />
          <span>{loading ? 'Loading' : 'Refresh'}</span>
        </button>
      </div>

      {err && <div className="card error">{err}</div>}

      <div className="card panel">
        <div className="section-header">
          <h2>Create agent</h2>
          <p className="muted">Uses the Explores currently selected in Configure ({config?.conversational.explores.length || 0}/5).</p>
        </div>
        <div className="form-grid">
          <div className="form-row">
            <label>Agent ID</label>
            <input value={agentId} onChange={(e) => setAgentId(e.target.value)} placeholder="sales-analyst" />
          </div>
          <div className="form-row">
            <label>Display name</label>
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Sales Analyst" />
          </div>
          <div className="form-row full">
            <label>Description</label>
            <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Answers questions about pipeline, bookings, and quota." />
          </div>
          <div className="form-row full">
            <label>System instructions</label>
            <textarea rows={3} value={systemInstructions} onChange={(e) => setSystemInstructions(e.target.value)} placeholder="You are a sales analyst. Always cite the Explore used and prefer revenue measures over event counts." />
          </div>
        </div>
        <button className="btn btn-primary btn-with-icon" onClick={create} disabled={!agentId || creating}>
          <Icon name="plus" size={14} /><span>{creating ? 'Creating' : 'Create agent'}</span>
        </button>
      </div>

      <div className="grid">
        {items.map((a) => {
          const id = (a.name || '').split('/').pop() || '';
          return (
            <div className="card" key={a.name || id}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <div>
                  <div className="strong">{a.displayName || id}</div>
                  <div className="muted small">{id}</div>
                </div>
                <button className="iconbtn" title="Delete" onClick={() => remove(a.name)}>
                  <Icon name="trash" size={14} />
                </button>
              </div>
              {a.description && <div className="mt-2 muted">{a.description}</div>}
              {a.createTime && <div className="mt-2 muted small">Created: {new Date(a.createTime).toLocaleString()}</div>}
            </div>
          );
        })}
        {!loading && items.length === 0 && (
          <div className="muted">No persistent agents yet. Create one above, or use the in-context chat which is stateless.</div>
        )}
      </div>
    </div>
  );
}
