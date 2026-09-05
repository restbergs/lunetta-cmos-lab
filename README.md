# Lunetta CMOS Lab — V1

Simulador web interactivo inspirado en sintes Lunetta y prototipado sobre breadboards.

## Qué incluye
- Oscilador principal con rango AUDIO de 1–1800 Hz, rango LFO de 0,01–10 Hz y duty-cycle.
- CD4040: Reset asíncrono activo en HIGH y 10 salidas de división visibles, Q1–Q10 (`÷2` a `÷1024`).
- CD4015: dos registros de desplazamiento independientes de 4 bits, con Data, Clock y Reset propios, encadenables como ocho etapas.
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
- DAC R-2R ideal de 8 bits: entradas B7–B0 y salida CV unipolar normalizada 0–1.
- Atenuador cuádruple con cuatro rutas independientes `IN → LEVEL → OUT`, regulables entre 0 y 100 % sin mezclar las señales.
- Buffer cuádruple 1→4: cuatro entradas independientes, cada una repetida en cuatro salidas aisladas entre sí.
- Compuertas lógicas independientes AND, OR, NOT, NAND y XOR, sin osciladores incorporados y con entradas desconectadas en LOW virtual.
- Mixer CV atenuante de 8 entradas y mixer de audio de 6 entradas.
- Matrix Mixer 4×4 con 16 envíos atenuables independientes y Switch Matrix 4×4 con 16 cruces bidireccionales on/off.
- Inicio persistente: al recargar abre el último template seleccionado; si no existe uno, carga `base`.
- Canvas libre con protoboards repetidas como fondo decorativo; los módulos no pertenecen a una placa y pueden ubicarse en cualquier posición.
- Barra lateral y canvas con desplazamientos independientes; recorrer la paleta o los templates no mueve el área de trabajo.
- Scroll optimizado: cables y módulos se desplazan juntos sin reconstruir el SVG; resize y arrastre agrupan el redibujado a un frame.
- Paleta visual de veinticinco tarjetas con mini-preview: arrastrar y soltar agrega el módulo en cualquier posición del canvas; un clic lo ubica automáticamente.
- Transporte global para pausar, continuar y reiniciar en fase cero toda la simulación sin alterar el patch.
- Todos los módulos agregados son movibles, eliminables y conectables.
- Encabezados de movimiento uniformes, angostos y coloreados según el tipo de módulo.
- Template inicial `base` usado como fallback de arranque y protegido como solo lectura: contiene Variable Clock, CD4040 y Audio Mixer sobre la primera protoboard decorativa.
- Biblioteca canónica de diez templates: `base` y nueve patches educativos desde `01 · Primer pulso` hasta `Rungler`, todos protegidos como solo lectura.
- Templates propios V6 persistentes con módulos, posiciones globales, controles, cables, posición/tamaño/escala del analizador y señales observadas.
- Gestión de templates con `GUARDAR CAMBIOS`, `GUARDAR COMO`, carga y eliminación confirmada en dos pasos. Los templates propios son editables y eliminables; cualquier default obliga a guardar con otro nombre y no puede borrarse.
- Exportación del template seleccionado a un JSON versionado e importación de uno o varios templates. Los duplicados reciben el sufijo `(importado)` y la biblioteca canónica nunca se sobrescribe.
- CD4051, CD4066, CD4040, CD4015, CD4017, CD4093 y CD40106 agregables con vista de chip DIP; clocks, mixers y lógica fija conservan su caja de controles.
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
- Clocks y osciladores con fase persistente al cambiar frecuencia, rango o CV; CD4040, CD4015 y CD4017 accionados por flancos.
- Analizador lógico flotante, arrastrable y redimensionable de hasta seis señales, con `TIME/DIV` entre 0,5 y 200 ms, muestreo adaptativo, trazas independientes y limpieza individual o total.
- Audio Web Audio generado desde las señales digitales mediante `AudioWorklet`, con fallback de compatibilidad para navegadores antiguos.
- Diagnóstico de audio en ventanas de un segundo: backend, sample rate, latencia, quantum, presupuesto, carga media/máxima, picos retenidos, bloques excedidos, cadencia/jitter de callbacks, actividad interna del motor y checkpoints visuales.

## Modelo educativo del CD4040

El contador avanza en cada flanco descendente de `CLOCK`, como el CD4040 CMOS. `RESET` es asíncrono y activo en HIGH: fuerza inmediatamente Q1–Q10 a LOW y bloquea el conteo mientras siga activo. Ambas entradas sin cable usan un pull-down virtual; por eso el clock queda quieto y Reset permanece inactivo en vez de flotar.

