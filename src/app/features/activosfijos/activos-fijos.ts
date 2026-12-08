import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { DraggableDirective } from '../../shared/draggable.directive'; // ← copia import y nombre EXACTOS de grupos.ts
import { catchError, debounceTime, map, merge, of, retry } from 'rxjs';
const API = 'https://final-tq59.onrender.com/api';
const URL_ACTIVOS = `${API}/activos-fijos`;
const URL_UFV = `${API}/ufv`;
const URL_OFICINAS = `${API}/oficinas`;
const URL_GRUPOS = `${API}/v1/grupos-contables`;

type Modo = 'consulta' | 'nuevo' | 'modificar';
type EstadoReg = 'ELABORADO' | 'APROBADO';

interface Opcion {
  id: number;
  descripcion: string;
}
interface RespCat {
  id: number;
  nombre: string;
  cargo: string;
  activo: boolean;
}
interface OfCat {
  id: number;
  descripcion: string;
  activo: boolean;
  responsables: RespCat[];
}
interface GrupoCat {
  id: number;
  descripcion: string;
  vidaUtil: number;
  deprecia: boolean;
  actualiza: boolean;
  auxiliares: Opcion[];
}
interface FormVal {
  id: number | null;
  codigo: string;
  codigoAdi: string;
  dia: string;
  mes: string;
  anio: string;
  indiceUfv: string;
  descripcion: string;
  grupoId: number | null;
  auxiliarId: number | null;
  oficinaId: number | null;
  responsableId: number | null;
  cargo: string;
  estadoActivo: string;
  observaciones: string;
  depreciar: boolean;
  actualizar: boolean;
  idBien: string;
  orgFinanciador: string;
  nroConvenio: string;
  costoInicial: string;
  depAcuInicial: string;
  factorActual: string;
  valorActual: string;
  vidaAnios: string;
  vidaDias: string;
  porcDep: string;
  depGestion: string;
  depAcumulada: string;
  valorNeto: string;
  calcDia: string;
  calcMes: string;
  calcAnio: string;
  ufv: string;
}
// ───────── Datos base: se usan cuando el servidor no devuelve datos válidos ─────────
const GRUPOS_BASE: { id: number; nombre: string; vida: number }[] = [
  { id: 1, nombre: 'EDIFICACIONES', vida: 40 },
  { id: 2, nombre: 'MUEBLES Y ENSERES DE OFICINA', vida: 10 },
  { id: 3, nombre: 'MAQUINARIA EN GENERAL', vida: 8 },
  { id: 4, nombre: 'EQUIPO MEDICO Y DE LABORATORIO', vida: 8 },
  { id: 5, nombre: 'EQUIPO DE COMUNICACIONES', vida: 8 },
  { id: 6, nombre: 'EQUIPO EDUCACIONAL Y RECREATIVO', vida: 8 },
  { id: 7, nombre: 'VEHICULOS AUTOMOTORES', vida: 5 },
  { id: 8, nombre: 'HERRAMIENTAS EN GENERAL', vida: 4 },
  { id: 9, nombre: 'EQUIPOS DE COMPUTACION', vida: 4 },
];
const NOMBRES_AUXILIARES = [
  'ADRIAN',
  'MARIA LOPEZ',
  'CARLOS MAMANI',
  'ANA FLORES',
  'JORGE QUISPE',
  'LUIS CONDORI',
  'ROSA VARGAS',
  'PEDRO CHOQUE',
  'LUCIA MENDOZA',
  'DIEGO ROJAS',
];
const OFICINAS_BASE: OfCat[] = [
  { id: 1, descripcion: 'DIRECCION GENERAL', activo: true, responsables: [
      { id: 9001, nombre: 'MARIA LOPEZ', cargo: 'DIRECTORA GENERAL', activo: true },
      { id: 9002, nombre: 'CARLOS MAMANI', cargo: 'ENCARGADO DE ACTIVOS', activo: true } ] },
  { id: 2, descripcion: 'ADMINISTRACION', activo: true, responsables: [
      { id: 9003, nombre: 'ANA FLORES', cargo: 'JEFE ADMINISTRATIVO', activo: true },
      { id: 9004, nombre: 'JORGE QUISPE', cargo: 'AUXILIAR ADMINISTRATIVO', activo: true } ] },
  { id: 3, descripcion: 'CONTABILIDAD', activo: true, responsables: [
      { id: 9005, nombre: 'LUIS CONDORI', cargo: 'CONTADOR', activo: true } ] },
  { id: 4, descripcion: 'SISTEMAS', activo: true, responsables: [
      { id: 9006, nombre: 'ROSA VARGAS', cargo: 'RESPONSABLE DE SISTEMAS', activo: true } ] },
];
@Component({
  selector: 'app-activos-fijos',
  standalone: true,
  imports: [ReactiveFormsModule, FormsModule, DraggableDirective],
  templateUrl: './activos-fijos.html',
  styleUrl: './activos-fijos.scss',
})
export class ActivosFijosComponent {
  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private router = inject(Router);
  private logGrupo = false; // ← agrégala aquí
  private cargarAuxiliares(grupoId: number | null) {
    if (grupoId == null) {
      this.auxiliares.set([]);
      return;
    }
    this.auxDeGrupo(grupoId, (l) => this.auxiliares.set(l));
  }
  nombreOficina(id: any) {
    return this.oficinasCat().find((o) => o.id === id)?.descripcion ?? '';
  }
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
  readonly estadosActivo = ['Bueno', 'Regular', 'Malo'];
  // Completa con el Clasificador Presupuestario vigente (el manual muestra también 112 y 113)
  readonly orgsFinanciadores = [
    { codigo: '111', nombre: 'Tesoro General de la Nación' },
    { codigo: '114', nombre: 'Recursos de Contravalor' },
    { codigo: '115', nombre: 'Donaciones - HIPC II' },
    { codigo: '116', nombre: 'T.G.N. - Fondo de Compensación Departamental' },
  ];

