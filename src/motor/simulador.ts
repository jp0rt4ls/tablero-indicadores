import { INICIO_VISIBLE, INDICADORES, PUNTOS_POR_DIA, SITIOS, TOTAL_PUNTOS } from './red.ts';
import type { Incidente, IndicadorId, Serie } from './tipos.ts';

/** Generador pseudoaleatorio con semilla (mulberry32): mismos datos en cada visita. */
export function crearAzar(semilla: number): () => number {
  let estado = semilla >>> 0;
  return () => {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const normal = (azar: () => number) =>
  Math.sqrt(-2 * Math.log(1 - azar())) * Math.cos(2 * Math.PI * azar());

/** Demanda diaria entre 0 y 1: baja de madrugada, con picos a la mañana y a la noche. */
function demanda(indice: number): number {
  const hora = ((indice % PUNTOS_POR_DIA) / PUNTOS_POR_DIA) * 24;
  const pico = (centro: number, ancho: number) => Math.exp(-((hora - centro) ** 2) / (2 * ancho ** 2));
  return 0.25 + 0.6 * pico(9, 2.6) + 0.75 * pico(20, 2.4);
}

const PERFIL: Record<IndicadorId, { base: number; amplitud: number; ruido: number }> = {
  caudal: { base: 90, amplitud: 70, ruido: 3 },
  presion: { base: 5.2, amplitud: -0.6, ruido: 0.06 },
  temperatura: { base: 48, amplitud: 11, ruido: 0.7 },
  energia: { base: 42, amplitud: 38, ruido: 1.6 },
  vibracion: { base: 1.7, amplitud: 0.5, ruido: 0.08 },
};

const v = (dia: number, hora: number) => INICIO_VISIBLE + (dia - 1) * PUNTOS_POR_DIA + hora * 4;

type Efecto = (valor: number, avance: number) => number | null;

const GUION: (Incidente & { efecto: Efecto })[] = [
  { sitio: 'aromo', indicador: 'caudal', desde: v(1, 8), hasta: v(1, 11), descripcion: 'El sensor deja de informar', efecto: () => null },
  { sitio: 'espinillo', indicador: 'energia', desde: v(1, 14), hasta: v(1, 21), descripcion: 'Consumo 25 % mayor al habitual', efecto: (x) => x * 1.25 },
  { sitio: 'timbo', indicador: 'temperatura', desde: v(2, 6), hasta: v(2, 12), descripcion: 'Sobrecalentamiento', efecto: (x, a) => x + 24 * Math.min(1, a * 2) },
  { sitio: 'nandubay', indicador: 'caudal', desde: v(2, 13), hasta: v(2, 18), descripcion: 'Caída leve de caudal (6 %), difícil de distinguir', efecto: (x) => x * 0.94 },
  { sitio: 'ceibo', indicador: 'presion', desde: v(3, 9), hasta: v(3, 20), descripcion: 'Pérdida de presión progresiva', efecto: (x, a) => x - 2.6 * Math.min(1, a * 1.6) },
  { sitio: 'tala', indicador: 'vibracion', desde: v(3, 4), hasta: v(3, 23), descripcion: 'Vibración que crece de a poco', efecto: (x, a) => x + 2 * a },
];

export const INCIDENTES: Incidente[] = GUION.map(({ efecto: _efecto, ...incidente }) => incidente);

export function simular(semilla = 2026): Serie[] {
  return SITIOS.flatMap((sitio, s) =>
    INDICADORES.map((indicador, k): Serie => {
      const azar = crearAzar(semilla + s * 101 + k * 13);
      const perfil = PERFIL[indicador.id];
      const escala = 0.88 + s * 0.045; // cada estación tiene su propio nivel
      const evento = GUION.find((g) => g.sitio === sitio.id && g.indicador === indicador.id);
      let arrastre = 0;
      const valores = Array.from({ length: TOTAL_PUNTOS }, (_, i) => {
        // El ruido tiene memoria: un valor alto suele venir seguido de otro alto.
        arrastre = 0.5 * arrastre + normal(azar) * perfil.ruido * 0.87;
        const valor = (perfil.base + perfil.amplitud * demanda(i)) * escala + arrastre;
        if (!evento || i < evento.desde || i >= evento.hasta) return valor;
        return evento.efecto(valor, (i - evento.desde) / (evento.hasta - evento.desde));
      });
      return { sitio: sitio.id, indicador: indicador.id, valores };
    }),
  );
}
