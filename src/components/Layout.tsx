import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useConfig } from '../context/ConfigContext';
import { useTheme } from '../context/ThemeContext';
import { Icon, type IconName } from './Icon';

type NavItem = { to: string; label: string; icon: IconName };

const navGroups: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Overview',
    items: [
      { to: '/', label: 'Home', icon: 'home' },
      { to: '/configure', label: 'Configure', icon: 'settings' },
    ],
  },
  {
    title: 'Analytics',
    items: [
      { to: '/dashboards', label: 'Dashboards', icon: 'dashboard' },
      { to: '/chat', label: 'Chat', icon: 'chat' },
      { to: '/conversations', label: 'Conversations', icon: 'history' },
      { to: '/templates', label: 'Templates', icon: 'bookmark' },
    ],
  },
  {
    title: 'Data',
    items: [
      { to: '/explore', label: 'Explores', icon: 'compass' },
      { to: '/schema', label: 'Schema', icon: 'database' },
      { to: '/agents', label: 'Data Agents', icon: 'agent' },
      { to: '/usage', label: 'Usage', icon: 'barChart' },
    ],
  },
];

export default function Layout() {
  const { isConfigured, config } = useConfig();
  const { theme, toggle } = useTheme();
  const location = useLocation();

  const crumb = location.pathname === '/'
    ? 'Home'
    : location.pathname.replace(/^\//, '').replace(/\//g, ' / ');

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">W</div>
          <div>
            <div className="brand-name">Wipro</div>
            <div className="brand-sub">Conversational API</div>
          </div>
        </div>

        <nav className="nav">
          {navGroups.map((g) => (
            <div className="nav-group" key={g.title}>
              <div className="nav-title">{g.title}</div>
              {g.items.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.to === '/'}
                  className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
                >
                  <Icon name={n.icon} size={16} />
                  <span>{n.label}</span>
                  {n.to === '/configure' && !isConfigured && <span className="dot dot-warn" />}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className={`pill ${isConfigured ? 'pill-ok' : 'pill-warn'}`}>
            {isConfigured ? 'Connected' : 'Not configured'}
          </div>
          {config?.gcp?.projectId && (
            <div className="muted small mt-2">project: {config.gcp.projectId}</div>
          )}
        </div>
      </aside>

      <main className="content">
        <header className="topbar">
          <div className="topbar-left">
            <div className="topbar-brand">Wipro Conversational API</div>
            <div className="crumbs">{crumb}</div>
          </div>
          <div className="topbar-right">
            <button
              className="theme-toggle"
              onClick={toggle}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              aria-label="Toggle theme"
            >
              <span className={`tt-icon ${theme === 'dark' ? 'is-active' : ''}`}><Icon name="moon" size={14} /></span>
              <span className={`tt-icon ${theme === 'light' ? 'is-active' : ''}`}><Icon name="sun" size={14} /></span>
            </button>
            <a
              href="https://cloud.google.com/looker/docs/studio/conversational-analytics-api"
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost btn-with-icon"
            >
              <span>Docs</span>
              <Icon name="externalLink" size={14} />
            </a>
          </div>
        </header>

        <div className="page">
          <Outlet />
        </div>

        <footer className="app-footer">
          <div className="footer-left">
            <span className="footer-brand">Wipro Conversational API</span>
            <span className="muted small">Built on Google Cloud Looker and Gemini</span>
          </div>
          <div className="footer-right">
            <a className="muted small" href="https://cloud.google.com/looker/docs/studio/conversational-analytics-api" target="_blank" rel="noreferrer">Docs</a>
            <a className="muted small" href="https://github.com/google/ca-demos-and-tools" target="_blank" rel="noreferrer">Demos</a>
            <span className="muted small">v0.1</span>
            <span className="muted small">© {new Date().getFullYear()} Wipro</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