  // Campos azules del sistema original: nunca se editan
  private readonly bloqueados = [
    'id',
    'indiceUfv',
    'cargo',
    'depreciar',
    'actualizar',
    'depAcuInicial',
    'factorActual',
    'valorActual',
    'vidaAnios',
    'vidaDias',
    'porcDep',
    'depGestion',
    'depAcumulada',
    'valorNeto',
    'ufv',
  ];
  // Bloque "Calculados A": solo se usa en consulta
  private readonly bloqueCalc = ['calcDia', 'calcMes', 'calcAnio'];
  // En un activo APROBADO solo se modifican estos
  private readonly literales = [
    'ufv',
    'descripcion',
    'estadoActivo',
    'observaciones',
    'idBien',
    'orgFinanciador',
    'nroConvenio',
  ];

  // ───────── Formulario ─────────
  private p2(n: number | string) {
    return String(n).padStart(2, '0');
  }
  private num(x: unknown) {
    return Number(String(x ?? '').replace(',', '.')) || 0;
  }

  private fechaHoy() {
    const d = new Date();
    return {
      calcDia: this.p2(d.getDate()),
      calcMes: this.p2(d.getMonth() + 1),
      calcAnio: String(d.getFullYear()),
    };
  }

  private defaults(): FormVal {
    return {
      id: null,
      codigo: '',
      codigoAdi: '',
      dia: '00',
      mes: '00',
      anio: '0000',
      indiceUfv: '0.00000',
      descripcion: '',
      grupoId: null,
      auxiliarId: null,
      oficinaId: null,
      responsableId: null,
      cargo: '',
      estadoActivo: '',
      observaciones: '',
      depreciar: false,
      actualizar: false,
      idBien: '',
      orgFinanciador: '',
      nroConvenio: '',
      costoInicial: '0.00',
      depAcuInicial: '0.00',
      factorActual: '1.000000',
      valorActual: '',
      vidaAnios: '0.00',
      vidaDias: '0',
      porcDep: '0.00',
      depGestion: '0.00',
      depAcumulada: '',
      valorNeto: '',
      ...this.fechaHoy(),
      ufv: '0.00000',
    };
  }

  readonly form = this.fb.nonNullable.group(this.defaults());

  // ───────── Catálogos ─────────
  grupos = signal<GrupoCat[]>([]);
  auxiliares = signal<Opcion[]>([]);
  oficinasCat = signal<OfCat[]>([]);
  oficinaSel = signal<number | null>(null);

  oficinas = computed(() => this.oficinasCat().filter((o) => o.activo));
  oficinasTodas = computed(() => this.oficinasCat());
  responsables = computed(
    () =>
      this.oficinasCat()
        .find((o) => o.id === this.oficinaSel())
        ?.responsables.filter((r) => r.activo) ?? [],
  );

  // ───────── Estado de pantalla ─────────
  modo = signal<Modo>('consulta');
  estadoReg = signal<EstadoReg>('ELABORADO');
  incEspecial = signal(false);
  registros = signal<any[]>([]);
  idx = signal(-1);
  agotado = signal(false);
  ufvManual = signal(false);
  dialogo = signal<{ tipo: 'error' | 'info'; texto: string } | null>(null);
  confirmar = signal<{ texto: string; ok: () => void } | null>(null);

  dialogoDuplicar = signal(false);
  nuevoCodigo = '';

  dialogoTransfer = signal(false);
  trOficina = signal<number | null>(null);
  trResp = signal<number | null>(null);
  trResponsables = computed(
    () =>
      this.oficinasCat()
        .find((o) => o.id === this.trOficina())
        ?.responsables.filter((r) => r.activo) ?? [],
  );

