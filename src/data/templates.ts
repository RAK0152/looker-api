import type { IconName } from '../components/Icon';

export type Template = {
  id: string;
  category: 'Sales' | 'Marketing' | 'Product' | 'Finance' | 'Ops' | 'Data Science';
  icon: IconName;
  title: string;
  description: string;
  prompt: string;
  capabilities: Array<'sql' | 'python' | 'chart' | 'multi-source'>;
};

export const TEMPLATES: Template[] = [
  {
    id: 'sales-region-breakdown',
    category: 'Sales',
    icon: 'barChart',
    title: 'Sales by region (QoQ)',
    description: 'Total sales last quarter broken down by region, with a quarter-over-quarter delta.',
    prompt: 'Show total sales for last quarter by region, plus the percentage change vs the prior quarter. Include a bar chart and the SQL.',
    capabilities: ['sql', 'chart'],
  },
  {
    id: 'product-drop',
    category: 'Product',
    icon: 'lineChart',
    title: 'Product revenue drops',
    description: 'Which products had the steepest week-over-week revenue drop?',
    prompt: 'Find the top 10 products with the largest week-over-week revenue drop in the last 8 weeks. Sort by absolute drop.',
    capabilities: ['sql'],
  },
  {
    id: 'cohort-retention',
    category: 'Data Science',
    icon: 'cpu',
    title: 'Cohort retention analysis',
    description: 'Weekly cohort retention curve via the Python Code Interpreter.',
    prompt: 'Run a weekly cohort retention analysis on signups from the last 6 months using the Code Interpreter. Plot the retention curve.',
    capabilities: ['python', 'chart'],
  },
  {
    id: 'forecast-mau',
    category: 'Data Science',
    icon: 'lineChart',
    title: 'Forecast next month MAU',
    description: 'Forecast next month\'s active users from the last 90 days using statsmodels.',
    prompt: 'Forecast next month\'s monthly active users using the last 90 days of daily active users. Use the Code Interpreter and explain the model.',
    capabilities: ['python', 'chart'],
  },
  {
    id: 'channel-conversion',
    category: 'Marketing',
    icon: 'compass',
    title: 'Conversion rate by channel',
    description: 'Compare conversion rate by acquisition channel and explain the SQL.',
    prompt: 'Compare conversion rate by acquisition channel for the last 30 days. Include the SQL the agent wrote and a chart.',
    capabilities: ['sql', 'chart'],
  },
  {
    id: 'anomaly-orders',
    category: 'Ops',
    icon: 'alert',
    title: 'Anomaly detection on orders',
    description: 'Flag days in the last 60 days where order volume deviated more than 3 sigma.',
    prompt: 'Find days in the last 60 days where order count deviated by more than 3 standard deviations from the trailing 14-day mean.',
    capabilities: ['python'],
  },
  {
    id: 'finance-pl',
    category: 'Finance',
    icon: 'table',
    title: 'P&L summary',
    description: 'Profit and loss summary by month for this fiscal year.',
    prompt: 'Build a P&L summary by month for the current fiscal year, broken into revenue, COGS, opex, and net income.',
    capabilities: ['sql', 'multi-source'],
  },
  {
    id: 'cross-domain-attribution',
    category: 'Marketing',
    icon: 'layers',
    title: 'Cross-domain attribution',
    description: 'Combine marketing spend and sales pipeline to compute ROAS by campaign.',
    prompt: 'Combine marketing spend and sales pipeline data to compute ROAS by campaign in the last quarter.',
    capabilities: ['multi-source', 'sql'],
  },
  {
    id: 'support-tickets',
    category: 'Ops',
    icon: 'alert',
    title: 'Support ticket hotspots',
    description: 'Top product areas by support ticket volume in the last 14 days.',
    prompt: 'List the top product areas by support ticket volume in the last 14 days. Compare with the prior 14-day window.',
    capabilities: ['sql', 'chart'],
  },
  {
    id: 'arpu-trend',
    category: 'Finance',
    icon: 'lineChart',
    title: 'ARPU trend',
    description: 'Monthly average revenue per user for the last 12 months.',
    prompt: 'Plot monthly average revenue per user for the last 12 months, split by plan tier.',
    capabilities: ['sql', 'chart'],
  },
  {
    id: 'funnel-drop',
    category: 'Product',
    icon: 'filter',
    title: 'Funnel drop-off',
    description: 'Where users drop off in the onboarding funnel.',
    prompt: 'Show drop-off rates between each step in the onboarding funnel for users who signed up in the last 30 days.',
    capabilities: ['sql', 'chart'],
  },
  {
    id: 'sales-rep-leaderboard',
    category: 'Sales',
    icon: 'users',
    title: 'Sales rep leaderboard',
    description: 'Top 10 reps by closed-won revenue this quarter.',
    prompt: 'Top 10 sales reps by closed-won revenue this quarter. Include average deal size and win rate.',
    capabilities: ['sql'],
  },
];

export const CATEGORIES = Array.from(new Set(TEMPLATES.map((t) => t.category)));
