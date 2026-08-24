# Lunetta CMOS Lab — V1

Simulador web interactivo inspirado en sintes Lunetta y prototipado sobre breadboards.

## Qué incluye
- Oscilador principal con frecuencia de 1–1800 Hz y duty-cycle.
- CD4040: 10 salidas de división visibles, Q1–Q10 (`÷2` a `÷1024`).
- CD4017 stateful: 10 pasos Q0–Q9, reset asíncrono, Clock Enable/Inhibit y Carry Out.
- CD4093: cuatro osciladores/gates simplificados de 1–1800 Hz, cada uno con entrada CV.
- CD40106: seis osciladores Schmitt RC independientes de 1–1800 Hz, todos con CV.
- CD4051: multiplexor/demultiplexor digital 8:1 con selectores A/B/C, inhibit y conexiones I/O explícitas.
- Fuente de lógica fija con salidas `+ HIGH` y `– LOW` para polarizar entradas.
- Módulo de cuatro pulsadores momentáneos con salidas independientes y switch común de resistencia pull-down/pull-up.
- Atenuador cuádruple con cuatro rutas independientes `IN → LEVEL → OUT`, regulables entre 0 y 100 % sin mezclar las señales.
- Compuertas lógicas independientes AND, OR, NOT, NAND y XOR, sin osciladores incorporados y con entradas desconectadas en LOW virtual.
- Mixer CV atenuante de 8 entradas y mixer de audio de 6 entradas.
- Inicio completamente limpio: cuatro protoboards vacías, sin módulos ni cables preconfigurados.
- Lab Builder con cuatro protoboards iniciales seleccionables; todas aceptan módulos nuevos y pueden eliminarse o restaurarse con `Ctrl+Z`.
- Paleta visual de dieciséis tarjetas con mini-preview: arrastrar y soltar agrega el módulo en cualquier placa y posición; un clic lo agrega a la placa activa.
- Transporte global para pausar, continuar y reiniciar en fase cero toda la simulación sin alterar el patch.
- Todos los módulos agregados son movibles, eliminables y conectables.
- Encabezados de movimiento uniformes, angostos y coloreados según el tipo de módulo.
- Templates propios V6 persistentes con placas, módulos, posiciones, controles, cables y señales observadas.
- Gestión de templates con carga y eliminación confirmada en dos pasos; borrar uno cargado conserva el patch abierto como estado sin guardar.
- CD4051, CD4040, CD4017, CD4093 y CD40106 agregables con vista de chip DIP; clocks, mixers y lógica fija conservan su caja de controles.
- Controles RC/pitch del CD4093 y CD40106 dentro de cajas completas ubicadas inmediatamente junto a sus salidas.
- Ajuste fino de frecuencia: mantener `Shift` al arrastrar un knob o usar la rueda cambia el valor en pasos de 1 Hz.
- Paneles RC del CD4093 y CD40106 plegables con botones `OCULTAR` / `MOSTRAR`.
- Patch cables interactivos: arrastre o clic en salida y luego clic en entrada.
- Previsualización durante el arrastre y eliminación individual de cables.
- Cables visibles por encima de chips y módulos, sin bloquear jacks ni controles.
- Historial de cambios con botón DESHACER o `Ctrl+Z` / `Cmd+Z`.
- Una sola conexión por entrada: un cable nuevo reemplaza visual y lógicamente al anterior.
- Selección con clic y borrado con doble clic, `Supr`, `Delete` o `Backspace`.
- Borrado total del cableado del patch en una sola acción reversible con `Ctrl+Z`.
- Estados de señal LOW, HIGH y alta impedancia `Z`, además de valores continuos para CV/audio.
- Clocks y osciladores con fase persistente al cambiar frecuencia o CV; CD4040 y CD4017 accionados por flancos.
- Analizador lógico de hasta seis señales, con ventana de 600 ms, trazas independientes y limpieza individual o total.
- Audio WebAudio generado desde las señales digitales.

