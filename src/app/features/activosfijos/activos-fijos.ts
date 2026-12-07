import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { Location, CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { DraggableDirective } from '../../shared/draggable.directive';
import { OficinaService } from '../../core/services/oficinas.service';
import { ResponsableService } from '../../core/services/responsable.service';
import { debounceTime, merge } from 'rxjs';

type Modo = 'consulta' | 'nuevo' | 'modificar';
type EstadoReg = 'ELABORADO' | 'APROBADO';

export interface AuxiliarItem {
  id: number | string;
  descripcion: string;
}

export interface GrupoItem {
  id: number | string;
  descripcion: string;
  vidaUtil: number;
  deprecia: boolean;
  actualiza: boolean;
  auxiliares?: any[];
}

export interface ResponsableItem {
  id: number | string;
  nombre: string;
  cargo: string;
  ci?: string;
  expedido?: string;
  estado?: string;
  oficinaId: number | string | null;
}

export interface OficinaItem {
  id: number | string;
  codigo: string;
  nombre: string;
  descripcion: string;
  estado: string;
  responsables?: ResponsableItem[];
}

@Component({
  selector: 'app-activos-fijos',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, CommonModule, DraggableDirective],
  templateUrl: './activos-fijos.html',
  styleUrl: './activos-fijos.scss',
})
export class ActivosFijosComponent {
  private fb = inject(FormBuilder);
  private location = inject(Location);
  private http = inject(HttpClient);
  private oficinaService = inject(OficinaService);
  private responsableService = inject(ResponsableService);
  // Variables para los filtros de búsqueda
  filtroGrupo: any = null;
  filtroAuxiliar: any = null;
  filtroOficina: any = null;
  filtroResponsable: any = null;
  filtroCodigo: string = '';
  filtroCosto: string = '';
  filtroEstado: string = '';

// Debe ser así:
  private readonly api = 'https://final-tq59.onrender.com/api/v1';
  // ───────────── SEÑALES PARA LOS CATÁLOGOS ─────────────
  readonly grupos = signal<GrupoItem[]>([]);
  readonly auxiliares = signal<AuxiliarItem[]>([]);
  readonly oficinas = signal<OficinaItem[]>([]);
  readonly responsables = signal<ResponsableItem[]>([]);
  readonly orgsFinanciadores = signal<{ codigo: string; nombre: string; sigla?: string }[]>([
    { codigo: '111', nombre: 'Tesoro General de la Nación', sigla: 'TGN' },
    { codigo: '112', nombre: 'Tesoro General de la Nación - Papeles', sigla: 'TGN-P' },
    {
      codigo: '113',
      nombre: 'Tesoro General de la Nación - Coparticipación Tributaria',
      sigla: 'TGN-CT',
    },
    { codigo: '114', nombre: 'Recursos de Contravalor', sigla: 'RECON' },
    { codigo: '115', nombre: 'Donaciones - HIPC II', sigla: 'DON-HIPC' },
    { codigo: '116', nombre: 'T.G.N. - Fondo de Compensación Departamental', sigla: 'TGN-FCOMP' },
    {
      codigo: '117',
      nombre: 'T.G.N.-Impuesto Especial a los Hidrocarburos y sus Derivados',
      sigla: 'TGN-IEHD',
    },
    { codigo: '119', nombre: 'T.G.N. - Impuesto Directo a los Hidrocarburos', sigla: 'TGN - IDH' },
    { codigo: '120', nombre: 'T.G.N. - Impuesto a la Participación en Juegos', sigla: 'TGN - IPJ' },
    { codigo: '129', nombre: 'Otros Organismos Financiadores del Gobierno', sigla: 'OT-GOB' },
    {
      codigo: '210',
      nombre: 'Rec.Específ. de Municipalidades e Indígena Originario Campes',
      sigla: 'RECESPMUN',
    },
    { codigo: '220', nombre: 'Regalías', sigla: 'REG' },
    { codigo: '230', nombre: 'Otros Recursos Específicos', sigla: 'OTPRO' },
    { codigo: '314', nombre: 'Corporación Andina de Fomento', sigla: 'CAF' },
    { codigo: '411', nombre: 'Banco Interamericano de Desarrollo', sigla: 'BID' },
    { codigo: '412', nombre: 'Banco Internacional de Reconstrucción y Fomento', sigla: 'BIRF' },
    {
      codigo: '413',
      nombre: 'Fondo Financiero para el Desarrollo de la Cuenca del Plata',
      sigla: 'FONPLATA',
    },
    { codigo: '513', nombre: 'Agencia de los EE.UU. para el Desarrollo', sigla: 'USAID' },
    {
      codigo: '515',
      nombre: 'Agencia  Suiza para el  Desarrollo y la Cooperación',
      sigla: 'COSUDE',
    },
    { codigo: '719', nombre: 'Organismos Financiadores Externos no Determinados', sigla: 'ND-EXT' },
    { codigo: '997', nombre: 'Otros Organismos Financiadores Multilaterales', sigla: 'OT-MUL' },
    { codigo: '998', nombre: 'Otros Organismos Financiadores Bilaterales', sigla: 'OT-BIL' },
  ]);
  readonly estadosActivo = ['Bueno', 'Regular', 'Malo'];
  readonly meses = [
    'ENERO',
    'FEBRERO',
    'MARZO',
    'ABRIL',
    'MAYO',
    'JUNIO',
    'JULIO',
    'AGOSTO',
    'SEPTIEMBRE',
    'OCTUBRE',
    'NOVIEMBRE',
    'DICIEMBRE',
  ];

