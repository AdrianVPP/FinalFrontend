import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, defer, map, of, tap, throwError } from 'rxjs';
import { DraggableDirective } from '../../shared/draggable.directive';
import { DatosLocales } from '../../core/services/datos-locales.service';

const API = 'https://final-tq59.onrender.com/api';

const RUTAS = {
  oficinas: `${API}/oficinas`,
  oficina: (id: number) => `${API}/oficinas/${id}`,
  respNuevo: (_oficinaId: number) => [`${API}/responsables`],
  respEditar: (id: number, _oficinaId: number) => [`${API}/responsables/${id}`],
};

const MSG_OF = 'No se puede inactivar esta oficina ya que tiene activos relacionados.';
const MSG_RESP = 'No se puede inactivar el responsable ya que tiene activos relacionados.';
const MSG_NUEVO = 'Los datos fueron ingresados correctamente';
const MSG_MOD = 'Los datos fueron modificados correctamente';

type Estado = 'ACTIVO' | 'INACTIVO';
type Modo = 'consulta' | 'nuevoOf' | 'modOf' | 'nuevoResp' | 'modResp';

interface Responsable {
  id: number;
  nombre: string;
  cargo: string;
  ci: string;
  expedido: string;
  estado: Estado;
  oficinaId: number | null;
}

interface Oficina {
  id: number;
  codigo: string;
  nombre: string;
  observacion: string;
  estado: Estado;
  responsables: Responsable[];
}

@Component({
  selector: 'app-oficinas-responsables',
  standalone: true,
  imports: [ReactiveFormsModule, DraggableDirective],
  templateUrl: './oficinas-responsables.html',
  styleUrl: './oficinas-responsables.scss',
})
export class OficinasResponsablesComponent {
  private http = inject(HttpClient);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private store = inject(DatosLocales);

  readonly expedidos = ['LPZ', 'ORU', 'PTS', 'CBB', 'SCZ', 'CHQ', 'TJA', 'BEN', 'PND'];

  oficinas = signal<Oficina[]>([]);
  ofId = signal<number | null>(null);
  respId = signal<number | null>(null);
  modo = signal<Modo>('consulta');
  modoLocal = signal(false);
  dialogo = signal<{ tipo: 'error' | 'info'; texto: string } | null>(null);

  formOf = this.fb.nonNullable.group({
    nombre: '',
    observacion: '',
  });

  formResp = this.fb.nonNullable.group({
    nombre: '',
    cargo: '',
    ci: '',
    expedido: '',
    estado: 'ACTIVO',
  });

  oficina = computed(() => this.oficinas().find((o) => o.id === this.ofId()) ?? null);
  responsables = signal<Responsable[]>([]);
  responsable = computed(() => this.responsables().find((r) => r.id === this.respId()) ?? null);
  editando = computed(() => this.modo() !== 'consulta');
  editandoOf = computed(() => this.modo() === 'nuevoOf' || this.modo() === 'modOf');
  editandoResp = computed(() => this.modo() === 'nuevoResp' || this.modo() === 'modResp');
  filas = computed<any[]>(() =>
    this.modo() === 'nuevoResp' ? [...this.responsables(), { id: 0 }] : this.responsables(),
  );
  relleno = computed(() => Array(Math.max(0, 12 - this.filas().length)));

  constructor() {
    this.setModo('consulta');
    this.cargarOficinas();
  }

  private setModo(m: Modo) {
    this.modo.set(m);
    if (this.editandoOf()) {
      this.formOf.enable({ emitEvent: false });
    } else {
      this.formOf.disable({ emitEvent: false });
    }
  }

  msg(tipo: 'error' | 'info', texto: string) {
    this.dialogo.set({ tipo, texto });
  }

  cerrarDialogo() {
    this.dialogo.set(null);
  }

  private error(e: any, def: string) {
    const det =
      e?.error?.mensaje ??
      e?.error?.message ??
      e?.error?.error ??
      (typeof e?.error === 'string' ? e.error : '');
    const url = String(e?.url ?? '').replace(API, '');
    const cod = e?.status ? ` (HTTP ${e.status}${url ? ' ' + url : ''})` : '';
    this.msg('error', `${def}${cod}${det ? ': ' + det : ''}`);
    console.error('Error API', e);
  }

