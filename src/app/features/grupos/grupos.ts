import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { GrupoService } from '../../core/services/grupo.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DraggableDirective } from '../../shared/draggable.directive';
import { DialogService } from '../../shared/dialog.service';

interface FilaAuxiliar {
  codigo: number | string;
  nombreAuxiliar: string;
}

@Component({
  selector: 'app-grupos',
  standalone: true,
  templateUrl: './grupos.html',
  styleUrl: './grupos.scss',
  imports: [CommonModule, FormsModule, DraggableDirective],
})
export class GruposComponent implements OnInit {
  private readonly dialogo = inject(DialogService);
  private readonly MIN_FILAS_AUXILIARES = 7;

  listaGrupos: any[] = [];
  cargandoGrupos: boolean = false;
  modoEdicion: 'VIEW' | 'NEW' | 'EDIT' = 'VIEW';
  filaSeleccionadaIdx: number = 0;

  private snapshotGrupo: any = null;

  nuevoGrupo: any = {
    codcont: '',
    nombre: '',
    vidautil: '',
    observ: '',
    depreciar: true,
    actualizar: true,
    usuar: 'admin',
    auxiliares: this.completarSieteFilas([]),
  };

  constructor(
    private grupoService: GrupoService,
    private router: Router,
    private cdRef: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.cargarGrupos();
  }

  get estaEditando(): boolean {
    return this.modoEdicion === 'NEW' || this.modoEdicion === 'EDIT';
  }

  private aBooleano(valor: any, defecto = false): boolean {
    if (valor === undefined || valor === null || valor === '') return defecto;
    if (typeof valor === 'boolean') return valor;
    if (typeof valor === 'number') return valor !== 0;
    const texto = String(valor).trim().toUpperCase();
    if (texto === 'T' || texto === 'TRUE' || texto === '1' || texto === 'S' || texto === 'SI') {
      return true;
    }
    if (texto === 'F' || texto === 'FALSE' || texto === '0' || texto === 'N' || texto === 'NO') {
      return false;
    }
    return defecto;
  }

  private construirAuxiliaresLimpios(): { codigo: number | null; nombreAuxiliar: string }[] {
    return (this.nuevoGrupo.auxiliares || [])
      .map((a: any) => {
        const codigoNum = Number(a?.codigo);
        return {
          codigo: Number.isFinite(codigoNum) && codigoNum > 0 ? codigoNum : null,
          nombreAuxiliar: String(a?.nombreAuxiliar ?? '').trim(),
        };
      })
      .filter((a: any) => a.nombreAuxiliar !== '');
  }

  private existeAuxiliarDuplicado(
    filas: FilaAuxiliar[],
    candidato: FilaAuxiliar,
    indiceActual?: number,
  ): boolean {
    const codigoNuevo = String(candidato.codigo ?? '').trim();
    const nombreNuevo = String(candidato.nombreAuxiliar ?? '')
      .trim()
      .toLowerCase();

    if (!codigoNuevo && !nombreNuevo) {
      return false;
    }

    return filas.some((fila, idx) => {
      if (indiceActual !== undefined && idx === indiceActual) {
        return false;
      }
      const codigoExistente = String(fila.codigo ?? '').trim();
      const nombreExistente = String(fila.nombreAuxiliar ?? '')
        .trim()
        .toLowerCase();

      const mismoCodigo = codigoNuevo !== '' && codigoExistente === codigoNuevo;
      const mismoNombre = nombreNuevo !== '' && nombreExistente === nombreNuevo;

      return mismoCodigo || mismoNombre;
    });
  }

  private completarSieteFilas(auxs: any[] = []): FilaAuxiliar[] {
    const filas: FilaAuxiliar[] = (Array.isArray(auxs) ? auxs : []).map((a: any) => ({
      codigo: a?.codigo ?? a?.CODIGO ?? a?.codaux ?? a?.codAux ?? '',
      nombreAuxiliar:
        a?.nombreAuxiliar ??
        a?.nombre_auxiliar ??
        a?.NOMBRE_AUXILIAR ??
        a?.nombre ??
        a?.NOMBRE ??
        '',
    }));

    while (filas.length < this.MIN_FILAS_AUXILIARES) {
      filas.push({ codigo: '', nombreAuxiliar: '' });
    }
    return filas;
  }