  // ───────────── Formulario ─────────────
  private defaults() {
    return {
      id: null as number | null,
      codigo: '',
      codigoAdi: '',
      dia: '00',
      mes: '00',
      anio: '0000',
      indiceUfv: '0.00000',
      descripcion: '',
      grupoId: null as number | string | null,
      auxiliarId: null as number | string | null,
      oficinaId: null as number | string | null,
      responsableId: null as number | string | null,
      cargo: '',
      estadoActivo: '',
      observaciones: '',
      depreciar: false,
      actualizar: false,
      idBien: '',
      orgFinanciador: '',
      nroConvenio: '',
      costoInicial: 0,
      depAcuInicial: 0,
      factorActual: 1,
      valorActual: 0,
      vidaAnios: 0,
      vidaDias: 0,
      porcDep: 0,
      depGestion: 0,
      depAcumulada: 0,
      valorNeto: 0,
      calcDia: '06',
      calcMes: '12',
      calcAnio: '2026',
      ufv: '0.00000',
    };
  }

  readonly form = this.fb.nonNullable.group(this.defaults());

  // ───────────── Estado de pantalla ─────────────
  modo = signal<Modo>('consulta');
  estadoReg = signal<EstadoReg>('ELABORADO');
  incEspecial = signal(false);
  registros = signal<any[]>([]);
  idx = signal(-1);
  agotado = signal(false);
  aviso = signal('');
  dialogoDuplicar = signal(false);
  dialogoBuscar = signal(false);
  ufvManual = signal(false);
  nuevoCodigo = '';
  resultadosBusqueda: any[] = [];

  private local = false;
  private memoria: any[] = [];
  private seq = 1;

  hayReg = computed(() => this.idx() >= 0);
  editando = computed(() => this.modo() !== 'consulta');
  puedeModificar = computed(() => !this.editando() && this.hayReg());
  puedeEliminar = computed(
    () => !this.editando() && this.hayReg() && this.estadoReg() === 'ELABORADO',
  );
  puedeAprobar = computed(
    () => !this.editando() && this.hayReg() && this.estadoReg() === 'ELABORADO',
  );
  esPrimero = computed(() => this.idx() <= 0);
  esUltimo = computed(() => this.idx() >= this.registros().length - 1);

  private readonly calculados = [
    'valorActual',
    'depGestion',
    'depAcumulada',
    'valorNeto',
    'cargo',
    'vidaDias',
    'factorActual',
  ];
  private readonly literales = [
    'descripcion',
    'estadoActivo',
    'observaciones',
    'idBien',
    'orgFinanciador',
    'nroConvenio',
  ];

