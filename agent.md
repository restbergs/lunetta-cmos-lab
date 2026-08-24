# Lunetta CMOS Lab — notas de desarrollo

Este archivo describe el estado actual de la aplicación. Debe mantenerse alineado con `app.js`; no documenta capas de compatibilidad ni templates históricos.

## Objetivo

Lunetta CMOS Lab es un simulador lógico-musical y educativo inspirado en circuitos CMOS Lunetta. Prioriza que el patch sea comprensible y divertido por encima de una simulación eléctrica de precisión profesional.

No es SPICE. No modela voltajes reales, tolerancias, propagación, consumo, umbrales Schmitt analógicos, setup/hold ni continuidad eléctrica entre agujeros de protoboard.

## Archivos

- `index.html`: estructura de la aplicación y controles principales.
- `styles.css`: aspecto del laboratorio, módulos, jacks y cables.
- `signal-engine.js`: motor independiente, definiciones de puertos, redes, resolución, eventos y runtimes.
- `app.js`: estado de interfaz, render del builder, patching, audio, transporte y templates.
- `tests/module-model.test.mjs`: pruebas del motor, redes y modelos de todos los módulos.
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
- hasta seis salidas o puertos I/O observados por el analizador lógico;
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

El shell ocupa exactamente el viewport y bloquea el scroll del documento. `.sidebar` y `.workspace` son las dos únicas regiones desplazables: cada una usa su propio `overflow` y `overscroll-behavior`, de modo que recorrer la paleta y los templates no cambia la posición del canvas ni viceversa.

Los módulos se crean desde `#modulePalette`; no hay selector desplegable de tipo. `renderModulePalette()` genera diecisiete tarjetas cuadradas desde `moduleCatalog` y `modulePaletteMeta`.

- Arrastrar una tarjeta sobre una placa resalta el destino y la agrega en la posición de drop.
- Hacer clic en una tarjeta la agrega a la placa activa como alternativa de teclado/puntero.
- La operación completa —placa, posición y módulo— genera un único snapshot de historial.
- `moduleDropPosition()` centra aproximadamente el módulo bajo el cursor, limita su posición horizontal a la placa y deja crecer la placa verticalmente.

Los módulos comparten un encabezado angosto y coloreado. El encabezado mueve el conjunto completo y `×` elimina el módulo con todos sus cables.

Los módulos con forma de chip DIP son:

- CD4051;
- CD4066;
- CD4040;
- CD4017;
- CD4093;
- CD40106.

Fixed Logic, el módulo de pulsadores, el atenuador cuádruple, las compuertas lógicas independientes, Variable Clock, CV Mixer y Audio Mixer conservan vista de caja. Los controles RC del 4093 y 40106 son parte visual del mismo módulo y se ubican inmediatamente junto a sus salidas.

Las cajas RC del 4093 y 40106 tienen botones `OCULTAR` / `MOSTRAR`. El plegado sólo afecta la presentación: el chip, los jacks, los parámetros y la simulación permanecen activos. `oscPanelCollapsed` vive en el propio módulo, por lo que entra en historial y templates.

Los módulos Variable Clock, CD4093 y CD40106 guardan `params.lfoMode`. En AUDIO sus knobs recorren 1–1800 Hz y declaran `data-fine-step="1"`; en LFO recorren 0,01–10 Hz y declaran `data-fine-step="0.01"`. Al mantener `Shift`, tanto el arrastre como la rueda usan ese paso fino. El selector remapea cada frecuencia por su posición relativa dentro del rango y el cambio AUDIO → LFO → AUDIO es reversible.

## Puertos y modelo lógico

Todos los puertos usan `idDeModulo.nombreDePuerto`. `signal-engine.js` los declara como `input`, `output` o `io`, con dominio lógico/continuo/audio y pull virtual. `SignalEngine.setPatch()` compila módulos y cables únicamente cuando cambia la topología y mantiene índices `moduleById`, puerto → red, drivers, pulls y puentes bidireccionales.

El modelo distingue LOW (`0`), HIGH (`1`), alta impedancia (`SIGNAL_Z`) y estado desconocido/contención (`SIGNAL_X`), además de valores continuos. Una red sin drivers usa sus pulls o queda en `Z`; drivers compatibles comparten valor y drivers incompatibles producen `X`. Los jacks y el analizador muestran `X` explícitamente.

