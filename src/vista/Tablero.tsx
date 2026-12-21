import { useEffect, useMemo, useState } from 'react';
import { detectar, evaluar, preparar } from '../motor/alertas.ts';
import {
  INDICADORES,
  INICIO_VISIBLE,
  PUNTOS_POR_DIA,
  SITIOS,
  TOTAL_PUNTOS,
  buscarIndicador,
  buscarSitio,
} from '../motor/red.ts';
import { INCIDENTES, simular } from '../motor/simulador.ts';
import type { Alerta, IndicadorId, SitioId } from '../motor/tipos.ts';
import { IconoEstado, NOMBRE_ESTADO, type NivelEstado } from './Estado.tsx';
import { Grafico } from './Grafico.tsx';
import { NOMBRE_TIPO, alertasEnCsv, textoDuracion, textoMomento, textoValor } from './formato.ts';

const SERIES = preparar(simular());
const ULTIMO = TOTAL_PUNTOS - 1;
const MOMENTO_INICIAL = INICIO_VISIBLE + 2 * PUNTOS_POR_DIA + 18 * 4;
const RANGOS = [24, 48, 72];

const nivelDe = (alerta?: Alerta): NivelEstado =>
  !alerta ? 'normal' : alerta.tipo === 'sin-datos' ? 'sin-datos' : alerta.severidad;
const nombreCorto = (id: SitioId) => buscarSitio(id).nombre.replace('Estación ', '');

