# Lunetta CMOS Lab — V1

Simulador web interactivo inspirado en sintes Lunetta y prototipado sobre breadboards.

## Qué incluye
- Oscilador principal con rango AUDIO de 1–1800 Hz, rango LFO de 0,01–10 Hz y duty-cycle.
- CD4040: Reset asíncrono activo en HIGH y 10 salidas de división visibles, Q1–Q10 (`÷2` a `÷1024`).
- CD4017 stateful: 10 pasos Q0–Q9, reset asíncrono, Clock Enable/Inhibit y Carry Out.
- CD4093: cuatro osciladores/gates simplificados con rangos AUDIO/LFO y una entrada CV por canal.
- CD40106: seis osciladores Schmitt RC independientes con rangos AUDIO/LFO, todos con CV.
- CD4051: multiplexor/demultiplexor bilateral 8:1 con nueve jacks I/O reales, selectores A/B/C e Inhibit.
- CD4066: cuatro switches bilaterales independientes con jacks I/O, control HIGH y aislamiento `Z` en LOW.
- Fuente de lógica fija con salidas `+ HIGH` y `– LOW` para polarizar entradas.
- Módulo de cuatro botones con entradas y salidas independientes, pull-down/pull-up, PULSADOR/TOGGLE y selector INTERNO/SEÑAL.
- Gate to Trigger cuádruple: cuatro conversores independientes por flanco ascendente, con ancho ajustable entre 1 y 250 ms.
- Monitor visual de ocho LEDs, cada uno con su entrada, activación en HIGH y selector de color rojo/verde/ámbar/azul.
- Combinador `DIODE OR` 8→1 para unir pasos o señales lógicas sin sumar amplitudes.
- Atenuador cuádruple con cuatro rutas independientes `IN → LEVEL → OUT`, regulables entre 0 y 100 % sin mezclar las señales.
- Buffer cuádruple 1→4: cuatro entradas independientes, cada una repetida en cuatro salidas aisladas entre sí.
- Compuertas lógicas independientes AND, OR, NOT, NAND y XOR, sin osciladores incorporados y con entradas desconectadas en LOW virtual.
- Mixer CV atenuante de 8 entradas y mixer de audio de 6 entradas.
- Inicio persistente: al recargar abre el último template seleccionado; si no existe uno, carga `base`.
- Canvas libre con protoboards repetidas como fondo decorativo; los módulos no pertenecen a una placa y pueden ubicarse en cualquier posición.
- Barra lateral y canvas con desplazamientos independientes; recorrer la paleta o los templates no mueve el área de trabajo.
- Scroll optimizado: cables y módulos se desplazan juntos sin reconstruir el SVG; resize y arrastre agrupan el redibujado a un frame.
- Paleta visual de veintiuna tarjetas con mini-preview: arrastrar y soltar agrega el módulo en cualquier posición del canvas; un clic lo ubica automáticamente.
- Transporte global para pausar, continuar y reiniciar en fase cero toda la simulación sin alterar el patch.
- Todos los módulos agregados son movibles, eliminables y conectables.
- Encabezados de movimiento uniformes, angostos y coloreados según el tipo de módulo.
- Template inicial `base` usado como fallback de arranque y protegido como solo lectura: contiene Variable Clock, CD4040 y Audio Mixer sobre la primera protoboard decorativa.
- Templates propios V6 persistentes con módulos, posiciones globales, controles, cables, tamaño/escala del analizador y señales observadas.
- Gestión de templates con `GUARDAR CAMBIOS`, `GUARDAR COMO`, carga y eliminación confirmada en dos pasos. Los templates propios son editables y eliminables; `base` obliga a guardar con otro nombre y no puede borrarse.
- Exportación del template seleccionado a un JSON versionado e importación de uno o varios templates. Los duplicados reciben el sufijo `(importado)` y `base` nunca se sobrescribe.
- CD4051, CD4066, CD4040, CD4017, CD4093 y CD40106 agregables con vista de chip DIP; clocks, mixers y lógica fija conservan su caja de controles.
- Controles RC/pitch del CD4093 y CD40106 dentro de cajas completas ubicadas inmediatamente junto a sus salidas.
- Selector común AUDIO `1–1800 Hz` / LFO `0,01–10 Hz` en Variable Clock, CD4093 y CD40106.
- Ajuste fino de frecuencia: mantener `Shift` al arrastrar un knob o usar la rueda cambia el valor en pasos de 1 Hz en AUDIO y 0,01 Hz en LFO.
- Paneles RC del CD4093 y CD40106 plegables con botones `OCULTAR` / `MOSTRAR`.
- Patch cables interactivos: arrastre o clic entre salidas/I/O y entradas/I/O.
- Previsualización durante el arrastre y eliminación individual de cables.
- Cables visibles por encima de chips y módulos, sin bloquear jacks ni controles.
- Historial de cambios con botón DESHACER o `Ctrl+Z` / `Cmd+Z`.
- Una sola conexión por entrada o jack I/O: un cable nuevo reemplaza visual y lógicamente al anterior; las salidas conservan fan-out.
- Selección con clic y borrado con doble clic, `Supr`, `Delete` o `Backspace`.
- Borrado total del cableado del patch en una sola acción reversible con `Ctrl+Z`.
- Estados de señal LOW, HIGH y alta impedancia `Z`, además de valores continuos para CV/audio.
- Clocks y osciladores con fase persistente al cambiar frecuencia, rango o CV; CD4040 y CD4017 accionados por flancos.
- Analizador lógico redimensionable de hasta seis señales, con `TIME/DIV` entre 0,5 y 200 ms, muestreo adaptativo, trazas independientes y limpieza individual o total.
- Audio Web Audio generado desde las señales digitales mediante `AudioWorklet`, con fallback de compatibilidad para navegadores antiguos.