  dialogoBuscar = signal(false);
  filtro = {
    grupoId: '',
    auxiliar: '',
    oficinaId: '',
    responsableId: '',
    codigo: '',
    costo: '',
    estadoRegistro: '',
  };
  resultados = signal<any[]>([]);
  elegido = signal<number | null>(null);
  auxCache = signal<Record<number, Opcion[]>>({}); // auxiliares por grupo, para mostrar sus nombres en la búsqueda

  respTodos = computed(() => this.oficinasCat().flatMap((o) => o.responsables));
  codigos = computed(() => this.registros().map((r) => String(r.codigo)));
  auxNombres = computed(() =>
    [
      ...new Set(
        this.registros()
          .map((r) => this.nombreAux(r.grupoId, r.auxiliarId))
          .filter((n) => !!n),
      ),
    ].sort(),
  );
  rellenoBq = computed(() => Array(Math.max(0, 9 - this.resultados().length)));

  hayReg = computed(() => this.idx() >= 0);
  editando = computed(() => this.modo() !== 'consulta');
  puedeModificar = computed(() => !this.editando() && this.hayReg());
  puedeEliminar = computed(
    () => !this.editando() && this.hayReg() && this.estadoReg() === 'ELABORADO',
  );
  puedeAprobar = computed(
    () => !this.editando() && this.hayReg() && this.estadoReg() === 'ELABORADO',
  );
  puedeTransferir = computed(() => !this.editando() && this.hayReg());
  esPrimero = computed(() => this.idx() <= 0);
  esUltimo = computed(() => this.idx() >= this.registros().length - 1);

  constructor() {
    // El original solo recalcula en consulta (cambiar "Calculados A"); al editar, calcula al Guardar.
    this.form.valueChanges.subscribe(() => {
      if (this.modo() === 'consulta') this.calcular();
    });
    const c = this.form.controls;
    merge(c.dia.valueChanges, c.mes.valueChanges, c.anio.valueChanges)
      .pipe(debounceTime(400))
      .subscribe(() => this.cargarUfv('inc'));
    merge(c.calcDia.valueChanges, c.calcMes.valueChanges, c.calcAnio.valueChanges)
      .pipe(debounceTime(400))
      .subscribe(() => this.cargarUfv('calc'));

    this.cargarCatalogos();
    this.aplicarModo();
    this.recargar();
  }

  mesNombre() {
    return this.meses[(Number(this.form.getRawValue().calcMes) || 1) - 1] ?? '';
  }

  // ───────── Mensajes ─────────
  msg(tipo: 'error' | 'info', texto: string) {
    this.dialogo.set({ tipo, texto });
  }
  cerrarDialogo() {
    this.dialogo.set(null);
  }
  si() {
    const c = this.confirmar();
    this.confirmar.set(null);
    c?.ok();
  }
  no() {
    this.confirmar.set(null);
  }
  private error(e: any, def: string) {
    const det = e?.error?.mensaje ?? e?.error?.message ?? '';
    this.msg('error', `${def}${e?.status ? ` (HTTP ${e.status})` : ''}${det ? ': ' + det : ''}`);
    console.error(e);
  }

  // ───────── Qué campos se pueden editar (blanco) y cuáles no (azul) ─────────
  private aplicarModo() {
    const ctrls = this.form.controls as Record<string, any>;
    const nuevo = this.modo() === 'nuevo';
    const modificar = this.modo() === 'modificar';
    const aprobado = this.estadoReg() === 'APROBADO';
    for (const k of Object.keys(ctrls)) {
      let ed = this.editando();
      if (this.bloqueados.includes(k)) ed = false;
      if (modificar) {
        if (k === 'codigo') ed = false;
        if (aprobado && !this.literales.includes(k)) ed = false;
      }
      if (this.bloqueCalc.includes(k)) ed = !this.editando(); // solo en consulta
      if (k === 'indiceUfv') ed = this.ufvManual() && (nuevo || (modificar && !aprobado));
      if (k === 'ufv') ed = this.ufvManual() && !this.editando(); // UFV bloqueado (azul)// solo si no hay servicio UFV
      ed ? ctrls[k].enable({ emitEvent: false }) : ctrls[k].disable({ emitEvent: false });
    }
  }

  // ───────── Catálogos (grupos, auxiliares, oficinas, responsables) ─────────
  private lista(x: any): any[] {
    return Array.isArray(x) ? x : (x?.content ?? []);
  }

  private esActivo(x: any) {
    const e = x?.estado ?? x?.activo;
    return !(e === false || String(e).toUpperCase() === 'INACTIVO');
  }

