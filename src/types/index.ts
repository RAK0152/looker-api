export type AppConfig = {
  gcp: {
    projectId: string;
    location: string;
    adcPath: string;
  };
  looker: {
    baseUrl: string;
    clientId: string;
    clientSecret: string;
    apiVersion: string;
    verifySsl: boolean;
    embedSecret: string;
  };
  bigquery: {
    dataset: string;
    table: string;
  };
  conversational: {
    apiHost: string;
    explores: Array<{ model: string; explore: string; label?: string }>;
    systemInstructions: string;
  };
  updatedAt: string | null;
  _path?: string;
};

export type Dashboard = {
  id: string;
  title: string;
  description: string;
  folder: string;
};

export type Explore = {
  model: string;
  explore: string;
  label: string;
  description: string;
};

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
  pending?: boolean;
  parts?: ChatPart[];
  sql?: string | null;
  sources?: Array<{ name: string; fields: Array<{ name: string; type: string }> }>;
  chart?: any;
  error?: string;
};

export type ChatPart =
  | { kind: 'text'; text: string }
  | { kind: 'analysis'; text: string }
  | { kind: 'data'; schema: any; rows: any[] };

export type ExploreSchema = {
  name: string;
  label?: string;
  description?: string;
  fields: {
    dimensions: Array<{ name: string; label?: string; type?: string; description?: string; tags?: string[] }>;
    measures: Array<{ name: string; label?: string; type?: string; description?: string }>;
  };
  joins: Array<{ name: string; type?: string; relationship?: string }>;
};

export type DataAgent = {
  name?: string;
  displayName?: string;
  description?: string;
  createTime?: string;
};

export type TestStatus = {
  adc: { ok: boolean; error?: string; projectId?: string; hasToken?: boolean; credentialType?: string };
  looker: {
    ok: boolean;
    error?: string;
    user?: { id: string; email: string; name: string };
    details?: { code: string; message: string; where?: string | null; hints?: string[] };
  };
  gcp: { ok: boolean; error?: string };
};