Los cables continúan serializados como pares en `state.userCables`, pero ambos extremos son una arista de red sin dirección. La UI permite iniciar el patch desde una salida o un jack `io` y terminarlo en una entrada o `io`. Entradas e I/O admiten un solo cable físico y reemplazan el anterior; las salidas conservan fan-out.

`SignalEngine.connectionsFor()` consulta vecinos directos desde cualquiera de los extremos. `frequency()` recorre drivers de la red activa para metadatos, mientras `transitionFrequency()` atraviesa también puentes potencialmente cerrables. Los contadores usan esta segunda cota al interpolar el clock: aunque un 4066 esté abierto al final del intervalo, el motor sigue muestreando con resolución suficiente para detectar los flancos que cruzaron mientras estuvo cerrado.

El runtime vive exclusivamente en `SignalEngine.runtime`, separado del patch: fases de osciladores, estados del 4040/4017, pulsadores momentáneos, caches y colas de eventos. Un cambio de frecuencia, rango o CV conserva fase. El CD4040 avanza con flancos descendentes y el CD4017 con ascendentes.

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

- selector AUDIO 1–1800 Hz / LFO 0,01–10 Hz;
- control `freq` dentro del rango seleccionado;
- control `shape`: duty cycle 10–90 %;
- salida `out`.

### CD4040

- entrada `clock`;
- entrada `reset`, asíncrona y activa en HIGH;
- salidas `q1` a `q10` (`÷2` a `÷1024`).

`clock` y `reset` sin cable usan LOW virtual. Cada salida representa un bit del contador y divide por `2^n`. El contador comienza en cero y avanza con flancos descendentes reales de su entrada. Reset HIGH pone inmediatamente todos los bits en LOW y evita el conteo mientras permanezca activo. No modela el retardo ripple entre etapas ni expone los otros dos taps físicos del chip.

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

### Audio Mixer

Tiene seis entradas y seis niveles. Convierte señales lógicas 0–1 a bipolares −1…1, suma los canales y aplica saturación suave con `tanh`. Una salida de otro Audio Mixer ya se considera bipolar.

## Etapa 1.5 — base del motor para la Etapa 2

La base arquitectónica ya está implementada:

1. `UnionFind` compila los cables en redes físicas indexadas.
2. Los puertos declarativos soportan `input`, `output` e `io`; CD4051 y CD4066 usan puentes bidireccionales internos sobre la misma resolución de redes.
3. La resolución de red aplica `Z`, pulls débiles, múltiples drivers compatibles y contención `X`.
4. `EventQueue` ordena eventos por tiempo, prioridad e inserción. Reset tiene prioridad sobre flancos de clock simultáneos.
5. Los lazos combinacionales se iteran hasta converger. Un lazo estable informa `stable-feedback`; uno sin solución estable entrega `X` e informa `unstable`.
6. El runtime no se serializa con módulos/templates y se sincroniza por contextos `visual`, `audio` y `analyzer`.
7. Hay cache por contexto/instante/puerto y la inferencia de frecuencia queda como metadato auxiliar para muestrear flancos, no como valor lógico.

La representación visual de jacks `io` y el gesto de patch bidireccional forman la Etapa 2.0: se muestran en violeta, pueden ser origen o destino y marcan `LOW`, `HIGH`, `Z` o `X`. CD4051 y CD4066 están construidos sobre estos puentes de red y pueden conmutar clocks sin perder flancos. La siguiente capa puede construir matrices y Rungler sobre la misma infraestructura. `AudioWorklet` sigue siendo una optimización posterior y no un bloqueo semántico.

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
- vacía caches de muestras y cuadros visuales diferidos;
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

En el primer arranque se crea una sola vez el template `base`. Conserva las cuatro protoboards y coloca Variable Clock (`u1`), CD4040 (`u2`) y Audio Mixer (`u3`) en la Protoboard 1, sin cables. La siembra no carga el template ni altera el laboratorio vacío. Después se comporta como cualquier template del usuario: puede sobrescribirse o eliminarse y no reaparece tras borrarlo, salvo que se limpie completamente el almacenamiento local del sitio.

La sección `MIS TEMPLATES` aparece antes de la paleta para mantenerla accesible aunque crezca la cantidad de módulos. `renderTemplateOptions()` deshabilita `CARGAR`, `ELIMINAR TEMPLATE` y el selector cuando no hay estados guardados. El borrado requiere dos clics sobre el mismo nombre: el primero arma `CONFIRMAR BORRADO` y el segundo elimina definitivamente el registro de `localStorage`. Si era el template cargado, el patch permanece abierto y pasa a estado sin guardar.