  // Vida útil por nombre de grupo (manual, D.S. 24051) por si el servidor no la envía
  private readonly vidaPorNombre: Record<string, number> = {
    EDIFICACIONES: 40,
    'MUEBLES Y ENSERES': 10,
    MAQUINARIA: 8,
    'EQUIPO MEDICO': 8,
    'EQUIPO DE COMUNICACION': 8,
    'EQUIPO EDUCACIONAL': 8,
    'EQUIPO DE COMPUTACION': 4,
    'EQUIPOS DE COMPUTACION': 4,
  };

  // Texto visible de un grupo o auxiliar, aunque el campo se llame distinto
  private textoDe(o: any): string {
    if (typeof o === 'string') return o;
    const excluir = /unidad|entidad|usuario|ciudad|observ|codigo|^id$|fecha/i;
    const claves = Object.keys(o ?? {});
    const texto = (k: string) => typeof o[k] === 'string' && o[k].trim();
    const clave =
      claves.find((k) => /^(nombre|descripcion|denominacion)$/i.test(k) && texto(k)) ??
      claves.find((k) => /nombre|descripcion|denominacion/i.test(k) && texto(k)) ??
      claves.find((k) => texto(k) && !excluir.test(k));
    return clave ? String(o[clave]) : '';
  }

  private vidaDe(g: any, nombre: string): number {
    for (const k of Object.keys(g ?? {}).filter((x) => /vida|anio|año|duracion/i.test(x))) {
      const n = Number(g[k]);
      if (n > 0) return n;
    }
    const limpio = nombre
      .toUpperCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const hit = Object.entries(this.vidaPorNombre).find(([k]) => limpio.includes(k));
    return hit ? hit[1] : 0;
  }

  private normAux(a: any): Opcion {
    return { id: a?.id ?? a?.codigo ?? a?.auxiliar, descripcion: this.textoDe(a) };
  }

  private normGrupo(g: any): GrupoCat {
    // ...el resto igual
    const descripcion = this.textoDe(g);
    return {
      id: g.id ?? g.grupo,
      descripcion,
      vidaUtil: this.vidaDe(g, descripcion),
      deprecia: g.deprecia ?? g.depreciar ?? true,
      actualiza: g.actualiza ?? g.actualizar ?? true,
      auxiliares: this.lista(g.auxiliares).map((a) => this.normAux(a)),
    };
  }

  private normOf(o: any): OfCat {
    return {
      id: o.id,
      descripcion: o.nombre ?? o.descripcion ?? '',
      activo: this.esActivo(o),
      responsables: this.lista(o.responsables).map((r: any) => ({
        id: r.id,
        nombre: r.nombre ?? '',
        cargo: r.cargo ?? '',
        activo: this.esActivo(r),
      })),
    };
  }

  private catalogoValido(l: { id: any; descripcion: string }[]) {
    return (
      l.length > 0 &&
      l.every((x) => x.id != null && x.id !== '' && !!x.descripcion) &&
      new Set(l.map((x) => x.id)).size === l.length
    );
  }

  private gruposBase(): GrupoCat[] {
    return GRUPOS_BASE.map((g) => ({
      id: g.id,
      descripcion: g.nombre,
      vidaUtil: g.vida,
      deprecia: true,
      actualiza: true,
      auxiliares: [],
    }));
  }

  private auxPersonas(grupoId: number): Opcion[] {
    return NOMBRES_AUXILIARES.map((n, i) => ({ id: grupoId * 100 + i + 1, descripcion: n }));
  }
  private cargarCatalogos() {
    // Primero los datos base (los combos nunca quedan vacíos); luego, si el servidor trae datos válidos, los reemplazan
    this.grupos.set(this.gruposBase());
    this.oficinasCat.set(OFICINAS_BASE);

    this.http
      .get<any>(URL_GRUPOS)
      .pipe(retry({ count: 3, delay: 4000 }))
      .subscribe({
        next: (r) => {
          const l = this.lista(r).map((g) => this.normGrupo(g));
          if (this.catalogoValido(l) && l.every((g) => g.vidaUtil > 0)) this.grupos.set(l);
          if (this.idx() >= 0) this.cargarAuxiliares(this.form.getRawValue().grupoId);
        },
        error: () => {},
      });

    this.http
      .get<any>(URL_OFICINAS)
      .pipe(retry({ count: 3, delay: 4000 }))
      .subscribe({
        next: (r) => {
          const l = this.lista(r).map((o) => this.normOf(o));
          if (this.catalogoValido(l)) {
            const respBase = OFICINAS_BASE[0].responsables;
            this.oficinasCat.set(
              l.map((o) => ({
                ...o,
                responsables: o.responsables.length ? o.responsables : respBase,
              })),
            );
          }
        },
        error: () => {},
      });
  }