  constructor() {
    this.form.valueChanges.subscribe(() => this.calcular());

    const c = this.form.controls;
    merge(c.dia.valueChanges, c.mes.valueChanges, c.anio.valueChanges)
      .pipe(debounceTime(400))
      .subscribe(() => this.cargarUfvIncorporacion());
    merge(c.calcDia.valueChanges, c.calcMes.valueChanges, c.calcAnio.valueChanges)
      .pipe(debounceTime(400))
      .subscribe(() => this.cargarUfvCalculo());

    this.cargarCatalogos();
    this.aplicarModo();
    this.recargar();
  }

  mesNombre() {
    return this.meses[(Number(this.form.getRawValue().calcMes) || 1) - 1] ?? '';
  }

  private aplicarModo() {
    const ctrls = this.form.controls as Record<string, any>;
    for (const k of Object.keys(ctrls)) {
      let editable = this.editando();
      if (this.calculados.includes(k) || k === 'id') editable = false;
      if ((k === 'ufv' || k === 'indiceUfv') && !this.ufvManual()) editable = false;
      if (this.modo() === 'modificar') {
        if (k === 'codigo') editable = false;
        if (this.estadoReg() === 'APROBADO' && !this.literales.includes(k)) editable = false;
      }
      if (k.startsWith('calc')) editable = true;
      editable ? ctrls[k].enable({ emitEvent: false }) : ctrls[k].disable({ emitEvent: false });
    }
  }

  nuevo() {
    const h = new Date();
    this.form.reset(
      {
        ...this.defaults(),
        dia: this.p2(h.getDate()),
        mes: this.p2(h.getMonth() + 1),
        anio: String(h.getFullYear()),
      },
      { emitEvent: false },
    );
    this.estadoReg.set('ELABORADO');
    this.incEspecial.set(false);
    this.auxiliares.set([]);
    this.responsables.set([]);
    this.modo.set('nuevo');
    this.aplicarModo();
    this.hoy();
    this.cargarUfvIncorporacion();
  }

  modificar() {
    if (!this.puedeModificar()) return;
    this.modo.set('modificar');
    this.aplicarModo();
  }

  cancelar() {
    this.modo.set('consulta');
    this.aviso.set('');
    if (this.idx() >= 0) this.mostrar(this.idx());
    else {
      this.form.reset(this.defaults(), { emitEvent: false });
      this.responsables.set([]);
      this.aplicarModo();
    }
  }

  guardar() {
    const err = this.validar();
    if (err) {
      this.avisar(err);
      return;
    }

    const raw = this.form.getRawValue();
    const esNuevo = this.modo() === 'nuevo';
    if (esNuevo && this.registros().some((r) => r.codigo === raw.codigo)) {
      this.avisar('El código ya existe, no puede repetirse');
      return;
    }
    const body = { ...raw, estado: this.estadoReg(), incEspecial: this.incEspecial() };

    if (this.local) {
      const reg = { ...body, id: esNuevo ? this.seq++ : raw.id };
      this.memoria = esNuevo
        ? [...this.memoria, reg]
        : this.memoria.map((m) => (m.id === reg.id ? reg : m));
      this.finGuardar(reg.id as number);
      return;
    }
    const req = esNuevo
      ? this.http.post<any>(`${this.api}/activos`, body)
      : this.http.put<any>(`${this.api}/activos/${raw.id}`, body);
    req.subscribe({
      next: (r) => this.finGuardar(r.id),
      error: (e) => this.avisar(e?.status === 409 ? 'El código ya existe' : 'No se pudo guardar'),
    });
  }

  private finGuardar(id: number) {
    this.modo.set('consulta');
    this.aviso.set('');
    this.aplicarModo();
    this.recargar(id);
  }

