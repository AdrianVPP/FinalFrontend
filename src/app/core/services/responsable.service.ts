import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '@core/config/api.config';

export interface Responsable {
  id?: number;
  nombre: string;
  cargo: string;
  ci: string;
  expedido: string;
  estado: string; // 'ACTIVO' | 'INACTIVO'
  oficinaId: number;
}

@Injectable({ providedIn: 'root' })
export class ResponsableService {
  private http = inject(HttpClient);
  private baseUrl = inject(API_BASE_URL);

  listarPorOficina(oficinaId: number): Observable<Responsable[]> {
    return this.http.get<Responsable[]>(`${this.baseUrl}/responsables?oficinaId=${oficinaId}`);
  }
}
