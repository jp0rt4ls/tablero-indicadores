# Tablero de indicadores con alertas de desvío

Un tablero que mira 30 sensores a la vez y dice **qué revisar primero**.

**Demo:** https://tablero-indicadores-jp0rt4ls.vercel.app (se abre sin usuario ni contraseña)

![Tablero con una alerta crítica de presión y el gráfico que muestra cuándo se apartó de lo habitual](docs/captura.jpg)

## Qué problema resuelve

Con muchos indicadores en pantalla, nadie puede mirar todos todo el tiempo. Poner un límite fijo ayuda, pero avisa tarde: una presión de 3,9 bar puede estar dentro del límite y aun así ser rara para esa hora.

Este tablero compara cada valor con **lo habitual a esa misma hora** y avisa cuando se aparta, antes de que cruce el límite. En el ejemplo de la captura, el aviso llega cerca de las 10 y el límite se cruza después de las 13.

## Qué se puede hacer

- Ver las alertas abiertas ordenadas por importancia, y marcarlas como reconocidas.
- Abrir cualquier indicador y ver cuándo empezó a desviarse.
- Avanzar el tiempo y mirar cómo aparecen y se cierran las alertas.
- Cambiar la sensibilidad y ver qué se gana y qué se pierde.
- Descargar las alertas en CSV para Excel.

## Cómo decide

1. **Aprende lo habitual.** Toma la mediana de la misma hora en los 7 días anteriores. Usa mediana y no promedio para que un problema viejo no corra la referencia.
2. **Mide cuánto se aparta**, en relación con la variación normal de ese sensor.
3. **Espera 3 lecturas seguidas** antes de avisar, para ignorar los picos aislados.
4. **Clasifica:** *atención* si está fuera de lo habitual, *crítica* si cruza el límite de operación, *sin datos* si el sensor deja de informar.
5. **Cierra la alerta** recién cuando el valor vuelve a estar bien adentro de lo normal durante 4 lecturas.

El cálculo solo mira hacia atrás, como pasaría en la realidad. Hay una prueba automática que lo verifica.

## Qué tan bien funciona

Los datos traen 6 incidentes puestos a propósito. Con la configuración inicial:

| Incidente | Resultado |
|---|---|
| El sensor deja de informar | Avisó a los 30 min |
| Consumo 25 % mayor al habitual | Avisó a los 30 min |
| Sobrecalentamiento | Avisó a los 60 min |
| Pérdida de presión progresiva | Avisó a los 75 min |
| Vibración que crece de a poco | Avisó a los 150 min |
| Caída leve de caudal (6 %) | **No lo detectó** |

No dio falsas alarmas en los 3 días simulados. Con la sensibilidad al máximo aparecen 3, y la caída leve sigue sin detectarse.

## Límites

- **Todos los datos son inventados.** La red, las estaciones y los valores se generan en el navegador. No representan a ninguna empresa ni instalación.
- Estos resultados son sobre datos simulados. Con datos reales habría que ajustar y medir de nuevo.
- No contempla feriados, estaciones del año ni mantenimientos programados.
- Las alertas reconocidas no se guardan: se pierden al recargar la página.

## Cómo correrlo

Hace falta [Node.js](https://nodejs.org) 22.18 o superior.

```bash
npm install
npm run dev
```

Pruebas: `npm test`. No necesita claves ni base de datos.

## Cómo está armado

| Carpeta | Contenido |
|---|---|
| `src/motor` | Simulador, cálculo de lo habitual y detección de alertas. No depende de la pantalla. |
| `src/vista` | La interfaz, en React. El gráfico está dibujado en SVG, sin librerías. |
| `pruebas` | Pruebas automáticas del motor y de los formatos. |

Hecho con TypeScript, React y Vite, con asistencia de IA (Claude Code).
