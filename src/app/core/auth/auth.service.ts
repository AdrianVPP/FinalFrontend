import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, of, tap, catchError } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config'; // <-- Se importa desde tu config
import { Session } from '@core/models/session.model';

export interface LoginRequest {
  username: string;
  password: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  // Al ser una constante inyectable (provista en app.config o main.ts), se inyecta así:
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly _session = signal<Session | null>(null);

  readonly session = this._session.asReadonly();
  readonly isAuthenticated = computed(() => this._session() !== null);

  login(credentials: LoginRequest): Observable<unknown> {
    const DEMO_MODE = false;

    if (DEMO_MODE && credentials.username === 'admin' && credentials.password === 'admin') {
      this._session.set({
        usuario: 'admin',
        backups: 'None',
        entidad: { codigo: '143', nombre: 'Universidad Autónoma Tomás Frías' },
        unidad: { codigo: 'SIS', nombre: 'CARRERA DE INGENIERIA DE SISTEMAS' },
      });
      return of({});
    }

    // Mapeo para Spring Boot
    const payload = {
      usuario: credentials.username, // Si tu formulario usa 'username'
      password: credentials.password,
    };

    return this.http.post(`${this.baseUrl}/auth/login`, payload).pipe(
      tap((): void => {
        this._session.set({
          usuario: payload.usuario,
          backups: 'None',
          entidad: null,
          unidad: null,
        });
      }),
      catchError((error) => {
        console.error('Error en login:', error);
        throw error;
      }),
    );
  }

  isLoggedIn(): boolean {
    return !!localStorage.getItem('usuario');
  }

  logout(): void {
    this._session.set(null);
    localStorage.removeItem('usuario');
  }
}
