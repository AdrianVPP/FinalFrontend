import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class DatosLocales {
  oficinas: any[] = [];
  responsables: any[] = [];
  activos: any[] = [];
  seqActivo = 1;
  private seq = 1;
  nextId() {
    return this.seq++;
  }
}