El modelo expone Q1–Q10 (`÷2` a `÷1024`) aunque el contador interno conserva los 12 bits del integrado. No se modelan el retardo ripple entre etapas, tensiones ni tiempos de propagación.

## Modelo educativo del CD4015

El chip contiene dos registros independientes, A y B. Cada uno tiene `DATA`, `CLOCK`, `RESET` y cuatro salidas paralelas Q1–Q4. En cada flanco ascendente, Q1 captura Data y los valores anteriores avanzan hacia Q2, Q3 y Q4. Reset es asíncrono y activo en HIGH; las seis entradas desconectadas usan pull-down virtual.

Las dos mitades se capturan antes de actualizarse. Por eso pueden compartir clock y conectarse `A · Q4 → B · DATA` para formar ocho etapas sin adelantar el dato durante el mismo flanco. Una Data en `X` contamina inicialmente sólo Q1 y después se desplaza por las etapas; un Reset conocido permite limpiar el registro. No se modelan setup/hold, metaestabilidad ni tiempos de propagación.

## Modelo educativo del CD4017

El contador avanza por flanco ascendente de `CLOCK INPUT`. `RESET` es activo en HIGH y devuelve inmediatamente el contador a Q0. El control rotulado `CLOCK ENABLE (LOW)` representa el pin físico `CLOCK INHIBIT`: LOW permite contar y HIGH inhibe el reloj conservando el paso actual.

`CARRY OUT` completa un ciclo cada diez pulsos: permanece HIGH durante Q0–Q4 y LOW durante Q5–Q9. Las entradas `CLOCK INPUT`, `RESET` y `CLOCK ENABLE` sin cable se mantienen en LOW mediante pull-downs virtuales. Para que el laboratorio sea determinista, cada instancia comienza en Q0; en un montaje físico conviene aplicar un pulso de reset al encender y nunca dejar entradas CMOS flotantes.

El modelo conserva estado y flancos lógicos, pero no simula tensiones, tiempos de propagación, setup/hold ni la posibilidad alternativa de usar el pin de inhibit como entrada de clock por flanco descendente.

También se puede realimentar una salida Q hacia `RESET`, directamente o a través del CD4051. Después de cada flanco, el motor vuelve a estabilizar el reset asíncrono dentro del mismo evento lógico: seleccionar Q2 produce `clock ÷2`, Q3 produce `clock ÷3`, etc. Q1 equivale a división por uno y deja Q0 prácticamente constante; en hardware existiría un pulso muy corto determinado por el retardo de propagación, que este modelo ideal no intenta llevar al audio.

Una conexión de prueba útil es llevar un mismo Clock al CD4040 y al `CLOCK INPUT` del CD4017, y conectar una división del 4040 a `CLOCK ENABLE`. Mientras esa división esté HIGH el 4017 conserva su salida activa; al volver a LOW retoma el conteo en el siguiente flanco ascendente. El motor conserva las transiciones recientes del divisor para que este comportamiento no dependa del orden en que la interfaz dibuje o consulte ambos chips.

El audio y los indicadores de salida comparten una misma línea de tiempo de simulación. El 4017 interpola los flancos ocurridos entre cuadros de animación y, durante la reproducción, los LEDs se presentan compensando la latencia informada por Web Audio. Así, un paso conectado al gate de un 4093 abre ese oscilador durante el mismo paso visible.

## Modelo educativo del CD4051

El módulo expone ocho jacks de canal `I/O 0`–`I/O 7` y un único `COMMON I/O`. A/B/C eligen qué canal queda unido a Common; la ruta seleccionada conduce en ambos sentidos y puede transportar lógica, CV o clocks. Los otros siete canales quedan aislados.

`INHIBIT` HIGH abre todas las rutas. A/B/C e Inhibit usan pull-down virtual, por lo que un chip sin controles conectados selecciona el canal 0. Si la ruta activa une drivers incompatibles, ambos extremos muestran `X`. El modelo no simula resistencia de encendido, fuga, capacitancia, alimentación analógica ni distorsión del integrado físico.

## Modelo de señales y analizador

Las redes pueden entregar LOW (`0`), HIGH (`1`), alta impedancia (`Z`), contención/desconocido (`X`) o un valor continuo normalizado. Una red sin driver usa sus pulls virtuales o queda en `Z`; varios drivers iguales son compatibles y valores opuestos generan `X`. El CD4051 queda en `Z` cuando está inhibido o cuando una ruta no está seleccionada. Un oscilador NAND del 4093 detenido con gate LOW reposa en HIGH.