  private validar(): string {
    const v = this.form.getRawValue();
    if (!v.codigo.trim()) return 'Debe ingresar el código del activo';
    if (!(Number(v.dia) > 0 && Number(v.mes) > 0 && Number(v.anio) > 1900))
      return 'Fecha de incorporación inválida';
    if (!v.descripcion.trim()) return 'El activo debe tener necesariamente una descripcion.';
    if (!v.grupoId) return 'Debe seleccionar un grupo contable';
    if (!v.auxiliarId) return 'Debe seleccionar un auxiliar';
    if (!v.oficinaId) return 'Debe seleccionar una oficina';
    if (!v.responsableId) return 'Debe seleccionar un responsable';
    if (!v.estadoActivo) return 'Debe seleccionar el estado del activo';
    if (!v.orgFinanciador) return 'Debe seleccionar un Organismo Financiador';
    if (!(Number(v.costoInicial) > 0)) return 'El costo inicial debe ser mayor a 0';
    return '';
  }

  duplicar() {
    if (!this.hayReg() || this.editando()) return;
    this.nuevoCodigo = '';
    this.dialogoDuplicar.set(true);
  }

  aceptarDuplicar() {
    const cod = this.nuevoCodigo.trim();
    if (!cod) return;
    if (this.registros().some((r) => r.codigo === cod)) {
      this.avisar('El código no puede repetirse');
      return;
    }
    this.dialogoDuplicar.set(false);
    this.form.patchValue({ id: null, codigo: cod }, { emitEvent: false });
    this.estadoReg.set('ELABORADO');
    this.incEspecial.set(false);
    this.modo.set('nuevo');
    this.aplicarModo();
  }

  abrirBuscar() {
    if (this.editando()) return;
    this.dialogoBuscar.set(true);
  }

  cerrarBuscar() {
    this.dialogoBuscar.set(false);
  }

  ejecutarBusqueda() {
    let resultados = this.registros();

    // Filtrar por Grupo
    if (this.filtroGrupo) {
      resultados = resultados.filter((r) => String(r.grupoId) === String(this.filtroGrupo));
    }

    // Filtrar por Auxiliar
    if (this.filtroAuxiliar) {
      resultados = resultados.filter((r) => String(r.auxiliarId) === String(this.filtroAuxiliar));
    }

    // Filtrar por Oficina
    if (this.filtroOficina) {
      resultados = resultados.filter((r) => String(r.oficinaId) === String(this.filtroOficina));
    }

    // Filtrar por Responsable
    if (this.filtroResponsable) {
      resultados = resultados.filter(
        (r) => String(r.responsableId) === String(this.filtroResponsable),
      );
    }

    // Filtrar por Código
    if (this.filtroCodigo.trim()) {
      resultados = resultados.filter((r) => r.codigo.includes(this.filtroCodigo.trim()));
    }

    // Filtrar por Costo
    if (this.filtroCosto) {
      resultados = resultados.filter((r) => String(r.costoInicial) === this.filtroCosto);
    }

    // Filtrar por Estado
    if (this.filtroEstado) {
      resultados = resultados.filter((r) => r.estado === this.filtroEstado);
    }

    // Asignar los resultados a la tabla
    this.resultadosBusqueda = resultados;

    // Si quieres cerrar el diálogo después de buscar, descomenta esta línea:
    // this.cerrarBuscar();
  }

  limpiarFiltro() {
    this.filtroGrupo = null;
    this.filtroAuxiliar = null;
    this.filtroOficina = null;
    this.filtroResponsable = null;
    this.filtroCodigo = '';
    this.filtroCosto = '';
    this.filtroEstado = '';
    this.resultadosBusqueda = []; // Limpia la tabla
  }
  eliminar() {
    if (this.estadoReg() === 'APROBADO') {
      this.avisar('Un activo APROBADO no se elimina');
      return;
    }
    if (!this.puedeEliminar() || !confirm('¿Eliminar este activo?')) return;
    const id = this.form.getRawValue().id;
    if (this.local) {
      this.memoria = this.memoria.filter((m) => m.id !== id);
      this.recargar();
      return;
    }
    this.http.delete(`${this.api}/activos/${id}`).subscribe({
      next: () => this.recargar(),
      error: () => this.avisar('No se pudo eliminar'),
    });
  }

