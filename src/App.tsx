import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from './pages/Home';
import ConfigurePage from './pages/Configure';
import DashboardsPage from './pages/Dashboards';
import DashboardDetailPage from './pages/DashboardDetail';
import ChatPage from './pages/Chat';
import ExplorePage from './pages/Explore';
import SchemaPage from './pages/Schema';
import TemplatesPage from './pages/Templates';
import ConversationsPage from './pages/Conversations';
import DataAgentsPage from './pages/DataAgents';
import UsagePage from './pages/Usage';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/configure" element={<ConfigurePage />} />
        <Route path="/dashboards" element={<DashboardsPage />} />
        <Route path="/dashboards/:id" element={<DashboardDetailPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/conversations" element={<ConversationsPage />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/explore" element={<ExplorePage />} />
        <Route path="/schema" element={<SchemaPage />} />
        <Route path="/agents" element={<DataAgentsPage />} />
        <Route path="/usage" element={<UsagePage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
