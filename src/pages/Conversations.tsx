import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useConversations } from '../context/ConversationsContext';
import { Icon } from '../components/Icon';

export default function ConversationsPage() {
  const nav = useNavigate();
  const { conversations, selectConversation, deleteConversation, updateConversation, exportJson } = useConversations();
  const [q, setQ] = useState('');
  const [tab, setTab] = useState<'all' | 'starred'>('all');

  const filtered = conversations
    .filter((c) => tab === 'all' || c.starred)
    .filter((c) => !q || (c.title + ' ' + c.messages.map((m) => m.text).join(' ')).toLowerCase().includes(q.toLowerCase()));

  const open = (id: string) => { selectConversation(id); nav('/chat'); };

  const download = (id: string, title: string) => {
    const blob = new Blob([exportJson(id)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${title || 'conversation'}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Conversations</h1>
          <p className="muted">All your chat threads, stored locally in your browser. Open, star, branch, or export.</p>
        </div>
        <div className="row gap">
          <button className={`chip ${tab === 'all' ? 'chip-active' : ''}`} onClick={() => setTab('all')}>All ({conversations.length})</button>
          <button className={`chip ${tab === 'starred' ? 'chip-active' : ''}`} onClick={() => setTab('starred')}>
            Starred ({conversations.filter((c) => c.starred).length})
          </button>
          <input className="search" placeholder="Search..." value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className="conv-list">
        {filtered.map((c) => (
          <div className="card conv-item" key={c.id}>
            <button className="conv-main" onClick={() => open(c.id)}>
              <div className="conv-title">
                <Icon name="chat" size={14} />
                <span>{c.title}</span>
                {c.starred && <Icon name="star" size={12} />}
              </div>
              <div className="muted small">
                {c.messages.length} messages &middot; updated {new Date(c.updatedAt).toLocaleString()}
              </div>
              {c.explores.length > 0 && (
                <div className="conv-explores">
                  {c.explores.slice(0, 4).map((e) => <span key={e.model + e.explore} className="chip-sm">{e.explore}</span>)}
                  {c.explores.length > 4 && <span className="chip-sm">+{c.explores.length - 4}</span>}
                </div>
              )}
            </button>
            <div className="conv-actions">
              <button className="iconbtn" title="Star"
                onClick={() => updateConversation(c.id, { starred: !c.starred })}>
                <Icon name="star" size={14} />
              </button>
              <button className="iconbtn" title="Export JSON" onClick={() => download(c.id, c.title)}>
                <Icon name="download" size={14} />
              </button>
              <button className="iconbtn" title="Delete"
                onClick={() => confirm('Delete this conversation?') && deleteConversation(c.id)}>
                <Icon name="trash" size={14} />
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="muted">No conversations yet. Start one from the Chat page.</div>
        )}
      </div>
    </div>
  );
}
