import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useConfig } from '../context/ConfigContext';
import { api } from '../services/api';
import ChatPanel from '../components/ChatPanel';
import { Icon } from '../components/Icon';

export default function DashboardDetailPage() {
  const { id } = useParams();
  const { config, isConfigured } = useConfig();
  const [embedUrl, setEmbedUrl] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(true);

  useEffect(() => {
    if (!id || !isConfigured) return;
    setErr(null);
    setEmbedUrl(null);

    if (!config?.looker.embedSecret) {
      const host = config?.looker.baseUrl?.replace(/\/$/, '');
      if (host) setEmbedUrl(`${host}/embed/dashboards/${id}?embed_domain=${encodeURIComponent(window.location.origin)}`);
      else setErr('Looker base URL is missing.');
      return;
    }

    api.embedUrl(id, {
      externalUserId: 'demo-user',
      firstName: 'Demo',
      lastName: 'User',
      permissions: ['access_data', 'see_lookml_dashboards', 'see_user_dashboards'],
      models: ['*'],
    })
      .then(({ url }) => setEmbedUrl(url))
      .catch((e) => setErr(e.message));
  }, [id, isConfigured, config?.looker.embedSecret, config?.looker.baseUrl]);

  if (!isConfigured) {
    return (
      <div className="empty">
        <h2>Not configured</h2>
        <Link className="btn btn-primary btn-with-icon" to="/configure">
          <Icon name="settings" size={14} /><span>Open Configure</span>
        </Link>
      </div>
    );
  }

  return (
    <div className={`dashboard-detail ${chatOpen ? 'chat-open' : ''}`}>
      <div className="page-head">
        <div>
          <Link to="/dashboards" className="muted btn-with-icon" style={{ display: 'inline-flex' }}>
            <Icon name="arrowLeft" size={12} /><span>All dashboards</span>
          </Link>
          <h1>Dashboard {id}</h1>
          <p className="muted">Filter changes here can be passed to the chat agent for shared context.</p>
        </div>
        <button className="btn btn-with-icon" onClick={() => setChatOpen((v) => !v)}>
          <Icon name="chat" size={14} /><span>{chatOpen ? 'Hide chat' : 'Open side chat'}</span>
        </button>
      </div>

      <div className="detail-grid">
        <div className="iframe-wrap card">
          {err && <div className="error">{err}</div>}
          {!err && !embedUrl && <div className="muted">Generating signed embed URL...</div>}
          {embedUrl && (
            <iframe
              key={embedUrl}
              src={embedUrl}
              title={`dashboard-${id}`}
              allow="fullscreen"
            />
          )}
        </div>

        {chatOpen && (
          <div className="side-chat card">
            <div className="side-chat-head">
              <div className="strong">Chat about this dashboard</div>
              <div className="muted small">Conversational Analytics API</div>
            </div>
            <ChatPanel compact contextLabel={`dashboard:${id}`} />
          </div>
        )}
      </div>
    </div>
  );
}
