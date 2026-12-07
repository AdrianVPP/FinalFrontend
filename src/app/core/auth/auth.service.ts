import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, of, tap, catchError } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';
import { Session } from '@core/models/session.model';

export interface LoginRequest {
  username: string;
  password: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);
  private readonly _session = signal<Session | null>(null);

  readonly session = this._session.asReadonly();
  readonly isAuthenticated = computed(() => this._session() !== null);

  login(credentials: LoginRequest): Observable<unknown> {
    // Mapeo exacto para Spring Boot
    const payload = {
      usuario: credentials.username,
      password: credentials.password,
    };

    return this.http.post(`${this.baseUrl}/auth/login`, payload).pipe(
      tap((): void => {
        // Si el backend responde 200 OK, guardamos la sesión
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
    // Si usas Signals: return this.isAuthenticated();
    // Si usas localStorage:
    return !!localStorage.getItem('usuario');
  }

  logout(): void {
    this._session.set(null);
  }
}
