# Lunetta CMOS Lab — notas de desarrollo

Este archivo describe el estado actual de la aplicación. Debe mantenerse alineado con `app.js`; no documenta capas de compatibilidad ni templates históricos.

## Objetivo

Lunetta CMOS Lab es un simulador lógico-musical y educativo inspirado en circuitos CMOS Lunetta. Prioriza que el patch sea comprensible y divertido por encima de una simulación eléctrica de precisión profesional.

No es SPICE. No modela voltajes reales, tolerancias, propagación, consumo, umbrales Schmitt analógicos, setup/hold ni continuidad eléctrica entre agujeros de protoboard.

## Archivos

- `index.html`: estructura de la aplicación y controles principales.
- `styles.css`: aspecto del laboratorio, módulos, jacks y cables.
- `signal-engine.js`: motor independiente, definiciones de puertos, redes, resolución, eventos y runtimes.
- `audio-renderer.js`: renderer de bloques independiente del DOM y de Web Audio.
- `lunetta-audio-worklet.js`: adaptador que ejecuta `AudioRenderer` en `AudioWorkletGlobalScope`.
- `app.js`: estado de interfaz, render del builder, patching, audio, transporte y templates.
- `tests/module-model.test.mjs`: pruebas del motor, redes y modelos de todos los módulos.
- `README.md`: guía breve para usuarios y ejecución local.

`docs/` contiene la biblioteca local de consulta y traducciones de material sobre Lunetta/electrónica. Está excluida mediante `.gitignore`, no interviene en el runtime y no se distribuye con el repositorio.

La aplicación no usa framework ni dependencias de producción. Se sirve como archivos estáticos.

## Estado inicial

Al abrir o recargar la página, `loadStartupTemplate()` busca el nombre guardado en `lunetta-selected-template-v1`. Si todavía existe, restaura ese template; si no, carga `base`. La simulación comienza sincronizada en tiempo cero con los módulos, cables, controles y señales observadas del template.

`REINICIAR LAB` deja el canvas libre sin módulos ni cables, limpia el analizador y reinicia el tiempo lógico. También limpia el template activo, por lo que un reload posterior vuelve a cargar `base`.

No hay módulos base escondidos: todo lo interactivo visible al iniciar pertenece al template restaurado. Las protoboards son un fondo decorativo generado automáticamente y no forman parte del estado. `initialBuilder` define el layout vacío usado por `resetBuilder()`.

## Estado principal

`state` conserva solamente estado global:

- `masterLevel`;
- audio activo, backend `worklet`/`legacy`, objetos Web Audio, revisiones de patch/línea temporal y última ventana de diagnóstico;
- pausa y tiempo congelado de simulación;
- selección de jack o cable;
- `userCables`;
- hasta seis salidas o puertos I/O observados por el analizador lógico;
- `scopeTimeDiv`, `scopeWidth`, `scopeHeight`, `scopeX` y `scopeY` del analizador;
- nombre del template actualmente cargado/guardado;
- offset entre el reloj de audio y el reloj lógico.

`builder` conserva:

- `modules`;
- próximo identificador de módulo.

Cada módulo tiene `id`, `type`, posición global `x/y` y `params`. No conserva `boardId`.

## Canvas, protoboards decorativas y módulos

`#customBoards` es un único plano de coordenadas global. `renderBuilder()` genera al menos seis protoboards decorativas repetidas en `.decorative-board-layer`; no son seleccionables, no capturan eventos y no se guardan. La cantidad visible crece automáticamente cuando los módulos extienden la altura del canvas.

Todos los módulos se renderizan como hermanos en `.module-layer`. Por eso pueden moverse libremente a través de las divisiones visuales entre protoboards y ningún comportamiento lógico depende del fondo.

El shell ocupa exactamente el viewport y bloquea el scroll del documento. `.sidebar` y `.workspace` son las dos únicas regiones desplazables: cada una usa su propio `overflow` y `overscroll-behavior`, de modo que recorrer la paleta y los templates no cambia la posición del canvas ni viceversa.

`mobileLayoutQuery` activa el modo responsive hasta 760 px y también hasta 1024 px cuando el dispositivo declara `pointer: coarse`, cubriendo teléfonos horizontales. `.sidebar` pasa a ser un drawer modal gobernado por `#sidebarToggle`, `#sidebarClose` y `#sidebarBackdrop`; el transporte original se reutiliza como barra inferior desplazable. No existen copias Mobile de controles ni IDs duplicados.

`#canvasViewport` reserva la huella visual y `#customBoards` conserva un plano lógico de 1250 px. `state.canvasScale` sólo existe en runtime, se limita a 0,45–1,5 y nunca entra en templates. `applyCanvasScale()` transforma el stage y dimensiona su viewport; `setCanvasScale()` mantiene bajo el centro de la pinza el mismo punto lógico. Pan y pinch comienzan exclusivamente sobre el fondo, no sobre módulos, jacks, cables, osciloscopio o controles. Drop y movimiento dividen los deltas físicos por `effectiveCanvasScale()`, por lo que guardar un patch conserva las mismas coordenadas con cualquier zoom.

En punteros táctiles, dos taps completan salida/I/O → entrada/I/O; un doble tap elimina el cable y `#deleteCableBtn` ofrece una acción explícita cuando queda seleccionado. `bindKnob()` activa ajuste fino después de mantener 450 ms sin desplazarse y conserva `Shift` en escritorio. El osciloscopio usa `scopeCollapsed` sólo como estado visual efímero. El bucle general y el analizador bajan a un máximo de 30 fps en Mobile/coarse pointer; con AudioWorklet, jacks y LEDs sólo cambian al consumir checkpoints de 20 Hz. La animación se omite al ocultar la página o minimizar el analizador sin alterar la frecuencia del renderer de audio.

Los módulos se crean desde `#modulePalette`; no hay selector desplegable de tipo. `renderModulePalette()` genera veinticinco tarjetas cuadradas desde `moduleCatalog` y `modulePaletteMeta`.

- Arrastrar una tarjeta sobre el canvas resalta el área y la agrega en la posición de drop.
- Hacer clic en una tarjeta la agrega en la siguiente posición automática disponible.
- La operación completa —posición y módulo— genera un único snapshot de historial.
- `moduleDropPosition()` centra aproximadamente el módulo bajo el cursor, limita su posición horizontal al canvas y deja crecer el área verticalmente.

Los módulos comparten un encabezado angosto y coloreado. El encabezado mueve el conjunto completo y `×` elimina el módulo con todos sus cables.

Los módulos con forma de chip DIP son:

- CD4051;
- CD4066;
- CD4040;
- CD4015;
- CD4017;
- CD4093;
- CD40106.

Fixed Logic, el módulo de botones, Gate to Trigger, el monitor LED, DIODE OR, DAC R-2R, el atenuador cuádruple, el buffer cuádruple 1→4, las compuertas lógicas independientes, Variable Clock, CV Mixer, Matrix Mixer, Switch Matrix y Audio Mixer conservan vista de caja. Los controles RC del 4093 y 40106 son parte visual del mismo módulo y se ubican inmediatamente junto a sus salidas.

Las cajas RC del 4093 y 40106 tienen botones `OCULTAR` / `MOSTRAR`. El plegado sólo afecta la presentación: el chip, los jacks, los parámetros y la simulación permanecen activos. `oscPanelCollapsed` vive en el propio módulo, por lo que entra en historial y templates.

