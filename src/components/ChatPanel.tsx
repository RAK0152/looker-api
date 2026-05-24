import { useEffect, useMemo, useRef, useState } from 'react';
import { useConfig } from '../context/ConfigContext';
import { useConversations } from '../context/ConversationsContext';
import { api } from '../services/api';
import type { ChatMessage, ChatPart } from '../types';
import { Icon } from './Icon';
import VegaChart from './VegaChart';

let uid = 0;
const id = () => `m_${Date.now()}_${++uid}`;

const SUGGESTIONS = [
  'What were total sales last quarter, broken down by region?',
  'Which products had the steepest week-over-week drop in revenue?',
  'Forecast next month active users from the last 90 days.',
  'Compare conversion rate by channel and explain the SQL.',
];

type SpeechRecog = any;

export default function ChatPanel({
  compact = false,
  contextLabel,
  initialPrompt,
}: {
  compact?: boolean;
  contextLabel?: string;
  initialPrompt?: string;
}) {
  const { config, isConfigured } = useConfig();
  const {
    current, currentId, newConversation, appendMessage,
    replaceMessage, updateConversation, branch, exportJson, exportTranscript,
  } = useConversations();

  // Ensure a conversation exists.
  useEffect(() => {
    if (!currentId) newConversation();
  }, [currentId, newConversation]);

  const messages = current?.messages || [];

  const [input, setInput] = useState(initialPrompt || '');
  const [sending, setSending] = useState(false);
  const [streamMode, setStreamMode] = useState(true);
  const [codeInterpreter, setCodeInterpreter] = useState(true);
  const [charts, setCharts] = useState(true);
  const [listening, setListening] = useState(false);
  const recogRef = useRef<SpeechRecog | null>(null);
  const abortRef = useRef<{ abort: () => void } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 9e9, behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (initialPrompt) setInput(initialPrompt);
  }, [initialPrompt]);

  const exploresList = useMemo(
    () => current?.explores?.length ? current.explores : (config?.conversational.explores || []),
    [current?.explores, config?.conversational.explores]
  );

  const speechAvailable = typeof window !== 'undefined' &&
    (('webkitSpeechRecognition' in window) || ('SpeechRecognition' in window));

  const toggleVoice = () => {
    if (!speechAvailable) return;
    if (listening) { recogRef.current?.stop(); setListening(false); return; }
    const Ctor: any = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const r = new Ctor();
    r.lang = 'en-US';
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e: any) => {
      const text = Array.from(e.results).map((res: any) => res[0].transcript).join(' ');
      setInput((v) => (v ? `${v} ${text}` : text));
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    recogRef.current = r;
    r.start();
    setListening(true);
  };

  const sendMessage = async (text: string) => {
    if (!text.trim() || sending || !isConfigured || !currentId) return;

    const userMsg: ChatMessage = { id: id(), role: 'user', text };
    const placeholder: ChatMessage = { id: id(), role: 'assistant', text: '', pending: true, parts: [] };
    appendMessage(currentId, userMsg);
    appendMessage(currentId, placeholder);

    const history = messages
      .filter((m) => !m.pending && (m.role === 'user' || m.role === 'assistant'))
      .map((m) => ({ role: m.role as 'user' | 'assistant', text: m.text }));

    setInput('');
    setSending(true);

    const payload = {
      history,
      message: text,
      explores: exploresList.map((e) => ({ model: e.model, explore: e.explore })),
      systemInstructions: config?.conversational.systemInstructions,
      options: { codeInterpreter, charts },
    };

    if (streamMode) {
      let acc: ChatPart[] = [];
      let sql: string | null = null;
      let chart: any = null;
      let sources: any[] = [];
      abortRef.current = api.chatStream(payload, {
        onChunk: (c) => {
          if (c.parts?.length) acc = [...acc, ...c.parts];
          if (c.sql) sql = c.sql;
          if (c.chart) chart = c.chart;
          if (c.sources?.length) sources = [...sources, ...c.sources];
          const text = acc.filter((p) => p.kind === 'text' || p.kind === 'analysis')
            .map((p: any) => p.text).join('\n\n');
          replaceMessage(currentId, placeholder.id, { pending: true, text, parts: acc, sql, sources });
        },
        onDone: (final) => {
          const text = (final.parts || acc).filter((p) => p.kind === 'text' || p.kind === 'analysis')
            .map((p: any) => p.text).join('\n\n') || '(no response)';
          replaceMessage(currentId, placeholder.id, {
            pending: false,
            text,
            parts: final.parts || acc,
            sql: final.sql ?? sql,
            sources: final.sources ?? sources,
            chart: final.chart ?? chart,
          } as Partial<ChatMessage>);
          setSending(false);
        },
        onError: (err) => {
          replaceMessage(currentId, placeholder.id, { pending: false, text: '', error: err.message });
          setSending(false);
        },
      });
    } else {
      try {
        const res = await api.chatTurn(payload);
        const text = (res.parts || []).filter((p) => p.kind === 'text' || p.kind === 'analysis')
          .map((p: any) => p.text).join('\n\n') || '(no response)';
        replaceMessage(currentId, placeholder.id, {
          pending: false, text, parts: res.parts, sql: res.sql, sources: res.sources, chart: res.chart,
        } as Partial<ChatMessage>);
      } catch (e: any) {
        replaceMessage(currentId, placeholder.id, { pending: false, text: '', error: e.message });
      } finally { setSending(false); }
    }
  };

  const stop = () => {
    abortRef.current?.abort();
    setSending(false);
  };

  const downloadFile = (filename: string, content: string, mime = 'application/json') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className={`chat ${compact ? 'chat-compact' : ''}`}>
      <div className="chat-toolbar">
        <div className="chat-toolbar-left">
          <div className="muted small">
            Grounded on {exploresList.length} Explore{exploresList.length === 1 ? '' : 's'}
            {exploresList.length > 0 && ': '}
            {exploresList.slice(0, 3).map((e) => <span key={e.model + e.explore} className="chip-sm">{e.explore}</span>)}
            {exploresList.length > 3 && <span className="chip-sm">+{exploresList.length - 3}</span>}
            {contextLabel && <span className="chip-sm chip-blue">{contextLabel}</span>}
          </div>
        </div>
        <div className="chat-toolbar-right">
          <button className={`toolbtn ${streamMode ? 'on' : ''}`} title="Stream tokens" onClick={() => setStreamMode((v) => !v)}>
            <Icon name="terminal" size={13} /> <span>Stream</span>
          </button>
          <button className={`toolbtn ${codeInterpreter ? 'on' : ''}`} title="Enable Python Code Interpreter" onClick={() => setCodeInterpreter((v) => !v)}>
            <Icon name="cpu" size={13} /> <span>Python</span>
          </button>
          <button className={`toolbtn ${charts ? 'on' : ''}`} title="Allow chart responses" onClick={() => setCharts((v) => !v)}>
            <Icon name="barChart" size={13} /> <span>Charts</span>
          </button>
          {current && (
            <>
              <button className="toolbtn" title="Export JSON"
                onClick={() => downloadFile(`${current.title || 'conv'}.json`, exportJson(current.id))}>
                <Icon name="download" size={13} /> <span>JSON</span>
              </button>
              <button className="toolbtn" title="Export transcript"
                onClick={() => downloadFile(`${current.title || 'conv'}.txt`, exportTranscript(current.id), 'text/plain')}>
                <Icon name="file" size={13} /> <span>Transcript</span>
              </button>
              <button className="toolbtn" title="New conversation" onClick={() => newConversation()}>
                <Icon name="plus" size={13} /> <span>New</span>
              </button>
              <button
                className={`toolbtn ${current.starred ? 'on' : ''}`}
                title="Star conversation"
                onClick={() => updateConversation(current.id, { starred: !current.starred })}
              >
                <Icon name="star" size={13} />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="chat-scroll" ref={scrollRef}>
        {messages.length === 0 && (
          <div className="suggestions">
            <div className="muted small">Try asking:</div>
            {SUGGESTIONS.map((s) => (
              <button key={s} className="suggestion" onClick={() => sendMessage(s)}>
                {s}
              </button>
            ))}
          </div>
        )}

        {messages.map((m) => (
          <div key={m.id} className={`msg msg-${m.role}`}>
            <div className="msg-avatar">
              <Icon name={m.role === 'user' ? 'users' : 'sparkles'} size={14} />
            </div>
            <div className="msg-body">
              {m.pending && !m.text ? (
                <div className="typing"><span /><span /><span /></div>
              ) : m.error ? (
                <div className="error"><Icon name="alert" size={13} /> {m.error}</div>
              ) : (
                <>
                  <div className="msg-text">{m.text}{m.pending && <span className="caret">▍</span>}</div>

                  {m.chart && (
                    <div className="inspect">
                      <div className="muted small">Chart</div>
                      <VegaChart spec={m.chart} />
                    </div>
                  )}

                  {m.parts?.some((p) => p.kind === 'data') && (
                    <details className="inspect">
                      <summary><Icon name="table" size={12} /> Data</summary>
                      {m.parts.filter((p) => p.kind === 'data').map((p, i) => (
                        <DataTable key={i} schema={(p as any).schema} rows={(p as any).rows} />
                      ))}
                    </details>
                  )}
                  {m.sql && (
                    <details className="inspect">
                      <summary><Icon name="code" size={12} /> Generated SQL</summary>
                      <div className="inspect-actions">
                        <button className="toolbtn" onClick={() => navigator.clipboard?.writeText(m.sql!)}>
                          <Icon name="copy" size={12} /> Copy
                        </button>
                      </div>
                      <pre className="codeblock">{m.sql}</pre>
                    </details>
                  )}
                  {m.sources && m.sources.length > 0 && (
                    <details className="inspect">
                      <summary><Icon name="database" size={12} /> Sources ({m.sources.length})</summary>
                      <ul>
                        {m.sources.map((s, i) => (
                          <li key={i}><b>{s.name}</b> &mdash; {s.fields.map((f) => f.name).join(', ')}</li>
                        ))}
                      </ul>
                    </details>
                  )}

                  <div className="msg-actions">
                    <button className="iconbtn" title="Copy answer" onClick={() => navigator.clipboard?.writeText(m.text)}>
                      <Icon name="copy" size={12} />
                    </button>
                    {currentId && (
                      <button className="iconbtn" title="Branch from here"
                        onClick={() => branch(currentId, m.id)}>
                        <Icon name="branch" size={12} />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      <form
        className="composer"
        onSubmit={(e) => { e.preventDefault(); sendMessage(input); }}
      >
        {speechAvailable && (
          <button
            type="button"
            className={`iconbtn-lg ${listening ? 'on' : ''}`}
            onClick={toggleVoice}
            title={listening ? 'Stop listening' : 'Voice input'}
          >
            <Icon name={listening ? 'micOff' : 'mic'} size={16} />
          </button>
        )}
        <input
          placeholder={isConfigured ? 'Ask anything about your data...' : 'Configure GCP and Looker first'}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={!isConfigured || sending}
        />
        {sending ? (
          <button type="button" className="btn btn-with-icon" onClick={stop}>
            <Icon name="stop" size={14} /> <span>Stop</span>
          </button>
        ) : (
          <button type="submit" className="btn btn-primary btn-with-icon" disabled={!isConfigured || !input.trim()}>
            <span>Send</span><Icon name="send" size={14} />
          </button>
        )}
      </form>
    </div>
  );
}

function DataTable({ schema, rows }: { schema: any; rows: any[] }) {
  const cols = (schema?.fields || []).map((f: any) => f.name);
  const csv = useMemo(() => {
    const escape = (v: any) => {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const head = cols.join(',');
    const body = (rows || []).map((r: any) => cols.map((c: string) => escape(r[c])).join(',')).join('\n');
    return `${head}\n${body}`;
  }, [cols, rows]);

  const dl = () => {
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'result.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div>
      <div className="inspect-actions">
        <button className="toolbtn" onClick={dl}><Icon name="download" size={12} /> CSV</button>
        <button className="toolbtn" onClick={() => navigator.clipboard?.writeText(JSON.stringify(rows, null, 2))}>
          <Icon name="copy" size={12} /> JSON
        </button>
      </div>
      <div className="datatable-wrap">
        <table className="datatable">
          <thead>
            <tr>{cols.map((c: string) => <th key={c}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {(rows || []).slice(0, 50).map((r, i) => (
              <tr key={i}>{cols.map((c: string) => <td key={c}>{String(r[c] ?? '')}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      {(rows?.length || 0) > 50 && <div className="muted small">...and {rows!.length - 50} more rows</div>}
    </div>
  );
}
