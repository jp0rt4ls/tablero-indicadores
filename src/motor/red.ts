import type { Indicador, Sitio } from './tipos.ts';

// Red de bombeo de agua inventada. Los nombres son árboles del litoral.
export const SITIOS: Sitio[] = [
  { id: 'aromo', nombre: 'Estación Aromo' },
  { id: 'ceibo', nombre: 'Estación Ceibo' },
  { id: 'espinillo', nombre: 'Estación Espinillo' },
  { id: 'nandubay', nombre: 'Estación Ñandubay' },
  { id: 'tala', nombre: 'Estación Tala' },
  { id: 'timbo', nombre: 'Estación Timbó' },
];

export const INDICADORES: Indicador[] = [
  { id: 'caudal', nombre: 'Caudal', unidad: 'm³/h', decimales: 0, minimo: 40, dispersionMinima: 2 },
  { id: 'presion', nombre: 'Presión', unidad: 'bar', decimales: 2, minimo: 3, maximo: 6.5, dispersionMinima: 0.05 },
  { id: 'temperatura', nombre: 'Temperatura', unidad: '°C', decimales: 1, maximo: 75, dispersionMinima: 0.5 },
  { id: 'energia', nombre: 'Energía', unidad: 'kW', decimales: 0, dispersionMinima: 1 },
  { id: 'vibracion', nombre: 'Vibración', unidad: 'mm/s', decimales: 2, maximo: 4.5, dispersionMinima: 0.06 },
];

export const MINUTOS_POR_PUNTO = 15;
export const PUNTOS_POR_DIA = (24 * 60) / MINUTOS_POR_PUNTO;
export const DIAS_HISTORIA = 7;
export const DIAS_VISIBLES = 3;
/** Primer punto que se muestra: lo anterior es solo historia para aprender lo habitual. */
export const INICIO_VISIBLE = DIAS_HISTORIA * PUNTOS_POR_DIA;
export const TOTAL_PUNTOS = (DIAS_HISTORIA + DIAS_VISIBLES) * PUNTOS_POR_DIA;

const ORIGEN = Date.UTC(2026, 2, 2);
export const fechaDe = (indice: number): Date => new Date(ORIGEN + indice * MINUTOS_POR_PUNTO * 60_000);

export const buscarSitio = (id: string): Sitio => SITIOS.find((s) => s.id === id)!;
export const buscarIndicador = (id: string): Indicador => INDICADORES.find((i) => i.id === id)!;