Los módulos Variable Clock, CD4093 y CD40106 guardan `params.lfoMode`. En AUDIO sus knobs recorren 1–1800 Hz y declaran `data-fine-step="1"`; en LFO recorren 0,01–10 Hz y declaran `data-fine-step="0.01"`. Al mantener `Shift`, tanto el arrastre como la rueda usan ese paso fino. El selector remapea cada frecuencia por su posición relativa dentro del rango y el cambio AUDIO → LFO → AUDIO es reversible.

## Puertos y modelo lógico

Todos los puertos usan `idDeModulo.nombreDePuerto`. `signal-engine.js` los declara como `input`, `output` o `io`, con dominio lógico/continuo/audio y pull virtual. `SignalEngine.setPatch()` compila módulos y cables únicamente cuando cambia la topología y mantiene índices `moduleById`, puerto → red, drivers, pulls y puentes bidireccionales.

El modelo distingue LOW (`0`), HIGH (`1`), alta impedancia (`SIGNAL_Z`) y estado desconocido/contención (`SIGNAL_X`), además de valores continuos. Una red sin drivers usa sus pulls o queda en `Z`; drivers compatibles comparten valor y drivers incompatibles producen `X`. Los jacks y el analizador muestran `X` explícitamente.

Los cables continúan serializados como pares en `state.userCables`, pero ambos extremos son una arista de red sin dirección. La UI permite iniciar el patch desde una salida o un jack `io` y terminarlo en una entrada o `io`. Entradas e I/O admiten un solo cable físico y reemplazan el anterior; las salidas conservan fan-out.

`SignalEngine.connectionsFor()` consulta vecinos directos desde cualquiera de los extremos. `frequency()` recorre drivers de la red activa para metadatos, mientras `transitionFrequency()` atraviesa también puentes potencialmente cerrables. Los contadores usan esta segunda cota al interpolar el clock: aunque un 4066 esté abierto al final del intervalo, el motor sigue muestreando con resolución suficiente para detectar los flancos que cruzaron mientras estuvo cerrado.

El runtime vive exclusivamente en `SignalEngine.runtime`, separado del patch: fases de osciladores, estados del 4040/4015/4017, estados monoestables de Gate to Trigger, pulsadores momentáneos, caches y colas de eventos. Un cambio de frecuencia, rango o CV conserva fase. El CD4040 avanza con flancos descendentes y CD4015/CD4017 con ascendentes.

`eventValueCache` agrega intervalos `[from, until)` por contexto. `_nextPortChange()` recorre dependencias y calcula el próximo instante que puede invalidar una salida: flanco analítico de clock/oscilador, cambio de una entrada, vencimiento monoestable o control de un puente bilateral. Durante ese intervalo `signal()` y `_localDrive()` reutilizan el valor. Si el recorrido encuentra un lazo combinacional que no atraviesa una frontera stateful, devuelve el instante actual y desactiva esta optimización para conservar la resolución iterativa de feedback.

`signalInterval()` expone al renderer el mismo valor junto con el límite exclusivo ya validado por ese cache y admite reutilizar un objeto resultado, evitando basura temporal dentro del Worklet. `signalIntervals()` hace lo mismo para un lote de puertos: conserva los objetos resultado y comparte una sesión de predicción para el mismo contexto, instante y revisión de runtime. Esa sesión memoriza `_nextPortChange()` por puerto y conjunto de fronteras stateful; el recorrido mantiene un único conjunto activo en vez de clonar `visited` y `statefulCutoffs` para cada rama. `predictionCacheHits` permite verificar la reutilización.

`AudioRenderer.renderBlock()` convierte el límite temporal en el índice de la primera muestra no garantizada: escribe directamente los tramos cortos y reserva `TypedArray.fill()` para ocho muestras o más. Si recibe el instante actual como límite, avanza exactamente una muestra; esta es la ruta conservadora para feedback o predicciones inciertas. Los vencimientos de Gate to Trigger comparan con `EVENT_EPSILON`, de modo que un bloque agrupado y la evaluación muestra a muestra finalicen el pulso en la misma muestra incluso si la interpolación difiere por redondeo subnanosegundo.

`_nextNetworkChange()` recorre drivers de la componente actualmente alcanzable y agrega una sola vez los controles de sus puentes adyacentes. No expande todos los canales potenciales de un CD4051 para calcular el próximo valor: el cambio de A/B/C/Inhibit ya marca cuándo debe reconstruirse la ruta. La exploración potencial se mantiene en `transitionFrequency()` y como fallback ante un control `X/Z`, por lo que un clock que podría atravesar un switch no pierde flancos.

`bridgeControlCache` conserva por contexto la selección conocida del CD4051 hasta el próximo evento de sus cuatro controles. Sólo se habilita con fuentes directas de estado/tiempo conocidas; redes combinacionales o conmutadas conservan el camino iterativo. Cada entrada guarda sus dependencias directas, de modo que un cambio del 4017 no invalida un selector controlado por otro chip, pero un cambio del 4040 que maneja A/B/C sí lo hace. `eventPredictionDepth` evita que calcular el próximo cambio intente volver a cachear una salida mientras está inspeccionando los controles de esa misma red.

`runtimeRevision`, `solveDepth` y `cacheSuppressed` protegen los lazos con memoria: si un 4040, 4015, 4017, Gate to Trigger u oscilador cambia durante una resolución raíz, `_invalidateRuntimeCaches()` borra las predicciones del contexto y evita repoblarlas con valores calculados antes de ese evento. La siguiente consulta vuelve a cachear desde el nuevo estado estable. La invalidación del oscilador ocurre sólo al inicializarlo o cambiar frecuencia/estado de gate, no por actualizar su `lastTime`. Este mecanismo es necesario cuando una salida del registro modifica por CV la frecuencia del mismo clock que lo desplaza.

El CD4040 conserva además un historial acotado de sus cambios de `count`/`unknown`. Si un consumidor stateful interpola un flanco anterior después de que la UI ya evaluó el divisor en un instante posterior, `_counter4040State()` devuelve una vista histórica sin rebobinar ni mutar el runtime actual. Esto mantiene correcto, entre otros casos, `4040 Q → 4017 Clock Enable` aunque el orden visual consulte primero al divisor. `syncRuntime()`, `exportRuntime()` e `importRuntime()` vacían u omiten ese historial auxiliar, por lo que nunca forma parte del patch, los templates ni los mensajes al AudioWorklet.

`performanceSnapshot()` expone contadores de solves, evaluaciones locales y hits para regresiones. `exportRuntime(context)` / `importRuntime(snapshot, context)` convierten temporalmente Maps y Sets stateful en datos clonables; sirven para transferir sincronía al Worklet, pero nunca se guardan dentro de templates.

### Fixed Logic

- `high`: 1 lógico fijo.
- `low`: 0 lógico fijo.

Sirve para polarizar entradas que en hardware deberían llevar pull-up o pull-down.

### Cuatro botones

El módulo `buttons` tiene cuatro controles independientes, entradas `in1`–`in4` sin pull propio y salidas `out1`–`out4`. Un switch configura la resistencia virtual aplicada a cada salida cuando su control está libre:

- pull-down: una salida libre permanece en LOW;
- pull-up: una salida libre permanece en HIGH.