## Modelo educativo del CD4017

El contador avanza por flanco ascendente de `CLOCK INPUT`. `RESET` es activo en HIGH y devuelve inmediatamente el contador a Q0. El control rotulado `CLOCK ENABLE (LOW)` representa el pin físico `CLOCK INHIBIT`: LOW permite contar y HIGH inhibe el reloj conservando el paso actual.

`CARRY OUT` completa un ciclo cada diez pulsos: permanece HIGH durante Q0–Q4 y LOW durante Q5–Q9. Las entradas `CLOCK INPUT`, `RESET` y `CLOCK ENABLE` sin cable se mantienen en LOW mediante pull-downs virtuales. Para que el laboratorio sea determinista, cada instancia comienza en Q0; en un montaje físico conviene aplicar un pulso de reset al encender y nunca dejar entradas CMOS flotantes.

El modelo conserva estado y flancos lógicos, pero no simula tensiones, tiempos de propagación, setup/hold ni la posibilidad alternativa de usar el pin de inhibit como entrada de clock por flanco descendente.

El audio y los indicadores de salida comparten una misma línea de tiempo de simulación. El 4017 interpola los flancos ocurridos entre cuadros de animación y, durante la reproducción, los LEDs se presentan compensando la latencia informada por Web Audio. Así, un paso conectado al gate de un 4093 abre ese oscilador durante el mismo paso visible.

## Modelo de señales y analizador

Las salidas pueden entregar LOW (`0`), HIGH (`1`), alta impedancia (`Z`) o un valor continuo normalizado. Una entrada lógica interpreta valores mayores a `0,5` como HIGH; una señal `Z` cae al pull virtual definido por esa entrada. El CD4051 queda en `Z` cuando está inhibido o cuando una ruta no está seleccionada. Un oscilador NAND del 4093 detenido con gate LOW reposa en HIGH, como corresponde a esa configuración.

Al hacer clic en una salida se la selecciona para patchear y también se la agrega al analizador lógico. Se pueden observar hasta seis señales simultáneas. Cada traza se puede quitar desde su etiqueta y `LIMPIAR` vacía el conjunto completo sin modificar el patch.

## Transporte de simulación

- `PAUSAR SIM` congela el tiempo lógico, los contadores, los LEDs y el analizador. Si el audio está activo, la salida queda en silencio durante la pausa.
- `CONTINUAR` retoma exactamente desde el instante congelado, sin saltos de fase.
- `REINICIAR SIM` lleva clocks, osciladores y contadores a tiempo cero. Conserva placas, módulos, controles y cables, y conserva también el estado pausado/activo.
- `REINICIAR LAB` además elimina módulos y cables, restaura cuatro placas vacías y sincroniza la simulación en fase cero.

## Ejecutar
Abrir `index.html` directamente en un navegador moderno o servir la carpeta con un servidor HTTP local.

Ejemplo:
```bash
python3 -m http.server 8080
```
Luego abrir http://localhost:8080

## Verificación

El modelo lógico tiene pruebas automáticas para Fixed Logic, pulsadores con pull-up/pull-down, atenuador cuádruple, compuertas AND/OR/NOT/NAND/XOR, clock, CD4040, CD4017, CD4093, CD40106, CD4051, mixer CV y mixer de audio:

```bash
node --test tests/module-model.test.mjs
```

## Alcance de V1
No es un simulador SPICE ni modela tensiones, tiempos de propagación, Schmitt thresholds o redes RC físicamente. El CV es un control digital unipolar normalizado: modula cada frecuencia entre 0,25× y 2× y no pretende ser 1 V/oct. Las protoboards agregables funcionan como superficies de organización; sus agujeros todavía no modelan continuidad eléctrica. Es un simulador lógico-musical pensado para probar patches e interacción antes de profundizar el modelo eléctrico.
