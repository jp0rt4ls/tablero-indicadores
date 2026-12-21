export type SitioId = 'aromo' | 'ceibo' | 'espinillo' | 'nandubay' | 'tala' | 'timbo';
export type IndicadorId = 'caudal' | 'presion' | 'temperatura' | 'energia' | 'vibracion';

export interface Sitio {
  id: SitioId;
  nombre: string;
}

export interface Indicador {
  id: IndicadorId;
  nombre: string;
  unidad: string;
  decimales: number;
  /** Límites de operación: cruzarlos es crítico aunque el valor sea "habitual". */
  minimo?: number;
  maximo?: number;
  /** Variación mínima que se considera normal. Evita alertar por diferencias irrelevantes. */
  dispersionMinima: number;
}

export interface Serie {
  sitio: SitioId;
  indicador: IndicadorId;
  /** null = el sensor no informó. */
  valores: (number | null)[];
}

/** Desvío agregado a propósito en los datos. Sirve para medir si el motor lo encuentra. */
export interface Incidente {
  sitio: SitioId;
  indicador: IndicadorId;
  desde: number;
  hasta: number;
  descripcion: string;
}

export interface Referencia {
  esperado: number;
  dispersion: number;
}

export type TipoAlerta = 'desvio' | 'limite' | 'sin-datos';
export type Severidad = 'atencion' | 'critica';

export interface Alerta {
  id: string;
  sitio: SitioId;
  indicador: IndicadorId;
  tipo: TipoAlerta;
  severidad: Severidad;
  /** Momento en que el motor avisó. */
  detectada: number;
  /** null = sigue abierta. */
  cerrada: number | null;
  /** Punto más alejado de lo esperado. */
  peor: { indice: number; valor: number | null; esperado: number };
}