## Modelo educativo del CD4040

El contador avanza en cada flanco descendente de `CLOCK`, como el CD4040 CMOS. `RESET` es asíncrono y activo en HIGH: fuerza inmediatamente Q1–Q10 a LOW y bloquea el conteo mientras siga activo. Ambas entradas sin cable usan un pull-down virtual; por eso el clock queda quieto y Reset permanece inactivo en vez de flotar.

El modelo expone Q1–Q10 (`÷2` a `÷1024`) aunque el contador interno conserva los 12 bits del integrado. No se modelan el retardo ripple entre etapas, tensiones ni tiempos de propagación.

## Modelo educativo del CD4017

El contador avanza por flanco ascendente de `CLOCK INPUT`. `RESET` es activo en HIGH y devuelve inmediatamente el contador a Q0. El control rotulado `CLOCK ENABLE (LOW)` representa el pin físico `CLOCK INHIBIT`: LOW permite contar y HIGH inhibe el reloj conservando el paso actual.

`CARRY OUT` completa un ciclo cada diez pulsos: permanece HIGH durante Q0–Q4 y LOW durante Q5–Q9. Las entradas `CLOCK INPUT`, `RESET` y `CLOCK ENABLE` sin cable se mantienen en LOW mediante pull-downs virtuales. Para que el laboratorio sea determinista, cada instancia comienza en Q0; en un montaje físico conviene aplicar un pulso de reset al encender y nunca dejar entradas CMOS flotantes.

El modelo conserva estado y flancos lógicos, pero no simula tensiones, tiempos de propagación, setup/hold ni la posibilidad alternativa de usar el pin de inhibit como entrada de clock por flanco descendente.

El audio y los indicadores de salida comparten una misma línea de tiempo de simulación. El 4017 interpola los flancos ocurridos entre cuadros de animación y, durante la reproducción, los LEDs se presentan compensando la latencia informada por Web Audio. Así, un paso conectado al gate de un 4093 abre ese oscilador durante el mismo paso visible.

## Modelo educativo del CD4051

El módulo expone ocho jacks de canal `I/O 0`–`I/O 7` y un único `COMMON I/O`. A/B/C eligen qué canal queda unido a Common; la ruta seleccionada conduce en ambos sentidos y puede transportar lógica, CV o clocks. Los otros siete canales quedan aislados.

