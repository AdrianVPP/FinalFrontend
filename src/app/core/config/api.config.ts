import { InjectionToken } from '@angular/core';

// Asegúrate de que esta sea la URL correcta de tu backend en Render
export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => 'https://final-tq59.onrender.com/api',
});