  private est(o: any): Estado {
    const e = o?.estado ?? o?.activo;
    return e === false || String(e).toUpperCase() === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO';
  }

  private normResp(r: any, oficinaId: number | null): Responsable {
    return {
      id: Number(r.id),
      nombre: String(r.nombre ?? '').trim(),
      cargo: String(r.cargo ?? '').trim(),
      ci: String(r.ci ?? '').trim(),
      expedido: String(r.expedido ?? '').trim(),
      estado: this.est(r),
      oficinaId: Number(r.oficinaId ?? r.oficina?.id ?? oficinaId) || null,
    };
  }

  private normOf(o: any): Oficina {
    const ofIdNum = Number(o.id);
    const listaBackend: any[] = Array.isArray(o.responsables) ? o.responsables : [];
    const listaStore: any[] = Array.isArray(this.store.responsables)
      ? this.store.responsables.filter(
        (r: any) => Number(r.oficinaId ?? r.oficina?.id) === ofIdNum,
      )
      : [];

    const origen = listaBackend.length > 0 ? listaBackend : listaStore;

    return {
      id: ofIdNum,
      codigo: String(o.codigo ?? o.id ?? ''),
      nombre: String(o.nombre ?? o.descripcion ?? '').trim(),
      observacion: String(o.observacion ?? ''),
      estado: this.est(o),
      responsables: origen.map((r) => this.normResp(r, ofIdNum)),
    };
  }

  private call<T>(req: Observable<T>, fallback: () => T, probar = false): Observable<T> {
    const local$ = defer(() => of(fallback()));
    if (this.modoLocal()) return local$;
    return req.pipe(
      catchError((e) => {
        if (probar && (e.status === 0 || e.status === 404)) {
          this.modoLocal.set(true);
          return local$;
        }
        return throwError(() => e);
      }),
    );
  }

  private intentar<T>(
    metodo: 'POST' | 'PUT',
    urls: string[],
    body: any,
    probadas: string[] = [],
  ): Observable<T> {
    const [url, ...resto] = urls;
    return this.http.request<T>(metodo, url, { body }).pipe(
      tap((r) => console.info('Ruta usada:', metodo, url, 'respuesta:', r)),
      catchError((e) => {
        const todas = [...probadas, url];
        if (e.status === 404 || e.status === 405) {
          if (resto.length) return this.intentar<T>(metodo, resto, body, todas);
          return throwError(() => ({
            status: e.status,
            error: {
              mensaje: `El servidor no tiene ruta para esto. Probé: ${todas.map((u) => u.replace(API, '')).join(' · ')}. Revisa Swagger.`,
            },
          }));
        }
        return throwError(() => e);
      }),
    );
  }

  private tieneActivos(campo: 'oficinaId' | 'responsableId', id: number) {
    return this.store.activos.some((a: any) => Number(a[campo]) === Number(id));
  }

  private siguienteCodigo() {
    const max = Math.max(0, ...this.oficinas().map((o) => parseInt(o.codigo, 10) || 0));
    return String(max + 1);
  }

  private cuerpoOficina(codigo: string, nombre: string, observacion: string, activo: boolean) {
    return {
      codigo,
      nombre,
      observacion,
      activo,
      estado: activo ? 'ACTIVO' : 'INACTIVO',
    };
  }

  private cuerpoResp(v: any, estado: Estado, oficinaId: number) {
    return {
      nombre: String(v.nombre ?? '').trim(),
      cargo: String(v.cargo ?? '').trim(),
      ci: String(v.ci ?? '').trim(),
      expedido: String(v.expedido ?? '').trim(),
      estado,
      activo: estado === 'ACTIVO',
      oficinaId,
    };
  }

  private cargarOficinas(sel?: number | 'ultimo', selResp?: number) {
    this.call(
      this.http.get<any[]>(RUTAS.oficinas),
      () => this.store.oficinas,
      true,
    )
      .pipe(
        map((l) => {
          const lista = Array.isArray(l) ? l : [];
          return lista.map((o) => this.normOf(o));
        }),
      )
      .subscribe({
        next: (l) => {
          this.oficinas.set(l);
          const elegido = sel === 'ultimo' ? l[l.length - 1]?.id ?? null : (sel ?? this.ofId() ?? l[0]?.id ?? null);
          this.seleccionarOficina(elegido, selResp);
        },
        error: (e) => this.error(e, 'No se pudieron cargar las oficinas'),
      });
  }

