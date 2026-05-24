import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { TEMPLATES, CATEGORIES, type Template } from '../data/templates';
import { useConversations } from '../context/ConversationsContext';

const CAP_LABELS: Record<string, string> = {
  sql: 'SQL',
  python: 'Python',
  chart: 'Chart',
  'multi-source': 'Multi-source',
};

export default function TemplatesPage() {
  const navigate = useNavigate();
  const { newConversation, appendMessage } = useConversations();
  const [filter, setFilter] = useState<string>('All');
  const [q, setQ] = useState('');

  const filtered = TEMPLATES.filter((t) => {
    if (filter !== 'All' && t.category !== filter) return false;
    if (!q) return true;
    return (t.title + ' ' + t.description + ' ' + t.prompt).toLowerCase().includes(q.toLowerCase());
  });

  const useTemplate = (t: Template) => {
    const id = newConversation({ title: t.title });
    // pre-seed nothing; just route to /chat with template prompt query
    navigate(`/chat?template=${encodeURIComponent(t.id)}`);
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Templates</h1>
          <p className="muted">Pre-built prompts that exercise the Conversational Analytics API capabilities.</p>
        </div>
        <input className="search" placeholder="Search templates..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="filter-bar">
        {(['All', ...CATEGORIES] as const).map((c) => (
          <button key={c} className={`chip ${filter === c ? 'chip-active' : ''}`} onClick={() => setFilter(c)}>
            {c}
          </button>
        ))}
      </div>

      <div className="grid">
        {filtered.map((t) => (
          <div className="card feature template-card" key={t.id}>
            <div className="feature-head">
              <div className="feature-icon"><Icon name={t.icon} size={18} /></div>
              <span className="tag">{t.category}</span>
            </div>
            <div className="feature-title">{t.title}</div>
            <div className="feature-text">{t.description}</div>
            <div className="cap-list">
              {t.capabilities.map((c) => <span key={c} className="chip-sm">{CAP_LABELS[c]}</span>)}
            </div>
            <details className="inspect">
              <summary>Preview prompt</summary>
              <pre className="codeblock">{t.prompt}</pre>
            </details>
            <button className="btn btn-primary btn-with-icon mt-2" onClick={() => useTemplate(t)}>
              <Icon name="play" size={13} /><span>Use template</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
