# Lunetta CMOS Lab — notas de desarrollo

Este archivo describe el estado actual de la aplicación. Debe mantenerse alineado con `app.js`; no documenta capas de compatibilidad ni templates históricos.

## Objetivo

Lunetta CMOS Lab es un simulador lógico-musical y educativo inspirado en circuitos CMOS Lunetta. Prioriza que el patch sea comprensible y divertido por encima de una simulación eléctrica de precisión profesional.

No es SPICE. No modela voltajes reales, tolerancias, propagación, consumo, umbrales Schmitt analógicos, setup/hold ni continuidad eléctrica entre agujeros de protoboard.

## Archivos

- `index.html`: estructura de la aplicación y controles principales.
- `styles.css`: aspecto del laboratorio, módulos, jacks y cables.
- `app.js`: estado, render del builder, patching, modelos lógicos, audio, transporte y templates.
- `tests/module-model.test.mjs`: pruebas del modelo de todos los módulos.
- `README.md`: guía breve para usuarios y ejecución local.

La aplicación no usa framework ni dependencias de producción. Se sirve como archivos estáticos.

## Estado inicial

El laboratorio arranca con:

- cuatro protoboards vacías;
- cero módulos;
- cero cables;
- simulación activa en tiempo cero;
- osciloscopio sin señal;
- volumen general en 58 %.

No hay patches de demostración ni módulos base escondidos. Las cuatro protoboards iniciales usan exactamente el mismo modelo dinámico que las placas agregadas después.

`initialBuilder` es la única definición del layout inicial. `resetBuilder()` debe restaurar una copia de ese objeto.

## Estado principal

`state` conserva solamente estado global:

- `masterLevel`;
- audio activo y objetos Web Audio;
- pausa y tiempo congelado de simulación;
- selección de jack o cable;
- `userCables`;
- hasta seis salidas observadas por el analizador lógico;
- nombre del template cargado;
- offset entre el reloj de audio y el reloj lógico.

`builder` conserva:

- `boards`;
- `modules`;
- protoboard activa;
- próximos identificadores de placa y módulo.

Cada módulo tiene `id`, `type`, `boardId`, posición `x/y` y `params`.

## Protoboards y módulos

Todas las protoboards se renderizan dentro de `#customBoards`. Todas pueden:

- seleccionarse haciendo clic;
- recibir módulos;
- crecer en altura para contenerlos;
- eliminarse junto con sus módulos y cables;
- restaurarse con `Ctrl+Z`.

Los módulos se crean desde `#modulePalette`; no hay selector desplegable de tipo. `renderModulePalette()` genera dieciséis tarjetas cuadradas desde `moduleCatalog` y `modulePaletteMeta`.

- Arrastrar una tarjeta sobre una placa resalta el destino y la agrega en la posición de drop.
- Hacer clic en una tarjeta la agrega a la placa activa como alternativa de teclado/puntero.
- La operación completa —placa, posición y módulo— genera un único snapshot de historial.
- `moduleDropPosition()` centra aproximadamente el módulo bajo el cursor, limita su posición horizontal a la placa y deja crecer la placa verticalmente.

Los módulos comparten un encabezado angosto y coloreado. El encabezado mueve el conjunto completo y `×` elimina el módulo con todos sus cables.

Los módulos con forma de chip DIP son:

- CD4051;
- CD4040;
- CD4017;
- CD4093;
- CD40106.

Fixed Logic, el módulo de pulsadores, el atenuador cuádruple, las compuertas lógicas independientes, Variable Clock, CV Mixer y Audio Mixer conservan vista de caja. Los controles RC del 4093 y 40106 son parte visual del mismo módulo y se ubican inmediatamente junto a sus salidas.

Las cajas RC del 4093 y 40106 tienen botones `OCULTAR` / `MOSTRAR`. El plegado sólo afecta la presentación: el chip, los jacks, los parámetros y la simulación permanecen activos. `oscPanelCollapsed` vive en el propio módulo, por lo que entra en historial y templates.

Los knobs de frecuencia declaran `data-fine-step="1"`. Al mantener `Shift`, tanto el arrastre como la rueda trabajan en pasos enteros de 1 Hz. El cambio de modo durante un arrastre es incremental y no debe producir saltos de valor.

## Puertos y modelo lógico

Todos los puertos dinámicos usan el formato `idDeModulo.nombreDePuerto`. `dynamicPortInfo()` resuelve el módulo y el puerto. `signal(id, t)` devuelve una señal normalizada y `freqOfOutput(id)` informa su frecuencia cuando puede calcularse.