Al hacer clic en una salida se la selecciona para patchear y también se la agrega al analizador lógico. Se pueden observar hasta seis señales simultáneas. Cada traza se puede quitar desde su etiqueta y `LIMPIAR` vacía el conjunto completo sin modificar el patch. El botón `✥` de la esquina superior permite mover el panel por el canvas; siempre se dibuja por encima de módulos y cables. Los cuatro tiradores de esquina permiten cambiar su tamaño. Movimiento y resize se pueden deshacer con `Ctrl+Z` y se guardan dentro del template. `TIME/DIV` controla diez divisiones horizontales; en las escalas más cortas la resolución de respaldo sube automáticamente hasta 24 kHz para representar correctamente señales rápidas de hasta 1800 Hz. La captura avanza directamente entre próximos eventos conocidos y resuelve las seis trazas como un lote; las redes inciertas conservan el muestreo de respaldo. Un presupuesto cooperativo de 3 ms por frame impide que una captura compleja bloquee el canvas y continúa el trabajo pendiente en cuadros posteriores.

## Interfaz responsive y táctil

En pantallas de hasta 760 px —y en dispositivos táctiles de hasta 1024 px— el panel lateral se convierte en un drawer y el canvas ocupa todo el viewport. El transporte permanece accesible en una barra flotante inferior. La superficie mantiene 1250 px lógicos independientemente del teléfono: pan con un dedo desplaza el área de trabajo y la pinza o los botones `− / + / 1:1` cambian sólo su escala visual entre 45 % y 150 %. Coordenadas, cables y templates no se reescriben al hacer zoom.

El patcheo admite arrastre y también dos toques: primero una salida/I/O y después una entrada/I/O. Un cable seleccionado muestra `ELIMINAR CABLE`, además del doble toque. Las áreas táctiles de jacks, botones y tiradores del analizador son mayores; una perilla sigue el movimiento vertical y una pulsación de 450 ms activa el ajuste fino que en escritorio se obtiene con `Shift`. El analizador puede minimizarse desde `—` y expandirse con `+`.

En Mobile la animación general y el analizador se limitan a 30 cuadros/s. Con audio Worklet activo, los LEDs y jacks consumen checkpoints del runtime de audio a 20 Hz en vez de volver a simular el patch en el hilo principal. Al ocultar o bloquear la página, el contexto de audio se suspende; al volver aparece `REANUDAR AUDIO` para cumplir con el gesto requerido por los navegadores y resincronizar el runtime.

## Motor de señales — Etapa 1.5

El motor vive en `signal-engine.js`, separado del DOM y del patch serializable. Los cables son aristas de red sin dirección y se compilan en redes indexadas con puertos `input`, `output` e `io`; esto permite conducción bidireccional sin duplicar entradas y salidas. Fases, contadores, registros de desplazamiento, eventos y caches permanecen en un runtime independiente.

La resolución contempla `Z`, pulls, varios drivers compatibles y contención `X`. Los eventos se ordenan por tiempo y prioridad, y el feedback combinacional se itera hasta converger: los lazos estables conservan su resultado y los inestables muestran `X` en vez de transformarse silenciosamente en LOW.

Además del cache por muestra, cada salida conserva su valor hasta el próximo cambio posible. Clocks y osciladores calculan analíticamente su siguiente flanco; contadores, registros, gates y redes combinacionales se invalidan desde esas dependencias. Así una cadena lógica lenta no vuelve a resolverse 48.000 veces por segundo sólo porque alimenta una salida de audio. Las predicciones de puertos y redes compartidas se memorizan durante cada resolución conjunta, sin volver a clonar el conjunto de dependencias en cada rama. Si un módulo con memoria o un oscilador cambia dentro de un lazo, el motor invalida atómicamente las predicciones dependientes; los caminos cuyo próximo evento no puede demostrarse desactivan la reutilización.

`audio-renderer.js` genera bloques sin depender del DOM. En vez de consultar necesariamente las 48.000 muestras, pide al motor pares `{valor, próximo cambio}` y rellena de una vez cada tramo demostrado como constante. Si la red contiene feedback o una dependencia cuyo intervalo no puede probarse, vuelve automáticamente a una muestra sin alterar la señal. `lunetta-audio-worklet.js` ejecuta ese renderer fuera del hilo principal y recibe snapshots de patch, parámetros, pulsadores y transporte. Al iniciar, pausar, continuar o reiniciar, el runtime visual se serializa transitoriamente para que audio, LEDs y secuenciadores conserven el mismo paso. Durante la reproducción, el Worklet devuelve checkpoints transitorios a 20 Hz: la UI los presenta en el instante audible y actualiza todos los indicadores en una resolución conjunta, sin recalcular en paralelo el patch a la frecuencia de pantalla. Ese runtime nunca forma parte de los templates.

