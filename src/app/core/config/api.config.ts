import { InjectionToken } from '@angular/core';

const PROD_API_URL = 'https://final-tq59.onrender.com/api';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => {
    if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
      return PROD_API_URL;
    }
    return PROD_API_URL;
  },
});
