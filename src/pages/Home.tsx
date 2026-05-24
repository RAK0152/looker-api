import { Link } from 'react-router-dom';
import { useConfig } from '../context/ConfigContext';
import { Icon, type IconName } from '../components/Icon';

type Feature = { icon: IconName; title: string; text: string; tag?: string };

const features: Feature[] = [
  {
    icon: 'sparkles',
    title: 'Natural language to SQL',
    text: 'Ask questions in plain English. The Conversational Analytics API generates governed SQL grounded in your Looker semantic model.',
    tag: 'Core',
  },
  {
    icon: 'chat',
    title: 'Multi-turn conversation',
    text: 'Drill in, refine filters, and follow up. The agent keeps the thread and explains the SQL it ran.',
    tag: 'Core',
  },
  {
    icon: 'layers',
    title: 'Up to 5 Explores per agent',
    text: 'Combine domains (sales, marketing, support) in a single conversation for cross-cutting answers.',
  },
  {
    icon: 'dashboard',
    title: 'Embedded dashboards',
    text: 'Render any Looker dashboard via signed embed URLs. Share filter context between dashboard and chat.',
  },
  {
    icon: 'cpu',
    title: 'Code Interpreter (Python)',
    text: 'Cohort analysis, forecasting, and statistics with no SQL required.',
    tag: 'Preview',
  },
  {
    icon: 'shield',
    title: 'Governed and trusted',
    text: 'Permissions and row-level security inherit from Looker. Embed users authenticate via signed URLs or SSO.',
  },
  {
    icon: 'database',
    title: 'Multiple data sources',
    text: 'Mix Looker Explores with BigQuery tables and Looker Studio data sources in the same agent.',
  },
  {
    icon: 'barChart',
    title: 'Charts and tables',
    text: 'Responses include Vega chart specs and tabular data alongside the prose answer.',
  },
  {
    icon: 'history',
    title: 'Conversation history',
    text: 'Saved threads with one-click branch, rename, export to JSON, and replay.',
  },
  {
    icon: 'bookmark',
    title: 'Template library',
    text: 'Reusable prompt templates for common questions: cohort retention, revenue drivers, anomaly detection.',
  },
  {
    icon: 'agent',
    title: 'Persistent data agents',
    text: 'Create named agents with their own system instructions and Explore set; share across users.',
  },
  {
    icon: 'mic',
    title: 'Voice input',
    text: 'Speak questions using the browser Web Speech API; transcribed into the chat composer.',
  },
  {
    icon: 'terminal',
    title: 'Streaming responses',
    text: 'Server-sent events stream answers token-by-token from the Conversational Analytics API.',
  },
  {
    icon: 'download',
    title: 'Export and share',
    text: 'Download chat transcripts, data tables (CSV/JSON), and signed share links for individual turns.',
  },
  {
    icon: 'eye',
    title: 'SQL and source inspection',
    text: 'Every answer surfaces the generated SQL, the LookML fields consulted, and which Explore each came from.',
  },
  {
    icon: 'users',
    title: 'Multi-agent and MCP',
    text: 'Looker MCP Server lets you wire conversational agents into Slack, Gemini CLI, and your own multi-agent systems.',
  },
];

const startSteps = [
  {
    n: 1,
    title: 'Run gcloud auth application-default login',
    text: 'Sets up Application Default Credentials so the proxy server can call the Conversational Analytics API.',
  },
  {
    n: 2,
    title: 'Open Configure',
    text: 'Fill in GCP project, Looker host, API3 client ID and secret, and (optional) embed secret. Click Test to verify.',
  },
  {
    n: 3,
    title: 'Pick Explores',
    text: 'Add up to 5 Looker Explores. They become the grounding for every chat turn.',
  },
  {
    n: 4,
    title: 'Chat or embed',
    text: 'Open Chat to ask a question, or pick a dashboard and toggle the side-panel chat.',
  },
];

export default function HomePage() {
  const { isConfigured } = useConfig();

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-pill">Gemini-powered &middot; GA Nov 2025</div>
        <h1>Conversational analytics on top of Looker.</h1>
        <p className="lead">
          A React and Node reference app for Google Cloud&apos;s <b>Looker Conversational Analytics API</b>.
          Embed governed dashboards, chat with your semantic model, and ground every answer in trusted data.
        </p>
        <div className="hero-cta">
          <Link className="btn btn-primary btn-with-icon" to={isConfigured ? '/chat' : '/configure'}>
            <span>{isConfigured ? 'Start chatting' : 'Configure GCP and Looker'}</span>
            <Icon name="arrowRight" size={14} />
          </Link>
          <Link className="btn btn-ghost btn-with-icon" to="/dashboards">
            <Icon name="dashboard" size={14} />
            <span>Browse dashboards</span>
          </Link>
          <Link className="btn btn-ghost btn-with-icon" to="/templates">
            <Icon name="bookmark" size={14} />
            <span>Templates</span>
          </Link>
        </div>
      </section>

      <section className="section-header section-spaced">
        <h2>Capabilities</h2>
        <p className="muted">Every surface in this app is wired to a real Conversational Analytics API capability.</p>
      </section>

      <section className="grid">
        {features.map((f) => (
          <div className="card feature" key={f.title}>
            <div className="feature-head">
              <div className="feature-icon"><Icon name={f.icon} size={20} /></div>
              {f.tag && <span className="tag">{f.tag}</span>}
            </div>
            <div className="feature-title">{f.title}</div>
            <div className="feature-text">{f.text}</div>
          </div>
        ))}
      </section>

      <section className="card panel">
        <div className="panel-header">
          <h2>Get started in 4 steps</h2>
          <Link to="/configure" className="btn btn-ghost btn-with-icon">
            <Icon name="settings" size={14} />
            <span>Open Configure</span>
          </Link>
        </div>
        <ol className="steps">
          {startSteps.map((s) => (
            <li key={s.n}>
              <div className="step-n">{s.n}</div>
              <div>
                <div className="step-title">{s.title}</div>
                <div className="muted">{s.text}</div>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="card panel">
        <h2>Architecture</h2>
        <pre className="codeblock">{`React frontend (Vite)
  Looker Embed SDK -- renders dashboards
  Chat component  -- streams from /api/chat/stream (SSE)

Express proxy (this app)
  /api/looker/*  -- Looker SDK (dashboards, explores, signed embed URLs)
  /api/chat/turn -- geminidataanalytics.googleapis.com (CA API v1beta)
  /api/agents/*  -- create/list/delete persistent data agents
  /api/config    -- on-disk config + ADC ping

Google Cloud
  Looker instance (LookML semantic layer)
  BigQuery (data source)
  Gemini (NL -> SQL -> answer)`}</pre>
      </section>
    </div>
  );
}
