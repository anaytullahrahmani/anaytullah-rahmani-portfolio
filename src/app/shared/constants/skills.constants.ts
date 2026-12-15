/**
 * Technical skills grouped by category. `level` keeps expertise honest:
 * core expertise is shown differently from familiarity and ongoing learning.
 */
export type SkillLevel = 'core' | 'professional' | 'working' | 'familiar' | 'learning';

export interface SkillCategory {
  id: string;
  title: string;
  level: SkillLevel;
  levelLabel: string;
  summary: string;
  color: string;
  skills: string[];
}

export const SKILL_CATEGORIES: SkillCategory[] = [
  {
    id: 'frontend',
    title: 'Primary Frontend Expertise',
    level: 'core',
    levelLabel: 'Core expertise',
    summary: 'The everyday foundation of my professional work on enterprise web applications.',
    color: '#ff3158',
    skills: ['Angular', 'TypeScript', 'JavaScript', 'HTML5', 'CSS3', 'SCSS', 'Responsive Web Development'],
  },
  {
    id: 'ecosystem',
    title: 'Angular Ecosystem',
    level: 'professional',
    levelLabel: 'Professional use',
    summary: 'Framework features used to structure state, routing, forms and data flow in Angular apps.',
    color: '#ff6b81',
    skills: [
      'Angular Signals',
      'RxJS',
      'NgRx',
      'Standalone Components',
      'Angular Router',
      'Reactive Forms',
      'Dependency Injection',
      'HTTP Interceptors',
      'Route Guards',
      'Angular Material',
    ],
  },
  {
    id: 'ui',
    title: 'UI Development',
    level: 'professional',
    levelLabel: 'Professional use',
    summary: 'Building consistent, responsive and accessible interfaces from reusable pieces.',
    color: '#b69b7d',
    skills: [
      'Angular Material',
      'Bootstrap',
      'Responsive Layouts',
      'Reusable UI Components',
      'Cross-browser Compatibility',
      'Accessibility',
    ],
  },
  {
    id: 'backend',
    title: 'Backend & Database Familiarity',
    level: 'familiar',
    levelLabel: 'Familiarity · ongoing learning',
    summary: 'Working knowledge that helps me integrate with APIs and understand the full request path. .NET is an area I am actively learning.',
    color: '#9b6bff',
    skills: ['Node.js', 'Express.js', '.NET', 'SQL', 'MongoDB', 'Database Design', 'REST APIs'],
  },
  {
    id: 'tools',
    title: 'Testing & Development Tools',
    level: 'working',
    levelLabel: 'Working knowledge',
    summary: 'Tooling for testing, version control, builds and team delivery.',
    color: '#4cc2ff',
    skills: ['Jasmine', 'Karma', 'Git', 'GitHub', 'Webpack', 'NPM', 'Jira', 'Figma'],
  },
  {
    id: 'additional',
    title: 'Additional Technologies',
    level: 'familiar',
    levelLabel: 'Familiarity · AI-assisted engineering',
    summary: 'A second UI library and the AI assistants I use in day-to-day engineering.',
    color: '#f5f5f5',
    skills: ['React', 'Claude AI', 'ChatGPT', 'GitHub Copilot'],
  },
];