El panel `DIAGNÓSTICO DE AUDIO` agrega mediciones dentro del Worklet durante un segundo y envía un único resumen por ventana. `RENDER AVG / MAX` se compara con el presupuesto de cada quantum; `OVER BUDGET` cuenta los bloques cuyo render superó ese límite. `CALL GAP` mide el tiempo de pared entre entradas consecutivas a `process()`, `JITTER` su diferencia absoluta respecto del quantum esperado y `GAPS > QUANTUM` cuenta separaciones que exceden al quantum en más de 25 % o 0,5 ms. Pausas y resincronizaciones se excluyen. Estas métricas describen el scheduling observado, pero el navegador puede procesar varios quantums en una ráfaga; por eso un gap individual no equivale a un underrun. `GAP PEAK HOLD` se compara con la latencia total informada para advertir `CADENCIA EN RIESGO`, mientras gaps menores pueden mostrarse simplemente como `CALLBACKS AGRUPADOS`. `PEAK HOLD` y `GAP PEAK HOLD` conservan sus máximos hasta presionar `REINICIAR PICOS`. Los contadores `SOLVES / DRIVES`, `CACHE / BRIDGES` y `FEEDBACK / INEST.` permiten distinguir una sobrecarga temporal de una red lógica costosa o inestable; `VISUAL CHECKPOINTS` confirma la cadencia de 20 Hz de la presentación visual compartida con audio.

La interfaz distingue jacks I/O violetas, que pueden iniciar o recibir un cable. La inferencia de frecuencia recorre las redes y mantiene una cota de transiciones potenciales a través de switches, de modo que los contadores no pierdan flancos cuando un camino bilateral se abre o cierra. CD4051, CD4066 y Switch Matrix usan esta infraestructura; el Rungler combina el mismo motor de eventos con registros y realimentación controlada.

Para los multiplexores, el valor actual recorre solamente la ruta activa; los canales aislados se conservan como posibilidades para la estimación de clocks y se reevalúan cuando cambia un control. A/B/C/Inhibit mantienen su selección hasta su próximo evento demostrado, evitando reconstruir los ocho caminos del CD4051 por cada muestra de audio.

## Modelo educativo del CD4066

El módulo reúne cuatro rutas independientes `A ↔ B`, cada una gobernada por su entrada `CTRL`. Un control HIGH cierra el switch y une ambos jacks en una misma red bidireccional; un control LOW —también el estado por defecto mediante pull-down virtual— lo abre y deja ambos lados aislados en `Z` si no existe otro driver.

Los canales transmiten niveles lógicos, valores continuos/CV y clocks. Si el switch cerrado une drivers incompatibles, la red entrega `X` y reporta contención. Es un modelo lúdico idealizado: todavía no representa resistencia de encendido, límites de tensión, capacitancia, fuga, distorsión ni tiempos de conmutación del integrado físico.

## DAC R-2R de 8 bits

Las entradas B7–B0 usan pull-down virtual; B7 es el bit más significativo y B0 el menos significativo. La salida `CV OUT` aplica `código / 255`, por lo que `00000000` entrega 0, `11111111` entrega 1 y los 254 códigos intermedios forman escalones uniformes. Una entrada en `X` vuelve desconocida la salida completa.

Es un DAC ideal para modular CV dentro del laboratorio: no modela resistencias, impedancia de salida, carga, glitches de conmutación ni tolerancias de una red R-2R física.

## Matrix Mixer y Switch Matrix 4×4

El Matrix Mixer tiene cuatro inputs, cuatro outputs y una perilla en cada uno de sus 16 cruces. Cada columna es una mezcla atenuada independiente: una misma entrada puede enviarse en distintas proporciones a varias salidas. Para CV trabaja en 0–1; al entrar a un Audio Mixer mantiene la señal centrada en bipolar para no introducir offset artificial. Un cruce en 0 % queda fuera del cálculo y aísla incluso una entrada `X`.

La Switch Matrix no suma señales. Sus cuatro filas y cuatro columnas son jacks I/O, y cada botón cierra o abre una unión bidireccional entre una fila y una columna. Puede rutear clocks, lógica o CV en ambos sentidos; varios cruces cerrados forman una sola red y drivers incompatibles producen `X`. Es una matriz ideal sin resistencia de contacto ni tiempo de conmutación.

## Biblioteca de templates educativos

