import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-activos-fijos',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './activos-fijos.html',
  styleUrl: './activos-fijos.scss',
})

export class ActivosFijosComponent {
  private fb = inject(FormBuilder);
  private location = inject(Location);
  private router = inject(Router);

  // 1. Signals para las listas de los combos (Selects)
  // En un caso real, aquí llamarías a tus servicios HTTP en el ngOnInit()
  protected readonly grupos = signal<any[]>([
    { id: 1, nombre: 'EDIFICACIONES' },
    { id: 2, nombre: 'MUEBLES Y ENSERES' },
  ]);

  protected readonly auxiliares = signal<any[]>([{ id: 1, nombre: 'AUXILIAR 1' }]);

  protected readonly oficinas = signal<any[]>([{ id: 1, nombre: 'OFICINA CENTRAL' }]);

  protected readonly responsables = signal<any[]>([{ id: 1, nombre: 'ADMINISTRADOR' }]);

  // 2. Formulario Reactivo
  protected readonly form = this.fb.group({
    codigo: [''],
    codigoAdt: [''],
    incorporacionDia: ['00'],
    incorporacionMes: ['00'],
    incorporacionAnio: ['0000'],
    indiceUfv: [{ value: '0.00000', disabled: true }],

    descripcion: [''],
    grupoId: [''],
    auxiliarId: [''],
    oficinaId: [''],
    responsableId: [''],
    cargo: [''],
    estadoActivo: [''],
    observaciones: [''],
    deprecia: [false],
    actualizar: [false],
    idBien: [''],
    orgFinanciador: [''],
    nroConvenio: [''],

    costoInicial: ['0.00'],
    depAcuInicial: ['0.00'],
    factorActual: ['1.000000'],
    valorActual: [{ value: '', disabled: true }],
    vidaAnios: ['0.00'],
    vidaDias: ['0'],
    porcentajeDepreciacion: ['0.00'],
    depGestion: [{ value: '0.00', disabled: true }],
    depAcumulada: [{ value: '', disabled: true }],
    valorNeto: [{ value: '', disabled: true }],

    calcDia: ['06'],
    calcMes: ['12'],
    calcAnio: ['2026'],
    calcUfv: ['2.35998'],
  });

  // 3. Métodos que pide el HTML
  protected onGrupoChange() {
    console.log('Grupo cambiado a:', this.form.value.grupoId);
    // Aquí podrías filtrar los auxiliares según el grupo seleccionado
  }

  protected onOficinaChange() {
    console.log('Oficina cambiada a:', this.form.value.oficinaId);
    // Aquí podrías filtrar los responsables según la oficina
  }
  meses = ['ENERO','FEBRERO','MARZO','ABRIL','MAYO','JUNIO','JULIO',
    'AGOSTO','SEPTIEMBRE','OCTUBRE','NOVIEMBRE','DICIEMBRE'];

  hoy() {
    const d = new Date();
    this.form.patchValue({
      calcDia: String(d.getDate()).padStart(2, '0'),
      calcMes: String(d.getMonth() + 1),
      calcAnio: String(d.getFullYear())
    });
  }
  protected cerrarVentana() {
    // Vuelve a la pantalla anterior (el Layout)
    this.location.back();
    // O si prefieres redirigir al home explícitamente:
    // this.router.navigate(['/home']);
  }
}
