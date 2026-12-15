import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
    title: 'MD Anaytullah Rahmani — Senior Angular Developer',
  },
  {
    path: 'projects/:slug',
    loadComponent: () => import('./features/project-details/project-details').then((m) => m.ProjectDetails),
  },
  { path: '**', redirectTo: '' },
];