Además de `base`, el laboratorio incluye nueve patches ordenados de menor a mayor complejidad:

1. `01 · Primer pulso`: clock LFO, HIGH/LOW fijos y monitor LED.
2. `02 · Divisiones binarias`: Clock → CD4040, ocho LEDs y mezcla audible de divisiones.
3. `03 · Secuenciador de gates`: CD4017, selección de pasos con toggles, DIODE OR, recorte AND y voz 4093.
4. `04 · Selector CD4051`: tres bits del 4040 recorren distintas fuentes del 40106 mediante el multiplexor bilateral.
5. `05 · Matriz de ritmos`: Switch Matrix permutable, Matrix Mixer de CV y cuatro voces moduladas.
6. `melodias 5ta y ritmitos`: reset variable del CD4017 mediante CD4051, divisiones del CD4040 y dos voces disparadas del 4093.
7. `sabroso`: combinaciones XOR e invertidas de las divisiones del CD4040 disparan tres voces del 4093, una de ellas automodulada.
8. `4017-en-cadena`: dos secuenciadores alternan mediante Clock Enable, una compuerta AND y resets cruzados; dos monitores muestran sus pasos.
9. `Rungler`: registro CD4015, XOR, DAC escalonado y feedback CV entre dos osciladores.

Todos son canónicos y de solo lectura. Se pueden cargar, modificar temporalmente y exportar, pero `GUARDAR CAMBIOS` y `ELIMINAR` quedan bloqueados. Para conservar una variación hay que escribir un nombre propio y usar `GUARDAR COMO`; los nombres de la biblioteca quedan reservados.

## Template 4017-en-cadena

El primer CD4017 recibe el Clock principal. Al alcanzar Q9, esa salida activa su propio Clock Enable y congela el contador; al mismo tiempo, la compuerta AND deja pasar el Clock hacia el segundo CD4017. Cuando el segundo llega a Q9, resetea el primero, cuya Q0 vuelve a resetear el segundo y comienza un ciclo nuevo. Los monitores rojo y verde muestran Q1–Q8 de cada contador; Q0 y Q9 quedan reservadas para la lógica de encadenado.

Este patch encadena ambos secuenciadores mediante inhibición y resets cruzados, no mediante Carry Out. Es útil para visualizar una máquina de estados construida únicamente con niveles CMOS y para experimentar recableando el punto de transferencia o los pasos observados.

## Template Rungler

`Rungler` usa dos osciladores del CD40106: OSC1 queda inicialmente en 10 Hz y clockea ambas mitades del CD4015; OSC2 queda en 334 Hz, entra a un XOR junto con el último bit del registro y es la única voz conectada directamente al Audio Mixer. El XOR realimenta Data A, Q4 A alimenta Data B y tres bits altos forman un CV escalonado mediante el DAC R-2R. Dos copias atenuadas de ese CV modulan los dos osciladores, cerrando el lazo; un buffer distribuye las ramas sin depender de fan-out implícito. El patch default no conecta OSC1, Q4 B ni el DAC directamente al mixer y no incluye monitor LED.

OSC1 se mantiene deliberadamente lento: cada aumento multiplica los flancos del registro, cambios del DAC y actualizaciones del feedback CV. El patch sigue siendo lógicamente válido a frecuencias mayores, pero la carga crece con la densidad de eventos y puede alcanzar antes el límite de tiempo real en equipos modestos.

El patch está pensado como punto de partida educativo, no como reproducción eléctrica exacta del circuito de Rob Hordijk. Para experimentar sin alterar el original, cargarlo, modificarlo y derivarlo con `GUARDAR COMO`.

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
- `REINICIAR SIM` lleva clocks, osciladores, registros y contadores a tiempo cero. Conserva módulos, controles y cables, y conserva también el estado pausado/activo.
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
node --check lunetta-audio-worklet.js
node --check app.js
node --test tests/module-model.test.mjs
```

La arquitectura detallada, las decisiones del modelo, el formato de templates, el checklist manual y los invariantes para futuras modificaciones se mantienen en [`agent.md`](agent.md).

## Alcance de V1
No es un simulador SPICE ni modela tensiones, tiempos de propagación, Schmitt thresholds o redes RC físicamente. El CV es un control digital unipolar normalizado: modula cada frecuencia entre 0,25× y 2× y no pretende ser 1 V/oct. Las protoboards son solamente una referencia visual repetida en el fondo y sus agujeros no modelan continuidad eléctrica. Es un simulador lógico-musical pensado para probar patches e interacción antes de profundizar el modelo eléctrico.