  // Auxiliares de un grupo: servidor primero; si no hay, nombres base. Se guardan en caché para la búsqueda.
  private auxDeGrupo(grupoId: number, alTerminar: (l: Opcion[]) => void) {
    const g = this.grupos().find((x) => x.id === grupoId);
    if (!g) {
      alTerminar([]);
      return;
    }
    const fin = (l: Opcion[]) => {
      this.auxCache.update((c) => ({ ...c, [grupoId]: l }));
      alTerminar(l);
    };
    if (g.auxiliares.length) {
      fin(g.auxiliares);
      return;
    }
    this.http
      .get<any>(`${URL_GRUPOS}/${grupoId}/auxiliares`)
      .pipe(
        catchError(() =>
          this.http.get<any>(`${URL_GRUPOS}/${grupoId}`).pipe(map((d) => d?.auxiliares ?? [])),
        ),
      )
      .subscribe({
        next: (r) => {
          const l = this.lista(r)
            .map((a) => this.normAux(a))
            .filter((a) => a.id != null && a.descripcion);
          fin(l.length ? l : this.auxPersonas(grupoId));
        },
        error: () => fin(this.auxPersonas(grupoId)),
      });
  }
  // Al elegir grupo: solo trae vida útil y los checks. El % se calcula al guardar (como el original).
  onGrupoChange() {
    const id = this.form.getRawValue().grupoId;
    const g = this.grupos().find((x) => x.id === id);
    if (g) {
      this.form.patchValue(
        {
          auxiliarId: null,
          vidaAnios: g.vidaUtil.toFixed(1),
          depreciar: g.deprecia,
          actualizar: g.actualiza,
        },
        { emitEvent: false },
      );
    }
    this.cargarAuxiliares(id);
  }
  onOficinaChange() {
    this.oficinaSel.set(this.form.getRawValue().oficinaId);
    this.form.patchValue({ responsableId: null, cargo: '' }, { emitEvent: false });
  }

  onResponsableChange() {
    const id = this.form.getRawValue().responsableId;
    this.form.patchValue(
      { cargo: this.responsables().find((r) => r.id === id)?.cargo ?? '' },
      { emitEvent: false },
    );
  }

  nombreGrupo(id: any) {
    return this.grupos().find((g) => g.id === id)?.descripcion ?? '';
  }
  nombreAux(grupoId: any, id: any): string {
    const hit = (this.auxCache()[grupoId] ?? []).find((a) => a.id === id)?.descripcion;
    if (hit) return hit;
    const n = Number(id);
    return n >= 100 ? (NOMBRES_AUXILIARES[(n % 100) - 1] ?? '') : '';
  }

  fmt2(n: any) {
    return Number(n ?? 0).toFixed(2);
  }

  nombreResp(oficinaId: any, id: any) {
    return (
      this.oficinasCat()
        .find((o) => o.id === oficinaId)
        ?.responsables.find((r) => r.id === id)?.nombre ?? ''
    );
  }

  // ───────── UFV ─────────
  hoy() {
    if (this.editando()) return;
    this.form.patchValue(this.fechaHoy(), { emitEvent: false });
    this.cargarUfv('calc');
    this.calcular();
  }

  private cargarUfv(tipo: 'inc' | 'calc') {
    const v = this.form.getRawValue();
    const [d, m, a] = tipo === 'inc' ? [v.dia, v.mes, v.anio] : [v.calcDia, v.calcMes, v.calcAnio];
    if (!(Number(d) > 0 && Number(m) > 0 && Number(a) > 1900)) return;
    const fecha = `${a}-${this.p2(m)}-${this.p2(d)}`;
    this.http.get<any>(URL_UFV, { params: { fecha } }).subscribe({
      next: (r) => {
        const val = Number(r?.indice);
        if (!(val > 0)) return;
        this.form.patchValue(
          tipo === 'inc' ? { indiceUfv: val.toFixed(5) } : { ufv: val.toFixed(5) },
          { emitEvent: false },
        );
        if (this.modo() === 'consulta') this.calcular();
      },
      error: () => {
        if (!this.ufvManual()) {
          this.ufvManual.set(true);
          this.aplicarModo();
        }
      },
    });
  }