  private limpiarObservacion(valor: any): string {
    const texto = String(valor ?? '').trim();
    if (!texto || texto.toLowerCase() === 'string') {
      return '';
    }
    return String(valor ?? '');
  }

  private normalizarGrupo(g: any) {
    const rawAux = g?.auxiliares ?? g?.auxiliarList ?? g?.auxiliaresDto ?? g?.AUXILIARES ?? [];

    return {
      ...g,
      codcont: g?.codcont ?? g?.CODCONT ?? g?.codigo ?? g?.id ?? '',
      nombre: g?.nombre ?? g?.NOMBRE ?? '',
      vidautil: g?.vidautil ?? g?.VIDAUTIL ?? g?.vidaUtil ?? g?.vida_util ?? '',
      observ: g?.observ ?? g?.OBSERV ?? g?.observar ?? g?.OBSERVAR ?? g?.observaciones ?? '',
      depreciar: this.aBooleano(g?.depreciar ?? g?.DEPRECIAR ?? g?.deprecia, false),
      actualizar: this.aBooleano(g?.actualizar ?? g?.ACTUALIZAR ?? g?.actualiza, false),
      auxiliares: this.completarSieteFilas(rawAux),
    };
  }

  cargarGrupos(codcontSeleccionar?: any) {
    const codObjetivo =
      codcontSeleccionar !== undefined &&
      codcontSeleccionar !== null &&
      String(codcontSeleccionar).trim() !== ''
        ? String(codcontSeleccionar).trim()
        : String(this.nuevoGrupo?.codcont ?? '').trim();

    this.cargandoGrupos = true;
    this.grupoService.listarGrupos().subscribe({
      next: (data) => {
        const arreglo = Array.isArray(data) ? data : (data?.content ?? data?.data ?? []);
        this.listaGrupos = arreglo.map((g: any) => this.normalizarGrupo(g));
        this.cargandoGrupos = false;
        this.modoEdicion = 'VIEW';

        if (this.listaGrupos.length > 0) {
          const sel =
            this.listaGrupos.find((g) => {
              if (!codObjetivo) return false;
              const codItem = String(g.codcont ?? '').trim();
              if (codItem === codObjetivo) return true;
              const numItem = Number(codItem);
              const numObj = Number(codObjetivo);
              return Number.isFinite(numItem) && Number.isFinite(numObj) && numItem === numObj;
            }) ?? this.listaGrupos[0];

          this.nuevoGrupo = {
            ...sel,
            depreciar: this.aBooleano(sel.depreciar, false),
            actualizar: this.aBooleano(sel.actualizar, false),
            auxiliares: this.completarSieteFilas(sel.auxiliares),
          };
          this.filaSeleccionadaIdx = 0;
        }
        this.cdRef.detectChanges();
      },
      error: (error: any) => {
        console.error('Error:', error);
        this.cargandoGrupos = false;
        this.cdRef.detectChanges();
      },
    });
  }

  onNombreChange(nombreSeleccionado?: string) {
    if (this.estaEditando) return;

    const nombreBuscar = String(nombreSeleccionado ?? this.nuevoGrupo.nombre ?? '').trim();
    const grupoSeleccionado = this.listaGrupos.find(
      (g) => String(g.nombre).trim() === nombreBuscar,
    );

    if (grupoSeleccionado) {
      this.nuevoGrupo = {
        ...this.nuevoGrupo,
        codcont: grupoSeleccionado.codcont,
        nombre: grupoSeleccionado.nombre,
        vidautil: grupoSeleccionado.vidautil,
        observ: grupoSeleccionado.observ ?? grupoSeleccionado.observar ?? '',
        depreciar: this.aBooleano(grupoSeleccionado.depreciar, false),
        actualizar: this.aBooleano(grupoSeleccionado.actualizar, false),
        auxiliares: this.completarSieteFilas(grupoSeleccionado.auxiliares),
      };
      this.filaSeleccionadaIdx = 0;
      this.cdRef.detectChanges();
    }
  }

