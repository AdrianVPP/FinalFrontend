import { Routes } from '@angular/router';
import { Layout } from './layout/layout';
import { GruposComponent } from './features/grupos/grupos';
// Importa también el Login si lo tienes
// import { LoginPage } from './features/auth/login-page';

export const routes: Routes = [
  {
    path: '',
    component: Layout,
    children: [
      { path: 'grupos', component: GruposComponent },
      // { path: 'home', component: ... }, // Otras rutas de la plantilla
      { path: '', redirectTo: 'grupos', pathMatch: 'full' },
    ],
  },
];