export function Tablero() {
  const [ahora, setAhora] = useState(MOMENTO_INICIAL);
  const [corriendo, setCorriendo] = useState(false);
  const [umbral, setUmbral] = useState(4);
  const [horas, setHoras] = useState(24);
  const [foco, setFoco] = useState<{ sitio: SitioId; indicador: IndicadorId }>({ sitio: 'ceibo', indicador: 'presion' });
  const [reconocidas, setReconocidas] = useState<Set<string>>(new Set());

  const avanzando = corriendo && ahora < ULTIMO;
  useEffect(() => {
    if (!avanzando) return;
    const reloj = setInterval(() => setAhora((i) => Math.min(ULTIMO, i + 1)), 500);
    return () => clearInterval(reloj);
  }, [avanzando]);

  const alertas = useMemo(() => SERIES.flatMap((s) => detectar(s, ahora, umbral)), [ahora, umbral]);
  const evaluacion = useMemo(
    () => evaluar(SERIES.flatMap((s) => detectar(s, ULTIMO, umbral)), INCIDENTES),
    [umbral],
  );

  const peso = (a: Alerta) => (reconocidas.has(a.id) ? 2 : 0) + (a.severidad === 'critica' ? 0 : 1);
  const abiertas = alertas
    .filter((a) => a.cerrada == null)
    .sort((a, b) => peso(a) - peso(b) || b.detectada - a.detectada);
  const cerradas = alertas.filter((a) => a.cerrada != null).sort((a, b) => b.cerrada! - a.cerrada!);
  const criticas = abiertas.filter((a) => a.severidad === 'critica').length;
  const conAlerta = new Set(abiertas.map((a) => a.sitio)).size;
  const informan = SERIES.filter((s) => s.valores[ahora] != null).length;

  const serie = SERIES.find((s) => s.sitio === foco.sitio && s.indicador === foco.indicador)!;
  const indicador = buscarIndicador(foco.indicador);
  const alertasFoco = alertas.filter((a) => a.sitio === foco.sitio && a.indicador === foco.indicador);
  const nivelFoco = nivelDe(alertasFoco.find((a) => a.cerrada == null));
  const refAhora = serie.referencias[ahora];
  const ultimas = Array.from({ length: 12 }, (_, k) => ahora - k).filter((i) => i >= INICIO_VISIBLE);

  const alternarReconocida = (id: string) =>
    setReconocidas((previas) => {
      const nuevas = new Set(previas);
      if (!nuevas.delete(id)) nuevas.add(id);
      return nuevas;
    });

  const alternarReloj = () => {
    if (ahora === ULTIMO) setAhora(INICIO_VISIBLE);
    setCorriendo(!avanzando);
  };

  const descargar = () => {
    // El BOM inicial hace que Excel lea bien los acentos.
    const archivo = new Blob(['\uFEFF' + alertasEnCsv(alertas, reconocidas)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(archivo);
    Object.assign(document.createElement('a'), { href: url, download: 'alertas.csv' }).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <>
      <header className="cabecera">
        <div>
          <h1>Tablero de indicadores</h1>
          <p>Red de bombeo inventada: 6 estaciones, 5 indicadores. Todos los datos son simulados.</p>
        </div>
        <div className="reloj">
          <button className="principal" onClick={alternarReloj}>
            {avanzando ? 'Pausar' : ahora === ULTIMO ? 'Repetir' : 'Avanzar el tiempo'}
          </button>
          <label>
            <span>
              Ahora: <strong>{textoMomento(ahora)}</strong>
            </span>
            <input
              type="range"
              min={INICIO_VISIBLE}
              max={ULTIMO}
              value={ahora}
              onChange={(e) => setAhora(Number(e.target.value))}
            />
          </label>
        </div>
      </header>

      <main>
        <dl className="resumen">
          <div>
            <dt>Alertas abiertas</dt>
            <dd>{abiertas.length}</dd>
          </div>
          <div>
            <dt>Críticas</dt>
            <dd>
              {criticas > 0 && <IconoEstado nivel="critica" />}
              {criticas}
            </dd>
          </div>
          <div>
            <dt>Estaciones sin alertas</dt>
            <dd>
              {SITIOS.length - conAlerta} <small>de {SITIOS.length}</small>
            </dd>
          </div>
          <div>
            <dt>Sensores informando</dt>
            <dd>
              {informan} <small>de {SERIES.length}</small>
            </dd>
          </div>
        </dl>

        <div className="cuerpo">
          <section className="panel" aria-labelledby="t-alertas">
            <div className="titulo">
              <h2 id="t-alertas">Qué mirar primero</h2>
              <button onClick={descargar} disabled={!alertas.length}>
                Descargar CSV
              </button>
            </div>
            {abiertas.length === 0 && <p className="vacio">No hay alertas abiertas en este momento.</p>}
            <ul className="alertas">
              {abiertas.map((a) => (
                <li key={a.id} className={reconocidas.has(a.id) ? 'reconocida' : undefined}>
                  <button
                    className="alerta"
                    aria-pressed={a.sitio === foco.sitio && a.indicador === foco.indicador}
                    onClick={() => setFoco({ sitio: a.sitio, indicador: a.indicador })}
                  >
                    <span className="nivel">
                      <IconoEstado nivel={nivelDe(a)} />
                      {NOMBRE_ESTADO[nivelDe(a)]}
                    </span>
                    <strong>
                      {buscarIndicador(a.indicador).nombre} en {nombreCorto(a.sitio)}
                    </strong>
                    <span>
                      {NOMBRE_TIPO[a.tipo]}. Abierta hace {textoDuracion(ahora - a.detectada)}
                    </span>
                  </button>
                  <button onClick={() => alternarReconocida(a.id)}>
                    {reconocidas.has(a.id) ? 'Reabrir' : 'Reconocer'}
                  </button>
                </li>
              ))}
            </ul>
            {cerradas.length > 0 && (
              <details>
                <summary>Cerradas ({cerradas.length})</summary>
                <ul className="cerradas">
                  {cerradas.map((a) => (
                    <li key={a.id}>
                      <button className="enlace" onClick={() => setFoco({ sitio: a.sitio, indicador: a.indicador })}>
                        {buscarIndicador(a.indicador).nombre} en {nombreCorto(a.sitio)}
                      </button>
                      <span>
                        {textoMomento(a.detectada)}. Duró {textoDuracion(a.cerrada! - a.detectada)}.
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            )}
          </section>

          <section className="panel" aria-labelledby="t-detalle">
            <div className="titulo">
              <div>
                <h2 id="t-detalle">
                  {indicador.nombre} en {buscarSitio(foco.sitio).nombre}
                </h2>
                <p className="lectura">
                  <strong>{textoValor(serie.valores[ahora] ?? null, indicador)}</strong>
                  {refAhora && <> (lo habitual a esta hora: {textoValor(refAhora.esperado, indicador)})</>}
                  <span className="nivel">
                    <IconoEstado nivel={nivelFoco} />
                    {NOMBRE_ESTADO[nivelFoco]}
                  </span>
                </p>
              </div>
              <div className="rangos" role="group" aria-label="Período del gráfico">
                {RANGOS.map((h) => (
                  <button key={h} aria-pressed={h === horas} onClick={() => setHoras(h)}>
                    {h} h
                  </button>
                ))}
              </div>
            </div>
            <Grafico
              serie={serie}
              indicador={indicador}
              alertas={alertasFoco}
              ahora={ahora}
              horas={horas}
              umbral={umbral}
            />
            <ul className="leyenda">
              <li>
                <i className="l-linea" />
                Valor medido
              </li>
              <li>
                <i className="l-banda" />
                Rango habitual
              </li>
              <li>
                <i className="l-tramo" />
                Período en alerta
              </li>
            </ul>
            <details>
              <summary>Ver los últimos valores en tabla</summary>
              <div className="deslizable">
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Momento</th>
                      <th scope="col">Medido</th>
                      <th scope="col">Habitual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ultimas.map((i) => (
                      <tr key={i}>
                        <th scope="row">{textoMomento(i)}</th>
                        <td>{textoValor(serie.valores[i] ?? null, indicador)}</td>
                        <td>{textoValor(serie.referencias[i]?.esperado ?? null, indicador)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </section>
        </div>

        <section className="panel" aria-labelledby="t-matriz">
          <h2 id="t-matriz">Todas las estaciones</h2>
          <div className="deslizable">
            <table className="matriz">
              <thead>
                <tr>
                  <th scope="col">Estación</th>
                  {INDICADORES.map((k) => (
                    <th scope="col" key={k.id}>
                      {k.nombre}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SITIOS.map((s) => (
                  <tr key={s.id}>
                    <th scope="row">{nombreCorto(s.id)}</th>
                    {INDICADORES.map((k) => {
                      const nivel = nivelDe(abiertas.find((a) => a.sitio === s.id && a.indicador === k.id));
                      const valor = SERIES.find((x) => x.sitio === s.id && x.indicador === k.id)!.valores[ahora] ?? null;
                      return (
                        <td key={k.id}>
                          <button
                            className={`celda celda-${nivel}`}
                            aria-pressed={s.id === foco.sitio && k.id === foco.indicador}
                            aria-label={`${s.nombre}, ${k.nombre}: ${textoValor(valor, k)}. ${NOMBRE_ESTADO[nivel]}`}
                            onClick={() => setFoco({ sitio: s.id, indicador: k.id })}
                          >
                            <IconoEstado nivel={nivel} />
                            {textoValor(valor, k)}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="leyenda">
            {(Object.keys(NOMBRE_ESTADO) as NivelEstado[]).map((n) => (
              <li key={n}>
                <IconoEstado nivel={n} />
                {NOMBRE_ESTADO[n]}
              </li>
            ))}
          </ul>
        </section>

        <section className="panel evaluacion" aria-labelledby="t-evaluacion">
          <div>
            <h2 id="t-evaluacion">Qué tan bien avisa</h2>
            <p>
              Los datos traen {INCIDENTES.length} incidentes puestos a propósito, así se puede comprobar cuántos encuentra.
              Más sensible suele detectar antes, pero también se equivoca más.
            </p>
            <label className="sensibilidad">
              <span>
                Avisar cuando el desvío supera <strong>{umbral.toLocaleString('es-AR')} veces</strong> la variación normal
              </span>
              <input
                type="range"
                min={2.5}
                max={6}
                step={0.5}
                value={umbral}
                onChange={(e) => setUmbral(Number(e.target.value))}
              />
              <span className="extremos">
                <span>Más sensible</span>
                <span>Más estricto</span>
              </span>
            </label>
          </div>
          <div>
            <p>
              Encuentra{' '}
              <strong>
                {evaluacion.detectados.length} de {INCIDENTES.length}
              </strong>{' '}
              incidentes, con <strong>{evaluacion.falsas.length}</strong>{' '}
              {evaluacion.falsas.length === 1 ? 'falsa alarma' : 'falsas alarmas'} en 3 días.
            </p>
            <ul className="incidentes">
              {INCIDENTES.map((x) => {
                const hallado = evaluacion.detectados.find((d) => d.incidente === x);
                return (
                  <li key={x.sitio + x.indicador}>
                    <span>
                      {x.descripcion} ({nombreCorto(x.sitio)})
                    </span>
                    <span>{hallado ? `Avisó a los ${hallado.demoraMinutos} min` : 'No lo detectó'}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      </main>

      <footer>
        Proyecto de portfolio con datos inventados. No representa a ninguna empresa ni instalación real.{' '}
        <a href="https://github.com/jp0rt4ls/tablero-indicadores">Ver el código</a>
      </footer>
    </>
  );
}