El segundo switch elige `toggleMode`. En PULSADOR la salida sólo se activa mientras se mantiene el puntero, `Espacio` o `Enter`; ese estado usa `SignalEngine.runtime.momentaryButtons` y no se serializa. En TOGGLE, cada toque invierte `toggle1`–`toggle4`; estas posiciones forman parte del módulo, del historial y de los templates, y no cambian con `REINICIAR SIM`. Cambiar de comportamiento limpia los cuatro enclavamientos para volver a un estado predecible.

El tercer switch guarda `signalMode` y elige la fuente del estado activo:

- INTERNO: ignora `inN` y entrega el nivel opuesto al pull, manteniendo el comportamiento anterior;
- SEÑAL: activo copia `inN` hacia `outN`; libre entrega el pull configurado.

En SEÑAL, una entrada en `Z` cae al nivel del pull y una `X` se propaga. El valor se copia sin cuantizar, y `_frequency()` recorre el input del canal activo para conservar clocks. Los cuatro inputs siempre existen en la topología aunque INTERNO los muestre atenuados; así cambiar de fuente no recompila redes ni elimina cables. `signalMode` forma parte de historial y templates.

### Gate to Trigger cuádruple

El módulo `gateTrigger` declara cuatro entradas `in1`–`in4` con pull-down virtual y cuatro salidas `out1`–`out4`. Cada flanco ascendente inicia un pulso HIGH monoestable; el flanco descendente no dispara. `pulse1`–`pulse4` regulan independientemente el ancho entre 1 y 250 ms.

`SignalEngine.runtime.gateToTrigger` guarda por contexto el último nivel, el final del pulso y la firma de red de cada canal. `_advanceEdgeRuntime()` interpola la entrada usando `transitionFrequency()` para no perder flancos entre cuadros. La salida vuelve a LOW al vencer el ancho aunque el gate continúe HIGH, y sólo otro flanco ascendente vuelve a dispararla. `_frequency()` conserva la tasa de la entrada como metadato del output.

El runtime se reinicia y sincroniza junto con osciladores y contadores, pero nunca entra en templates. El modelo es un monoestable digital educativo: no simula capacitor, diodo, Schmitt trigger, tolerancias ni tiempos analógicos reales.

### Monitor de ocho LEDs

El módulo `leds` declara `in1`–`in8` como entradas lógicas con pull-down. No tiene ningún output ni modifica la red: `updateVisualOutputs()` también muestrea los elementos `[data-led-port]` y enciende sus indicadores de 28 px cuando `logicLevel()` resulta HIGH. Una entrada en contención muestra `X`.

`params.color` admite `red`, `green`, `amber` o `blue`. El selector `[data-led-color-module]` entra al historial y al template; sólo afecta presentación.

### DIODE OR 8→1

El módulo `diodeOr` declara `in1`–`in8` con pull-down y la salida lógica `out`. `_localDrive()` reduce las ocho entradas mediante `_logicOr()`: cualquier HIGH domina, ocho LOW entregan LOW y `X` se conserva cuando no hay un HIGH conocido. Es una aproximación educativa de un combinador por diodos con resistencia de pull-down, no una suma analógica.

La salida conserva los clocks y su frecuencia estimada es la suma acotada de las frecuencias de entrada. `outputDependsOn()` incluye las ocho entradas para que la detección de feedback pueda atravesar el módulo.

### DAC R-2R de 8 bits

`r2rDac` declara entradas lógicas `b0`–`b7` con pull-down y una salida continua `out`. B7 es MSB y B0 LSB. `_localDrive()` forma el código binario y entrega `code / 255`; recorre exactamente los 256 códigos y propaga `X` si cualquier bit resulta desconocido. La salida libre es 0 por los pulls.

Es una transferencia ideal unipolar pensada para CV. No simula la impedancia ni los glitches, tolerancias, carga o cuantización eléctrica de una red R-2R real.

### Atenuador cuádruple

El módulo `attenuator` contiene cuatro rutas independientes. Cada canal tiene una entrada `in1`–`in4`, una perilla `gain1`–`gain4` y su salida correspondiente `out1`–`out4`.

```text
outN = inN × gainN
```

Los niveles van de 0 a 100 %. Al 0 % la salida queda en cero; al 100 % copia la entrada. No suma ni mezcla canales y no genera oscilación propia. Está pensado principalmente para reducir señales unipolares antes de una entrada CV, aunque conserva la forma y frecuencia de cualquier señal normalizada que reciba.

### Buffer cuádruple 1→4

El módulo `buffer` tiene cuatro entradas independientes `in1`–`in4`. Cada una maneja cuatro salidas activas `outNA`–`outND` —serializadas en minúscula como `out1a`–`out4d`— y copia el valor sin cuantizarlo. Por eso admite lógica, clocks y valores continuos.

Las entradas no tienen pull virtual: un canal libre conserva `Z` en sus cuatro salidas. La conducción es solamente entrada → salidas. Las cuatro copias son drivers separados; una contención `X` causada en una salida no retrocede a la entrada ni contamina las otras ramas. Cada salida conserva además el fan-out normal del sistema de patching.

### Compuertas lógicas

AND, OR, NAND y XOR tienen entradas `a`, `b` y salida `out`. NOT tiene entrada `in` y salida `out`. Son módulos lógicos puros: no contienen osciladores ni controles de frecuencia. Una entrada sin cable se interpreta como LOW virtual para evitar estados flotantes impredecibles en este simulador educativo.

- AND entrega HIGH cuando ambas entradas están en HIGH.
- OR entrega HIGH cuando al menos una entrada está en HIGH.
- NOT invierte el estado de su única entrada.
- NAND entrega LOW únicamente cuando ambas entradas están en HIGH.
- XOR entrega HIGH cuando sus entradas son diferentes.

### Variable Clock

- selector AUDIO 1–1800 Hz / LFO 0,01–10 Hz;
- control `freq` dentro del rango seleccionado;
- control `shape`: duty cycle 10–90 %;
- salida `out`.

### CD4040

- entrada `clock`;
- entrada `reset`, asíncrona y activa en HIGH;
- salidas `q1` a `q10` (`÷2` a `÷1024`).

`clock` y `reset` sin cable usan LOW virtual. Cada salida representa un bit del contador y divide por `2^n`. El contador comienza en cero y avanza con flancos descendentes reales de su entrada. Reset HIGH pone inmediatamente todos los bits en LOW y evita el conteo mientras permanezca activo. No modela el retardo ripple entre etapas ni expone los otros dos taps físicos del chip.

### CD4015

El módulo contiene dos registros independientes A y B. Cada mitad declara:

- `dataA` / `dataB`;
- `clockA` / `clockB`;
- `resetA` / `resetB`, asíncrono y activo en HIGH;
- `qA1`–`qA4` / `qB1`–`qB4`.

Las seis entradas usan pull-down virtual. En cada flanco ascendente, Q1 captura Data y cada etapa desplaza su valor anterior hacia la siguiente. El runtime guarda ambos grupos como cadenas de cuatro bits, lo que permite desplazar `X` por etapas en lugar de contaminar todo el chip. Las dos mitades capturan clocks, resets y datos antes de aplicar sus actualizaciones; así `qA4 → dataB` con ambos clocks unidos forma correctamente un registro de ocho etapas.

`SignalEngine.runtime.shift4015` se separa por contexto y participa de reset, sincronización y exportación/importación transitoria hacia AudioWorklet. Un cambio de cable conserva los bits pero vuelve a inicializar la detección de flanco. No se modelan setup/hold, metaestabilidad ni propagación física.