  seleccionarOficina(id: number | null, selResp?: number) {
    this.ofId.set(id);
    const o = this.oficinas().find((item) => item.id === id) ?? null;
    this.responsables.set(o ? [...o.responsables] : []);
    this.respId.set(selResp ?? o?.responsables[0]?.id ?? null);
    this.formOf.reset(
      {
        nombre: o?.nombre ?? '',
        observacion: o?.observacion ?? '',
      },
      { emitEvent: false },
    );
  }

  onSelOf(e: Event) {
    if (this.editando()) return;
    const valor = Number((e.target as HTMLSelectElement).value);
    this.seleccionarOficina(valor ? valor : null);
  }

  seleccionarFila(id: number) {
    if (!this.editando()) this.respId.set(id);
  }

  nuevaOficina() {
    this.formOf.reset({ nombre: '', observacion: '' }, { emitEvent: false });
    this.responsables.set([]);
    this.respId.set(null);
    this.ofId.set(null);
    this.setModo('nuevoOf');
  }

  modificarOficina() {
    if (this.oficina()) {
      this.setModo('modOf');
    }
  }

  cambiarEstadoOficina(estado: Estado) {
    const o = this.oficina();
    if (!o) return;
    if (estado === 'INACTIVO' && this.tieneActivos('oficinaId', o.id)) {
      this.msg('error', MSG_OF);
      return;
    }
    const body = this.cuerpoOficina(o.codigo, o.nombre, o.observacion, estado === 'ACTIVO');
    this.call(
      this.http.put<any>(RUTAS.oficina(o.id), body),
      () => {
        const x = this.store.oficinas.find((q: any) => Number(q.id) === Number(o.id));
        if (x) {
          x.activo = estado === 'ACTIVO';
          x.estado = estado;
        }
        return x;
      },
    ).subscribe({
      next: () => this.cargarOficinas(o.id),
      error: (e) => this.error(e, 'No se pudo cambiar el estado'),
    });
  }

  nuevoResp() {
    if (this.ofId() == null) {
      this.msg('error', 'Seleccione o guarde una oficina primero');
      return;
    }
    this.formResp.reset({
      nombre: '',
      cargo: '',
      ci: '',
      expedido: '',
      estado: 'ACTIVO',
    });
    this.respId.set(0);
    this.setModo('nuevoResp');
  }

  modificarResp() {
    const r = this.responsable();
    if (!r) return;
    this.formResp.patchValue({
      nombre: r.nombre,
      cargo: r.cargo,
      ci: r.ci,
      expedido: r.expedido,
      estado: r.estado,
    });
    this.setModo('modResp');
  }

  cambiarEstadoResp(estado: Estado) {
    const r = this.responsable();
    const oid = this.ofId();
    if (!r || !r.id || oid == null) return;
    if (estado === 'INACTIVO' && this.tieneActivos('responsableId', r.id)) {
      this.msg('error', MSG_RESP);
      return;
    }
    const body = this.cuerpoResp(r, estado, oid);
    this.call(
      this.intentar<any>('PUT', RUTAS.respEditar(r.id, oid), body),
      () => {
        const x = this.store.responsables.find((q: any) => Number(q.id) === Number(r.id));
        if (x) {
          x.estado = estado;
          x.activo = estado === 'ACTIVO';
        }
        return x;
      },
    ).subscribe({
      next: () => this.cargarOficinas(oid, r.id),
      error: (e) => this.error(e, 'No se pudo cambiar el estado'),
    });
  }

