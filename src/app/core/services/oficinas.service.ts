import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';

// 1. La interfaz DEBE tener la palabra 'export'
export interface Oficina {
  id?: number;
  codigo: number;
  nombre: string;
  observacion: string;
  activo: boolean;
}

// 2. La clase DEBE tener la palabra 'export'
@Injectable({ providedIn: 'root' })
export class OficinaService {
  private http = inject(HttpClient);
  private baseUrl = inject(API_BASE_URL);

  listar(): Observable<Oficina[]> {
    return this.http.get<Oficina[]>(`${this.baseUrl}/oficinas`);
  }

  crear(oficina: Oficina): Observable<Oficina> {
    return this.http.post<Oficina>(`${this.baseUrl}/oficinas`, oficina);
  }
}
