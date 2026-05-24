import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useConfig } from '../context/ConfigContext';
import ChatPanel from '../components/ChatPanel';
import { TEMPLATES } from '../data/templates';
import { useConversations } from '../context/ConversationsContext';
import { Icon } from '../components/Icon';

export default function ChatPage() {
  const { isConfigured, config } = useConfig();
  const { conversations, currentId, selectConversation, newConversation } = useConversations();
  const [params] = useSearchParams();

  const initialPrompt = useMemo(() => {
    const t = params.get('template');
    if (!t) return undefined;
    return TEMPLATES.find((x) => x.id === t)?.prompt;
  }, [params]);

  return (
    <div className="chat-page">
      <div className="page-head">
        <div>
          <h1>Chat with your data</h1>
          <p className="muted">
            Multi-turn conversation grounded in your selected Looker Explores. Every answer surfaces the
            underlying SQL, fields used, and (optionally) a chart.
          </p>
        </div>
        <Link className="btn btn-ghost btn-with-icon" to="/configure">
          <Icon name="settings" size={14} /><span>Settings</span>
        </Link>
      </div>

      {!isConfigured && (
        <div className="card empty-inline">
          <b>Almost ready.</b>{' '}
          <Link to="/configure">Open Configure</Link> to add your GCP project and Looker credentials.
        </div>
      )}

      {isConfigured && (config?.conversational.explores?.length ?? 0) === 0 && (
        <div className="card empty-inline">
          <b>No Explores selected yet.</b>{' '}
          <Link to="/configure">Pick up to 5 Explores</Link> so the agent has something to ground its answers in.
        </div>
      )}

      <div className="chat-layout">
        <aside className="chat-history card">
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
            <div className="strong">History</div>
            <button className="iconbtn" title="New conversation" onClick={() => newConversation()}>
              <Icon name="plus" size={14} />
            </button>
          </div>
          <div className="chat-history-list">
            {conversations.length === 0 && <div className="muted small">No conversations yet.</div>}
            {conversations.map((c) => (
              <button
                key={c.id}
                className={`chat-history-item ${currentId === c.id ? 'active' : ''}`}
                onClick={() => selectConversation(c.id)}
              >
                <div className="chat-history-title">{c.title}</div>
                <div className="muted small">{new Date(c.updatedAt).toLocaleString()}</div>
              </button>
            ))}
          </div>
        </aside>

        <div className="card chat-card">
          <ChatPanel initialPrompt={initialPrompt} />
        </div>
      </div>
    </div>
  );
}