  aprobar() {
    if (!this.puedeAprobar()) return;
    if (!confirm('Se aprobará el registro de forma definitiva. ¿Verificó la información?')) return;
    const id = this.form.getRawValue().id as number;
    if (this.local) {
      this.memoria = this.memoria.map((m) => (m.id === id ? { ...m, estado: 'APROBADO' } : m));
      this.recargar(id);
      return;
    }
    this.http.post(`${this.api}/activos/${id}/aprobar`, {}).subscribe({
      next: () => this.recargar(id),
      error: () => this.avisar('No se pudo aprobar'),
    });
  }

  cerrarVentana() {
    this.location.back();
  }

  primero() {
    this.mostrar(0);
  }
  anterior() {
    this.mostrar(Math.max(0, this.idx() - 1));
  }
  siguiente() {
    this.mostrar(Math.min(this.registros().length - 1, this.idx() + 1));
  }
  ultimo() {
    this.mostrar(this.registros().length - 1);
  }

  private mostrar(i: number) {
    const r = this.registros()[i];
    if (!r) return;
    this.idx.set(i);
    this.form.patchValue(r, { emitEvent: false });
    this.estadoReg.set(r.estado ?? 'ELABORADO');
    this.incEspecial.set(!!r.incEspecial);
    if (r.grupoId) this.cargarAuxiliares(r.grupoId);
    if (r.oficinaId) this.cargarResponsablesOficina(r.oficinaId, r.responsableId);
    else this.responsables.set([]);
    this.aplicarModo();
    this.hoy();
  }

  private recargar(selId?: number) {
    if (this.local) {
      this.aplicarLista(this.memoria, selId);
      return;
    }
    this.http.get<any[]>(`${this.api}/activos`).subscribe({
      next: (l) => this.aplicarLista(l, selId),
      error: () => {
        this.local = true;
        this.aplicarLista(this.memoria, selId);
      },
    });
  }

  private aplicarLista(l: any[], selId?: number) {
    this.registros.set(l);
    const i = selId ? l.findIndex((x) => x.id === selId) : l.length - 1;
    if (i >= 0) this.mostrar(i);
    else {
      this.idx.set(-1);
      this.form.reset(this.defaults(), { emitEvent: false });
      this.estadoReg.set('ELABORADO');
      this.incEspecial.set(false);
      this.responsables.set([]);
      this.aplicarModo();
    }
  }

  private normalizarResponsables(raw: any[], oficinaId: number | string | null): ResponsableItem[] {
    return (Array.isArray(raw) ? raw : [])
      .map((r: any) => ({
        id: r?.id ?? r?.codigo ?? '',
        nombre: String(r?.nombre ?? '').trim(),
        cargo: String(r?.cargo ?? '').trim(),
        ci: String(r?.ci ?? '').trim(),
        expedido: String(r?.expedido ?? '').trim(),
        estado: String(r?.estado ?? (r?.activo === false ? 'INACTIVO' : 'ACTIVO')).toUpperCase(),
        oficinaId: r?.oficinaId ?? r?.oficina?.id ?? oficinaId,
      }))
      .filter((r) => r.nombre !== '');
  }

