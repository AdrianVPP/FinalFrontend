export interface OficinaDbf {
  entidad: string; // ENTIDAD (ej. "16")
  unidad: string; // UNIDAD (ej. "val")
  codofic: number; // CODOFIC (ej. 1, 2, 3)
  nomofic: string; // NOMOFIC (ej. "val", "adri", "UATF")
  observ: string; // OBSERV
  feult: string; // FEULT (ej. "06/12/2026" o ISO string)
  usuar: string; // USUAR (ej. "admin")
  apiEstado: number; // API_ESTADO (ej. 1 = ACTIVO, 3 = INACTIVO)
}

export interface ResponsableDbf {
  cod: number;
  entidad: string;
  unidad: string;
  codofic: number;
  responsable: string;
  cargo: string;
  ci: string;
  expedido: string;
  estado: 'ACTIVO' | 'INACTIVO';
}
