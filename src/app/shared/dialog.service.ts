import { Injectable, signal } from '@angular/core';

interface EstadoDialogo {
  mensaje: string;
  tipo: 'aviso' | 'confirmar';
  resolver: (valor: boolean) => void;
}

/** Reemplaza alert() y confirm() por ventanas propias que se pueden mover. */
@Injectable({ providedIn: 'root' })
export class DialogService {
  readonly estado = signal<EstadoDialogo | null>(null);

  aviso(mensaje: string): Promise<void> {
    return new Promise((resolve) => {
      this.estado.set({ mensaje, tipo: 'aviso', resolver: () => resolve() });
    });
  }

  confirmar(mensaje: string): Promise<boolean> {
    return new Promise((resolve) => {
      this.estado.set({ mensaje, tipo: 'confirmar', resolver: resolve });
    });
  }

  cerrar(valor: boolean): void {
    const actual = this.estado();
    this.estado.set(null);
    actual?.resolver(valor);
  }
}