### CD4017

- `clock`: Clock Input;
- `reset`: Reset activo en HIGH;
- `clockEnable`: Clock Inhibit; LOW permite contar y HIGH conserva el paso;
- `q0` a `q9`;
- `carryOut`.

Las tres entradas sin cable usan LOW virtual. El contador comienza en Q0, avanza sólo en flancos ascendentes y vuelve a Q0 inmediatamente con Reset HIGH. Carry Out es HIGH en Q0–Q4 y LOW en Q5–Q9, por lo que divide el clock por diez.

Después de aplicar un flanco, `_counter4017State()` vuelve a muestrear Reset con los nuevos Q y sin reutilizar drives anteriores. Esto modela el reset asíncrono realimentado —por ejemplo `Q1…Q8 → CD4051 → Reset`— como un microevento de propagación ideal: si la Q seleccionada activa Reset, el estado se estabiliza en Q0 dentro del mismo instante lógico. `runtimeSettleDepth` impide publicar en caches el estado transitorio.

Los runtimes se separan por contexto (`visual`, `audio`, `analyzer`) para que una evaluación no consuma los flancos de otra. Al alinear audio o iniciar una captura se copia el estado visual al contexto correspondiente.

### CD4093

Cuatro canales A–D, cada uno con:

- entrada `gateX`;
- entrada `cvX`;
- salida `oscX`;
- selector común AUDIO 1–1800 Hz / LFO 0,01–10 Hz;
- control de frecuencia por canal dentro del rango seleccionado.

El gate sin cable usa HIGH virtual para que el oscilador funcione. LOW lo cierra dejando su salida en HIGH, y HIGH lo abre. El modelo representa un oscilador RC simplificado asociado a una NAND Schmitt, no las dos entradas físicas independientes de cada NAND.

### CD40106

Seis canales, cada uno con:

- entrada `cv1` a `cv6`;
- salida `osc1` a `osc6`;
- selector común AUDIO 1–1800 Hz / LFO 0,01–10 Hz;
- control de frecuencia por canal dentro del rango seleccionado.

### CV de osciladores

El CV es un valor unipolar normalizado 0–1. Escala la frecuencia entre 0,25× y 2×:

```text
factor = 0.25 + CV * 1.75
```

No es 1 V/oct y no pretende seguimiento tonal calibrado.

### CD4051

Jacks bidireccionales:

- `ch0` a `ch7`;
- `common`.

Entradas de control:

- `selectA`, peso 1;
- `selectB`, peso 2;
- `selectC`, peso 4;
- `inhibit`, activo en HIGH.

El canal elegido y `common` quedan unidos como una misma red con conducción en ambos sentidos. Los otros siete canales permanecen aislados. Con Inhibit HIGH se abren las ocho rutas. Un jack sin driver se resuelve como `Z`; dos drivers incompatibles enfrentados por la ruta activa producen `X`.

Las entradas de selección e Inhibit sin cable usan LOW virtual, por lo que se selecciona el canal 0. El puente conserva clocks y valores continuos/CV, pero no modela `R_ON`, fuga, capacitancia, alimentación analógica ni distorsión del integrado físico.

### CD4066

El módulo expone cuatro switches bilaterales independientes:

- pares I/O `a1`/`b1` a `a4`/`b4`;
- controles `enable1` a `enable4`, con pull-down virtual.

Un control HIGH une ambos lados del canal y permite conducción A → B o B → A. Un control LOW abre el switch y deja cada lado aislado; sin otro driver, el jack se resuelve como `Z`. Las rutas admiten lógica, valores continuos/CV y clocks. Si un canal cerrado une drivers incompatibles, ambos lados se resuelven como `X` y el motor informa contención.

El modelo es ideal: no simula resistencia `R_ON`, capacitancia, fuga, distorsión, alimentación, límites analógicos ni retardo de conmutación del CD4066 físico.

### CV Mixer

Tiene ocho entradas, ocho atenuadores y una salida unipolar. Sólo entran en el cálculo los canales conectados:

```text
sum = Σ(entrada * ganancia)
salida = clamp(sum / max(1, ΣgananciasConectadas), 0, 1)
```

Cada canal no es un paso independiente: todos se mezclan en la misma salida.

### Matrix Mixer 4×4

`matrixMixer` declara `in1`–`in4`, `out1`–`out4` y 16 parámetros `gainIO`, donde el primer índice es la entrada y el segundo la salida. Cada output suma únicamente los cruces cuyo nivel sea mayor que cero y normaliza por `max(1, sumaDeGanancias)` antes de limitar a 0–1. Un cruce al 0 % aísla también una entrada en `X` y no participa en `_nextPortChange()` ni `_frequency()`.

`_matrixMixBipolar()` conserva amplitud centrada cuando una salida alimenta al Audio Mixer. De ese modo una atenuación no convierte por error el silencio bipolar en una tensión DC positiva. El mixer admite feedback pasivo; la iteración normal del motor determina si converge o entrega `X`.

### Switch Matrix 4×4

`switchMatrix` declara `row1`–`row4` y `col1`–`col4` como jacks `io`. Sus 16 parámetros booleanos `cellRC` generan puentes internos mediante `_addParameterBridge()`: un cruce activo une bidireccionalmente la fila y la columna, y uno libre las mantiene aisladas. No mezcla ni atenúa.

`_bridgeState()` lee los parámetros en vivo, por lo que accionar una celda no recompila la topología. La UI usa `bindSwitchMatrixCell()` para historial, persistencia, invalidación visual y actualización compacta del AudioWorklet. Varios cruces activos fusionan redes; drivers incompatibles producen `X`.

### Audio Mixer

Tiene seis entradas y seis niveles. Convierte señales lógicas 0–1 a bipolares −1…1, suma los canales y aplica saturación suave con `tanh`. Una salida de otro Audio Mixer ya se considera bipolar.

## Etapa 1.5 — base del motor para la Etapa 2

La base arquitectónica ya está implementada:

1. `UnionFind` compila los cables en redes físicas indexadas.
2. Los puertos declarativos soportan `input`, `output` e `io`; CD4051, CD4066 y Switch Matrix usan puentes bidireccionales internos sobre la misma resolución de redes.
3. La resolución de red aplica `Z`, pulls débiles, múltiples drivers compatibles y contención `X`.
4. `EventQueue` ordena eventos por tiempo, prioridad e inserción. Reset tiene prioridad sobre flancos de clock simultáneos.
5. Los lazos combinacionales se iteran hasta converger. Un lazo estable informa `stable-feedback`; uno sin solución estable entrega `X` e informa `unstable`.
6. El runtime no se serializa con módulos/templates y se sincroniza por contextos `visual`, `audio` y `analyzer`.
7. Hay cache exacto por contexto/instante/puerto y cache por intervalos válidos hasta el próximo evento. La inferencia de frecuencia continúa siendo metadato auxiliar para muestrear flancos, no un valor lógico.

La representación visual de jacks `io` y el gesto de patch bidireccional forman la Etapa 2.0: se muestran en violeta, pueden ser origen o destino y marcan `LOW`, `HIGH`, `Z` o `X`. CD4051, CD4066 y Switch Matrix están construidos sobre estos puentes de red y pueden conmutar clocks sin perder flancos. CD4015, DAC y el template Rungler completan la primera capa musical sobre esa infraestructura.

## Transporte global

La fuente de tiempo canónica es `simulationTime()`.