  onToggleCheckDirecto() {
    this.nuevoGrupo.depreciar = Boolean(this.nuevoGrupo.depreciar);
    this.nuevoGrupo.actualizar = Boolean(this.nuevoGrupo.actualizar);

    const idGrupo = Number(this.nuevoGrupo.codcont);
    if (!idGrupo || this.estaEditando) {
      return;
    }

    const payload = {
      ...this.nuevoGrupo,
      observ: this.limpiarObservacion(this.nuevoGrupo.observ),
      depreciar: this.nuevoGrupo.depreciar,
      actualizar: this.nuevoGrupo.actualizar,
      actualiza: this.nuevoGrupo.actualizar,
      auxiliares: this.construirAuxiliaresLimpios(),
    };

    this.grupoService.actualizarGrupo(idGrupo, payload).subscribe({
      next: () => {
        const idx = this.listaGrupos.findIndex((g) => Number(g.codcont) === idGrupo);
        if (idx >= 0) {
          this.listaGrupos[idx] = {
            ...this.listaGrupos[idx],
            depreciar: this.nuevoGrupo.depreciar,
            actualizar: this.nuevoGrupo.actualizar,
          };
        }
        this.cdRef.detectChanges();
      },
      error: (err: any) => {
        console.error(err);
        void this.dialogo.aviso('No se pudo actualizar el estado del checkbox');
      },
    });
  }

  iniciarNuevoAuxiliar() {
    if (!this.nuevoGrupo.nombre) {
      void this.dialogo.aviso('Seleccione primero un grupo contable');
      return;
    }
    this.snapshotGrupo = JSON.parse(JSON.stringify(this.nuevoGrupo));
    this.modoEdicion = 'NEW';

    const filasActuales: FilaAuxiliar[] = this.completarSieteFilas(this.nuevoGrupo.auxiliares);
    const codigosExistentes = filasActuales.map((f) => Number(f.codigo) || 0).filter((n) => n > 0);
    const siguienteCodigoAux =
      codigosExistentes.length > 0 ? Math.max(...codigosExistentes) + 1 : 1;

    const idxLibre = filasActuales.findIndex(
      (f) => String(f.nombreAuxiliar ?? '').trim() === '' && String(f.codigo ?? '').trim() === '',
    );

    if (idxLibre >= 0) {
      filasActuales[idxLibre] = { codigo: siguienteCodigoAux, nombreAuxiliar: '' };
      this.filaSeleccionadaIdx = idxLibre;
    } else {
      filasActuales.push({ codigo: siguienteCodigoAux, nombreAuxiliar: '' });
      this.filaSeleccionadaIdx = filasActuales.length - 1;
    }

    this.nuevoGrupo.auxiliares = filasActuales;
    this.cdRef.detectChanges();
  }

  iniciarModificacion() {
    if (!this.nuevoGrupo.nombre) return;
    this.snapshotGrupo = JSON.parse(JSON.stringify(this.nuevoGrupo));
    this.modoEdicion = 'EDIT';
    this.nuevoGrupo.auxiliares = this.completarSieteFilas(this.nuevoGrupo.auxiliares);
    this.cdRef.detectChanges();
  }

  deshacer() {
    if (!this.estaEditando) return;
    if (this.snapshotGrupo) {
      this.nuevoGrupo = this.normalizarGrupo(this.snapshotGrupo);
      this.snapshotGrupo = null;
    }
    this.modoEdicion = 'VIEW';
    this.cdRef.detectChanges();
  }

