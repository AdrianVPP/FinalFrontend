import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class GrupoService {
  private readonly apiUrl = 'https://final-tq59.onrender.com/api/v1/grupos-contables';
  constructor(private http: HttpClient) {}

  listarGrupos(): Observable<any> {
    return this.http.get(this.apiUrl);
  }

  crearGrupo(grupo: any): Observable<any> {
    return this.http.post(this.apiUrl, grupo);
  }

  actualizarGrupo(id: number, grupo: any): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, grupo);
  }

  eliminarGrupo(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }
  // En tu grupo.service.ts, agrega:
  eliminarAuxiliar(codcont: number, codigoAuxiliar: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${codcont}/auxiliares/${codigoAuxiliar}`);
  }
}
