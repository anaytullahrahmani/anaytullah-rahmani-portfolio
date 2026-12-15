/**
 * Project catalogue (enterprise + personal). Shaped so it could later come from an API.
 *
 * - `image`: path under /public, or null to show the built-in conceptual preview.
 *   Drop a screenshot in public/images/projects/ and set the path — nothing else changes.
 * - `pendingMetric`: figures from earlier resume extraction that still need owner
 *   confirmation. They are NOT rendered while `metricConfirmed` is false.
 */
export type ProjectKind = 'enterprise' | 'personal';

export interface Project {
  slug: string;
  name: string;
  kind: ProjectKind;
  category: string;
  status: string;
  overview: string;
  stack: string[];
  features: string[];
  contribution: string;
  liveUrl: string | null;
  repoUrl: string | null;
  image: string | null;
  imageIsPlaceholder: boolean;
  accent: string;
  pendingMetric?: string;
  metricConfirmed?: boolean;
}

export const GITHUB_PROFILE = 'https://github.com/anaytrahman';

export const PROJECTS: Project[] = [
  // ---------------- Enterprise ----------------
  {
    slug: 'interview-offer-management',
    name: 'Interview & Offer Management System',
    kind: 'enterprise',
    category: 'Enterprise recruitment management application',
    status: 'Enterprise Project · Private Repository',
    overview:
      'A business application supporting interview scheduling, recruitment workflows, offer management, approval processes and role-based access.',
    stack: ['Angular', 'TypeScript', 'RxJS', 'Angular Material', 'REST APIs', 'SCSS'],
    features: [
      'Interview scheduling',
      'Recruitment workflows',
      'Multi-level approvals',
      'Role-based access control',
      'Enterprise forms',
      'Data tables',
      'API integration',
    ],
    contribution:
      'Frontend development in Angular for scheduling, approval and role-based workflow screens, including enterprise forms, data tables and API integration.',
    liveUrl: null,
    repoUrl: null,
    image: null,
    imageIsPlaceholder: true,
    accent: '#ff3158',
    pendingMetric: '500+ requisitions per month',
    metricConfirmed: false,
  },
  {
    slug: 'leave-management-admin',
    name: 'Leave Management & Admin Control System',
    kind: 'enterprise',
    category: 'Enterprise employee management application',
    status: 'Enterprise Project · Private Repository',
    overview:
      'An application supporting employee leave management, leave policies, administrative controls, approval workflows and reporting.',
    stack: ['Angular', 'TypeScript', 'RxJS', 'Angular Material', 'REST APIs', 'SCSS'],
    features: [
      'Leave management',
      'Approval workflows',
      'Administrative controls',
      'Leave policies',
      'Data visualization',
      'Enterprise user interfaces',
    ],
    contribution:
      'Frontend development in Angular for leave, policy and administrative control interfaces, approval flows and reporting views.',
    liveUrl: null,
    repoUrl: null,
    image: null,
    imageIsPlaceholder: true,
    accent: '#b69b7d',
    pendingMetric: '5,000+ daily active users',
    metricConfirmed: false,
  },
  {
    slug: 'reusable-ui-component-library',
    name: 'Reusable UI Component Library',
    kind: 'enterprise',
    category: 'Enterprise frontend component library',
    status: 'Enterprise Project · Private Repository',
    overview:
      'A reusable Angular UI component collection designed to support consistent user interfaces across internal applications.',
    stack: ['Angular', 'TypeScript', 'SCSS', 'Angular Material'],
    features: [
      'Reusable form controls',
      'Data tables',
      'Modals',
      'Charts',
      'Shared UI components',
      'Consistent styling',
      'Maintainable component architecture',
    ],
    contribution:
      'Building reusable Angular components — form controls, tables, modals and charts — with consistent styling for use across internal applications.',
    liveUrl: null,
    repoUrl: null,
    image: null,
    imageIsPlaceholder: true,
    accent: '#ff6b81',
    pendingMetric: '30+ components across three internal projects',
    metricConfirmed: false,
  },

  // ---------------- Personal ----------------
  {
    slug: 'hospozone',
    name: 'Hospozone',
    kind: 'personal',
    category: 'Hospitality-oriented web application',
    status: 'Live',
    overview: 'A hospitality-oriented web application demonstrating modern frontend development and application integration.',
    stack: ['Angular', 'Node.js', 'TypeScript', 'RxJS'],
    features: ['Angular frontend', 'Node.js integration', 'Reactive data flow with RxJS'],
    contribution: 'Personal project — designed and developed end to end.',
    liveUrl: 'https://hospozone-ui.vercel.app/',
    repoUrl: null,
    image: null,
    imageIsPlaceholder: true,
    accent: '#3ec7b0',
  },
  {
    slug: 'prompt-to-edit',
    name: 'PromptToEdit',
    kind: 'personal',
    category: 'Interactive web application',
    status: 'Live',
    overview: 'A web application demonstrating Angular-based interface development and interactive functionality.',
    stack: ['Angular', 'TypeScript', 'RxJS'],
    features: ['Angular interface development', 'Interactive functionality'],
    contribution: 'Personal project — designed and developed end to end.',
    liveUrl: 'https://prompto-edit.vercel.app/',
    repoUrl: null,
    image: null,
    imageIsPlaceholder: true,
    accent: '#ff9f43',
  },
  {
    slug: 'travel-website-ui',
    name: 'Travel Website UI',
    kind: 'personal',
    category: 'Responsive website interface',
    status: 'Live',
    overview: 'A responsive travel website interface showcasing frontend layout and visual design.',
    stack: ['HTML', 'CSS'],
    features: ['Responsive layout', 'Visual design implementation'],
    contribution: 'Personal project — layout and styling built by hand.',
    liveUrl: 'https://anaytrahman.github.io/olive-ui/',
    repoUrl: 'https://github.com/anaytrahman/olive-ui',
    image: null,
    imageIsPlaceholder: true,
    accent: '#8fbf5a',
  },
  {
    slug: 'sonam-wanchuk-support-dp',
    name: 'Sonam Wanchuk Support DP',
    kind: 'personal',
    category: 'Campaign display-picture web app',
    status: 'Live',
    overview: 'A web application related to creating or presenting campaign support display pictures.',
    stack: ['Angular', 'Bootstrap', 'SCSS'],
    features: ['Campaign display-picture experience'],
    contribution: 'Personal project — designed and developed end to end.',
    liveUrl: 'https://sonam-wanchuk-support-dp.vercel.app/',
    repoUrl: null,
    image: null,
    imageIsPlaceholder: true,
    accent: '#4cc2ff',
  },
  {
    slug: 'travel-bloom',
    name: 'Travel Bloom',
    kind: 'personal',
    category: 'Travel web interface',
    status: 'Live',
    overview: 'A travel-oriented web interface demonstrating React and frontend development.',
    stack: ['React', 'HTML', 'SCSS'],
    features: ['React component structure', 'Travel-themed interface'],
    contribution: 'Personal project — designed and developed end to end.',
    liveUrl: 'https://travel-bloom-rho.vercel.app/#',
    repoUrl: null,
    image: null,
    imageIsPlaceholder: true,
    accent: '#ff6fae',
  },
  {
    slug: 'krijtech-education',
    name: 'KrijTech Education',
    kind: 'personal',
    category: 'Immersive computer education institute website',
    status: 'In Development',
    overview:
      'A cinematic and interactive technology education website featuring computer-themed visual experiences, course exploration, institutional information and admission enquiries.',
    stack: ['Angular 21', 'Angular Material', 'Three.js', 'GSAP', 'TypeScript', 'SCSS'],
    features: ['Computer-themed 3D visuals', 'Course exploration', 'Institutional information', 'Admission enquiries'],
    contribution: 'Personal project — design, 3D scenes and Angular development.',
    liveUrl: null,
    repoUrl: null,
    image: null,
    imageIsPlaceholder: true,
    accent: '#ffd166',
  },
  {
    slug: 'social-media-manager',
    name: 'Social Media Manager',
    kind: 'personal',
    category: 'Social media management application',
    status: 'In Development',
    overview:
      'An Angular-based application under development featuring dashboard interfaces, user and manager management, authentication-related functionality and administrative workflows.',
    stack: ['Angular 21', 'Angular Material', 'TypeScript', 'SCSS', 'Angular Signals', 'Reactive Forms', 'REST APIs'],
    features: ['Dashboard interfaces', 'User and manager management', 'Authentication-related screens', 'Administrative workflows'],
    contribution: 'Personal project — in active development; features listed are being built.',
    liveUrl: null,
    repoUrl: 'https://github.com/anaytrahman/social-media-manager',
    image: null,
    imageIsPlaceholder: true,
    accent: '#7c8cff',
  },
];
