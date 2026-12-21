import { INICIO_VISIBLE, MINUTOS_POR_PUNTO, buscarIndicador } from './red.ts';
import { calcularReferencia } from './referencia.ts';
import type { Alerta, Incidente, Referencia, Serie, TipoAlerta } from './tipos.ts';

export interface SeriePreparada extends Serie {
  referencias: (Referencia | null)[];
}

/** La referencia no depende de la sensibilidad, así que se calcula una sola vez. */
export function preparar(series: Serie[]): SeriePreparada[] {
  return series.map((serie) => {
    const { dispersionMinima } = buscarIndicador(serie.indicador);
    const referencias = serie.valores.map((_, i) =>
      i < INICIO_VISIBLE ? null : calcularReferencia(serie.valores, i, dispersionMinima),
    );
    return { ...serie, referencias };
  });
}

/** Lecturas seguidas necesarias para avisar y para cerrar. Filtran los picos aislados. */
export const LECTURAS_PARA_ABRIR = 3;
export const LECTURAS_PARA_CERRAR = 4;

/** Recorre una serie en orden, como si los datos llegaran en vivo, hasta el punto `hasta`. */
export function detectar(serie: SeriePreparada, hasta: number, umbral: number): Alerta[] {
  const { minimo = -Infinity, maximo = Infinity } = buscarIndicador(serie.indicador);
  const alertas: Alerta[] = [];
  const racha: Record<TipoAlerta, number> = { desvio: 0, limite: 0, 'sin-datos': 0 };
  let abierta: Alerta | null = null;
  let normales = 0;
  let peorPuntaje = 0;

  for (let i = INICIO_VISIBLE; i <= hasta && i < serie.valores.length; i++) {
    const valor = serie.valores[i] ?? null;
    const ref = serie.referencias[i];
    if (!ref) continue;
    const puntaje = valor == null ? 0 : Math.abs(valor - ref.esperado) / ref.dispersion;
    const fueraDeLimite = valor != null && (valor < minimo || valor > maximo);

    racha['sin-datos'] = valor == null ? racha['sin-datos'] + 1 : 0;
    racha.limite = fueraDeLimite ? racha.limite + 1 : 0;
    racha.desvio = puntaje >= umbral ? racha.desvio + 1 : 0;

    const tipo = (['limite', 'desvio', 'sin-datos'] as const).find((t) => racha[t] >= LECTURAS_PARA_ABRIR);

    if (tipo && !abierta) {
      abierta = {
        id: `${serie.sitio}-${serie.indicador}-${i}`,
        sitio: serie.sitio,
        indicador: serie.indicador,
        tipo,
        severidad: tipo === 'limite' ? 'critica' : 'atencion',
        detectada: i,
        cerrada: null,
        peor: { indice: i, valor, esperado: ref.esperado },
      };
      alertas.push(abierta);
      peorPuntaje = puntaje;
      normales = 0;
      continue;
    }
    if (!abierta) continue;

    if (tipo === 'limite') {
      abierta.tipo = 'limite';
      abierta.severidad = 'critica';
    }
    if (puntaje > peorPuntaje) {
      peorPuntaje = puntaje;
      abierta.peor = { indice: i, valor, esperado: ref.esperado };
    }
    // Para cerrar se pide volver bien adentro de lo normal: evita que la alerta parpadee.
    const recuperado = valor != null && !fueraDeLimite && puntaje < umbral * 0.6;
    normales = recuperado ? normales + 1 : 0;
    if (normales >= LECTURAS_PARA_CERRAR) {
      abierta.cerrada = i;
      abierta = null;
    }
  }
  return alertas;
}

export interface Evaluacion {
  detectados: { incidente: Incidente; demoraMinutos: number }[];
  perdidos: Incidente[];
  falsas: Alerta[];
}

/** Compara lo que avisó el motor con los incidentes que se agregaron a los datos. */
export function evaluar(alertas: Alerta[], incidentes: Incidente[]): Evaluacion {
  const coincide = (a: Alerta, x: Incidente) =>
    a.sitio === x.sitio && a.indicador === x.indicador && a.detectada >= x.desde && a.detectada < x.hasta;
  const detectados: Evaluacion['detectados'] = [];
  const perdidos: Incidente[] = [];
  for (const incidente of incidentes) {
    const primera = alertas.filter((a) => coincide(a, incidente)).sort((a, b) => a.detectada - b.detectada)[0];
    if (primera) detectados.push({ incidente, demoraMinutos: (primera.detectada - incidente.desde) * MINUTOS_POR_PUNTO });
    else perdidos.push(incidente);
  }
  const falsas = alertas.filter((a) => !incidentes.some((x) => coincide(a, x)));
  return { detectados, perdidos, falsas };
}