  // ───────── Cálculos (verificados contra los ejemplos del manual) ─────────
  private r2(n: number) {
    return Math.round(n * 100) / 100;
  }
  private dias(a: Date, b: Date) {
    return (
      Math.floor(
        (Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) -
          Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) /
          86400000,
      ) + 1
    );
  }

  /** Estado "recién creado, sin guardar": así lo muestra el original (factor 0.000000, valores en blanco). */
  private sinCalcular() {
    this.form.patchValue(
      {
        factorActual: '0.000000',
        valorActual: '',
        vidaDias: '0',
        porcDep: '0.00',
        depGestion: '0.00',
        depAcumulada: '',
        valorNeto: '',
      },
      { emitEvent: false },
    );
    this.agotado.set(false);
  }

  calcular() {
    const v = this.form.getRawValue();
    if (!(Number(v.dia) > 0 && Number(v.mes) > 0 && Number(v.anio) > 1900)) return;
    const inc = new Date(Number(v.anio), Number(v.mes) - 1, Number(v.dia));
    const cal = new Date(Number(v.calcAnio), Number(v.calcMes) - 1, Number(v.calcDia));
    if (isNaN(inc.getTime()) || isNaN(cal.getTime()) || cal < inc) return;

    const costo = this.num(v.costoInicial);
    const vida = this.num(v.vidaAnios);
    const tasa = this.num(v.porcDep) / 100;
    const ufvI = this.num(v.indiceUfv);
    const ufvC = this.num(v.ufv);

    const factor = v.actualizar && ufvI > 0 && ufvC > 0 ? +(ufvC / ufvI).toFixed(6) : 1;
    const valorActual = this.r2(costo * factor);

    const diasTot = this.dias(inc, cal);
    const diasVida = Math.round(vida * 365);
    const iniGestion = new Date(cal.getFullYear(), 0, 1);
    const diasGest = this.dias(inc > iniGestion ? inc : iniGestion, cal);

    let depGest = 0;
    let depAcum = this.num(v.depAcuInicial);
    if (v.depreciar && vida > 0) {
      depGest = this.r2((valorActual * tasa * Math.min(diasGest, diasVida)) / 365);
      depAcum += this.r2((valorActual * tasa * Math.min(diasTot, diasVida)) / 365);
    }
    depAcum = Math.min(depAcum, Math.max(0, valorActual - 1)); // neto mínimo Bs 1.00 (supuesto)
    this.agotado.set(!!v.depreciar && vida > 0 && diasTot >= diasVida);

    this.form.patchValue(
      {
        factorActual: factor.toFixed(6),
        valorActual: valorActual.toFixed(2),
        depGestion: depGest.toFixed(2),
        depAcumulada: depAcum > 0 ? this.r2(depAcum).toFixed(2) : '', // el original la deja vacía si es 0
        valorNeto: this.r2(valorActual - depAcum).toFixed(2),
        vidaDias: String(diasTot),
      },
      { emitEvent: false },
    );
  }

  // ───────── Conversión formulario ⇄ API ─────────
  private aApi(v: FormVal) {
    const vida = this.num(v.vidaAnios);
    return {
      id: v.id,
      codigo: v.codigo.trim(),
      codigoAdi: v.codigoAdi,
      fechaIncorporacion: `${v.anio}-${this.p2(v.mes)}-${this.p2(v.dia)}`,
      indiceUfv: this.num(v.indiceUfv),
      descripcion: v.descripcion.trim(),
      grupoId: v.grupoId,
      auxiliarId: v.auxiliarId,
      oficinaId: v.oficinaId,
      responsableId: v.responsableId,
      cargo: v.cargo,
      estadoActivo: v.estadoActivo,
      observaciones: v.observaciones,
      depreciar: v.depreciar,
      actualizar: v.actualizar,
      idBien: v.idBien,
      orgFinanciador: v.orgFinanciador,
      nroConvenio: v.nroConvenio,
      costoInicial: this.num(v.costoInicial),
      depAcuInicial: this.num(v.depAcuInicial),
      vidaAnios: vida,
      porcDep: vida > 0 ? +(100 / vida).toFixed(2) : 0, // el % se calcula al guardar
      estado: this.estadoReg(),
      incEspecial: this.incEspecial(),
    };
  }

  private deApi(a: any): FormVal {
    const [anio, mes, dia] = String(a.fechaIncorporacion ?? '').split('-');
    return {
      ...this.defaults(),
      id: a.id ?? null,
      codigo: a.codigo ?? '',
      codigoAdi: a.codigoAdi ?? '',
      dia: dia ?? '00',
      mes: mes ?? '00',
      anio: anio ?? '0000',
      indiceUfv: Number(a.indiceUfv ?? 0).toFixed(5),
      descripcion: a.descripcion ?? '',
      grupoId: a.grupoId ?? null,
      auxiliarId: a.auxiliarId ?? null,
      oficinaId: a.oficinaId ?? null,
      responsableId: a.responsableId ?? null,
      cargo: a.cargo ?? '',
      estadoActivo: a.estadoActivo ?? '',
      observaciones: a.observaciones ?? '',
      depreciar: !!a.depreciar,
      actualizar: !!a.actualizar,
      idBien: a.idBien ?? '',
      orgFinanciador: a.orgFinanciador ?? '',
      nroConvenio: a.nroConvenio ?? '',
      costoInicial: Number(a.costoInicial ?? 0).toFixed(2),
      depAcuInicial: Number(a.depAcuInicial ?? 0).toFixed(2),
      vidaAnios: Number(a.vidaAnios ?? 0).toFixed(1),
      porcDep: Number(a.porcDep ?? 0).toFixed(2),
    };
  }

  // ───────── Carga y navegación de registros ─────────
  private recargar(selId?: number) {
    this.http.get<any[]>(URL_ACTIVOS).subscribe({
      next: (l) => this.aplicarLista(l, selId),
      error: (e) => this.error(e, 'No se pudieron cargar los activos'),
    });
  }

  private aplicarLista(l: any[], selId?: number) {
    this.registros.set(l);
    const i = selId != null ? l.findIndex((x) => x.id === selId) : l.length - 1;
    if (i >= 0) {
      this.mostrar(i);
      return;
    }
    const ufv = this.form.getRawValue().ufv;
    this.idx.set(-1);
    this.form.reset({ ...this.defaults(), ufv }, { emitEvent: false });
    this.estadoReg.set('ELABORADO');
    this.incEspecial.set(false);
    this.oficinaSel.set(null);
    this.auxiliares.set([]);
    this.agotado.set(false);
    this.aplicarModo();
    this.cargarUfv('calc');
  }

  private mostrar(i: number) {
    const r = this.registros()[i];
    if (!r) return;
    const ufv = this.form.getRawValue().ufv;
    this.idx.set(i);
    this.form.reset({ ...this.deApi(r), ...this.fechaHoy(), ufv }, { emitEvent: false });
    this.estadoReg.set(r.estado ?? 'ELABORADO');
    this.incEspecial.set(!!r.incEspecial);
    this.cargarAuxiliares(r.grupoId ?? null);
    this.oficinaSel.set(r.oficinaId ?? null);
    this.aplicarModo();
    this.calcular(); // al cargar/guardar el registro se calculan los campos azules
    this.cargarUfv('calc');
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

  // ───────── Botones del panel ─────────
  nuevo() {
    const h = this.fechaHoy();
    const ufv = this.form.getRawValue().ufv;
    this.form.reset(
      {
        ...this.defaults(),
        ...h,
        dia: h.calcDia,
        mes: h.calcMes,
        anio: h.calcAnio,
        ufv,
      },
      { emitEvent: false },
    );
    this.sinCalcular();
    this.estadoReg.set('ELABORADO');
    this.incEspecial.set(false);
    this.oficinaSel.set(null);
    this.auxiliares.set([]);
    this.modo.set('nuevo');
    this.aplicarModo();
    this.cargarUfv('inc');
    this.cargarUfv('calc');
  }

  modificar() {
    if (!this.puedeModificar()) return;
    this.modo.set('modificar');
    this.aplicarModo();
  }

  cancelar() {
    this.modo.set('consulta');
    if (this.idx() >= 0) this.mostrar(this.idx());
    else this.aplicarLista(this.registros());
  }

  private validar(): string {
    const v = this.form.getRawValue();
    if (!v.codigo.trim()) return 'Debe ingresar el código del activo';
    if (!(Number(v.dia) > 0 && Number(v.mes) > 0 && Number(v.anio) > 1900))
      return 'Fecha de incorporación inválida';
    if (!v.descripcion.trim()) return 'Debe ingresar la descripción';
    if (v.grupoId == null) return 'Debe seleccionar un grupo contable';
    if (v.auxiliarId == null) return 'Debe seleccionar un auxiliar';
    if (v.oficinaId == null) return 'Debe seleccionar una oficina';
    if (v.responsableId == null) return 'Debe seleccionar un responsable';
    if (!v.estadoActivo) return 'Debe seleccionar el estado del activo';
    if (!v.orgFinanciador) return 'Debe seleccionar un Organismo Financiador';
    if (!(this.num(v.costoInicial) > 0)) return 'El costo inicial debe ser mayor a 0';
    return '';
  }

  guardar() {
    const err = this.validar();
    if (err) {
      this.msg('error', err);
      return;
    }
    const raw = this.form.getRawValue();
    const nuevo = this.modo() === 'nuevo';
    const body = this.aApi(raw);
    const req = nuevo
      ? this.http.post<any>(URL_ACTIVOS, body)
      : this.http.put<any>(`${URL_ACTIVOS}/${raw.id}`, body);
    req.subscribe({
      next: (r) => {
        this.modo.set('consulta');
        this.recargar(r?.id ?? raw.id ?? undefined); // al recargar se calculan los campos y se habilita la navegación
        this.msg(
          'info',
          nuevo
            ? 'Los datos fueron ingresados correctamente'
            : 'Los datos fueron modificados correctamente',
        );
      },
      error: (e) => this.error(e, 'No se pudo guardar'),
    });
  }

  duplicar() {
    if (!this.hayReg() || this.editando()) return;
    this.nuevoCodigo = '';
    this.dialogoDuplicar.set(true);
  }

  aceptarDuplicar() {
    const cod = this.nuevoCodigo.trim();
    if (!cod) return;
    if (this.registros().some((r) => String(r.codigo).toLowerCase() === cod.toLowerCase())) {
      this.msg('error', 'El código no puede repetirse');
      return;
    }
    this.dialogoDuplicar.set(false);
    this.form.patchValue({ id: null, codigo: cod }, { emitEvent: false });
    this.sinCalcular();
    this.estadoReg.set('ELABORADO');
    this.incEspecial.set(false);
    this.modo.set('nuevo');
    this.aplicarModo();
  }

  eliminar() {
    if (!this.puedeEliminar()) return;
    this.confirmar.set({
      texto: '¿Está seguro de eliminar este activo?',
      ok: () => this.doEliminar(),
    });
  }
  private doEliminar() {
    const id = this.form.getRawValue().id;
    this.http.delete(`${URL_ACTIVOS}/${id}`).subscribe({
      next: () => this.recargar(),
      error: (e) => this.error(e, 'No se pudo eliminar'),
    });
  }

  aprobar() {
    if (!this.puedeAprobar()) return;
    this.confirmar.set({
      texto: 'Se aprobará el registro de forma definitiva. ¿Verificó la información?',
      ok: () => this.doAprobar(),
    });
  }
  private doAprobar() {
    const id = this.form.getRawValue().id as number;
    this.http.post(`${URL_ACTIVOS}/${id}/aprobar`, {}).subscribe({
      next: () => this.recargar(id),
      error: (e) => this.error(e, 'No se pudo aprobar'),
    });
  }

  salir() {
    this.router.navigateByUrl('/home');
  }

  // ───────── Transferencia (entre oficinas y/o responsables) ─────────
  abrirTransferir() {
    if (!this.puedeTransferir()) return;
    this.trOficina.set(null);
    this.trResp.set(null);
    this.dialogoTransfer.set(true);
  }

  aceptarTransferir() {
    const oid = this.trOficina();
    const rid = this.trResp();
    if (oid == null) {
      this.msg('error', 'Debe seleccionar la nueva oficina');
      return;
    }
    if (rid == null) {
      this.msg('error', 'Debe seleccionar el nuevo responsable');
      return;
    }
    const cargo = this.trResponsables().find((r) => r.id === rid)?.cargo ?? '';
    const id = this.form.getRawValue().id as number;
    this.http
      .put(`${URL_ACTIVOS}/${id}/transferir`, { oficinaId: oid, responsableId: rid, cargo })
      .subscribe({
        next: () => {
          this.dialogoTransfer.set(false);
          this.recargar(id);
          this.msg('info', 'La transferencia se registró correctamente');
        },
        error: (e) => this.error(e, 'No se pudo transferir'),
      });
  }

  // ───────── Búsqueda ─────────
  abrirBuscar() {
    this.filtro = {
      grupoId: '',
      auxiliar: '',
      oficinaId: '',
      responsableId: '',
      codigo: '',
      costo: '',
      estadoRegistro: '',
    };
    this.resultados.set([...this.registros()]);
    this.elegido.set(this.form.getRawValue().id);
    this.dialogoBuscar.set(true);
    // carga los auxiliares de los grupos usados, para mostrar sus nombres en la tabla
    const usados = new Set<number>(
      this.registros()
        .map((r) => r.grupoId)
        .filter((g) => g != null),
    );
    usados.forEach((g) => {
      if (!this.auxCache()[g]) this.auxDeGrupo(g, () => {});
    });
  }

  limpiarBusqueda() {
    this.filtro = {
      grupoId: '',
      auxiliar: '',
      oficinaId: '',
      responsableId: '',
      codigo: '',
      costo: '',
      estadoRegistro: '',
    };
    this.ejecutarBusqueda();
  }

  ejecutarBusqueda() {
    const f = this.filtro;
    const costo = f.costo.trim().replace(',', '.');
    this.resultados.set(
      this.registros().filter(
        (r) =>
          (!f.grupoId || String(r.grupoId) === f.grupoId) &&
          (!f.auxiliar || this.nombreAux(r.grupoId, r.auxiliarId) === f.auxiliar) &&
          (!f.oficinaId || String(r.oficinaId) === f.oficinaId) &&
          (!f.responsableId || String(r.responsableId) === f.responsableId) &&
          (!f.codigo || String(r.codigo) === f.codigo) &&
          (!costo || this.fmt2(r.costoInicial).startsWith(costo)) &&
          (!f.estadoRegistro || r.estado === f.estadoRegistro),
      ),
    );
    this.elegido.set(null);
  }
  aceptarBusqueda() {
    const i = this.registros().findIndex((r) => r.id === this.elegido());
    if (i >= 0) this.mostrar(i);
    this.dialogoBuscar.set(false);
  }
}
