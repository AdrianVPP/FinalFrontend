import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-activos-fijos',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule],
  templateUrl: './activos-fijos.html',
  styleUrl: './activos-fijos.scss',
})
export class ActivosFijosComponent {
  private fb = inject(FormBuilder);

  // Signals para el estado (opcional, pero útil para habilitar/deshabilitar botones)
  protected readonly isEditing = signal(false);

  // Formulario Reactivo con todos los campos de la captura
  protected readonly form = this.fb.group({
    // Cabecera
    codigo: [''],
    codigoAdt: [''],
    incorporacionDia: ['00'],
    incorporacionMes: ['00'],
    incorporacionAnio: ['0000'],
    indiceUfv: [{ value: '0.00000', disabled: true }],

    // Datos del Activo
    descripcion: [''],
    grupo: [''], // Aquí iría un select con los grupos del backend
    auxiliar: [''], // Select
    oficina: [''], // Select
    responsable: [''], // Select
    cargo: [''],
    estadoActivo: [''],
    observaciones: [''],
    deprecia: [false],
    actualizar: [false],
    idBien: [''],
    orgFinanciador: [''], // Select
    nroConvenio: [''],

    // Datos Financieros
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

    // Calculados a
    calcDia: ['06'],
    calcMes: ['12'],
    calcAnio: ['2026'],
    calcUfv: ['2.35998'],
  });

  // Métodos de los botones del panel lateral
  nuevo() {
    this.form.reset();
    this.isEditing.set(true);
  }

  guardar() {
    if (this.form.invalid) return;
    console.log('Datos a guardar:', this.form.getRawValue());
    // Aquí llamas a tu servicio de Angular para hacer el POST al backend
  }

  cancelar() {
    this.isEditing.set(false);
    // Lógica para recargar o limpiar
  }
}