### Pausar

`pauseSimulation()` guarda el instante actual y congela el reloj lógico. Clocks, osciladores, contadores, LEDs y analizador permanecen en ese punto. Si Web Audio está activo, el renderer escribe ceros para evitar sostener un nivel DC durante la pausa.

### Continuar

`continueSimulation()` reconstruye `simulationEpoch` para retomar exactamente desde el tiempo congelado. Luego alinea la línea temporal de audio y sincroniza los runtimes de osciladores, registros y contadores.

### Reiniciar simulación

`resetSimulation()`:

- lleva el tiempo canónico a cero;
- reinicia los runtimes de osciladores, CD4040, CD4015 y CD4017;
- vacía caches de muestras y cuadros visuales diferidos;
- realinea el audio;
- conserva módulos, cables, controles y el estado pausado/activo.

Esto permite pausar, reiniciar y después continuar todos los módulos desde una fase común.

### Reiniciar laboratorio

`resetLab()` restaura además el canvas libre vacío, elimina módulos y cables, limpia el analizador y reinicia la simulación. Esta operación entra al historial cuando la inicia el usuario. El fondo de protoboards permanece porque no es estado editable.

## Audio y presentación visual

Web Audio genera bloques desde el mismo tiempo lógico mediante `audioTimeOffset`. El audio toma por defecto la salida del primer Audio Mixer existente; sin mixer genera silencio.

El backend principal carga `lunetta-audio-worklet.js` con `audioWorklet.addModule()`. El Worklet posee su propio `AudioRenderer` y su propia instancia del motor; el hilo principal le envía patch completo cuando cambia la topología y parámetros compactos durante la interacción. Botones momentáneos y transporte usan mensajes separados. `GainNode` aplica volumen general y un suavizado corto fuera del renderer.

`AudioDiagnosticsAccumulator` mide una vez por quantum el tiempo total de `renderBlock()`, lo compara con `frames / sampleRate` y agrega una ventana aproximada de un segundo. También recibe el instante de entrada a `process()` y compara la separación real entre callbacks con `quantumFrames / sampleRate`: expone promedio/máximo de `callbackGap`, jitter absoluto, atraso positivo y cantidad de callbacks cuyo atraso supera `max(0,5 ms, 25 % del quantum)`. El primer callback después de init, pausa, sync, reset o reinicio manual queda fuera de la cadencia mediante `markDiscontinuity()`, evitando falsos picos intencionales. `snapshot({reset:true})` reinicia la ventana pero conserva la última referencia temporal para no perder un intervalo por segundo.

Sólo al completar la ventana el Worklet envía un mensaje `diagnostics`; nunca publica diagnóstico por bloque ni instrumenta cada muestra. La ventana incluye carga media/máxima, bloques sobre presupuesto, métricas de cadencia y un snapshot reiniciado de `signalSolves`, `driveComputes`, `eventCacheHits`, `predictionCacheHits`, `bridgeControlComputes`, `feedbackIterations` y `unstableSolves`. `CALL GAP`/`JITTER` son un proxy del scheduling observado dentro del navegador, no una confirmación directa de underrun en PipeWire/ALSA: Chromium puede pedir varios quantums consecutivos dentro de una misma ráfaga. El panel conserva por separado el pico de render y el gap máximo observado. `RENDER > BUDGET` identifica cálculo lento; un gap que alcanza la latencia total informada muestra `CADENCIA EN RIESGO`, mientras una ráfaga menor aparece como `CALLBACKS AGRUPADOS` sin declararla por sí sola un fallo.

El contexto `audio` conserva los contadores livianos de rendimiento y la resolución completa de `X`/feedback, pero no reconstruye `lastDiagnostics` en cada solve: ese detalle sólo lo consulta la interfaz en el contexto `visual`. Así se evitan escrituras y copias de Sets dentro del Worklet sin cambiar el resultado audible ni la telemetría agregada.

Al iniciar o realinear audio, `visualRuntimeAt()` avanza la salida de audio visual al tiempo canónico, exporta su runtime y lo envía junto con el offset. Pausa, continuación y reset vuelven a sincronizarlo. Si el navegador/origen no ofrece AudioWorklet o `addModule()` falla, `createLegacyAudioProcessor()` conserva `ScriptProcessorNode` como fallback; ambos backends usan el mismo cache por eventos y la misma línea temporal.

En Mobile o punteros coarse, `visibilitychange` suspende explícitamente el `AudioContext` al ocultar/bloquear la página y marca `audioInterrupted`. Al volver no intenta eludir las políticas del navegador: `#audioBtn` muestra `REANUDAR AUDIO`, el siguiente gesto ejecuta `resumeInterruptedAudio()` y `alignAudioTimeline()` resincroniza el runtime. Detener audio manualmente limpia esa interrupción.

Para desarrollo, abrir mediante `http://localhost` o `http://127.0.0.1`; el bind del servidor puede seguir siendo `0.0.0.0`. Si se visita literalmente `http://0.0.0.0`, el navegador no expone AudioWorklet y la aplicación anuncia/usa el fallback. Un despliegue remoto necesita HTTPS.

Cuando hay audio activo con backend Worklet, la interfaz ya no vuelve a ejecutar el patch completo en el contexto `visual` en cada `requestAnimationFrame`. El Worklet exporta un checkpoint transitorio de su runtime a 20 Hz, después de renderizar el quantum correspondiente; esa exportación queda incluida en el tiempo medido por el diagnóstico. La página pone los checkpoints en una cola corta, espera el instante audible mediante `getOutputTimestamp()` o la latencia informada por el navegador y sólo entonces importa el runtime. Todos los jacks de salida/I/O y LEDs se resuelven juntos con una llamada a `signalIntervals()` y el DOM sólo se modifica al presentar un checkpoint nuevo. Esto quita del hilo principal la segunda simulación visual a 60 fps y evita que el gate visible del 4093 aparezca varios pasos separado del LED del 4017.

Cada checkpoint lleva `audioRevision` y `audioTimelineRevision`: la interfaz descarta mensajes de una topología anterior o de una línea temporal invalidada por sync/reset. Al ocultar la página se desactiva su publicación para no gastar CPU serializando estados que no se dibujan; al volver se reactiva a 20 Hz. `VISUAL CHECKPOINTS` muestra en el diagnóstico cuántos checkpoints produjo realmente el Worklet durante la última ventana. Sin audio y con el fallback ScriptProcessor se conserva la ruta visual local.

El analizador admite seis salidas y usa un contexto propio sincronizado desde el visual. Cada señal ocupa un carril; LOW y HIGH se muestran en los extremos y `Z` en la línea media. Las etiquetas permiten retirar trazas individualmente y `LIMPIAR` las quita todas sin tocar cables.

`updateLogicAnalyzer()` ya no construye toda la grilla temporal en cada `requestAnimationFrame`. Resuelve las seis trazas juntas mediante `signalIntervals()`, conserva sus valores hasta el límite exclusivo y salta directamente al próximo evento mínimo. Sólo una ruta cuyo próximo cambio no puede probarse avanza con el paso de respaldo derivado de `TIME/DIV`. La captura dispone de 3 ms cooperativos por frame; si los consume, conserva `logicAnalyzerLastTime` y continúa desde allí en el siguiente cuadro. Si el atraso supera la ventana visible, descarta el tramo fuera de pantalla y reanuda desde el borde izquierdo. El historial guarda únicamente cambios de valor y una muestra anterior al borde para dibujar correctamente tramos constantes.