  private guardarOficina() {
    const v = this.formOf.getRawValue();
    const nombre = v.nombre.trim();
    if (!nombre) {
      this.msg('error', 'Debe ingresar el nombre de la oficina');
      return;
    }
    const nuevo = this.modo() === 'nuevoOf';
    const actual = this.oficina();
    if (!nuevo && !actual) {
      this.msg('error', 'No hay una oficina seleccionada para modificar');
      return;
    }

    const codigo = nuevo ? this.siguienteCodigo() : actual!.codigo;
    const activo = nuevo ? true : actual!.estado === 'ACTIVO';
    const body = this.cuerpoOficina(codigo, nombre, v.observacion.trim(), activo);

    this.call(
      nuevo
        ? this.http.post<any>(RUTAS.oficinas, body)
        : this.http.put<any>(RUTAS.oficina(actual!.id), body),
      () => {
        if (nuevo) {
          const creada = {
            id: this.store.nextId(),
            codigo,
            nombre,
            observacion: v.observacion.trim(),
            activo: true,
            estado: 'ACTIVO',
            responsables: [],
          };
          this.store.oficinas.push(creada);
          return creada;
        }
        const editada = this.store.oficinas.find((x: any) => Number(x.id) === Number(actual!.id))!;
        editada.nombre = nombre;
        editada.observacion = v.observacion.trim();
        return editada;
      },
    ).subscribe({
      next: (respBackend: any) => {
        this.setModo('consulta');
        const idCreado = Number(respBackend?.id);
        const selObjetivo: number | 'ultimo' | undefined = nuevo
          ? idCreado || 'ultimo'
          : actual!.id;
        this.cargarOficinas(selObjetivo);
        this.msg('info', nuevo ? MSG_NUEVO : MSG_MOD);
      },
      error: (e) => this.error(e, 'No se pudo guardar'),
    });
  }

  private guardarResp() {
    const v = this.formResp.getRawValue();
    if (!v.nombre.trim()) {
      this.msg('error', 'Debe ingresar el nombre del responsable');
      return;
    }
    if (!v.cargo.trim()) {
      this.msg('error', 'Debe ingresar el cargo');
      return;
    }
    if (!v.ci.trim()) {
      this.msg('error', 'Debe ingresar el carnet de identidad');
      return;
    }
    if (!v.expedido) {
      this.msg('error', 'Debe seleccionar la procedencia (expedido)');
      return;
    }

    const nuevo = this.modo() === 'nuevoResp';
    const oficinaId = this.ofId();
    if (oficinaId == null) {
      this.msg('error', 'Seleccione o guarde una oficina antes de agregar responsables');
      return;
    }

    const rid = this.respId();
    const previo = this.responsable()?.estado;
    const estado: Estado = v.estado === 'INACTIVO' ? 'INACTIVO' : 'ACTIVO';

    if (
      !nuevo &&
      rid != null &&
      previo === 'ACTIVO' &&
      estado === 'INACTIVO' &&
      this.tieneActivos('responsableId', rid)
    ) {
      this.msg('error', MSG_RESP);
      return;
    }

    const body = this.cuerpoResp(v, estado, oficinaId);

    this.call(
      nuevo
        ? this.intentar<any>('POST', RUTAS.respNuevo(oficinaId), body)
        : this.intentar<any>('PUT', RUTAS.respEditar(rid!, oficinaId), body),
      () => {
        if (nuevo) {
          const creado = { id: this.store.nextId(), ...body };
          this.store.responsables.push(creado);
          return creado;
        }
        const editado = this.store.responsables.find((x: any) => Number(x.id) === Number(rid))!;
        Object.assign(editado, body);
        return editado;
      },
    ).subscribe({
      next: (r: any) => {
        this.setModo('consulta');
        const normalizado = this.normResp(r, oficinaId);

        this.oficinas.update((lista) =>
          lista.map((of) => {
            if (of.id !== oficinaId) return of;
            const actual = of.responsables ?? [];
            const nextResps = nuevo
              ? [...actual, normalizado]
              : actual.map((item) => (item.id === normalizado.id ? normalizado : item));
            return { ...of, responsables: nextResps };
          }),
        );

        const oficinaActualizada = this.oficinas().find((of) => of.id === oficinaId);
        this.responsables.set(oficinaActualizada ? [...oficinaActualizada.responsables] : []);
        this.respId.set(normalizado.id || rid || null);
        this.cargarOficinas(oficinaId, normalizado.id || rid || undefined);
        this.msg('info', nuevo ? MSG_NUEVO : MSG_MOD);
      },
      error: (e) => this.error(e, 'No se pudo guardar'),
    });
  }

  guardar() {
    if (this.editandoOf()) {
      this.guardarOficina();
    } else if (this.editandoResp()) {
      this.guardarResp();
    }
  }

  deshacer() {
    const idActual = this.ofId();
    this.setModo('consulta');
    const respaldo = idActual ?? this.oficinas()[0]?.id ?? null;
    this.seleccionarOficina(respaldo);
  }

  salir() {
    this.router.navigateByUrl('/home');
  }
}
