export const DEFAULT_ORG_ID = 'resolve-enterprise';
export const DEFAULT_ORG_NAME = 'Resolve Enterprise IT';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'elangkathirs0@gmail.com';

export const ROLES = {
  EMPLOYEE: 'employee',
  ENGINEER: 'engineer',
  ADMIN: 'admin',
};

export const ROLE_LABELS = {
  employee: 'Employee',
  engineer: 'IT Support Engineer',
  admin: 'Administrator',
};

export const TICKET_CATEGORIES = [
  'Login and authentication',
  'Password reset',
  'Network and Wi-Fi',
  'Hardware',
  'Software',
  'Email',
  'VPN',
  'Printer',
  'Application errors',
  'Access requests',
  'Server and infrastructure',
  'Security incidents',
  'Other technical issues',
];

export const KB_CATEGORIES = [
  'Network troubleshooting',
  'Account and login',
  'Software installation',
  'Email configuration',
  'VPN setup',
  'Hardware troubleshooting',
  'Printer troubleshooting',
  'IT security awareness',
  'Frequently asked questions',
];

export const PRIORITIES = ['Low', 'Medium', 'High', 'Critical'];
export const IMPACTS = ['Low', 'Medium', 'High', 'Organization-wide'];
export const URGENCIES = ['Low', 'Medium', 'High', 'Critical'];

export const TICKET_STATUSES = [
  'Open',
  'Assigned',
  'In Progress',
  'Waiting for Employee',
  'Escalated',
  'Resolved',
  'Closed',
  'Reopened',
];

export const DEPARTMENTS = [
  'Engineering',
  'Finance',
  'Human Resources',
  'Marketing',
  'Operations',
  'Sales',
  'Legal',
  'Product',
  'IT Support',
];

export const DEVICE_TYPES = ['Laptop', 'Desktop', 'Monitor / Dock', 'Phone / Tablet', 'Printer', 'Conference Room AV', 'Server / VM'];
export const OPERATING_SYSTEMS = ['Windows 11', 'macOS Sequoia', 'macOS Sonoma', 'Ubuntu Linux', 'iOS / iPadOS', 'Android', 'ChromeOS', 'N/A'];
export const CONTACT_PREFERENCES = ['In-app ticket thread', 'Email', 'Teams / Slack', 'Phone callback'];

export const DEFAULT_SLA_POLICIES = [
  { priority: 'Critical', targetHours: 4, warningThresholdPct: 75, pauseOnWaiting: true },
  { priority: 'High', targetHours: 8, warningThresholdPct: 75, pauseOnWaiting: true },
  { priority: 'Medium', targetHours: 24, warningThresholdPct: 75, pauseOnWaiting: true },
  { priority: 'Low', targetHours: 72, warningThresholdPct: 75, pauseOnWaiting: true },
];

export const QUICK_HELP_CATEGORIES = [
  { id: 'network', label: 'Network and Wi-Fi', prompt: 'My laptop shows connected to the office Wi-Fi, but I cannot load internal or external websites.' },
  { id: 'account', label: 'Password and account', prompt: 'How do I safely reset my corporate SSO password or unlock my account?' },
  { id: 'software', label: 'Software and apps', prompt: 'An approved work application crashes immediately after launching. What should I check?' },
  { id: 'printer', label: 'Printer and hardware', prompt: 'The floor printer shows offline when I try to print a document. How can I fix it?' },
];

export const ALLOWED_ATTACHMENT_TYPES = [
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
];
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