La tarjeta `.scope-card` es absoluta dentro de `#workspace` y usa un `z-index` superior al SVG de cables y a los módulos. El botón `#scopeMoveHandle` la desplaza por el canvas; `scopeX` / `scopeY` persisten su posición y `null` conserva la ubicación inicial alineada arriba a la derecha. Usa además `resize: both`, cuatro controles `[data-scope-resize]` y un `ResizeObserver`: puede estirarse desde cualquiera de sus esquinas y el backing store del canvas acompaña sus dimensiones. Movimiento y resize explícitos entran al historial; el tamaño queda en `scopeWidth` / `scopeHeight`. `TIME/DIV` ofrece 0,5; 1; 2; 5; 10; 20; 50; 100 y 200 ms por cada una de las diez divisiones horizontales. `logicAnalyzerSampleRate()` adapta la captura a la ventana: conserva un mínimo de 1200 muestras/s y llega a 24 kHz en 0,5 ms/div, de modo que los osciladores de 1800 Hz mantengan varios puntos por ciclo.

## Patching

- Una conexión se inicia desde una salida o I/O y termina en una entrada o I/O.
- Cada entrada o I/O admite un solo cable físico; una salida puede alimentar varios destinos.
- Conectar un cable nuevo elimina cualquier cable anterior del destino y también del origen cuando éste es I/O.
- Los cables se dibujan encima de módulos y debajo de jacks/controles.
- Clic en un cable: selecciona y resalta su recorrido.
- Doble clic: elimina.
- `Supr`, `Delete` o `Backspace`: elimina el cable seleccionado.
- `QUITAR TODOS LOS CABLES`: vacía el patch en una sola acción.
- `Ctrl+Z` / `Cmd+Z`: restaura el último cambio.

El SVG `#cables` debe conservar una escala 1:1 con el contenido desplazable de `#workspace`: `drawCables()` le asigna `width`, `height` y `viewBox` desde `scrollWidth` / `scrollHeight`. No volver a forzar `width:100%` o `height:100%` en `.cables`, porque comprime el SVG al viewport y separa los paths de sus jacks cuando el canvas tiene scroll propio.

El scroll no debe ejecutar `drawCables()`: el SVG y los módulos comparten las mismas coordenadas de contenido y se desplazan juntos. `scheduleCableDraw()` mantiene como máximo un `requestAnimationFrame` pendiente para cambios frecuentes de geometría, como resize o arrastre de módulos. Las mutaciones reales del patch pueden seguir llamando `drawCables()` directamente; esa llamada cancela cualquier frame redundante pendiente.

Si una salida Q gatea el mismo oscilador 4093 que, directa o indirectamente, genera el clock de ese 4017, la interfaz advierte sobre la realimentación. Ese circuito puede detener realmente el contador al cerrar su propia fuente de clock; debe usarse otro canal/oscilador para clockearlo.

El hit-area de un cable se recorta cerca de ambos extremos para no bloquear los jacks.

## Historial

Cada snapshot incluye:

- cables;
- builder completo;
- conjunto de salidas del analizador;
- template cargado;
- volumen general;
- posición, tamaño y `TIME/DIV` del analizador.

El transporte no entra al historial: pausar, continuar o sincronizar no cambia el patch.

## Templates

La clave actual de `localStorage` es `lunetta-custom-templates-v6`. Un template V6 guarda:

- módulos;
- posiciones globales y parámetros;
- cables;
- volumen general;
- posición, tamaño y `TIME/DIV` del analizador;
- hasta seis destinos del analizador;
- nombre y fecha de actualización.

`normalizedCanvasModules()` admite el formato anterior con `boards` / `boardId`: suma un offset vertical por placa, elimina `boardId` y restaura cada módulo en el canvas global. Los nuevos guardados ya no serializan placas. Cargar un template reinicia la simulación para que todos sus módulos comiencen sincronizados.

`defaultTemplates()` construye una biblioteca canónica formada por `base`, ocho patches didácticos y `Rungler`. `ensureDefaultTemplates()` elimina de `localStorage` cualquier copia homónima —comparando sin distinguir mayúsculas—, vuelve a insertar las versiones del código en su orden pedagógico y conserva después todos los templates propios. También elimina una copia histórica de `ByteBeat` sólo si coincide con la firma exacta del antiguo default, sin reservar ese nombre para templates futuros:

1. `base`: Variable Clock, CD4040 y Audio Mixer sin cables.
2. `01 · Primer pulso`: LFO, Fixed Logic y LEDs para distinguir pulso, HIGH y LOW.
3. `02 · Divisiones binarias`: CD4040 visible en ocho LEDs y tres divisiones en Audio Mixer.
4. `03 · Secuenciador de gates`: CD4017, Buttons en modo SEÑAL/TOGGLE, DIODE OR, AND y gate del 4093.
5. `04 · Selector CD4051`: Q1–Q3 seleccionan ocho canales; seis osciladores, un pulso lento y un canal `Z` muestran el multiplexado.
6. `05 · Matriz de ritmos`: cuatro divisiones atraviesan una Switch Matrix permutada, se combinan en Matrix Mixer y modulan cuatro osciladores.
7. `melodias 5ta y ritmitos`: Variable Clock y CD4040 seleccionan mediante CD4051 qué paso reinicia el CD4017; Gate to Trigger, NOT y dos gates del 4093 forman las voces rítmicas.
8. `sabroso`: Q1/Q3 pasan por XOR, Q2 se invierte y Q4 actúa directamente; esas ramas disparan tres gates del 4093 y OSC B automodula CV A.
9. `4017-en-cadena`: Q9 del primer CD4017 inhibe su Clock y abre mediante AND el Clock del segundo; Q9 del segundo resetea el primero y Q0 del primero resetea el segundo.
10. `Rungler`: CD40106 con OSC1 en 10 Hz como clock y OSC2 en 334 Hz como única voz directa del Audio Mixer, XOR, CD4015 encadenado A→B, DAC, buffer, atenuador y feedback CV. No incluye monitor LED ni envía OSC1, Q4 B o DAC directamente al mixer. OSC1 lento es parte del default estable: acelerarlo aumenta proporcionalmente flancos stateful, cambios del DAC y actualizaciones de feedback.

`canonicalTemplateNames` reserva esos diez nombres. `isDefaultTemplate()` protege la biblioteca completa: se puede cargar, observar, modificar temporalmente y exportar, pero no sobrescribir con `GUARDAR CAMBIOS`, eliminar ni reutilizar su nombre en `GUARDAR COMO`. Para conservar una derivación hay que elegir un nombre propio. Esta reconstrucción canónica también actualiza automáticamente ejemplos antiguos cuando cambia su implementación.

La clave `lunetta-selected-template-v1` guarda solamente el nombre elegido en el selector; nunca duplica su patch. Cambiar el selector actualiza esa clave aunque todavía no se pulse `CARGAR`, de modo que un reload abre esa selección. `GUARDAR CAMBIOS` sobrescribe directamente el template indicado como `ACTUAL`, sin pedir otro nombre. `GUARDAR COMO` usa el campo de nombre, crea otro registro —o confirma antes de reemplazar uno homónimo— y lo convierte en actual. Ambos actualizan la selección persistida.