  guardarGrupo() {
    if (!this.estaEditando) return;
    if (!String(this.nuevoGrupo.nombre || '').trim()) {
      void this.dialogo.aviso('Seleccione un grupo contable');
      return;
    }

    const auxiliaresLimpios: FilaAuxiliar[] = (this.nuevoGrupo.auxiliares || [])
      .map((a: FilaAuxiliar) => ({
        codigo: a?.codigo ?? '',
        nombreAuxiliar: String(a?.nombreAuxiliar ?? '').trim(),
      }))
      .filter((a: FilaAuxiliar) => a.nombreAuxiliar !== '');

    for (let i = 0; i < auxiliaresLimpios.length; i++) {
      if (this.existeAuxiliarDuplicado(auxiliaresLimpios, auxiliaresLimpios[i], i)) {
        void this.dialogo.aviso('Ya se encuentra registrado este auxiliar');
        return;
      }
    }

    const codActual = this.nuevoGrupo.codcont;
    const nombreActual = this.nuevoGrupo.nombre;
    const depreciaActual = Boolean(this.nuevoGrupo.depreciar);
    const actualizaActual = Boolean(this.nuevoGrupo.actualizar);

    const payload = {
      ...this.nuevoGrupo,
      observ: this.limpiarObservacion(this.nuevoGrupo.observ),
      depreciar: depreciaActual,
      actualizar: actualizaActual,
      actualiza: actualizaActual,
      auxiliares: this.construirAuxiliaresLimpios(),
    };

    const idGrupo = Number(codActual);
    const peticion$ = idGrupo
      ? this.grupoService.actualizarGrupo(idGrupo, payload)
      : this.grupoService.crearGrupo(payload);

    peticion$.subscribe({
      next: () => {
        void this.dialogo.aviso('Cambios guardados correctamente');
        this.snapshotGrupo = null;
        this.modoEdicion = 'VIEW';

        const idx = this.listaGrupos.findIndex(
          (g) =>
            String(g.codcont ?? '').trim() === String(codActual ?? '').trim() ||
            String(g.nombre ?? '').trim() === String(nombreActual ?? '').trim(),
        );

        if (idx >= 0) {
          const grupoActualizado = {
            ...this.listaGrupos[idx],
            ...this.nuevoGrupo,
            codcont: this.listaGrupos[idx].codcont,
            nombre: this.listaGrupos[idx].nombre,
            depreciar: depreciaActual,
            actualizar: actualizaActual,
            auxiliares: this.completarSieteFilas(auxiliaresLimpios),
          };
          this.listaGrupos[idx] = grupoActualizado;
          this.nuevoGrupo = {
            ...grupoActualizado,
            auxiliares: this.completarSieteFilas(grupoActualizado.auxiliares),
          };
        }

        this.filaSeleccionadaIdx = 0;
        this.cdRef.detectChanges();
      },
      error: (err: any) => {
        console.error(err);
        if (err.status === 409) {
          void this.dialogo.aviso('Ya se encuentra registrado este auxiliar');
        } else {
          void this.dialogo.aviso('Error al guardar');
        }
      },
    });
  }

  async eliminarAuxiliarSeleccionado() {
    if (this.estaEditando) return;
    const aux = this.nuevoGrupo.auxiliares?.[this.filaSeleccionadaIdx];
    const codigoAux = Number(aux?.codigo);
    const idGrupo = Number(this.nuevoGrupo.codcont);

    if (!codigoAux || !String(aux?.nombreAuxiliar ?? '').trim()) {
      void this.dialogo.aviso('Seleccione un auxiliar válido para eliminar');
      return;
    }

    const confirmado = await this.dialogo.confirmar(
      `¿Eliminar el auxiliar "${aux.nombreAuxiliar}"?`,
    );
    if (!confirmado) {
      return;
    }

    if (idGrupo) {
      this.grupoService.eliminarAuxiliar(idGrupo, codigoAux).subscribe({
        next: () => {
          void this.dialogo.aviso('Auxiliar eliminado');
          this.cargarGrupos(idGrupo);
        },
        error: (err) => {
          console.error(err);
          void this.dialogo.aviso(
            'No se puede eliminar el auxiliar (puede tener activos/bienes relacionados o error del servidor)',
          );
        },
      });
    }
  }

  async salir() {
    if (this.estaEditando) {
      const salir = await this.dialogo.confirmar(
        'Tiene cambios sin guardar. ¿Desea salir de todos modos?',
      );
      if (!salir) {
        return;
      }
    }
    this.router.navigate(['/']);
  }
}
