import { useMemo } from 'react';
import { useConversations } from '../context/ConversationsContext';
import { Icon } from '../components/Icon';

function approxTokens(text: string): number {
  return Math.ceil((text || '').length / 4);
}

export default function UsagePage() {
  const { conversations } = useConversations();

  const stats = useMemo(() => {
    let userTurns = 0;
    let assistantTurns = 0;
    let tokensIn = 0;
    let tokensOut = 0;
    let sqlAnswers = 0;
    let chartAnswers = 0;
    let pythonAnswers = 0;
    let oldest = Infinity;
    let newest = 0;

    for (const c of conversations) {
      oldest = Math.min(oldest, c.createdAt);
      newest = Math.max(newest, c.updatedAt);
      for (const m of c.messages) {
        if (m.role === 'user') { userTurns += 1; tokensIn += approxTokens(m.text); }
        if (m.role === 'assistant') {
          assistantTurns += 1;
          tokensOut += approxTokens(m.text);
          if (m.sql) sqlAnswers += 1;
          if ((m as any).chart) chartAnswers += 1;
          if (m.parts?.some((p) => p.kind === 'analysis')) pythonAnswers += 1;
        }
      }
    }
    return { userTurns, assistantTurns, tokensIn, tokensOut, sqlAnswers, chartAnswers, pythonAnswers, oldest, newest };
  }, [conversations]);

  const recentTurns = useMemo(() => {
    const out: Array<{ convId: string; convTitle: string; ts: number; question: string; sql: boolean; chart: boolean }> = [];
    for (const c of conversations) {
      for (let i = 0; i < c.messages.length; i += 1) {
        if (c.messages[i].role === 'user') {
          const ans = c.messages[i + 1];
          out.push({
            convId: c.id,
            convTitle: c.title,
            ts: c.updatedAt,
            question: c.messages[i].text,
            sql: !!ans?.sql,
            chart: !!(ans as any)?.chart,
          });
        }
      }
    }
    return out.sort((a, b) => b.ts - a.ts).slice(0, 25);
  }, [conversations]);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Usage</h1>
          <p className="muted">
            Audit log of conversations made via the Conversational Analytics API from this browser. Token counts
            are <i>approximate</i> (length/4). For exact billing, see Cloud Billing in your GCP console.
          </p>
        </div>
      </div>

      <div className="kpi-grid">
        <Kpi icon="chat" label="Conversations" value={conversations.length} />
        <Kpi icon="users" label="User turns" value={stats.userTurns} />
        <Kpi icon="sparkles" label="Assistant turns" value={stats.assistantTurns} />
        <Kpi icon="arrowRight" label="Tokens in (~)" value={stats.tokensIn} />
        <Kpi icon="arrowLeft" label="Tokens out (~)" value={stats.tokensOut} />
        <Kpi icon="code" label="With SQL" value={stats.sqlAnswers} />
        <Kpi icon="barChart" label="With chart" value={stats.chartAnswers} />
        <Kpi icon="cpu" label="With Python" value={stats.pythonAnswers} />
      </div>

      <div className="card panel">
        <h2>Recent turns</h2>
        <div className="datatable-wrap">
          <table className="datatable">
            <thead>
              <tr><th>When</th><th>Conversation</th><th>Question</th><th>SQL</th><th>Chart</th></tr>
            </thead>
            <tbody>
              {recentTurns.map((t, i) => (
                <tr key={i}>
                  <td className="muted small">{new Date(t.ts).toLocaleString()}</td>
                  <td>{t.convTitle}</td>
                  <td className="muted">{t.question.slice(0, 120)}{t.question.length > 120 ? '...' : ''}</td>
                  <td>{t.sql ? <Icon name="check" size={12} /> : '—'}</td>
                  <td>{t.chart ? <Icon name="check" size={12} /> : '—'}</td>
                </tr>
              ))}
              {recentTurns.length === 0 && (
                <tr><td colSpan={5} className="muted">No turns recorded yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function Kpi({ icon, label, value }: { icon: any; label: string; value: number | string }) {
  return (
    <div className="card kpi">
      <div className="kpi-icon"><Icon name={icon} size={16} /></div>
      <div className="kpi-value">{typeof value === 'number' ? value.toLocaleString() : value}</div>
      <div className="kpi-label">{label}</div>
    </div>
  );
}