La sección `MIS TEMPLATES` aparece antes de la paleta para mantenerla accesible aunque crezca la cantidad de módulos. En cualquier default, la etiqueta muestra `SOLO LECTURA` y los botones de sobrescritura y eliminación quedan deshabilitados. Para los templates propios, el borrado requiere dos clics sobre el mismo nombre: el primero arma `CONFIRMAR BORRADO` y el segundo elimina definitivamente el registro de `localStorage`. Si era el template actual, el patch permanece abierto como estado sin guardar y la selección persistida pasa a `base` para el próximo reload.

### Exportación e importación JSON

`EXPORTAR JSON` serializa el template seleccionado —no cambios temporales sin guardar— dentro de un paquete portable:

```json
{
  "format": "lunetta-cmos-lab.templates",
  "version": 1,
  "exportedAt": "...",
  "templates": [{ "version": 6, "name": "..." }]
}
```

El nombre del archivo termina en `.lunetta.json`. `IMPORTAR JSON` acepta ese paquete, un array de templates o un template V6 individual. El archivo se limita a 5 MB, 128 templates, 256 módulos y 2048 cables por template.

La importación valida tipos de módulo, IDs `uN`, posiciones, parámetros escalares, puertos declarados mediante `portDefinitions()`, direcciones de cable, ocupación de entradas/I/O, controles y señales observables. Completa parámetros ausentes con `moduleDefaults()` para que archivos anteriores incorporen defaults nuevos. No ejecuta contenido del JSON.

Nunca reemplaza datos existentes: un nombre repetido se convierte en `nombre (importado)`, con numeración si hace falta. Una entrada llamada `base` se omite para preservar la copia canónica de solo lectura. Los templates válidos se agregan a `localStorage`, el primero queda seleccionado y el usuario decide cuándo abrirlo mediante `CARGAR`.

## Verificación automática

Ejecutar:

```bash
node --check signal-engine.js
node --check audio-renderer.js
node --check lunetta-audio-worklet.js
node --check app.js
node --test tests/module-model.test.mjs
```

Las pruebas cargan directamente `signal-engine.js`; no duplican sus fórmulas. Cubren:

- Fixed Logic y Variable Clock;
- cuatro botones con pull-down/pull-up, modos pulsador/toggle e interruptor INTERNO/SEÑAL que conserva clocks;
- Gate to Trigger cuádruple con detección de flanco, ancho 1–250 ms e independencia por canal;
- monitor visual de ocho LEDs y sus cuatro colores;
- combinador DIODE OR 8→1, clocks y propagación de `X`;
- conversión exhaustiva de los 256 códigos del DAC R-2R, pulls, `X` y comparación cache/fresh;
- cuatro atenuadores independientes;
- cuatro buffers independientes con cuatro copias aisladas por entrada;
- compuertas independientes AND, OR, NOT, NAND y XOR;
- topología indexada y conducción bidireccional;
- aristas consultables desde ambos extremos, jacks I/O y reemplazo por ocupación;
- clocks propagados por switches en ambos sentidos sin perder flancos;
- `Z`, pulls, drivers compatibles y contención `X`;
- feedback estable e inestable;
- prioridad de eventos y propagación ordenada;
- separación entre runtime y patch serializable;
- exportación/importación clonable de runtime entre los contextos visual y audio;
- cache de señales lentas hasta su siguiente evento, con una regresión de 48.000 muestras para `4017 → botones → DIODE OR → AND → gate 4093`;
- comparación diferencial muestra a muestra entre cache habilitado/deshabilitado para gate, Gate to Trigger, CV rápido, CD4051 y CD4066 con controles variables;
- divisiones, Reset HIGH, pull-down virtual y conteo por flanco descendente del CD4040;
- doble registro, flancos ascendentes, Reset HIGH, `X` por etapas, cascada A→B y cache por eventos del CD4015;
- patch `melodias 5ta y ritmitos`, con sus ocho rutas de reset seleccionable y dos ramas Gate to Trigger;
- patch `sabroso`, con sus combinaciones XOR/NOT, tres gates y automodulación OSC B → CV A;
- patch `4017-en-cadena`, con inhibición en Q9, clock condicionado por AND, resets cruzados y avance completo de ambos contadores;
- patch Rungler completo, feedback CV stateful, niveles escalonados y equivalencia entre cache y evaluación fresca;
- flancos, Reset, Clock Enable y Carry Out del CD4017;
- regresión exacta `Clock → 4040 Q2 → 4017 Clock Enable`, con inhibición HIGH y reanudación LOW independiente del orden de evaluación;
- regresión de 48.000 muestras `4040 A/B/C → 4051 → Reset 4017` a 1725 Hz, con división seleccionable, reset en el mismo evento y controles cacheados por dependencia;
- regresión `Clock → 4040 → 4017 Q → gate 4093`, independiente del orden visual;
- gate y CV del CD4093;
- seis canales y CV del CD40106;
- nueve jacks I/O, mux/demux bilateral, umbral, clocks, `Z` y contención `X` del CD4051;
- cuatro switches independientes, conducción bilateral, clocks, CV, aislamiento `Z` y contención `X` del CD4066;
- salida HIGH del 4093 cuando su gate está cerrado;
- continuidad de fase al cambiar la frecuencia de un oscilador;
- suma del CV Mixer;
- 16 envíos independientes, audio bipolar y feedback pasivo del Matrix Mixer 4×4;
- 16 cruces bidireccionales, aislamiento `Z`, clocks y contención `X` del Switch Matrix 4×4;
- mezcla bipolar del Audio Mixer;
- renderizado de bloques de audio independiente del DOM, pausa explícita y actualización de parámetros;
- renderizado por intervalos comparado muestra a muestra contra la ruta de referencia, incluyendo Reset realimentado por CD4051, quantums consecutivos, Gate to Trigger y CV rápido;
- resolución conjunta de las seis trazas del Rungler comparada con predicciones sin memo y verificación de menos recorridos de red;
- audio del Rungler comparado muestra a muestra con OSC1 en 10, 40, 127 y 334 Hz, sin feedback inestable;
- captura del analizador por eventos con presupuesto cooperativo de 3 ms y fallback de resolución adaptativa;
- carga de AudioWorklet, mensajes de sincronización y fallback ScriptProcessor;
- telemetría agregada por segundo para carga de render, overruns, cadencia/jitter de callbacks, caché, bridges y feedback;
- checkpoints de runtime desde AudioWorklet a 20 Hz, rechazo por revisión/tiempo y actualización conjunta de los 47 puertos visuales del patch de regresión sin reproducir todos sus flancos en el hilo principal;
- selector reversible AUDIO 1–1800 Hz / LFO 0,01–10 Hz;
- cálculo de control fino de 1 Hz o 0,01 Hz con `Shift` según el rango.
- canvas global sin pertenencia de módulos a protoboards y normalización del layout anterior;
- posición flotante, tamaño persistente y muestreo adaptativo del analizador según `TIME/DIV`;
- exportación/importación JSON versionada, validación, renombrado de duplicados y protección de `base`;
- geometría 1:1 del SVG de cables dentro del canvas desplazable.
- scroll sin reconstrucción del SVG y redibujado agrupado a un frame durante resize/arrastre.
- drawer Mobile sin controles duplicados, canvas lógico escalable, pan/pinch, módulo agregado por toque y coordenadas invariantes bajo zoom;
- patcheo táctil por dos taps, borrado visible de cable, osciloscopio minimizable y ajuste fino por pulsación larga;
- suspensión/reanudación explícita de audio Mobile, animación general limitada a 30 fps y presentación de jacks/LEDs mediante checkpoints de 20 Hz sin duplicar el motor de audio.