`INHIBIT` HIGH abre todas las rutas. A/B/C e Inhibit usan pull-down virtual, por lo que un chip sin controles conectados selecciona el canal 0. Si la ruta activa une drivers incompatibles, ambos extremos muestran `X`. El modelo no simula resistencia de encendido, fuga, capacitancia, alimentación analógica ni distorsión del integrado físico.

## Modelo de señales y analizador

Las redes pueden entregar LOW (`0`), HIGH (`1`), alta impedancia (`Z`), contención/desconocido (`X`) o un valor continuo normalizado. Una red sin driver usa sus pulls virtuales o queda en `Z`; varios drivers iguales son compatibles y valores opuestos generan `X`. El CD4051 queda en `Z` cuando está inhibido o cuando una ruta no está seleccionada. Un oscilador NAND del 4093 detenido con gate LOW reposa en HIGH.

Al hacer clic en una salida se la selecciona para patchear y también se la agrega al analizador lógico. Se pueden observar hasta seis señales simultáneas. Cada traza se puede quitar desde su etiqueta y `LIMPIAR` vacía el conjunto completo sin modificar el patch. Los cuatro tiradores de esquina permiten cambiar el tamaño del panel y el cambio se puede deshacer con `Ctrl+Z`. `TIME/DIV` controla diez divisiones horizontales; en las escalas más cortas el muestreo sube automáticamente hasta 24 kHz para representar correctamente señales rápidas de hasta 1800 Hz.

## Motor de señales — Etapa 1.5

El motor vive en `signal-engine.js`, separado del DOM y del patch serializable. Los cables son aristas de red sin dirección y se compilan en redes indexadas con puertos `input`, `output` e `io`; esto permite conducción bidireccional sin duplicar entradas y salidas. Fases, contadores, eventos y caches permanecen en un runtime independiente.

La resolución contempla `Z`, pulls, varios drivers compatibles y contención `X`. Los eventos se ordenan por tiempo y prioridad, y el feedback combinacional se itera hasta converger: los lazos estables conservan su resultado y los inestables muestran `X` en vez de transformarse silenciosamente en LOW.

Además del cache por muestra, cada salida conserva su valor hasta el próximo cambio posible. Clocks y osciladores calculan analíticamente su siguiente flanco; contadores, gates y redes combinacionales se invalidan desde esas dependencias. Así una cadena lógica lenta no vuelve a resolverse 48.000 veces por segundo sólo porque alimenta una salida de audio. Los caminos con feedback no demostrablemente estable desactivan esta reutilización.

`audio-renderer.js` genera bloques sin depender del DOM. `lunetta-audio-worklet.js` ejecuta ese renderer fuera del hilo principal y recibe snapshots de patch, parámetros, pulsadores y transporte. Al iniciar, pausar, continuar o reiniciar, el runtime visual se serializa transitoriamente para que audio, LEDs y secuenciadores conserven el mismo paso. Ese runtime nunca forma parte de los templates.

La interfaz distingue jacks I/O violetas, que pueden iniciar o recibir un cable. La inferencia de frecuencia recorre las redes y mantiene una cota de transiciones potenciales a través de switches, de modo que los contadores no pierdan flancos cuando un camino bilateral se abre o cierra. CD4051 y CD4066 ya usan esta infraestructura; la misma base queda disponible para matrices y Rungler.

## Modelo educativo del CD4066

El módulo reúne cuatro rutas independientes `A ↔ B`, cada una gobernada por su entrada `CTRL`. Un control HIGH cierra el switch y une ambos jacks en una misma red bidireccional; un control LOW —también el estado por defecto mediante pull-down virtual— lo abre y deja ambos lados aislados en `Z` si no existe otro driver.

Los canales transmiten niveles lógicos, valores continuos/CV y clocks. Si el switch cerrado une drivers incompatibles, la red entrega `X` y reporta contención. Es un modelo lúdico idealizado: todavía no representa resistencia de encendido, límites de tensión, capacitancia, fuga, distorsión ni tiempos de conmutación del integrado físico.

## Buffer cuádruple 1→4

El módulo tiene cuatro canales independientes. Cada `IN` alimenta cuatro salidas activas `OUT A`–`OUT D` que copian exactamente lógica, clocks o valores continuos. Una entrada sin cable y sus salidas quedan en `Z`. Las salidas no conducen hacia atrás: una contención provocada sobre una copia entrega `X` únicamente en esa rama y no altera la entrada ni las otras tres copias.

