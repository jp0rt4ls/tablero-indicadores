import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { SeriePreparada } from '../motor/alertas.ts';
import { INICIO_VISIBLE, PUNTOS_POR_DIA } from '../motor/red.ts';
import type { Alerta, Indicador } from '../motor/tipos.ts';
import { textoHora, textoMomento, textoValor } from './formato.ts';

interface Props {
  serie: SeriePreparada;
  indicador: Indicador;
  alertas: Alerta[];
  ahora: number;
  horas: number;
  umbral: number;
}

const ALTO = 300;
const MARGEN = { arriba: 16, derecha: 12, abajo: 28, izquierda: 48 };

export function Grafico({ serie, indicador, alertas, ahora, horas, umbral }: Props) {
  const marco = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(720);
  const [cursor, setCursor] = useState<number | null>(null);

  useEffect(() => {
    const observador = new ResizeObserver(([entrada]) => setAncho(Math.max(280, entrada!.contentRect.width)));
    observador.observe(marco.current!);
    return () => observador.disconnect();
  }, []);

  const desde = Math.max(INICIO_VISIBLE, ahora - horas * 4);
  const indices = Array.from({ length: ahora - desde + 1 }, (_, k) => desde + k);

  const numeros: number[] = [];
  for (const i of indices) {
    const valor = serie.valores[i];
    const ref = serie.referencias[i];
    if (valor != null) numeros.push(valor);
    if (ref) numeros.push(ref.esperado - umbral * ref.dispersion, ref.esperado + umbral * ref.dispersion);
  }
  const crudoMin = Math.min(...numeros);
  const crudoMax = Math.max(...numeros);
  const aire = (crudoMax - crudoMin) * 0.08 || 1;
  // Un límite se dibuja solo si está cerca: si no, aplastaría la línea.
  const tolerancia = (crudoMax - crudoMin) * 0.6;
  const limites = [
    { nombre: 'Mínimo', valor: indicador.minimo },
    { nombre: 'Máximo', valor: indicador.maximo },
  ].filter(
    (l): l is { nombre: string; valor: number } =>
      l.valor != null && l.valor > crudoMin - tolerancia && l.valor < crudoMax + tolerancia,
  );
  const min = Math.min(crudoMin, ...limites.map((l) => l.valor)) - aire;
  const max = Math.max(crudoMax, ...limites.map((l) => l.valor)) + aire;

  const anchoUtil = ancho - MARGEN.izquierda - MARGEN.derecha;
  const altoUtil = ALTO - MARGEN.arriba - MARGEN.abajo;
  const x = (i: number) => MARGEN.izquierda + ((i - desde) / Math.max(1, ahora - desde)) * anchoUtil;
  const y = (n: number) => MARGEN.arriba + (1 - (n - min) / (max - min)) * altoUtil;

  let linea = '';
  let enCurso = false;
  for (const i of indices) {
    const valor = serie.valores[i];
    if (valor == null) {
      enCurso = false; // un hueco en los datos se ve como hueco, no se rellena
      continue;
    }
    linea += `${enCurso ? 'L' : 'M'}${x(i).toFixed(1)},${y(valor).toFixed(1)}`;
    enCurso = true;
  }

  const conRef = indices.filter((i) => serie.referencias[i]);
  const borde = (signo: 1 | -1) => (i: number) => {
    const ref = serie.referencias[i]!;
    return `${x(i).toFixed(1)},${y(ref.esperado + signo * umbral * ref.dispersion).toFixed(1)}`;
  };
  const banda = `M${conRef.map(borde(1)).join('L')}L${[...conRef].reverse().map(borde(-1)).join('L')}Z`;

  const marcasY = escalonar(min, max, 5);
  const angosto = ancho < 520;
  const pasoX = (horas <= 24 ? (angosto ? 8 : 4) : angosto ? 24 : 12) * 4;
  const marcasX = indices.filter((i) => (i - INICIO_VISIBLE) % pasoX === 0);

  const elegido = cursor == null ? null : Math.min(ahora, Math.max(desde, cursor));
  const valorElegido = elegido == null ? null : (serie.valores[elegido] ?? null);
  const refElegida = elegido == null ? null : serie.referencias[elegido];

  const mover = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setCursor(Math.round(desde + ((px - MARGEN.izquierda) / anchoUtil) * (ahora - desde)));
  };
  const teclear = (e: KeyboardEvent) => {
    const paso = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!paso) return;
    e.preventDefault();
    setCursor(Math.min(ahora, Math.max(desde, (elegido ?? ahora) + paso)));
  };

  return (
    <div className="grafico" ref={marco}>
      <svg
        width={ancho}
        height={ALTO}
        role="img"
        tabIndex={0}
        aria-label={`Evolución de ${indicador.nombre}. Usá las flechas izquierda y derecha para recorrer los valores.`}
        onPointerMove={mover}
        onPointerDown={mover}
        onPointerLeave={() => setCursor(null)}
        onKeyDown={teclear}
        onBlur={() => setCursor(null)}
      >
        {alertas.map((a) => {
          const inicio = Math.max(a.detectada, desde);
          const fin = Math.min(a.cerrada ?? ahora, ahora);
          if (fin < desde) return null;
          return (
            <rect
              key={a.id}
              className={`tramo-${a.severidad}`}
              x={x(inicio)}
              y={MARGEN.arriba}
              width={Math.max(2, x(fin) - x(inicio))}
              height={altoUtil}
            />
          );
        })}
        {marcasY.map((n) => (
          <g key={n}>
            <line className="grilla" x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} y1={y(n)} y2={y(n)} />
            <text className="eje" x={MARGEN.izquierda - 8} y={y(n) + 4} textAnchor="end">
              {n.toLocaleString('es-AR')}
            </text>
          </g>
        ))}
        {marcasX.map((i) => {
          const medianoche = (i - INICIO_VISIBLE) % PUNTOS_POR_DIA === 0;
          return (
            <text key={i} className="eje" x={x(i)} y={ALTO - 8} textAnchor={x(i) > ancho - 40 ? 'end' : 'middle'}>
              {medianoche ? textoMomento(i).split(',')[0] : textoHora(i)}
            </text>
          );
        })}
        <path className="banda" d={banda} />
        {limites.map((l) => (
          <g key={l.nombre}>
            <line className="limite" x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} y1={y(l.valor)} y2={y(l.valor)} />
            <text className="eje eje-limite" x={MARGEN.izquierda + 6} y={y(l.valor) - 5}>
              {l.nombre} {textoValor(l.valor, indicador)}
            </text>
          </g>
        ))}
        <path className="linea" d={linea} />
        {elegido != null && (
          <g>
            <line className="mira" x1={x(elegido)} x2={x(elegido)} y1={MARGEN.arriba} y2={MARGEN.arriba + altoUtil} />
            {valorElegido != null && <circle className="punto" cx={x(elegido)} cy={y(valorElegido)} r="4.5" />}
          </g>
        )}
      </svg>
      {elegido != null && (
        <div className="globo" role="status" style={{ left: Math.min(Math.max(x(elegido), 92), ancho - 92) }}>
          <strong>{textoValor(valorElegido, indicador)}</strong>
          {refElegida && <span>Habitual: {textoValor(refElegida.esperado, indicador)}</span>}
          <span>{textoMomento(elegido)}</span>
        </div>
      )}
    </div>
  );
}

/** Marcas de eje en números redondos (1, 2 o 5 por potencia de diez). */
function escalonar(min: number, max: number, cantidad: number): number[] {
  const bruto = (max - min) / cantidad;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const paso = [1, 2, 5, 10].map((m) => m * potencia).find((p) => p >= bruto)!;
  const marcas: number[] = [];
  for (let n = Math.ceil(min / paso) * paso; n <= max; n += paso) marcas.push(Number(n.toFixed(6)));
  return marcas;
}