El modelo distingue LOW (`0`), HIGH (`1`) y alta impedancia (`SIGNAL_Z`), además de valores continuos para CV y audio. `logicLevel()` aplica un umbral común `> 0.5`; `dynamicInput()` resuelve `Z` al pull virtual de la entrada, mientras `dynamicInputSignal()` conserva `Z` en rutas que deben quedar eléctricamente abiertas.

`oscillatorRuntime` conserva fase por contexto. Un cambio de frecuencia o CV integra primero el tramo transcurrido con la frecuencia anterior y continúa desde esa fase, en vez de recalcular `t × frecuencia`. `counter4040Runtime` y `counter4017Runtime` avanzan detectando flancos ascendentes.

Las conexiones sólo existen en `state.userCables` como pares `[salida, entrada]`.

### Fixed Logic

- `high`: 1 lógico fijo.
- `low`: 0 lógico fijo.

Sirve para polarizar entradas que en hardware deberían llevar pull-up o pull-down.

### Cuatro pulsadores

El módulo `buttons` tiene cuatro pulsadores momentáneos independientes y las salidas `out1` a `out4`. Un único switch configura la resistencia virtual de los cuatro canales:

- pull-down: una salida libre permanece en LOW y pasa a HIGH mientras se pulsa;
- pull-up: una salida libre permanece en HIGH y pasa a LOW mientras se pulsa.

El modo `pullUp` se guarda en historial y templates. Las pulsaciones son transitorias, se liberan al soltar el puntero o la tecla y no se guardan. También se pueden accionar con `Espacio` o `Enter`.

### Atenuador cuádruple

El módulo `attenuator` contiene cuatro rutas independientes. Cada canal tiene una entrada `in1`–`in4`, una perilla `gain1`–`gain4` y su salida correspondiente `out1`–`out4`.

```text
outN = inN × gainN
```

Los niveles van de 0 a 100 %. Al 0 % la salida queda en cero; al 100 % copia la entrada. No suma ni mezcla canales y no genera oscilación propia. Está pensado principalmente para reducir señales unipolares antes de una entrada CV, aunque conserva la forma y frecuencia de cualquier señal normalizada que reciba.

### Compuertas lógicas

AND, OR, NAND y XOR tienen entradas `a`, `b` y salida `out`. NOT tiene entrada `in` y salida `out`. Son módulos lógicos puros: no contienen osciladores ni controles de frecuencia. Una entrada sin cable se interpreta como LOW virtual para evitar estados flotantes impredecibles en este simulador educativo.

- AND entrega HIGH cuando ambas entradas están en HIGH.
- OR entrega HIGH cuando al menos una entrada está en HIGH.
- NOT invierte el estado de su única entrada.
- NAND entrega LOW únicamente cuando ambas entradas están en HIGH.
- XOR entrega HIGH cuando sus entradas son diferentes.

### Variable Clock

- control `freq`: 1–1800 Hz;
- control `shape`: duty cycle 10–90 %;
- salida `out`.

### CD4040

- entrada `clock`;
- salidas `q1` a `q10` (`÷2` a `÷1024`).

Cada salida representa un bit del contador y divide por `2^n`. El contador comienza en cero y avanza con flancos ascendentes reales de su entrada. No modela el retardo ripple entre etapas ni los otros taps físicos del chip.

### CD4017

- `clock`: Clock Input;
- `reset`: Reset activo en HIGH;
- `clockEnable`: Clock Inhibit; LOW permite contar y HIGH conserva el paso;
- `q0` a `q9`;
- `carryOut`.

Las tres entradas sin cable usan LOW virtual. El contador comienza en Q0, avanza sólo en flancos ascendentes y vuelve a Q0 inmediatamente con Reset HIGH. Carry Out es HIGH en Q0–Q4 y LOW en Q5–Q9, por lo que divide el clock por diez.

Los runtimes se separan por contexto (`visual`, `audio`, `analyzer`) para que una evaluación no consuma los flancos de otra. Al alinear audio o iniciar una captura se copia el estado visual al contexto correspondiente.

### CD4093

Cuatro canales A–D, cada uno con:

- entrada `gateX`;
- entrada `cvX`;
- salida `oscX`;
- control de 1–1800 Hz.