  private cargarCatalogos(): void {
    const normGrupo = (l: any[] = []): GrupoItem[] =>
      (Array.isArray(l) ? l : []).map((x: any) => ({
        ...x,
        id: x?.id ?? x?.codcont ?? x?.codigo ?? '',
        descripcion: String(x?.descripcion ?? x?.nombre ?? '').trim(),
        vidaUtil: Number(x?.vidaUtil) || 0,
        deprecia: !!x?.deprecia,
        actualiza: !!x?.actualiza,
      }));

    const normOficina = (l: any[] = []): OficinaItem[] =>
      (Array.isArray(l) ? l : []).map((o: any) => {
        const id = o?.id ?? o?.codigo ?? '';
        const nombre = String(o?.nombre ?? o?.descripcion ?? '').trim();
        return {
          id,
          codigo: String(o?.codigo ?? o?.id ?? '').trim(),
          nombre,
          descripcion: nombre,
          estado: String(o?.estado ?? (o?.activo === false ? 'INACTIVO' : 'ACTIVO')).toUpperCase(),
          responsables: Array.isArray(o?.responsables)
            ? this.normalizarResponsables(o.responsables, id)
            : [],
        };
      });

    this.http.get<any>(`${this.api}/grupos-contables`).subscribe({
      next: (res: any) => {
        const lista = Array.isArray(res) ? res : (res?.content ?? res?.data ?? []);
        this.grupos.set(normGrupo(lista));
      },
      error: (err: any) => console.error('Error al cargar grupos', err),
    });

    this.oficinaService.listar().subscribe({
      next: (res: any) => {
        const lista = Array.isArray(res) ? res : (res?.content ?? res?.data ?? []);
        const normalizadas = normOficina(lista);
        this.oficinas.set(normalizadas);

        const ofActual = this.form.getRawValue().oficinaId;
        if (ofActual) {
          this.cargarResponsablesOficina(ofActual, this.form.getRawValue().responsableId);
        }
      },
      error: (err: any) => console.error('Error al cargar oficinas', err),
    });
  }

  private cargarAuxiliares(grupoId: number | string | null) {
    if (!grupoId) {
      this.auxiliares.set([]);
      return;
    }

    this.http.get<any>(`${this.api}/grupos-contables/${grupoId}`).subscribe({
      next: (grupoData: any) => {
        const listaAux =
          grupoData?.auxiliares ?? grupoData?.auxiliarList ?? grupoData?.auxiliaresDto ?? [];
        const auxiliaresNormalizados: AuxiliarItem[] = (
          Array.isArray(listaAux) ? listaAux : []
        ).map((x: any) => ({
          id: x?.id ?? x?.codaux ?? x?.codigo ?? x?.codAux ?? '',
          descripcion: String(
            x?.descripcion ?? x?.nombre ?? x?.nombreAuxiliar ?? x?.nombre_auxiliar ?? '',
          ).trim(),
        }));
        this.auxiliares.set(auxiliaresNormalizados);
      },
      error: (err: any) => {
        console.error('Error al cargar auxiliares del grupo', err);
        this.auxiliares.set([]);
      },
    });
  }

  private cargarResponsablesOficina(
    oficinaId: number | string | null,
    responsableSeleccionar?: number | string | null,
  ) {
    if (!oficinaId) {
      this.responsables.set([]);
      this.form.patchValue({ responsableId: null, cargo: '' }, { emitEvent: false });
      return;
    }

    const ofLocal = this.oficinas().find((o) => String(o.id) === String(oficinaId));
    const listaNorm = ofLocal?.responsables ?? [];

    this.responsables.set(listaNorm);

    const match =
      responsableSeleccionar != null && responsableSeleccionar !== ''
        ? listaNorm.find((r) => String(r.id) === String(responsableSeleccionar))
        : undefined;

    this.form.patchValue(
      {
        responsableId: match ? match.id : null,
        cargo: match ? match.cargo : '',
      },
      { emitEvent: false },
    );
  }

  onGrupoChange() {
    const id = this.form.getRawValue().grupoId;
    const g = this.grupos().find((x) => String(x.id) === String(id));
    if (g) {
      const vida = Number(g.vidaUtil) || 0;
      this.form.patchValue({
        auxiliarId: null,
        vidaAnios: vida,
        porcDep: vida > 0 ? +(100 / vida).toFixed(2) : 0,
        depreciar: !!g.deprecia,
        actualizar: !!g.actualiza,
      });
    }
    this.cargarAuxiliares(id);
  }

  onOficinaChange() {
    const id = this.form.getRawValue().oficinaId;
    this.cargarResponsablesOficina(id, null);
  }

  onResponsableChange() {
    const id = this.form.getRawValue().responsableId;
    const r = this.responsables().find((x) => String(x.id) === String(id));
    this.form.patchValue({ cargo: r?.cargo ?? '' });
  }

