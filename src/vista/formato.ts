import { INICIO_VISIBLE, MINUTOS_POR_PUNTO, PUNTOS_POR_DIA, buscarIndicador, buscarSitio, fechaDe } from '../motor/red.ts';
import type { Alerta, Indicador, TipoAlerta } from '../motor/tipos.ts';

const hora = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC' });

export const textoHora = (i: number) => hora.format(fechaDe(i));
export const textoMomento = (i: number) =>
  `Día ${Math.floor((i - INICIO_VISIBLE) / PUNTOS_POR_DIA) + 1}, ${textoHora(i)}`;

export function textoValor(valor: number | null, indicador: Indicador): string {
  if (valor == null) return 'Sin datos';
  const numero = valor.toLocaleString('es-AR', {
    minimumFractionDigits: indicador.decimales,
    maximumFractionDigits: indicador.decimales,
  });
  return `${numero} ${indicador.unidad}`;
}

export function textoDuracion(puntos: number): string {
  const minutos = puntos * MINUTOS_POR_PUNTO;
  if (minutos < 60) return `${minutos} min`;
  const resto = minutos % 60;
  return `${Math.floor(minutos / 60)} h${resto ? ` ${resto} min` : ''}`;
}

export const NOMBRE_TIPO: Record<TipoAlerta, string> = {
  desvio: 'Fuera de lo habitual',
  limite: 'Fuera del límite de operación',
  'sin-datos': 'El sensor no informa',
};

/** CSV con punto y coma: es lo que abre bien el Excel en español. */
export function alertasEnCsv(alertas: Alerta[], reconocidas: Set<string>): string {
  const filas = alertas.map((a) => [
    buscarSitio(a.sitio).nombre,
    buscarIndicador(a.indicador).nombre,
    NOMBRE_TIPO[a.tipo],
    a.severidad === 'critica' ? 'Crítica' : 'Atención',
    textoMomento(a.detectada),
    a.cerrada == null ? 'Abierta' : textoMomento(a.cerrada),
    reconocidas.has(a.id) ? 'Sí' : 'No',
  ]);
  return [['Estación', 'Indicador', 'Motivo', 'Severidad', 'Detectada', 'Cerrada', 'Reconocida'], ...filas]
    .map((fila) => fila.join(';'))
    .join('\r\n');
}