El gate sin cable usa HIGH virtual para que el oscilador funcione. LOW lo cierra dejando su salida en HIGH, y HIGH lo abre. El modelo representa un oscilador RC simplificado asociado a una NAND Schmitt, no las dos entradas físicas independientes de cada NAND.

### CD40106

Seis canales, cada uno con:

- entrada `cv1` a `cv6`;
- salida `osc1` a `osc6`;
- control de 1–1800 Hz.

### CV de osciladores

El CV es un valor unipolar normalizado 0–1. Escala la frecuencia entre 0,25× y 2×:

```text
factor = 0.25 + CV * 1.75
```

No es 1 V/oct y no pretende seguimiento tonal calibrado.

### CD4051

Entradas de control:

- `selectA`, peso 1;
- `selectB`, peso 2;
- `selectC`, peso 4;
- `inhibit`, activo en HIGH.

Ruta multiplexor:

- `ch0In` a `ch7In`;
- `commonOut`.

Ruta demultiplexor:

- `commonIn`;
- `ch0Out` a `ch7Out`.

Con Inhibit HIGH todas las salidas modeladas quedan en alta impedancia `Z`. También quedan en `Z` los canales no seleccionados. Las entradas de selección e Inhibit sin cable usan LOW virtual, por lo que se selecciona el canal 0.

### CV Mixer

Tiene ocho entradas, ocho atenuadores y una salida unipolar. Sólo entran en el cálculo los canales conectados:

```text
sum = Σ(entrada * ganancia)
salida = clamp(sum / max(1, ΣgananciasConectadas), 0, 1)
```

Cada canal no es un paso independiente: todos se mezclan en la misma salida.

### Audio Mixer

Tiene seis entradas y seis niveles. Convierte señales lógicas 0–1 a bipolares −1…1, suma los canales y aplica saturación suave con `tanh`. Una salida de otro Audio Mixer ya se considera bipolar.

## Transporte global

La fuente de tiempo canónica es `simulationTime()`.

### Pausar

`pauseSimulation()` guarda el instante actual y congela el reloj lógico. Clocks, osciladores, contadores, LEDs y analizador permanecen en ese punto. Si Web Audio está activo, el callback escribe ceros para evitar sostener un nivel DC durante la pausa.

### Continuar

`continueSimulation()` reconstruye `simulationEpoch` para retomar exactamente desde el tiempo congelado. Luego alinea la línea temporal de audio y sincroniza los runtimes de osciladores y contadores.

### Reiniciar simulación

`resetSimulation()`:

- lleva el tiempo canónico a cero;
- reinicia los runtimes de osciladores, CD4040 y CD4017;
- vacía caches de mixer CV y cuadros visuales diferidos;
- realinea el audio;
- conserva módulos, cables, controles y el estado pausado/activo.

Esto permite pausar, reiniciar y después continuar todos los módulos desde una fase común.

### Reiniciar laboratorio

`resetLab()` restaura además las cuatro protoboards vacías, elimina módulos y cables, limpia el analizador y reinicia la simulación. Esta operación entra al historial cuando la inicia el usuario.

## Audio y presentación visual

Web Audio genera bloques desde el mismo tiempo lógico mediante `audioTimeOffset`. El audio toma por defecto la salida del primer Audio Mixer existente; sin mixer genera silencio.

Cuando hay audio activo, los indicadores visuales usan una cola corta y `getOutputTimestamp()` o la latencia informada por el navegador para representar el instante que realmente se está oyendo. Esto evita que el gate visible del 4093 aparezca varios pasos separado del LED del 4017.

El analizador mantiene una captura rodante de 600 ms a 1200 muestras por segundo. Admite seis salidas y usa un contexto propio sincronizado desde el visual. Cada señal ocupa un carril; LOW y HIGH se muestran en los extremos y `Z` en la línea media. Las etiquetas permiten retirar trazas individualmente y `LIMPIAR` las quita todas sin tocar cables.

## Patching

- Una conexión siempre va de salida a entrada.
- Cada entrada admite un solo cable.
- Conectar un cable nuevo elimina cualquier cable anterior de esa entrada.
- Los cables se dibujan encima de módulos y debajo de jacks/controles.
- Clic en un cable: selecciona y resalta su recorrido.
- Doble clic: elimina.
- `Supr`, `Delete` o `Backspace`: elimina el cable seleccionado.
- `QUITAR TODOS LOS CABLES`: vacía el patch en una sola acción.
- `Ctrl+Z` / `Cmd+Z`: restaura el último cambio.