## Checklist visual y de interacción

Después de cambios en UI:

1. Confirmar que un primer arranque carga `base` con Clock + CD4040 + Audio Mixer, y que `REINICIAR LAB` deja el canvas sin módulos.
2. Confirmar que se repitan al menos seis protoboards decorativas, sin controles de selección o eliminación.
3. Comprobar que la paleta muestra veinticinco tarjetas; agregar módulos con clic y arrastrarlos libremente incluso entre dos fondos de protoboard.
4. Verificar encabezados angostos, coloreados y consistentes.
5. Verificar que las cajas RC queden junto a las salidas del 4093/40106.
6. Llevar clocks y osciladores a 1 Hz y 1800 Hz; activar LFO y comprobar 0,01 Hz y 10 Hz.
7. Crear cables por clic y por arrastre.
8. Reemplazar el cable de una entrada o I/O ya ocupado y confirmar que una salida conserva fan-out.
9. Seleccionar, borrar y deshacer cables.
10. Probar Pausar → Reiniciar SIM → Continuar y observar que todos parten de fase cero.
11. Conectar una salida Q del 4017 al gate del 4093 y comparar LED y apertura del oscilador.
12. Seleccionar entre una y seis salidas y comprobar carriles separados, estado `Z`, borrado individual y `LIMPIAR`. Cambiar `TIME/DIV`, verificar una señal de 1800 Hz en 0,5 ms/div, mover el panel desde `✥`, comprobar que queda sobre módulos/cables y redimensionarlo desde las cuatro esquinas.
13. Confirmar que `base`, los cinco ejemplos numerados, `melodias 5ta y ritmitos`, `sabroso`, `4017-en-cadena` y `Rungler` muestran `SOLO LECTURA`, no permiten sobrescribir ni borrar y rechazan sus nombres en `GUARDAR COMO`. Derivar uno con otro nombre, modificarlo y sobrescribirlo con `GUARDAR CAMBIOS`; exportarlo, volver a importar el JSON y confirmar que aparece con sufijo `(importado)` sin reemplazar el original. Borrarlo con dos clics y verificar que el patch queda abierto sin guardar y que un reload carga `base`.
14. Conectar HIGH al Reset del 4040 y comprobar que Q1–Q10 queden en LOW.
15. Agregar un CD4066; comprobar sus ocho jacks I/O y cuatro controles, pasar un clock con CTRL HIGH y confirmar `Z` con CTRL LOW.
16. Agregar un Buffer 4×4; conectar lógica, clock y CV a canales distintos, y comprobar sus cuatro copias sin interferencia entre ramas.
17. Agregar un CD4051; comprobar sus nueve jacks I/O, seleccionar canales en ambos sentidos, inhibir la ruta y pasar un clock.
18. Agregar 4 BUTTONS; probar PULSADOR/TOGGLE con pull-down y pull-up. Cambiar a SEÑAL, conectar un clock a `IN 1` y confirmar que `OUT 1` sólo lo copie mientras el canal esté activo; verificar también el fallback al pull con el input desconectado.
19. Agregar Gate to Trigger; conectar un gate largo a `GATE 1`, observar `TRIG 1` en un LED y confirmar que WIDTH acorte o alargue el pulso sin sostenerlo durante todo el gate.
20. Agregar 8 LEDS; conectar LOW, HIGH y un clock a entradas distintas, cambiar los cuatro colores y verificar que no exponga outputs.
21. Agregar DIODE OR; reunir varias salidas Q del 4017, confirmar que cualquiera active OR OUT y observar esa combinación en un LED.
22. Agregar un CD4015; compartir el clock entre A/B, conectar Q4 A → Data B y verificar el desplazamiento de ocho etapas y Reset independiente.
23. Agregar un DAC R-2R; conectar HIGH a B7 y B0, confirmar un CV aproximado de 0,506 y observar escalones al clockear los bits.
24. Agregar Matrix Mixer; rutear una entrada a dos outputs con niveles distintos y confirmar que otra columna permanezca independiente.
25. Agregar Switch Matrix; cerrar un cruce, pasar un clock fila↔columna, abrirlo y confirmar `Z`; cerrar varios cruces y comprobar que forman la misma red.
26. Recorrer en orden los nueve ejemplos educativos y comprobar el concepto principal de cada uno. En `melodias 5ta y ritmitos`, verificar el reset seleccionable y ambas voces; en `sabroso`, comprobar las tres voces y la automodulación; en `4017-en-cadena`, observar el traspaso del primer monitor al segundo y el reinicio conjunto; en `Rungler`, observar varios niveles del DAC en el analizador, modulación no periódica y OSC2 como única voz directa. Modificar cada default y confirmar que obliga a `GUARDAR COMO`.
27. Abrir desde `localhost`, iniciar audio y confirmar `data-audio-backend="worklet"` / `data-audio-ready="true"` en `#audioBtn`. Esperar una ventana y comprobar backend, rate, budget, render, picos, overruns, `CALL GAP`, `JITTER`, gaps mayores a un quantum, contadores y `VISUAL CHECKPOINTS` alrededor de 20/s en `DIAGNÓSTICO DE AUDIO`; reiniciar los picos. Conectar un clock al Audio Mixer y probar Pausar → Reiniciar SIM → Continuar, verificando que esas discontinuidades intencionales no aparezcan como gaps de agenda y que los checkpoints se recuperen al continuar.
28. En 320×700 y 390×844, abrir/cerrar el drawer, comprobar que el canvas use todo el ancho y agregar una tarjeta por toque; el drawer debe cerrarse sin mover el módulo fuera del plano lógico.
29. En Mobile, desplazar el fondo con un dedo, cambiar zoom con pinza y botones, mover un módulo bajo 80 % y confirmar que sus coordenadas guardadas no se escalen. Probar también un teléfono horizontal coarse de hasta 1024 px.
30. Conectar por salida → entrada usando dos taps, seleccionar el cable y borrarlo con el botón flotante; comprobar doble tap y que tocar jacks no desplace el canvas.
31. Mantener una perilla 450 ms para activar ajuste fino, minimizar/expandir el analizador y ocultar/mostrar la página con audio activo; debe pedir `REANUDAR AUDIO` y realinear sin reiniciar el patch.
32. Revisar errores de consola.

## Invariantes para cambios futuros

- No agregar módulos o cables fuera del template restaurado al inicio.
- No crear una segunda implementación para “módulos base”.
- No añadir más de un cable efectivo o visible por entrada o jack I/O; permitir fan-out únicamente desde salidas.
- No calcular módulos visuales con un reloj distinto del audio.
- No volver a evaluar una red lenta por cada muestra de audio si `_nextPortChange()` puede demostrar hasta cuándo conserva su valor; ante ciclos dudosos, priorizar corrección y desactivar el intervalo.
- Mantener `AudioRenderer` libre de DOM y el Worklet como adaptador fino; cualquier backend de compatibilidad debe usar el mismo motor.
- Mantener los rangos AUDIO 1–1800 Hz y LFO 0,01–10 Hz en Variable Clock, CD4093 y CD40106.
- Mantener defaults deterministas para entradas desconectadas.
- Actualizar estas notas y las pruebas cuando cambie la lógica de un módulo.
