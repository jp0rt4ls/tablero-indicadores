import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INICIO_VISIBLE, PUNTOS_POR_DIA, buscarIndicador } from '../src/motor/red.ts';
import type { Alerta } from '../src/motor/tipos.ts';
import { alertasEnCsv, textoDuracion, textoMomento, textoValor } from '../src/vista/formato.ts';

test('momentos, duraciones y valores en español', () => {
  assert.equal(textoMomento(INICIO_VISIBLE), 'Día 1, 00:00');
  assert.equal(textoMomento(INICIO_VISIBLE + PUNTOS_POR_DIA + 30), 'Día 2, 07:30');
  assert.equal(textoDuracion(3), '45 min');
  assert.equal(textoDuracion(8), '2 h');
  assert.equal(textoDuracion(31), '7 h 45 min');
  assert.equal(textoValor(4.356, buscarIndicador('presion')), '4,36 bar');
  assert.equal(textoValor(null, buscarIndicador('presion')), 'Sin datos');
});

test('el CSV sale con encabezado y nombres legibles', () => {
  const alerta: Alerta = {
    id: 'x',
    sitio: 'timbo',
    indicador: 'temperatura',
    tipo: 'limite',
    severidad: 'critica',
    detectada: INICIO_VISIBLE,
    cerrada: null,
    peor: { indice: INICIO_VISIBLE, valor: 80, esperado: 55 },
  };
  const [encabezado, fila] = alertasEnCsv([alerta], new Set(['x'])).split('\r\n');
  assert.equal(encabezado, 'Estación;Indicador;Motivo;Severidad;Detectada;Cerrada;Reconocida');
  assert.equal(fila, 'Estación Timbó;Temperatura;Fuera del límite de operación;Crítica;Día 1, 00:00;Abierta;Sí');
});