Si una salida Q gatea el mismo oscilador 4093 que, directa o indirectamente, genera el clock de ese 4017, la interfaz advierte sobre la realimentación. Ese circuito puede detener realmente el contador al cerrar su propia fuente de clock; debe usarse otro canal/oscilador para clockearlo.

El hit-area de un cable se recorta cerca de ambos extremos para no bloquear los jacks.

## Historial

Cada snapshot incluye:

- cables;
- builder completo;
- conjunto de salidas del analizador;
- template cargado;
- volumen general.

El transporte no entra al historial: pausar, continuar o sincronizar no cambia el patch.

## Templates

La clave actual de `localStorage` es `lunetta-custom-templates-v6`. Un template V6 guarda:

- placas y módulos;
- posiciones y parámetros;
- cables;
- volumen general;
- hasta seis destinos del analizador;
- nombre y fecha de actualización.

No hay migraciones de templates antiguos. Cargar un template reinicia la simulación para que todos sus módulos comiencen sincronizados.

La sección `MIS TEMPLATES` aparece antes de la paleta para mantenerla accesible aunque crezca la cantidad de módulos. `renderTemplateOptions()` deshabilita `CARGAR`, `ELIMINAR TEMPLATE` y el selector cuando no hay estados guardados. El borrado requiere dos clics sobre el mismo nombre: el primero arma `CONFIRMAR BORRADO` y el segundo elimina definitivamente el registro de `localStorage`. Si era el template cargado, el patch permanece abierto y pasa a estado sin guardar.

## Verificación automática

Ejecutar:

```bash
node --check app.js
node --test tests/module-model.test.mjs
```

Las pruebas importan directamente la sección del modelo de señales de `app.js`; no duplican sus fórmulas. Cubren:

- Fixed Logic y Variable Clock;
- cuatro pulsadores con pull-down/pull-up;
- cuatro atenuadores independientes;
- compuertas independientes AND, OR, NOT, NAND y XOR;
- divisiones del CD4040;
- conteo por flancos y fase persistente del CD4040;
- flancos, Reset, Clock Enable y Carry Out del CD4017;
- regresión `Clock → 4040 → 4017 Q → gate 4093`, independiente del orden visual;
- gate y CV del CD4093;
- seis canales y CV del CD40106;
- mux/demux, umbral y alta impedancia del CD4051;
- salida HIGH del 4093 cuando su gate está cerrado;
- continuidad de fase al cambiar la frecuencia de un oscilador;
- suma del CV Mixer;
- mezcla bipolar del Audio Mixer;
- rango visible de 1–1800 Hz.
- cálculo de control fino de 1 Hz con `Shift`.

## Checklist visual y de interacción

Después de cambios en UI:

1. Confirmar cuatro placas vacías al cargar y cero `.builder-module`.
2. Seleccionar cada placa desde el canvas y desde el selector.
3. Comprobar que la paleta muestra dieciséis tarjetas; agregar módulos con clic y arrastrando hacia placas diferentes.
4. Verificar encabezados angostos, coloreados y consistentes.
5. Verificar que las cajas RC queden junto a las salidas del 4093/40106.
6. Llevar clocks y osciladores a 1 Hz y 1800 Hz.
7. Crear cables por clic y por arrastre.
8. Reemplazar el cable de una entrada ya ocupada.
9. Seleccionar, borrar y deshacer cables.
10. Probar Pausar → Reiniciar SIM → Continuar y observar que todos parten de fase cero.
11. Conectar una salida Q del 4017 al gate del 4093 y comparar LED y apertura del oscilador.
12. Seleccionar entre una y seis salidas y comprobar carriles separados, estado `Z`, borrado individual y `LIMPIAR`.
13. Guardar un template, armar y cancelar el borrado cambiando la selección, y confirmar que dos clics eliminan únicamente el seleccionado.
14. Revisar errores de consola.

## Invariantes para cambios futuros

- No reintroducir módulos o cables preconfigurados al inicio.
- No crear una segunda implementación para “módulos base”.
- No añadir más de un cable efectivo o visible por entrada.
- No calcular módulos visuales con un reloj distinto del audio.
- Mantener todo control de clock/oscilador en 1–1800 Hz salvo una decisión explícita de producto.
- Mantener defaults deterministas para entradas desconectadas.
- Actualizar estas notas y las pruebas cuando cambie la lógica de un módulo.
