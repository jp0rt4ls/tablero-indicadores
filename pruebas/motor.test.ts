import assert from 'node:assert/strict';
import { test } from 'node:test';
import { detectar, evaluar, LECTURAS_PARA_ABRIR, preparar } from '../src/motor/alertas.ts';
import { INICIO_VISIBLE, TOTAL_PUNTOS } from '../src/motor/red.ts';
import { calcularReferencia, mediana } from '../src/motor/referencia.ts';
import { INCIDENTES, simular } from '../src/motor/simulador.ts';
import type { Serie } from '../src/motor/tipos.ts';

const FIN = TOTAL_PUNTOS - 1;

/** Serie de caudal plana en 100, con los cambios que pida cada prueba. */
function plana(cambios: Record<number, number | null> = {}) {
  const valores: (number | null)[] = Array(TOTAL_PUNTOS).fill(100);
  for (const [i, valor] of Object.entries(cambios)) valores[INICIO_VISIBLE + Number(i)] = valor;
  const serie: Serie = { sitio: 'aromo', indicador: 'caudal', valores };
  return preparar([serie])[0]!;
}
const tramo = (desde: number, largo: number, valor: number | null) =>
  Object.fromEntries(Array.from({ length: largo }, (_, k) => [desde + k, valor]));

test('mediana con cantidad par e impar', () => {
  assert.equal(mediana([3, 1, 2]), 2);
  assert.equal(mediana([4, 1, 3, 2]), 2.5);
});

test('la simulación es repetible', () => {
  assert.deepEqual(simular(7), simular(7));
  assert.notDeepEqual(simular(7), simular(8));
});

test('una serie estable no genera alertas', () => {
  assert.equal(detectar(plana(), FIN, 4).length, 0);
});

test('un pico aislado no alcanza para avisar', () => {
  assert.equal(detectar(plana(tramo(20, LECTURAS_PARA_ABRIR - 1, 160)), FIN, 4).length, 0);
});

test('un desvío sostenido avisa a la tercera lectura y después cierra', () => {
  const [alerta, ...resto] = detectar(plana(tramo(20, 10, 130)), FIN, 4);
  assert.equal(resto.length, 0);
  assert.equal(alerta?.tipo, 'desvio');
  assert.equal(alerta?.severidad, 'atencion');
  assert.equal(alerta?.detectada, INICIO_VISIBLE + 22);
  assert.equal(alerta?.cerrada, INICIO_VISIBLE + 33);
});

test('cruzar un límite de operación es crítico', () => {
  assert.equal(detectar(plana(tramo(20, 5, 10)), FIN, 4)[0]?.severidad, 'critica');
});

test('la falta de datos también avisa', () => {
  assert.equal(detectar(plana(tramo(20, 5, null)), FIN, 4)[0]?.tipo, 'sin-datos');
});

test('la referencia no mira el futuro', () => {
  const valores = simular()[0]!.valores;
  const i = INICIO_VISIBLE + 50;
  const recortada = valores.map((x, j) => (j >= i ? 9999 : x));
  assert.deepEqual(calcularReferencia(valores, i, 1), calcularReferencia(recortada, i, 1));
});

test('avanzar en el tiempo no cambia las alertas que ya se habían dado', () => {
  for (const serie of preparar(simular())) {
    const antes = detectar(serie, INICIO_VISIBLE + 150, 4).map((a) => a.id);
    const despues = detectar(serie, FIN, 4).map((a) => a.id);
    assert.deepEqual(despues.slice(0, antes.length), antes);
  }
});

test('los números publicados en el README son los que da el motor', () => {
  const alertas = preparar(simular()).flatMap((s) => detectar(s, FIN, 4));
  const r = evaluar(alertas, INCIDENTES);
  assert.equal(r.detectados.length, 5);
  assert.deepEqual(r.perdidos.map((p) => p.sitio), ['nandubay']);
  assert.equal(r.falsas.length, 0);
});

test('más sensibilidad trae falsas alarmas', () => {
  const alertas = preparar(simular()).flatMap((s) => detectar(s, FIN, 2.5));
  assert.equal(evaluar(alertas, INCIDENTES).falsas.length, 3);
});
