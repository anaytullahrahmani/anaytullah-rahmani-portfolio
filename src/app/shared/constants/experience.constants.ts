/**
 * Professional experience. Dates come from previously extracted resume information —
 * edit the labels directly if anything changes.
 */
export interface ExperienceItem {
  company: string;
  formerly?: string;
  designation: string;
  start: string;
  end: string;
  period: string;
  location?: string;
  focus: string[];
}


export const EXPERIENCE: ExperienceItem[] = [
  {
    company: 'Tenarai',
    formerly: 'formerly Infogain',
    designation: 'Senior Angular Developer',
    start: 'Jul 2022',
    end: 'Aug 2026',
    period: 'July 2022 – August 2026',
    focus: [
      'Enterprise Angular applications',
      'Responsive user interfaces',
      'API integration',
      'Complex business workflows',
      'Maintainable frontend architecture',
      'Reusable UI components',
      'Collaboration with cross-functional teams',
    ],
  },
  {
    company: 'Infogain India',
    designation: 'Software Engineer (Contract)',
    start: 'Jan 2022',
    end: 'Jul 2022',
    period: 'January 2022 – July 2022',
    focus: [
      'Frontend development',
      'Angular application development',
      'UI implementation',
      'Application maintenance',
      'Integration with existing systems',
    ],
  }
];