## Verificación automática

Ejecutar:

```bash
node --check signal-engine.js
node --check app.js
node --test tests/module-model.test.mjs
```

Las pruebas cargan directamente `signal-engine.js`; no duplican sus fórmulas. Cubren:

- Fixed Logic y Variable Clock;
- cuatro pulsadores con pull-down/pull-up;
- cuatro atenuadores independientes;
- compuertas independientes AND, OR, NOT, NAND y XOR;
- topología indexada y conducción bidireccional;
- aristas consultables desde ambos extremos, jacks I/O y reemplazo por ocupación;
- clocks propagados por switches en ambos sentidos sin perder flancos;
- `Z`, pulls, drivers compatibles y contención `X`;
- feedback estable e inestable;
- prioridad de eventos y propagación ordenada;
- separación entre runtime y patch serializable;
- divisiones, Reset HIGH, pull-down virtual y conteo por flanco descendente del CD4040;
- flancos, Reset, Clock Enable y Carry Out del CD4017;
- regresión `Clock → 4040 → 4017 Q → gate 4093`, independiente del orden visual;
- gate y CV del CD4093;
- seis canales y CV del CD40106;
- nueve jacks I/O, mux/demux bilateral, umbral, clocks, `Z` y contención `X` del CD4051;
- cuatro switches independientes, conducción bilateral, clocks, CV, aislamiento `Z` y contención `X` del CD4066;
- salida HIGH del 4093 cuando su gate está cerrado;
- continuidad de fase al cambiar la frecuencia de un oscilador;
- suma del CV Mixer;
- mezcla bipolar del Audio Mixer;
- selector reversible AUDIO 1–1800 Hz / LFO 0,01–10 Hz;
- cálculo de control fino de 1 Hz o 0,01 Hz con `Shift` según el rango.
- geometría 1:1 del SVG de cables dentro del canvas desplazable.

## Checklist visual y de interacción

Después de cambios en UI:

1. Confirmar cuatro placas vacías al cargar y cero `.builder-module`.
2. Seleccionar cada placa desde el canvas y desde el selector.
3. Comprobar que la paleta muestra diecisiete tarjetas; agregar módulos con clic y arrastrando hacia placas diferentes.
4. Verificar encabezados angostos, coloreados y consistentes.
5. Verificar que las cajas RC queden junto a las salidas del 4093/40106.
6. Llevar clocks y osciladores a 1 Hz y 1800 Hz; activar LFO y comprobar 0,01 Hz y 10 Hz.
7. Crear cables por clic y por arrastre.
8. Reemplazar el cable de una entrada o I/O ya ocupado y confirmar que una salida conserva fan-out.
9. Seleccionar, borrar y deshacer cables.
10. Probar Pausar → Reiniciar SIM → Continuar y observar que todos parten de fase cero.
11. Conectar una salida Q del 4017 al gate del 4093 y comparar LED y apertura del oscilador.
12. Seleccionar entre una y seis salidas y comprobar carriles separados, estado `Z`, borrado individual y `LIMPIAR`.
13. Confirmar que `base` aparece sin cargar módulos; cargarlo y verificar Clock + CD4040 + Audio Mixer en Protoboard 1. Luego guardar un template, armar y cancelar el borrado cambiando la selección, y confirmar que dos clics eliminan únicamente el seleccionado.
14. Conectar HIGH al Reset del 4040 y comprobar que Q1–Q10 queden en LOW.
15. Agregar un CD4066; comprobar sus ocho jacks I/O y cuatro controles, pasar un clock con CTRL HIGH y confirmar `Z` con CTRL LOW.
16. Agregar un CD4051; comprobar sus nueve jacks I/O, seleccionar canales en ambos sentidos, inhibir la ruta y pasar un clock.
17. Revisar errores de consola.

## Invariantes para cambios futuros

- No reintroducir módulos o cables preconfigurados al inicio.
- No crear una segunda implementación para “módulos base”.
- No añadir más de un cable efectivo o visible por entrada o jack I/O; permitir fan-out únicamente desde salidas.
- No calcular módulos visuales con un reloj distinto del audio.
- Mantener los rangos AUDIO 1–1800 Hz y LFO 0,01–10 Hz en Variable Clock, CD4093 y CD40106.
- Mantener defaults deterministas para entradas desconectadas.
- Actualizar estas notas y las pruebas cuando cambie la lógica de un módulo.
