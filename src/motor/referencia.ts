import { DIAS_HISTORIA, PUNTOS_POR_DIA } from './red.ts';
import type { Referencia } from './tipos.ts';

const VENTANA = 2; // puntos vecinos a cada lado (±30 minutos)

export function mediana(numeros: number[]): number {
  const orden = [...numeros].sort((a, b) => a - b);
  const mitad = orden.length >> 1;
  return orden.length % 2 ? orden[mitad]! : (orden[mitad - 1]! + orden[mitad]!) / 2;
}

/**
 * Qué valor es habitual para un punto: la mediana de la misma hora en los días previos.
 * Se usa mediana y no promedio para que un incidente viejo no corra la referencia.
 * Solo mira hacia atrás: en operación real el futuro no se conoce.
 */
export function calcularReferencia(
  valores: (number | null)[],
  indice: number,
  dispersionMinima: number,
): Referencia | null {
  const muestra: number[] = [];
  for (let dia = 1; dia <= DIAS_HISTORIA; dia++) {
    const centro = indice - dia * PUNTOS_POR_DIA;
    for (let j = centro - VENTANA; j <= centro + VENTANA; j++) {
      const valor = valores[j];
      if (valor != null) muestra.push(valor);
    }
  }
  if (muestra.length < 10) return null;
  const esperado = mediana(muestra);
  // 1,4826 lleva la desviación absoluta mediana a la escala de un desvío estándar.
  const dispersion = 1.4826 * mediana(muestra.map((x) => Math.abs(x - esperado)));
  return { esperado, dispersion: Math.max(dispersion, dispersionMinima) };
}