## Botones, monitor LED y DIODE OR

Los cuatro botones comparten tres selectores. PULL-DOWN deja cada salida libre en LOW y PULL-UP en HIGH. En PULSADOR la activación dura mientras se mantiene presionado; en TOGGLE, cada toque alterna y conserva el estado. Estas posiciones entran en historial y templates.

INTERNO conserva el funcionamiento de un botón lógico: al activarlo entrega el nivel opuesto al pull. SEÑAL convierte cada canal en un interruptor controlado: activo copia su `IN N` hacia `OUT N`, mientras libre vuelve al pull. Una entrada desconectada también cae al pull configurado, y una entrada conectada puede transportar HIGH, LOW, clocks o valores continuos sin mezclarlos.

## Gate to Trigger cuádruple

Cada canal convierte el flanco ascendente de `GATE N` en un pulso HIGH de duración fija por `TRIG N`. La perilla `WIDTH` regula independientemente cada trigger entre 1 y 250 ms. Aunque el gate de entrada permanezca HIGH, la salida vuelve a LOW al terminar ese tiempo y no se vuelve a disparar hasta recibir un nuevo flanco ascendente.

Una entrada desconectada usa LOW virtual. Los flancos descendentes no disparan, los cuatro canales no se mezclan y la estimación de frecuencia del output conserva la tasa de triggers de la entrada. Es una aproximación educativa de un conformador de pulsos monoestable, no un modelo analógico de capacitores, diodos o umbrales reales.

El monitor LED presenta ocho entradas lógicas con pull-down virtual. Cada HIGH enciende un indicador de 28 px, mayor que los LEDs integrados de los jacks; el selector cambia los ocho a rojo, verde, ámbar o azul. Es estrictamente visual y no agrega salidas eléctricas.

`DIODE OR` ofrece ocho entradas con pull-down virtual y una salida. Se comporta como una OR lógica idealizada: cualquier HIGH produce HIGH, todas en LOW producen LOW y una contención se representa como `X` si no existe otro HIGH dominante. Sirve para reunir pasos de un secuenciador sin mezclar ni sumar sus amplitudes.

## Transporte de simulación

- `PAUSAR SIM` congela el tiempo lógico, los contadores, los LEDs y el analizador. Si el audio está activo, la salida queda en silencio durante la pausa.
- `CONTINUAR` retoma exactamente desde el instante congelado, sin saltos de fase.
- `REINICIAR SIM` lleva clocks, osciladores y contadores a tiempo cero. Conserva módulos, controles y cables, y conserva también el estado pausado/activo.
- `REINICIAR LAB` además elimina módulos y cables, deja el canvas libre vacío y sincroniza la simulación en fase cero.

## Ejecutar
Servir la carpeta con un servidor HTTP local. `AudioWorklet` requiere un origen seguro; `localhost` y `127.0.0.1` son válidos para desarrollo.

Ejemplo:
```bash
python3 -m http.server 8080
```
Luego abrir http://localhost:8080. El servidor puede escuchar en `0.0.0.0`, pero la página debe abrirse mediante `localhost` o `127.0.0.1`; visitar `http://0.0.0.0` hace que el navegador use el fallback ScriptProcessor por no considerar seguro ese origen.

## Verificación

El modelo tiene pruebas automáticas para redes bidireccionales, `Z/X`, pulls, múltiples drivers, feedback, eventos y todos los módulos actuales:

```bash
node --check signal-engine.js
node --check audio-renderer.js
node --check app.js
node --test tests/module-model.test.mjs
```

## Alcance de V1
No es un simulador SPICE ni modela tensiones, tiempos de propagación, Schmitt thresholds o redes RC físicamente. El CV es un control digital unipolar normalizado: modula cada frecuencia entre 0,25× y 2× y no pretende ser 1 V/oct. Las protoboards son solamente una referencia visual repetida en el fondo y sus agujeros no modelan continuidad eléctrica. Es un simulador lógico-musical pensado para probar patches e interacción antes de profundizar el modelo eléctrico.