  hoy() {
    const d = new Date();
    this.form.patchValue(
      {
        calcDia: this.p2(d.getDate()),
        calcMes: this.p2(d.getMonth() + 1),
        calcAnio: String(d.getFullYear()),
      },
      { emitEvent: false },
    );
    this.cargarUfvCalculo();
  }

  private iso(d: Date) {
    return `${d.getFullYear()}-${this.p2(d.getMonth() + 1)}-${this.p2(d.getDate())}`;
  }

  private cargarUfv(fecha: Date, campo: 'indiceUfv' | 'ufv') {
    this.http.get<{ indice: number }>(`${this.api}/ufv?fecha=${this.iso(fecha)}`).subscribe({
      next: (r) => {
        this.form.patchValue({ [campo]: Number(r.indice).toFixed(5) }, { emitEvent: false });
        this.calcular();
      },
      error: () => {
        this.ufvManual.set(true);
        this.aplicarModo();
        this.calcular();
      },
    });
  }

  private cargarUfvIncorporacion() {
    const v = this.form.getRawValue();
    if (!(Number(v.dia) > 0 && Number(v.mes) > 0 && Number(v.anio) > 1900)) return;
    this.cargarUfv(new Date(+v.anio, +v.mes - 1, +v.dia), 'indiceUfv');
  }

  private cargarUfvCalculo() {
    const v = this.form.getRawValue();
    this.cargarUfv(new Date(+v.calcAnio, +v.calcMes - 1, +v.calcDia), 'ufv');
  }

  private p2 = (n: number) => String(n).padStart(2, '0');
  private r2 = (n: number) => Math.round(n * 100) / 100;
  private dias(a: Date, b: Date) {
    return (
      Math.floor(
        (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
          Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
          86400000,
      ) + 1
    );
  }

  calcular() {
    const v = this.form.getRawValue();
    if (!(Number(v.dia) > 0 && Number(v.mes) > 0 && Number(v.anio) > 1900)) return;
    const inc = new Date(+v.anio, +v.mes - 1, +v.dia);
    const cal = new Date(+v.calcAnio, +v.calcMes - 1, +v.calcDia);
    if (isNaN(+inc) || isNaN(+cal) || cal < inc) return;

    const costo = Number(v.costoInicial) || 0;
    const vida = Number(v.vidaAnios) || 0;
    const tasa = (Number(v.porcDep) || 0) / 100;
    const ufvI = Number(v.indiceUfv) || 0;
    const ufvC = Number(v.ufv) || 0;

    const factor = v.actualizar && ufvI > 0 && ufvC > 0 ? +(ufvC / ufvI).toFixed(6) : 1;
    const valorActual = this.r2(costo * factor);
    const diasTot = this.dias(inc, cal);
    const diasVida = Math.round(vida * 365);
    const iniGestion = new Date(cal.getFullYear(), 0, 1);
    const diasGest = this.dias(inc > iniGestion ? inc : iniGestion, cal);

    let depGest = 0;
    let depAcum = Number(v.depAcuInicial) || 0;
    if (v.depreciar && vida > 0) {
      depGest = this.r2((valorActual * tasa * Math.min(diasGest, diasVida)) / 365);
      depAcum += this.r2((valorActual * tasa * Math.min(diasTot, diasVida)) / 365);
    }
    depAcum = Math.min(depAcum, Math.max(0, valorActual - 1));
    this.agotado.set(!!v.depreciar && vida > 0 && diasTot >= diasVida);

    this.form.patchValue(
      {
        factorActual: factor,
        valorActual,
        depGestion: depGest,
        depAcumulada: this.r2(depAcum),
        valorNeto: this.r2(valorActual - depAcum),
        vidaDias: diasTot,
      },
      { emitEvent: false },
    );
  }

  avisoTipo = signal<'error' | 'info'>('error');

  private avisar(msg: string, tipo: 'error' | 'info' = 'error') {
    this.avisoTipo.set(tipo);
    this.aviso.set(msg);
    setTimeout(() => this.aviso.set(''), 4000);
  }
}
