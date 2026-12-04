import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { GrupoService } from '../../core/services/grupo.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface FilaAuxiliar {
  codigo: number | string;
  nombreAuxiliar: string;
}

@Component({
  selector: 'app-grupos',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './grupos.html',
  styleUrl: './grupos.scss',
})
export class GruposComponent implements OnInit {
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
      depreciar: Boolean(g?.depreciar ?? g?.DEPRECIAR ?? g?.deprecia ?? false),
      actualizar: Boolean(g?.actualizar ?? g?.ACTUALIZAR ?? g?.actualiza ?? false),
      auxiliares: this.completarSieteFilas(rawAux),
    };
  }

  // Carga los grupos. Si se pasa codcontSeleccionar, vuelve a seleccionar ese grupo
  // (en vez de saltar siempre al primero).
  cargarGrupos(codcontSeleccionar?: any) {
    this.cargandoGrupos = true;
    this.grupoService.listarGrupos().subscribe({
      next: (data) => {
        const arreglo = Array.isArray(data) ? data : (data?.content ?? data?.data ?? []);
        this.listaGrupos = arreglo.map((g: any) => this.normalizarGrupo(g));
        this.cargandoGrupos = false;
        this.modoEdicion = 'VIEW';

        if (this.listaGrupos.length > 0) {
          const sel =
            this.listaGrupos.find(
              (g) =>
                codcontSeleccionar !== undefined &&
                codcontSeleccionar !== '' &&
                String(g.codcont) === String(codcontSeleccionar),
            ) ?? this.listaGrupos[0];
          this.onNombreChange(sel.nombre);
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
        depreciar: Boolean(grupoSeleccionado.depreciar),
        actualizar: Boolean(grupoSeleccionado.actualizar),
        auxiliares: this.completarSieteFilas(grupoSeleccionado.auxiliares),
      };
      this.filaSeleccionadaIdx = 0;
      this.cdRef.detectChanges();
    }
  }

  // Nuevo: habilita la creación de un nuevo auxiliar para el grupo seleccionado
  iniciarNuevoAuxiliar() {
    if (!this.nuevoGrupo.nombre) {
      alert('Seleccione primero un grupo contable');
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

  // Modificar: permite editar auxiliares/datos del grupo actual y habilita Guardar y Deshacer
  iniciarModificacion() {
    if (!this.nuevoGrupo.nombre) return;
    this.snapshotGrupo = JSON.parse(JSON.stringify(this.nuevoGrupo));
    this.modoEdicion = 'EDIT';
    this.nuevoGrupo.auxiliares = this.completarSieteFilas(this.nuevoGrupo.auxiliares);
    this.cdRef.detectChanges();
  }

  // Deshacer: cancela Nuevo o Modificar y restaura el estado previo
  deshacer() {
    if (!this.estaEditando) return;
    if (this.snapshotGrupo) {
      this.nuevoGrupo = this.normalizarGrupo(this.snapshotGrupo);
      this.snapshotGrupo = null;
    }
    this.modoEdicion = 'VIEW';
    this.cdRef.detectChanges();
  }

  // Guardar: valida duplicados, persiste y vuelve a modo lectura sin saltar de grupo
  guardarGrupo() {
    if (!this.estaEditando) return;
    if (!String(this.nuevoGrupo.nombre || '').trim()) {
      alert('Seleccione un grupo contable');
      return;
    }

    const auxiliaresLimpios = (this.nuevoGrupo.auxiliares || []).filter(
      (a: FilaAuxiliar) => String(a?.nombreAuxiliar ?? '').trim() !== '',
    );

    // Validación de auxiliares con el mismo nombre dentro del grupo
    const nombres = auxiliaresLimpios.map((a: FilaAuxiliar) =>
      String(a.nombreAuxiliar).trim().toLowerCase(),
    );
    if (new Set(nombres).size !== nombres.length) {
      alert('Ya se encuentra registrado este auxiliar');
      return;
    }

    const payload = {
      ...this.nuevoGrupo,
      auxiliares: auxiliaresLimpios,
    };

    const idGrupo = Number(this.nuevoGrupo.codcont);
    const peticion$ = idGrupo
      ? this.grupoService.actualizarGrupo(idGrupo, payload)
      : this.grupoService.crearGrupo(payload);

    peticion$.subscribe({
      next: () => {
        const codActual = this.nuevoGrupo.codcont;
        alert('Cambios guardados correctamente');
        this.snapshotGrupo = null;
        this.modoEdicion = 'VIEW';
        this.cargarGrupos(codActual);
      },
      error: (err: any) => {
        console.error(err);
        if (err.status === 409) {
          alert('Ya se encuentra registrado este auxiliar');
        } else {
          alert('Error al guardar');
        }
      },
    });
  }

  // Eliminar: elimina el auxiliar seleccionado si no tiene dependencias
  eliminarAuxiliarSeleccionado() {
    if (this.estaEditando) return;
    const aux = this.nuevoGrupo.auxiliares?.[this.filaSeleccionadaIdx];
    const codigoAux = Number(aux?.codigo);
    const idGrupo = Number(this.nuevoGrupo.codcont);

    if (!codigoAux || !String(aux?.nombreAuxiliar ?? '').trim()) {
      alert('Seleccione un auxiliar válido para eliminar');
      return;
    }

    if (!confirm(`¿Eliminar el auxiliar "${aux.nombreAuxiliar}"?`)) {
      return;
    }

    if (idGrupo) {
      this.grupoService.eliminarAuxiliar(idGrupo, codigoAux).subscribe({
        next: () => {
          alert('Auxiliar eliminado');
          this.cargarGrupos(idGrupo);
        },
        error: (err) => {
          console.error(err);
          alert(
            'No se puede eliminar el auxiliar (puede tener activos/bienes relacionados o error del servidor)',
          );
        },
      });
    }
  }

  // Salir: regresa al menú principal
  salir() {
    if (this.estaEditando && !confirm('Tiene cambios sin guardar. ¿Desea salir de todos modos?')) {
      return;
    }
    this.router.navigate(['/']);
  }
}
