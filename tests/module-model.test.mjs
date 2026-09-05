import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const appUrl=new URL('../app.js',import.meta.url);
const appSource=fs.readFileSync(appUrl,'utf8');
const engineSource=fs.readFileSync(new URL('../signal-engine.js',import.meta.url),'utf8');
const audioRendererSource=fs.readFileSync(new URL('../audio-renderer.js',import.meta.url),'utf8');
const audioWorkletSource=fs.readFileSync(new URL('../lunetta-audio-worklet.js',import.meta.url),'utf8');
const stylesSource=fs.readFileSync(new URL('../styles.css',import.meta.url),'utf8');
const indexSource=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');

function createModel(modules,engineOptions={}){
  const connections=[];
  const context={};vm.createContext(context);vm.runInContext(engineSource,context);
  const modelModules=structuredClone(modules),engine=new context.LunettaSignalEngine.SignalEngine(engineOptions);
  const sync=()=>engine.setPatch(modelModules,connections);sync();
  const connect=(from,to)=>{
    const previous=connections.findIndex(cable=>cable[1]===to);
    if(previous>=0)connections.splice(previous,1);
    connections.push([from,to]);sync();
  };
  const connectNet=(from,to)=>{connections.push([from,to]);sync();};
  const disconnect=to=>{
    const index=connections.findIndex(cable=>cable[1]===to);
    if(index>=0)connections.splice(index,1);sync();
  };
  return {
    signal:(id,t)=>engine.signal(id,t),freqOfOutput:id=>engine.frequency(id),transitionFrequency:id=>engine.transitionFrequency(id),withSignalContext:(name,callback)=>engine.withContext(name,callback),
    reset4017Runtime:contextName=>engine.resetRuntime(contextName),resetSignalRuntime:contextName=>engine.resetRuntime(contextName),
    setMomentaryButton:(port,pressed)=>engine.setMomentaryButton(port,pressed),clearMomentaryButtonRuntime:id=>engine.clearMomentaryButtons(id),
    SIGNAL_Z:context.LunettaSignalEngine.SIGNAL_Z,SIGNAL_X:context.LunettaSignalEngine.SIGNAL_X,
    EventQueue:context.LunettaSignalEngine.EventQueue,connect,connectNet,disconnect,modules:modelModules,connections,engine
  };
}

function createAudioRendererApi(){
  const context={};vm.createContext(context);vm.runInContext(engineSource,context);vm.runInContext(audioRendererSource,context);
  return context.LunettaAudioRenderer;
}

function createAudioRenderer(modules,cables=[]){
  const api=createAudioRendererApi(),renderer=new api.AudioRenderer();renderer.setPatch(structuredClone(modules),structuredClone(cables));return renderer;
}

function assertEquivalentSignal(actual,expected,message){
  if(typeof actual==='number'&&typeof expected==='number')assert.ok(Math.abs(actual-expected)<1e-9,`${message}: ${actual} !== ${expected}`);
  else assert.equal(actual,expected,message);
}

function connectAll(model,cables){for(const cable of cables)model.connectNet(...cable);return model;}

function createKnobMath(){
  const start=appSource.indexOf('function knobDragDelta');
  const end=appSource.indexOf('function bindKnob');
  assert.notEqual(start,-1,'No se encontró la matemática de control fino');
  assert.notEqual(end,-1,'No se encontró el final de la matemática de knobs');
  const context={};vm.createContext(context);
  vm.runInContext(`${appSource.slice(start,end)}globalThis.knobs={knobDragDelta,knobWheelDelta,fineAdjustedValue};`,context);
  return context.knobs;
}

function createFrequencyRangeMath(){
  const start=appSource.indexOf('const oscillatorFrequencyRanges');
  const end=appSource.indexOf('function builderKnob');
  assert.notEqual(start,-1,'No se encontró la definición de rangos de oscilador');
  assert.notEqual(end,-1,'No se encontró el final de los helpers de rango');
  const context={};vm.createContext(context);
  vm.runInContext(`${appSource.slice(start,end)}globalThis.ranges={oscillatorFrequencyRanges,oscillatorFrequencyRange,oscillatorFrequencyParams,mapFrequencyRange,formatFrequency};`,context);
  return context.ranges;
}

function createAnalyzerMath(){
  const start=appSource.indexOf('const logicAnalyzerDivisions');
  const end=appSource.indexOf('function normalizeScopeTargets');
  assert.notEqual(start,-1,'No se encontró la escala temporal del analizador');
  assert.notEqual(end,-1,'No se encontró el final de la matemática temporal');
  const context={state:{scopeTimeDiv:.05}};vm.createContext(context);
  vm.runInContext(`${appSource.slice(start,end)}globalThis.analyzer={logicAnalyzerDivisions,logicAnalyzerWindow,logicAnalyzerSampleRate,formatScopeTime};`,context);
  return context;
}

function createAnalyzerRuntime(nextInterval){
  const start=appSource.indexOf('function captureLogicAnalyzerFrame');
  const end=appSource.indexOf('function drawLogicAnalyzer');
  assert.notEqual(start,-1,'No se encontró la captura por eventos del analizador');
  assert.notEqual(end,-1,'No se encontró el final de la captura por eventos');
  const targets=Array.from({length:6},(_,index)=>`scope.out${index+1}`),captureTimes=[];let budgetClock=0;
  const context={
    state:{scopeTargets:targets},logicAnalyzerHistory:[],logicAnalyzerIntervals:[],logicAnalyzerLastTime:0,logicAnalyzerTargetSignature:targets.join('|'),
    logicAnalyzerWindow:()=>.02,logicAnalyzerSampleRate:()=>6000,logicAnalyzerFrameBudgetMs:3,logicAnalyzerEventEpsilon:1e-12,
    performance:{now:()=>budgetClock++},withSignalContext:(_name,callback)=>callback(),syncSignalRuntime:()=>{},
    resetLogicAnalyzer(){this.logicAnalyzerHistory.length=0;this.logicAnalyzerIntervals.length=0;this.logicAnalyzerLastTime=null;this.logicAnalyzerTargetSignature='';},
    signalIntervals(ids,time,results){
      captureTimes.push(time);results.length=ids.length;
      for(let index=0;index<ids.length;index++){const result=results[index]||{};result.value=(Math.round(time*1000)+index)%2;result.until=typeof nextInterval==='function'?nextInterval(time,index):nextInterval;results[index]=result;}
      return results;
    }
  };
  vm.createContext(context);vm.runInContext(appSource.slice(start,end),context);
  context.captureTimes=captureTimes;context.resetBudgetClock=()=>{budgetClock=0;};return context;
}

function createScopeResizeMath(){
  const start=appSource.indexOf('function scopeResizeDimensions');
  const end=appSource.indexOf('const scopeResizeObserver');
  assert.notEqual(start,-1,'No se encontró la matemática de resize');
  assert.notEqual(end,-1,'No se encontró el final de la matemática de resize');
  const context={};vm.createContext(context);
  vm.runInContext(`${appSource.slice(start,end)}globalThis.resizeScope=scopeResizeDimensions;`,context);
  return context.resizeScope;
}

function createTemplateTransfer(){
  const start=appSource.indexOf("const templateExportFormat='lunetta-cmos-lab.templates'");
  const end=appSource.indexOf('function exportSelectedTemplate');
  assert.notEqual(start,-1,'No se encontró el formato de exportación de templates');
  assert.notEqual(end,-1,'No se encontró el final de los helpers de importación');
  const defaults={clock:{freq:120,shape:.5,lfoMode:false},leds:{color:'red'}},context={
    moduleCatalog:{clock:{},leds:{}},
    moduleDefaults:type=>structuredClone(defaults[type]||{}),
    normalizedCanvasModules:snapshot=>structuredClone(snapshot?.modules||[]),
    portDefinitions:module=>module.type==='clock'?{out:{direction:'output'}}:{in1:{direction:'input'}},
    normalizeScopeTargets:values=>[...new Set(values)].slice(-6),
    isBaseTemplate:name=>String(name||'').trim().toLowerCase()==='base'
  };
  vm.createContext(context);
  vm.runInContext(`${appSource.slice(start,end)}globalThis.transfer={templateExportFormat,templateExportVersion,importedTemplateEntries,normalizedImportedTemplateName,uniqueImportedTemplateName,sanitizedImportedTemplate,templateExportFileName};`,context);
  return context.transfer;
}

function createCanonicalTemplates(){
  const start=appSource.indexOf('function defaultBaseTemplate');
  const end=appSource.indexOf('function builderSnapshot');
  assert.notEqual(start,-1,'No se encontró la biblioteca default');assert.notEqual(end,-1,'No se encontró el final de la biblioteca default');
  const switchDefaults=Object.fromEntries(Array.from({length:4},(_,row)=>Array.from({length:4},(_,column)=>[`cell${row+1}${column+1}`,false])).flat());
  const matrixDefaults=Object.fromEntries(Array.from({length:4},(_,input)=>Array.from({length:4},(_,output)=>[`gain${input+1}${output+1}`,0])).flat());
  const defaults={
    clock:{freq:120,shape:.5,lfoMode:false},buttons:{pullUp:false,toggleMode:false,signalMode:false,toggle1:false,toggle2:false,toggle3:false,toggle4:false},
    leds:{color:'red'},
    '4093':{oscA:83,oscB:47,oscC:173,oscD:61,lfoMode:false},
    '40106':{osc1:31,osc2:53,osc3:89,osc4:137,osc5:211,osc6:347,lfoMode:false},
    attenuator:{gain1:1,gain2:1,gain3:1,gain4:1},switchMatrix:switchDefaults,matrixMixer:matrixDefaults,
    audioMixer:{gain1:.8,gain2:.68,gain3:.56,gain4:.44,gain5:.34,gain6:.26}
  },context={moduleDefaults:type=>structuredClone(defaults[type]||{})};vm.createContext(context);
  vm.runInContext(`${appSource.slice(start,end)}globalThis.templates=defaultTemplates();`,context);return structuredClone(context.templates);
}
function createRunglerTemplate(){return createCanonicalTemplates().find(template=>template.name==='Rungler');}

const logic={id:'logic',type:'logic',params:{}};
const clock={id:'clock',type:'clock',params:{freq:10,shape:.5}};

test('Fixed Logic y clock entregan niveles y frecuencia correctos',()=>{
  const model=createModel([logic,clock]);
  assert.equal(model.signal('logic.high',0),1);
  assert.equal(model.signal('logic.low',0),0);
  assert.equal(model.freqOfOutput('clock.out'),10);
  assert.equal(model.signal('clock.out',.01),1);
  assert.equal(model.signal('clock.out',.06),0);
});

test('AND, OR, NOT, NAND y XOR implementan sus tablas de verdad sin osciladores',()=>{
  const gates=[
    {id:'and',type:'and',params:{}},
    {id:'or',type:'or',params:{}},
    {id:'not',type:'not',params:{}},
    {id:'nand',type:'nand',params:{}},
    {id:'xor',type:'xor',params:{}}
  ];
  const model=createModel([logic,clock,...gates]);

  assert.equal(model.signal('and.out',0),0);
  assert.equal(model.signal('or.out',0),0);
  assert.equal(model.signal('not.out',0),1);
  assert.equal(model.signal('nand.out',0),1);
  assert.equal(model.signal('xor.out',0),0);

  for(const gate of ['and','or','nand','xor']){
    model.connect('logic.high',`${gate}.a`);
    model.connect('logic.low',`${gate}.b`);
  }
  model.connect('logic.low','not.in');
  assert.equal(model.signal('and.out',.01),0);
  assert.equal(model.signal('or.out',.01),1);
  assert.equal(model.signal('not.out',.01),1);
  assert.equal(model.signal('nand.out',.01),1);
  assert.equal(model.signal('xor.out',.01),1);

  for(const gate of ['and','or','nand','xor'])model.connect('logic.high',`${gate}.b`);
  model.connect('logic.high','not.in');
  assert.equal(model.signal('and.out',.02),1);
  assert.equal(model.signal('or.out',.02),1);
  assert.equal(model.signal('not.out',.02),0);
  assert.equal(model.signal('nand.out',.02),0);
  assert.equal(model.signal('xor.out',.02),0);

  model.connect('clock.out','and.a');
  assert.equal(model.freqOfOutput('and.out'),10);
});

test('La topología compila cables en redes indexadas y permite un switch bidireccional',()=>{
  const bridge={id:'bridge',type:'switch',params:{}};
  const model=createModel([logic,bridge]);
  model.connectNet('logic.high','bridge.a');
  model.connect('logic.high','bridge.enable');

  const topology=model.engine.topologySnapshot();
  assert.ok(topology.networks.some(network=>network.ports.includes('logic.high')&&network.ports.includes('bridge.a')));
  assert.deepEqual([...model.engine.connectionsFor('bridge.a')],['logic.high'],'Las aristas deben poder consultarse desde cualquiera de sus extremos');
  assert.deepEqual([...model.engine.connectionsFor('logic.high')].sort(),['bridge.a','bridge.enable'].sort());
  assert.equal(topology.bridges.length,1);
  assert.equal(model.signal('bridge.b',0),1,'El switch activo debe conducir en sentido A → B');

  model.disconnect('bridge.enable');
  model.connect('logic.low','bridge.enable');
  assert.equal(model.signal('bridge.b',.01),model.SIGNAL_Z,'El switch abierto debe aislar ambas redes');

  const reverse=createModel([logic,{id:'bridge',type:'switch',params:{}}]);
  reverse.connectNet('logic.high','bridge.b');reverse.connect('logic.high','bridge.enable');
  assert.equal(reverse.signal('bridge.a',0),1,'El mismo switch debe conducir también en sentido B → A');
});

test('Un clock atraviesa switches bilaterales en ambos sentidos sin perder flancos',()=>{
  const divider={id:'divider',type:'4040',params:{}},bridge={id:'bridge',type:'switch',params:{}};
  const forward=createModel([logic,clock,divider,bridge]);
  forward.connectNet('clock.out','bridge.a');forward.connectNet('bridge.b','divider.clock');forward.connect('logic.high','bridge.enable');
  assert.equal(forward.freqOfOutput('bridge.b'),10);
  assert.equal(forward.transitionFrequency('divider.clock'),10);
  assert.equal(forward.signal('divider.q1',.01),0);
  assert.equal(forward.signal('divider.q1',.051),1,'El flanco descendente debe atravesar A → B');

  const reverse=createModel([logic,clock,{id:'divider',type:'4040',params:{}},{id:'bridge',type:'switch',params:{}}]);
  reverse.connectNet('clock.out','bridge.b');reverse.connectNet('bridge.a','divider.clock');reverse.connect('logic.high','bridge.enable');
  assert.equal(reverse.transitionFrequency('divider.clock'),10);
  assert.equal(reverse.signal('divider.q1',.01),0);
  assert.equal(reverse.signal('divider.q1',.051),1,'El flanco descendente debe atravesar B → A');

  const isolated=createModel([logic,clock,{id:'divider',type:'4040',params:{}},{id:'bridge',type:'switch',params:{}}]);
  isolated.connectNet('clock.out','bridge.a');isolated.connectNet('bridge.b','divider.clock');isolated.connect('logic.low','bridge.enable');
  assert.equal(isolated.freqOfOutput('bridge.b'),0);
  assert.equal(isolated.transitionFrequency('divider.clock'),10,'La cota de muestreo conserva el clock potencial aunque el switch esté abierto');
  assert.equal(isolated.signal('divider.q1',.251),0,'Un switch abierto no debe dejar pasar flancos');
});

test('CD4066 conmuta cuatro canales bilaterales independientes con control HIGH',()=>{
  const bilateral={id:'bilateral',type:'4066',params:{}};
  const attenuator={id:'attenuator',type:'attenuator',params:{gain1:.25,gain2:0,gain3:0,gain4:0}};
  const model=createModel([logic,attenuator,bilateral]);
  model.connect('logic.high','attenuator.in1');
  model.connectNet('attenuator.out1','bilateral.a1');

  assert.equal(model.signal('bilateral.b1',0),model.SIGNAL_Z,'Un control libre usa pull-down y deja el canal abierto');
  model.connect('logic.high','bilateral.enable1');
  assert.equal(model.signal('bilateral.b1',.01),.25,'El canal cerrado debe pasar también niveles continuos atenuados');
  assert.equal(model.signal('bilateral.b2',.01),model.SIGNAL_Z,'Los otros canales permanecen aislados');

  model.connectNet('logic.high','bilateral.b2');
  model.connect('logic.high','bilateral.enable2');
  assert.equal(model.signal('bilateral.a2',.02),1,'La conducción debe funcionar también de B hacia A');
});

test('CD4066 propaga clocks y expone la contención entre drivers opuestos',()=>{
  const bilateral={id:'bilateral',type:'4066',params:{}},divider={id:'divider',type:'4040',params:{}};
  const model=createModel([logic,clock,bilateral,divider]);
  model.connectNet('clock.out','bilateral.a4');model.connectNet('bilateral.b4','divider.clock');model.connect('logic.high','bilateral.enable4');
  assert.equal(model.transitionFrequency('divider.clock'),10);
  assert.equal(model.signal('divider.q1',.01),0);
  assert.equal(model.signal('divider.q1',.051),1,'El flanco del clock debe atravesar el switch cerrado');

  model.connectNet('logic.high','bilateral.a3');model.connectNet('logic.low','bilateral.b3');model.connect('logic.high','bilateral.enable3');
  assert.equal(model.signal('bilateral.a3',.06),model.SIGNAL_X);
  assert.equal(model.signal('bilateral.b3',.06),model.SIGNAL_X);
  assert.equal(model.engine.diagnostics().status,'contention');
});

test('Switch Matrix 4×4 une cruces bidireccionales, aísla en Z y conserva clocks',()=>{
  const defaults=Object.fromEntries(Array.from({length:4},(_,row)=>Array.from({length:4},(_,column)=>[`cell${row+1}${column+1}`,false])).flat()),matrix={id:'matrix',type:'switchMatrix',params:defaults},forward=createModel([logic,clock,matrix]);
  forward.connectNet('logic.high','matrix.row1');
  assert.equal(forward.signal('matrix.col1',0),forward.SIGNAL_Z,'Un cruce abierto debe aislar fila y columna');
  forward.modules[2].params.cell11=true;forward.engine.invalidateSamples();
  assert.equal(forward.signal('matrix.col1',.01),1,'Un cruce cerrado debe conducir fila → columna');
  assert.equal(forward.signal('matrix.col2',.01),forward.SIGNAL_Z,'Los demás cruces deben permanecer aislados');
  assert.equal(forward.engine.topologySnapshot().bridges.length,16);

  const reverse=createModel([logic,{id:'matrix',type:'switchMatrix',params:{...defaults,cell24:true}}]);reverse.connectNet('logic.low','matrix.col4');
  assert.equal(reverse.signal('matrix.row2',.01),0,'El mismo cruce debe conducir columna → fila');

  const clocked=createModel([clock,{id:'matrix',type:'switchMatrix',params:{...defaults,cell32:true}}]);clocked.connectNet('clock.out','matrix.row3');
  assert.equal(clocked.freqOfOutput('matrix.col2'),10);assert.equal(clocked.signal('matrix.col2',.01),1);assert.equal(clocked.signal('matrix.col2',.06),0);
});

test('Switch Matrix 4×4 forma redes múltiples y reporta contención X',()=>{
  const defaults=Object.fromEntries(Array.from({length:4},(_,row)=>Array.from({length:4},(_,column)=>[`cell${row+1}${column+1}`,false])).flat()),matrix={id:'matrix',type:'switchMatrix',params:{...defaults,cell11:true,cell21:true}},model=createModel([logic,matrix]);
  model.connectNet('logic.high','matrix.row1');model.connectNet('logic.low','matrix.row2');
  assert.equal(model.signal('matrix.col1',.01),model.SIGNAL_X,'Dos filas opuestas sobre una columna deben contender');
  assert.equal(model.signal('matrix.row1',.01),model.SIGNAL_X,'La contención debe verse en toda la red unida');
  model.modules[1].params.cell21=false;model.engine.invalidateSamples();
  assert.equal(model.signal('matrix.col1',.02),1,'Abrir uno de los cruces debe separar nuevamente las redes');
});

test('Las redes resuelven Z, pulls, drivers compatibles y contención X',()=>{
  const inverter={id:'inverter',type:'not',params:{}};
  const model=createModel([logic,inverter]);
  assert.equal(model.signal('inverter.out',0),1,'El pull-down virtual debe resolver una entrada libre a LOW');

  model.connectNet('logic.high','inverter.in');
  model.connectNet('logic.low','inverter.in');
  assert.equal(model.signal('inverter.in',.01),model.SIGNAL_X);
  assert.equal(model.signal('inverter.out',.01),model.SIGNAL_X,'Una compuerta no debe ocultar la contención de su entrada');
  assert.equal(model.engine.diagnostics().status,'contention');

  const compatible=createModel([logic,{id:'logic2',type:'logic',params:{}},{id:'gate',type:'and',params:{}}]);
  compatible.connectNet('logic.high','gate.a');compatible.connectNet('logic2.high','gate.a');compatible.connect('logic.high','gate.b');
  assert.equal(compatible.signal('gate.out',0),1,'Dos drivers HIGH compatibles deben resolver HIGH');
});

test('El feedback combinacional distingue lazos estables e inestables',()=>{
  const stable=createModel([logic,{id:'gate',type:'or',params:{}}]);
  stable.connectNet('gate.out','gate.a');stable.connect('logic.high','gate.b');
  assert.equal(stable.signal('gate.out',0),1);
  assert.equal(stable.engine.diagnostics().status,'stable-feedback');

  const unstable=createModel([{id:'inverter',type:'not',params:{}}]);
  unstable.connectNet('inverter.out','inverter.in');
  assert.equal(unstable.signal('inverter.out',0),unstable.SIGNAL_X);
  assert.equal(unstable.engine.diagnostics().status,'unstable');
  unstable.engine.resetRuntime();
  assert.equal(unstable.engine.diagnostics().status,'idle');
});

test('La cola de eventos respeta prioridad y orden de inserción',()=>{
  const model=createModel([]),queue=new model.EventQueue(),events=[];
  queue.schedule(1,10,()=>events.push('clock-1'));
  queue.schedule(1,0,()=>events.push('reset'));
  queue.schedule(1,10,()=>events.push('clock-2'));
  queue.drain(1);
  assert.deepEqual(events,['reset','clock-1','clock-2']);
});

test('La propagación ordena Clock → 4040 → 4017 dentro del mismo instante lógico',()=>{
  const divider={id:'divider',type:'4040',params:{}},counter={id:'counter',type:'4017',params:{}};
  const model=createModel([clock,divider,counter]);
  model.connect('clock.out','divider.clock');model.connect('divider.q1','counter.clock');
  assert.equal(model.signal('counter.q0',.01),1);
  assert.equal(model.signal('counter.q1',.051),1,'El flanco de Q1 debe llegar al 4017 después de actualizar el 4040');
});

test('El runtime stateful permanece fuera del patch serializable',()=>{
  const divider={id:'divider',type:'4040',params:{}},model=createModel([clock,divider]);
  const serializedBefore=JSON.stringify(model.modules);model.connect('clock.out','divider.clock');model.signal('divider.q1',.051);
  assert.equal(JSON.stringify(model.modules),serializedBefore);
  assert.ok(model.engine.runtimeSnapshot().counter4040>0);
  assert.ok(!('runtime' in model.modules[1]));
});

test('Reemplazar el patch actualiza referencias sin recompilar una topología idéntica',()=>{
  const model=createModel([{id:'buttons',type:'buttons',params:{pullUp:false}}]),version=model.engine.topologySnapshot().version;
  assert.equal(model.signal('buttons.out1',.04),0);
  const replacement=[{id:'buttons',type:'buttons',params:{pullUp:true}}];
  assert.equal(model.engine.setPatch(replacement,model.connections),false);
  assert.equal(model.engine.topologySnapshot().version,version);
  assert.equal(model.signal('buttons.out1',.04),1,'La cache debe invalidarse al reemplazar los objetos del patch');
  assert.equal(model.engine.portInfo('buttons.out1').module,replacement[0]);
});

test('El módulo de cuatro pulsadores invierte su estado entre pull-down y pull-up',()=>{
  const buttons={id:'buttons',type:'buttons',params:{pullUp:false}};
  const model=createModel([buttons]);

  for(let channel=1;channel<=4;channel++)assert.equal(model.signal(`buttons.out${channel}`,0),0,'Pull-down debe dejar las salidas libres en LOW');
  model.setMomentaryButton('buttons.out2',true);
  assert.equal(model.signal('buttons.out2',.01),1,'Al pulsar con pull-down la salida debe ser HIGH');
  assert.equal(model.signal('buttons.out1',.01),0,'Los cuatro pulsadores deben ser independientes');
  model.setMomentaryButton('buttons.out2',false);
  assert.equal(model.signal('buttons.out2',.02),0);

  model.modules.find(module=>module.id==='buttons').params.pullUp=true;
  for(let channel=1;channel<=4;channel++)assert.equal(model.signal(`buttons.out${channel}`,.03),1,'Pull-up debe dejar las salidas libres en HIGH');
  model.setMomentaryButton('buttons.out4',true);
  assert.equal(model.signal('buttons.out4',.04),0,'Al pulsar con pull-up la salida debe ser LOW');
  model.clearMomentaryButtonRuntime();
  assert.equal(model.signal('buttons.out4',.05),1);
  assert.equal(model.freqOfOutput('buttons.out1'),0,'Los pulsadores no deben incorporar osciladores');
});

test('El módulo de botones puede enclavar cada canal en modo toggle',()=>{
  const buttons={id:'buttons',type:'buttons',params:{pullUp:false,toggleMode:true,toggle1:false,toggle2:false,toggle3:false,toggle4:false}},model=createModel([buttons]);
  assert.equal(model.signal('buttons.out2',0),0);
  const runtimeButtons=model.modules[0];runtimeButtons.params.toggle2=true;model.engine.invalidateSamples();
  assert.equal(model.signal('buttons.out2',.01),1,'Toggle activo debe invertir el nivel de reposo');
  assert.equal(model.signal('buttons.out1',.01),0,'Los enclavamientos deben ser independientes');
  runtimeButtons.params.toggle2=false;runtimeButtons.params.pullUp=true;model.engine.invalidateSamples();
  assert.equal(model.signal('buttons.out2',.02),1,'Con pull-up, toggle libre debe quedar HIGH');
  runtimeButtons.params.toggle2=true;model.engine.invalidateSamples();
  assert.equal(model.signal('buttons.out2',.03),0,'Con pull-up, toggle activo debe llevar la salida a LOW');
  assert.ok(appSource.includes('data-toggle-button-behavior="${module.id}"'));
  assert.ok(appSource.includes("pushHistory(`alternar ${moduleId}.out${channel}`)"),'Cada toggle debe entrar al historial');
});

test('El módulo de botones puede conmutar cuatro señales externas sobre el nivel de pull',()=>{
  let buttons={id:'buttons',type:'buttons',params:{pullUp:false,toggleMode:false,signalMode:true}};const model=createModel([logic,clock,buttons]);
  for(let channel=1;channel<=4;channel++){
    assert.equal(model.engine.portInfo(`buttons.in${channel}`).direction,'input');
    assert.equal(model.signal(`buttons.out${channel}`,0),0,'Con pull-down cada canal libre debe quedar LOW');
  }

  model.connect('logic.high','buttons.in1');model.connect('logic.low','buttons.in2');model.connect('clock.out','buttons.in3');
  model.setMomentaryButton('buttons.out1',true);model.setMomentaryButton('buttons.out2',true);model.setMomentaryButton('buttons.out3',true);
  assert.equal(model.signal('buttons.out1',.01),1,'Activo debe copiar HIGH desde IN 1');
  assert.equal(model.signal('buttons.out2',.01),0,'Activo debe copiar LOW desde IN 2');
  assert.equal(model.signal('buttons.out3',.01),model.signal('clock.out',.01),'Activo debe copiar el clock instantáneo');
  assert.equal(model.signal('buttons.out3',.06),model.signal('clock.out',.06));
  assert.equal(model.freqOfOutput('buttons.out3'),10,'La salida activa debe conservar la frecuencia de la entrada');
  model.setMomentaryButton('buttons.out4',true);
  assert.equal(model.signal('buttons.out4',.07),0,'Una entrada desconectada debe caer al pull-down');

  buttons=model.modules.find(module=>module.id==='buttons');buttons.params.pullUp=true;model.engine.invalidateSamples();
  model.setMomentaryButton('buttons.out1',false);model.setMomentaryButton('buttons.out4',false);
  assert.equal(model.signal('buttons.out1',.08),1,'En reposo debe aplicarse pull-up aunque IN tenga otra señal');
  model.setMomentaryButton('buttons.out2',true);assert.equal(model.signal('buttons.out2',.09),0,'Con pull-up, activo todavía debe copiar un LOW externo');
  model.setMomentaryButton('buttons.out4',true);assert.equal(model.signal('buttons.out4',.09),1,'IN desconectado debe caer al pull-up');

  buttons.params.pullUp=false;buttons.params.signalMode=false;model.engine.invalidateSamples();
  model.setMomentaryButton('buttons.out2',true);
  assert.equal(model.signal('buttons.out2',.1),1,'En modo interno debe ignorar IN y usar el nivel opuesto al pull');
  assert.ok(appSource.includes('data-toggle-button-source="${module.id}"'));
  assert.ok(appSource.includes("builderJack(module,`in${channel}`,`IN ${channel}`"));
});

test('Gate to Trigger genera cuatro pulsos independientes de ancho ajustable por flanco ascendente',()=>{
  const trigger={id:'trigger',type:'gateTrigger',params:{pulse1:20,pulse2:50,pulse3:10,pulse4:250}},model=createModel([logic,clock,trigger]);
  for(let channel=1;channel<=4;channel++){
    assert.equal(model.engine.portInfo(`trigger.in${channel}`).direction,'input');
    assert.equal(model.engine.portInfo(`trigger.out${channel}`).direction,'output');
    assert.equal(model.signal(`trigger.out${channel}`,0),0,'Una entrada libre debe quedar en LOW');
  }

  model.connect('clock.out','trigger.in1');
  assert.equal(model.signal('trigger.out1',0),1,'El HIGH inicial debe producir un trigger');
  assert.equal(model.signal('trigger.out1',.019),1);
  assert.equal(model.signal('trigger.out1',.021),0,'El trigger debe terminar aunque el gate continúe HIGH');
  assert.equal(model.signal('clock.out',.021),1,'El gate de prueba todavía debe estar HIGH');
  assert.equal(model.signal('trigger.out1',.06),0,'El flanco descendente no debe disparar');
  assert.equal(model.signal('trigger.out1',.101),1,'Un nuevo flanco ascendente debe volver a disparar');
  assert.equal(model.signal('trigger.out1',.122),0);
  assert.equal(model.freqOfOutput('trigger.out1'),10,'La frecuencia estimada debe conservar la tasa de triggers de entrada');

  model.connect('logic.high','trigger.in2');
  assert.equal(model.signal('trigger.out2',0),1);
  assert.equal(model.signal('trigger.out2',.04),1,'El segundo canal debe respetar sus 50 ms');
  assert.equal(model.signal('trigger.out2',.051),0);
  assert.equal(model.signal('trigger.out3',.051),0,'Los canales no deben interferirse');
  assert.ok(model.engine.runtimeSnapshot().gateToTrigger>=2);
  assert.ok(appSource.includes('function builderGateTrigger(module)'));
  assert.ok(appSource.includes("builderKnob(module,`pulse${channel}`,'WIDTH',1,250,'ms')"));
  assert.match(stylesSource,/\.builder-gateTrigger\{width:430px\}/);
});

test('El monitor de ocho LEDs recibe ocho señales lógicas independientes',()=>{
  const model=createModel([logic,{id:'leds',type:'leds',params:{color:'green'}}]);
  for(let channel=1;channel<=8;channel++)assert.equal(model.signal(`leds.in${channel}`,0),0,'Cada entrada libre debe usar pull-down');
  model.connect('logic.high','leds.in3');
  assert.equal(model.signal('leds.in3',.01),1);
  assert.equal(model.signal('leds.in2',.01),0);
  assert.equal(model.engine.portInfo('leds.in3').direction,'input');
  assert.equal(model.engine.portInfo('leds.out'),null,'El monitor no debe introducir una salida eléctrica');
  assert.ok(appSource.includes('function builderLedMonitor(module)'));
  assert.ok(appSource.includes('data-led-color-module="${module.id}"'));
  assert.ok(appSource.includes("$$('[data-led-port]').forEach"),'Los LEDs deben actualizarse desde el frame visual');
  assert.match(stylesSource,/\.monitor-led\{[^}]*width:28px;height:28px/,'Los LEDs visuales deben superar el tamaño de los jacks');
});

test('El combinador por diodos implementa OR lógico de ocho entradas sin mezclar amplitudes',()=>{
  const diode={id:'diode',type:'diodeOr',params:{}},model=createModel([logic,clock,diode]);
  assert.equal(model.signal('diode.out',0),0,'Ocho entradas libres con pull-down deben producir LOW');
  model.connect('logic.high','diode.in6');
  assert.equal(model.signal('diode.out',.01),1,'Un solo HIGH debe dominar la salida');
  assert.equal(model.engine.portInfo('diode.out').direction,'output');

  const clocked=createModel([clock,{id:'diode',type:'diodeOr',params:{}}]);clocked.connect('clock.out','diode.in2');
  assert.equal(clocked.freqOfOutput('diode.out'),10);
  assert.equal(clocked.signal('diode.out',.01),1);assert.equal(clocked.signal('diode.out',.06),0);

  const unknown=createModel([logic,{id:'logic2',type:'logic',params:{}},{id:'diode',type:'diodeOr',params:{}}]);unknown.connectNet('logic.high','diode.in1');unknown.connectNet('logic.low','diode.in1');
  assert.equal(unknown.signal('diode.out',.02),unknown.SIGNAL_X,'Una entrada en contención debe propagarse como X si ninguna otra está HIGH');
  unknown.connect('logic2.high','diode.in8');
  assert.equal(unknown.signal('diode.out',.03),1,'Un HIGH conocido debe dominar a entradas desconocidas, como en OR');
  assert.ok(appSource.includes('function builderDiodeOr(module)'));
  assert.ok(appSource.includes("diodeOr:{label:'8× DIODE OR'"));
});

test('DAC R-2R convierte exhaustivamente ocho bits a CV normalizado y propaga X',()=>{
  const buttonParams=()=>({pullUp:false,toggleMode:true,signalMode:false,toggle1:false,toggle2:false,toggle3:false,toggle4:false});
  const model=createModel([{id:'bitsLow',type:'buttons',params:buttonParams()},{id:'bitsHigh',type:'buttons',params:buttonParams()},{id:'dac',type:'r2rDac',params:{}}]);
  for(let bit=0;bit<8;bit++){const source=bit<4?'bitsLow':'bitsHigh',channel=bit%4+1;model.connect(`${source}.out${channel}`,`dac.b${bit}`);}
  for(let code=0;code<256;code++){
    for(let bit=0;bit<8;bit++){const source=bit<4?model.modules[0]:model.modules[1];source.params[`toggle${bit%4+1}`]=Boolean(code&1<<bit);}
    model.engine.invalidateSamples();assert.ok(Math.abs(model.signal('dac.out',code/1000)-code/255)<1e-12,`Código ${code}`);
  }
  assert.equal(model.engine.portInfo('dac.out').domain,'continuous');

  const unknown=createModel([logic,{id:'dac',type:'r2rDac',params:{}}]);unknown.connectNet('logic.high','dac.b7');unknown.connectNet('logic.low','dac.b7');
  assert.equal(unknown.signal('dac.out',0),unknown.SIGNAL_X,'Una entrada en contención debe volver desconocido el código');
  assert.equal(createModel([{id:'dac',type:'r2rDac',params:{}}]).signal('dac.out',0),0,'Bits libres deben caer a LOW por pull-down');
});

test('DAC R-2R conserva eventos de sus ocho entradas y coincide con evaluación fresca',()=>{
  const modules=[...Array.from({length:8},(_,bit)=>({id:`clock${bit}`,type:'clock',params:{freq:17+bit*13,shape:.5}})),{id:'dac',type:'r2rDac',params:{}}],cables=Array.from({length:8},(_,bit)=>[`clock${bit}.out`,`dac.b${bit}`]),cached=createModel(modules,{eventCaching:true}),fresh=createModel(modules,{eventCaching:false});
  connectAll(cached,cables);connectAll(fresh,cables);
  for(let sample=0;sample<=2400;sample++){const time=sample/48000;assertEquivalentSignal(cached.signal('dac.out',time),fresh.signal('dac.out',time),`R-2R @ ${sample}`);}
  assert.equal(cached.freqOfOutput('dac.out'),Array.from({length:8},(_,bit)=>17+bit*13).reduce((sum,value)=>sum+value,0));
  assert.ok(cached.engine.performanceSnapshot().eventCacheHits>0);
});

test('El atenuador cuádruple regula cuatro señales sin mezclarlas',()=>{
  const attenuator={id:'attenuator',type:'attenuator',params:{gain1:.25,gain2:.5,gain3:0,gain4:1}};
  const audio={id:'audio',type:'audioMixer',params:{gain1:1,gain2:0,gain3:0,gain4:0,gain5:0,gain6:0}};
  const model=createModel([logic,clock,attenuator,audio]);
  for(let channel=1;channel<=4;channel++)model.connect('logic.high',`attenuator.in${channel}`);

  assert.equal(model.signal('attenuator.out1',0),.25);
  assert.equal(model.signal('attenuator.out2',0),.5);
  assert.equal(model.signal('attenuator.out3',0),0);
  assert.equal(model.signal('attenuator.out4',0),1);

  model.connect('clock.out','attenuator.in1');
  assert.equal(model.signal('attenuator.out1',.01),.25);
  assert.equal(model.signal('attenuator.out1',.06),0);
  assert.equal(model.signal('attenuator.out2',.06),.5,'Cada canal debe conservar su propia entrada y nivel');
  assert.equal(model.freqOfOutput('attenuator.out1'),10,'El atenuador debe conservar la frecuencia de la entrada');
  assert.equal(model.freqOfOutput('attenuator.out3'),0,'Un canal cerrado al 0 % debe quedar sin señal');

  model.connect('attenuator.out1','audio.in1');
  const audioHigh=model.signal('audio.out',.01),audioLow=model.signal('audio.out',.06);
  assert.ok(audioHigh>0&&audioLow<0,'También debe atenuar una señal bipolar sin introducir offset');
  assert.ok(Math.abs(Math.abs(audioHigh)-Math.abs(audioLow))<1e-12);
});

test('Buffer 4×4 replica cada entrada sin mezclar canales ni realimentar sus salidas',()=>{
  const buffer={id:'buffer',type:'buffer',params:{}};
  const attenuator={id:'attenuator',type:'attenuator',params:{gain1:.25,gain2:0,gain3:0,gain4:0}};
  const model=createModel([logic,attenuator,buffer]);

  assert.equal(model.signal('buffer.out1a',0),model.SIGNAL_Z,'Una entrada libre debe conservar alta impedancia');
  model.connect('logic.high','buffer.in1');
  for(const branch of ['a','b','c','d'])assert.equal(model.signal(`buffer.out1${branch}`,.01),1);
  assert.equal(model.signal('buffer.out2a',.01),model.SIGNAL_Z,'Los otros canales deben permanecer independientes');

  model.connect('logic.high','attenuator.in1');model.connect('attenuator.out1','buffer.in3');
  for(const branch of ['a','b','c','d'])assert.equal(model.signal(`buffer.out3${branch}`,.02),.25,'Debe copiar valores continuos sin cuantizarlos');

  model.connectNet('logic.low','buffer.out1a');
  assert.equal(model.signal('buffer.out1a',.03),model.SIGNAL_X,'Una salida enfrentada a otro driver debe mostrar contención');
  assert.equal(model.signal('buffer.out1b',.03),1,'La contención de una copia no debe afectar a sus hermanas');
  assert.equal(model.signal('buffer.in1',.03),1,'La salida no debe conducir hacia atrás hasta la entrada');
});

test('Buffer 4×4 conserva clocks en sus cuatro copias',()=>{
  const model=createModel([clock,{id:'buffer',type:'buffer',params:{}}]);
  model.connect('clock.out','buffer.in2');
  for(const branch of ['a','b','c','d']){
    assert.equal(model.freqOfOutput(`buffer.out2${branch}`),10);
    assert.equal(model.signal(`buffer.out2${branch}`,.01),1);
    assert.equal(model.signal(`buffer.out2${branch}`,.06),0);
  }
});

test('CD4040 divide en flancos descendentes, como el chip CMOS',()=>{
  const divider={id:'divider',type:'4040',params:{}};
  const model=createModel([clock,divider]);
  model.connect('clock.out','divider.clock');
  assert.equal(model.freqOfOutput('divider.q1'),5);
  assert.equal(model.freqOfOutput('divider.q6'),10/64);
  assert.equal(model.freqOfOutput('divider.q10'),10/1024);
  assert.equal(model.signal('divider.q1',.01),0,'Comienza en cero antes del primer flanco completo');
  assert.equal(model.signal('divider.q1',.051),1,'Q1 cambia con el primer flanco descendente posterior al inicio');
  assert.equal(model.signal('divider.q1',.151),0,'Q1 conserva fase y vuelve a LOW en el siguiente flanco descendente');
});

test('CD4040 aplica Reset asíncrono activo en HIGH y pull-down virtual',()=>{
  const divider={id:'divider',type:'4040',params:{}};
  const model=createModel([logic,clock,divider]);
  model.connect('clock.out','divider.clock');

  model.signal('divider.q1',.01);
  assert.equal(model.signal('divider.q1',.051),1,'RESET sin cable debe comportarse como LOW');
  model.connect('logic.high','divider.reset');
  assert.equal(model.signal('divider.q1',.06),0,'RESET HIGH debe borrar el contador inmediatamente');
  assert.equal(model.signal('divider.q10',.151),0,'Mientras RESET siga HIGH todos los taps deben quedar en LOW');

  model.disconnect('divider.reset');
  model.signal('divider.q1',.16);
  assert.equal(model.signal('divider.q1',.251),1,'Al liberar RESET el siguiente flanco descendente debe volver a contar');
});

test('CD4015 desplaza en flancos ascendentes, separa ambos registros y resetea en HIGH',()=>{
  const register={id:'register',type:'4015',params:{}},model=createModel([logic,clock,register]);
  model.connect('logic.high','register.dataA');model.connect('logic.high','register.dataB');model.connect('clock.out','register.clockA');

  assert.equal(model.signal('register.qA1',.001),0,'El nivel inicial del clock no debe contarse como flanco');
  assert.equal(model.signal('register.qA1',.101),1,'DATA A debe entrar en Q1 con el primer flanco ascendente');
  assert.equal(model.signal('register.qA2',.101),0);
  assert.equal(model.signal('register.qA2',.201),1,'El dato anterior debe avanzar una etapa por flanco');
  assert.equal(model.signal('register.qB1',.201),0,'El registro B no debe avanzar sin su propio clock');
  assert.equal(model.freqOfOutput('register.qA4'),10,'Cada salida conserva como cota la frecuencia de su clock');
  assert.equal(model.freqOfOutput('register.qB4'),0);

  model.connect('logic.high','register.resetA');
  assert.equal(model.signal('register.qA1',.22),0,'RESET A HIGH debe borrar inmediatamente su mitad');
  assert.equal(model.signal('register.qA2',.22),0);
  assert.equal(model.signal('register.qB1',.22),0,'RESET A no debe afectar al registro B');
});

test('CD4015 permite encadenar sus dos mitades como un registro de ocho etapas',()=>{
  const register={id:'register',type:'4015',params:{}},model=createModel([logic,clock,register]);
  model.connect('logic.high','register.dataA');model.connect('clock.out','register.clockA');model.connect('clock.out','register.clockB');model.connect('register.qA4','register.dataB');

  model.signal('register.qB4',.001);
  for(let edge=1;edge<=4;edge++)model.signal('register.qB4',edge/10+.001);
  assert.equal(model.signal('register.qA4',.401),1,'El cuarto flanco debe alcanzar Q4 A');
  assert.equal(model.signal('register.qB1',.401),0,'B debe capturar el Q4 A previo al mismo flanco');
  assert.equal(model.signal('register.qB1',.501),1,'El quinto flanco debe ingresar el primer bit en B');
  model.signal('register.qB4',.601);model.signal('register.qB4',.701);
  assert.equal(model.signal('register.qB4',.801),1,'Ocho flancos deben llevar el primer bit hasta Q4 B');

  model.connect('logic.high','register.resetA');model.connect('logic.high','register.resetB');
  for(const half of ['A','B'])for(let stage=1;stage<=4;stage++)assert.equal(model.signal(`register.q${half}${stage}`,.82),0);
});

test('CD4015 propaga DATA desconocido por etapas y serializa su runtime',()=>{
  const register={id:'register',type:'4015',params:{}},source=createModel([logic,clock,register]);
  source.connectNet('logic.high','register.dataA');source.connectNet('logic.low','register.dataA');source.connect('clock.out','register.clockA');
  source.signal('register.qA1',.001);
  assert.equal(source.signal('register.qA1',.101),source.SIGNAL_X,'Sólo Q1 debe capturar DATA X en el primer flanco');
  assert.equal(source.signal('register.qA2',.101),0);
  assert.equal(source.signal('register.qA2',.201),source.SIGNAL_X,'El estado desconocido debe desplazarse como cualquier bit');

  const snapshot=source.engine.exportRuntime('visual');assert.equal(snapshot.shift4015.length,1);assert.doesNotThrow(()=>JSON.stringify(snapshot));
  const target=createModel([logic,clock,register]);target.connectNet('logic.high','register.dataA');target.connectNet('logic.low','register.dataA');target.connect('clock.out','register.clockA');target.engine.importRuntime(snapshot,'visual');
  assert.equal(target.signal('register.qA1',.201),source.signal('register.qA1',.201));
  assert.equal(target.signal('register.qA2',.201),source.signal('register.qA2',.201));
});

test('El cache por eventos del CD4015 coincide muestra a muestra con evaluación fresca',()=>{
  const modules=[
    {id:'data',type:'clock',params:{freq:113,shape:.37}},
    {id:'clock',type:'clock',params:{freq:317,shape:.5}},
    {id:'register',type:'4015',params:{}}
  ],cables=[['data.out','register.dataA'],['clock.out','register.clockA']],cached=createModel(modules,{eventCaching:true}),fresh=createModel(modules,{eventCaching:false});
  connectAll(cached,cables);connectAll(fresh,cables);
  for(let sample=0;sample<=4800;sample++){
    const time=sample/48000;
    for(let stage=1;stage<=4;stage++)assertEquivalentSignal(cached.signal(`register.qA${stage}`,time),fresh.signal(`register.qA${stage}`,time),`CD4015 Q${stage} @ ${sample}`);
  }
  assert.ok(cached.engine.performanceSnapshot().eventCacheHits>0,'El registro debe reutilizar intervalos sin eventos');
});

test('El patch Rungler realimenta dos osciladores y produce un CV escalonado reproducible',()=>{
  const template=createRunglerTemplate(),cached=createModel(template.builder.modules,{eventCaching:true}),fresh=createModel(template.builder.modules,{eventCaching:false});connectAll(cached,template.userCables);connectAll(fresh,template.userCables);
  const levels=new Set();
  for(let sample=0;sample<=1000;sample++){
    const time=sample/200,cachedValue=cached.signal('u4.out',time),freshValue=fresh.signal('u4.out',time);assertEquivalentSignal(cachedValue,freshValue,`Rungler DAC @ ${sample}`);
    levels.add(Number(cachedValue.toFixed(6)));
  }
  assert.ok(levels.size>=4,`El Rungler debe recorrer varios escalones de CV, recibió ${[...levels]}`);
  assert.ok(cached.engine.runtimeSnapshot().shift4015>0,'El template debe activar el runtime del CD4015');
  assert.ok(cached.engine.performanceSnapshot().eventCacheHits>0,'La realimentación stateful debe conservar intervalos reutilizables');
});

test('La resolución conjunta memoriza predicciones sin alterar las seis señales del Rungler',()=>{
  const template=createRunglerTemplate(),targets=template.scopeTargets,memoized=createModel(template.builder.modules,{eventCaching:true,predictionMemoization:true}),reference=createModel(template.builder.modules,{eventCaching:true,predictionMemoization:false});
  connectAll(memoized,template.userCables);connectAll(reference,template.userCables);
  let memoizedNetworkWalks=0,referenceNetworkWalks=0;
  const memoizedNextNetworkChange=memoized.engine._nextNetworkChange,referenceNextNetworkChange=reference.engine._nextNetworkChange;
  memoized.engine._nextNetworkChange=function(...args){memoizedNetworkWalks++;return memoizedNextNetworkChange.apply(this,args);};
  reference.engine._nextNetworkChange=function(...args){referenceNetworkWalks++;return referenceNextNetworkChange.apply(this,args);};
  const memoizedResults=targets.map(()=>({})),referenceResults=targets.map(()=>({})),identities=[...memoizedResults];
  for(let sample=0;sample<=400;sample++){
    const time=sample/2000;
    memoized.engine.withContext('analyzer',()=>memoized.engine.signalIntervals(targets,time,memoizedResults));
    reference.engine.withContext('analyzer',()=>reference.engine.signalIntervals(targets,time,referenceResults));
    for(let index=0;index<targets.length;index++){
      assert.equal(memoizedResults[index],identities[index],'El batch debe reutilizar sus objetos resultado');
      assertEquivalentSignal(memoizedResults[index].value,referenceResults[index].value,`${targets[index]} @ ${sample}`);
      assert.equal(Number.isFinite(memoizedResults[index].until),Number.isFinite(referenceResults[index].until),`Intervalo finito de ${targets[index]} @ ${sample}`);
      if(Number.isFinite(memoizedResults[index].until))assert.ok(Math.abs(memoizedResults[index].until-referenceResults[index].until)<1e-9,`Próximo evento de ${targets[index]} @ ${sample}`);
    }
  }
  assert.ok(memoized.engine.performanceSnapshot().predictionCacheHits>0,'Las dependencias compartidas deben reutilizar predicciones dentro del batch');
  assert.ok(memoizedNetworkWalks<referenceNetworkWalks,`La memoización debe reducir recorridos de red (${memoizedNetworkWalks} vs ${referenceNetworkWalks})`);
});

test('El audio del Rungler conserva exactamente sus muestras al acelerar OSC1',()=>{
  const template=createRunglerTemplate(),sampleRate=44100,frames=8192,quantum=128;
  for(const clockFrequency of [10,40,127,334]){
    const modules=structuredClone(template.builder.modules),oscillator=modules.find(module=>module.id==='u1');oscillator.params.osc1=clockFrequency;oscillator.params.osc2=334;
    const optimized=createAudioRenderer(modules,template.userCables),reference=createAudioRenderer(modules,template.userCables),actual=new Float32Array(frames),expected=new Float32Array(frames);
    for(let offset=0;offset<frames;offset+=quantum){
      optimized.renderBlock(actual.subarray(offset,offset+quantum),offset/sampleRate,sampleRate);
      reference.engine.withContext('audio',()=>{for(let index=offset;index<offset+quantum;index++)expected[index]=reference.engine.signal('u8.out',index/sampleRate);});
    }
    const mismatch=actual.findIndex((value,index)=>value!==expected[index]);assert.equal(mismatch,-1,`OSC1 ${clockFrequency} Hz difiere en la muestra ${mismatch}`);
    const performance=optimized.performanceSnapshot();assert.equal(performance.unstableSolves,0,`OSC1 ${clockFrequency} Hz no debe volver inestable el feedback`);
  }
});

test('CD4017 cuenta flancos, inhibe en HIGH, resetea en HIGH y genera Carry Out',()=>{
  const counter={id:'counter',type:'4017',params:{}};
  const model=createModel([logic,clock,counter]);
  model.connect('clock.out','counter.clock');

  model.reset4017Runtime();
  assert.equal(model.signal('counter.q0',.001),1);
  model.signal('counter.q0',.06);
  assert.equal(model.signal('counter.q1',.101),1);
  model.signal('counter.q1',.16);
  assert.equal(model.signal('counter.q2',.201),1);

  model.connect('logic.high','counter.clockEnable');
  model.signal('counter.q2',.26);
  assert.equal(model.signal('counter.q2',.301),1,'Clock Enable HIGH debe conservar el paso');

  model.connect('logic.high','counter.reset');
  assert.equal(model.signal('counter.q0',.35),1,'Reset HIGH debe forzar Q0');
  assert.equal(model.signal('counter.carryOut',.35),1);

  model.disconnect('counter.reset');
  model.connect('logic.low','counter.clockEnable');
  model.signal('counter.q0',.36);
  for(let edge=4;edge<=8;edge++){
    model.signal('counter.q0',edge/10-.04);
    model.signal('counter.q0',edge/10+.001);
  }
  assert.equal(model.signal('counter.q5',.801),1);
  assert.equal(model.signal('counter.carryOut',.801),0,'Carry Out debe estar LOW en Q5–Q9');
  assert.equal(model.freqOfOutput('counter.carryOut'),1);
});

test('CD4017 conserva el mismo paso en los contextos visual y de audio',()=>{
  const fastClock={...clock,params:{freq:120,shape:.5}};
  const counter={id:'counter',type:'4017',params:{}};
  const model=createModel([fastClock,counter]);
  model.connect('clock.out','counter.clock');
  const activeStep=(context,time)=>model.withSignalContext(context,()=>{
    for(let step=0;step<10;step++)if(model.signal(`counter.q${step}`,time))return step;
    return -1;
  });

  activeStep('visual',0);
  activeStep('audio',0);
  let previousSample=0;
  for(let frame=1;frame<=12;frame++){
    const frameTime=frame/60,lastSample=Math.round(frameTime*48000);
    for(let sample=previousSample+1;sample<=lastSample;sample++)activeStep('audio',sample/48000);
    assert.equal(activeStep('visual',frameTime),activeStep('audio',frameTime),`frame ${frame}`);
    previousSample=lastSample;
  }
});

test('CD4040 en Clock Enable congela el CD4017 durante HIGH sin depender del orden visual',()=>{
  const frequency=2.585567120622569,modules=[
    {id:'clock',type:'clock',params:{freq:frequency,shape:.5,lfoMode:true}},
    {id:'divider',type:'4040',params:{}},{id:'counter',type:'4017',params:{}}
  ],model=createModel(modules);model.connect('clock.out','divider.clock');model.connect('clock.out','counter.clock');model.connect('divider.q2','counter.clockEnable');
  const activeStep=time=>{for(let step=0;step<10;step++)if(model.signal(`counter.q${step}`,time)===1)return step;return -1;};
  const frames=[];for(let frame=0;frame<=96;frame++){const time=frame/60,enable=model.signal('divider.q2',time),step=activeStep(time);frames.push({time,enable,step});}
  const inhibited=frames.filter(frame=>frame.time>=.6&&frame.time<=1.3);assert.ok(inhibited.every(frame=>frame.enable===1),'Q2 debe permanecer HIGH durante toda la ventana de inhibit');assert.ok(inhibited.every(frame=>frame.step===1),'El 4017 debe conservar Q1 mientras Clock Enable esté HIGH');
  const resumed=frames.find(frame=>frame.time>=1.55);assert.equal(resumed.enable,0);assert.equal(resumed.step,2,'Al volver Clock Enable a LOW debe contar el siguiente flanco ascendente');
  const exported=model.engine.exportRuntime('visual'),dividerRuntime=exported.counter4040.find(([id])=>id==='divider')?.[1];assert.ok(dividerRuntime);assert.ok(!('history' in dividerRuntime),'El historial auxiliar no debe salir del motor');
});

test('El runtime lógico puede serializarse y restaurarse en el contexto de audio',()=>{
  const modules=[{id:'clock',type:'clock',params:{freq:10,shape:.5}},{id:'counter',type:'4017',params:{}}],connections=[['clock.out','counter.clock']],source=createModel(modules);
  source.connect(...connections[0]);
  source.withSignalContext('visual',()=>{for(const time of [0,.05,.1,.2,.35,.55])source.signal('counter.q4',time);});
  const snapshot=source.engine.exportRuntime('visual');assert.doesNotThrow(()=>JSON.stringify(snapshot));

  const restored=createModel(modules);restored.connect(...connections[0]);restored.engine.importRuntime(snapshot,'audio');
  for(const time of [.55,.6,.7]){
    const expected=source.withSignalContext('visual',()=>Array.from({length:10},(_,step)=>source.signal(`counter.q${step}`,time)));
    const actual=restored.withSignalContext('audio',()=>Array.from({length:10},(_,step)=>restored.signal(`counter.q${step}`,time)));
    assert.deepEqual(actual,expected,`El paso restaurado debe coincidir en t=${time}`);
  }
});

test('El audio conserva señales lógicas lentas hasta su próximo evento',()=>{
  const modules=[
    {id:'clock',type:'clock',params:{freq:2.660684127807618,shape:.5}},
    {id:'counter',type:'4017',params:{}},
    {id:'buttonsA',type:'buttons',params:{pullUp:false,toggleMode:true,signalMode:true,toggle1:true,toggle2:false,toggle3:true,toggle4:false}},
    {id:'buttonsB',type:'buttons',params:{pullUp:false,toggleMode:true,signalMode:true,toggle1:false,toggle2:true,toggle3:true,toggle4:false}},
    {id:'diode',type:'diodeOr',params:{}},{id:'gate',type:'and',params:{}},
    {id:'osc',type:'4093',params:{oscA:600.666666666667,oscB:47,oscC:173,oscD:61}},
    {id:'audio',type:'audioMixer',params:{gain1:.8,gain2:0,gain3:0,gain4:0,gain5:0,gain6:0}}
  ];
  const model=createModel(modules),cables=[
    ['clock.out','counter.clock'],['clock.out','gate.a'],['counter.q8','counter.reset'],
    ...Array.from({length:4},(_,index)=>[`counter.q${index}`,`buttonsA.in${index+1}`]),
    ...Array.from({length:4},(_,index)=>[`counter.q${index+4}`,`buttonsB.in${index+1}`]),
    ...Array.from({length:4},(_,index)=>[`buttonsA.out${index+1}`,`diode.in${index+1}`]),
    ...Array.from({length:4},(_,index)=>[`buttonsB.out${index+1}`,`diode.in${index+5}`]),
    ['diode.out','gate.b'],['gate.out','osc.gateA'],['osc.oscA','audio.in1']
  ];
  for(const cable of cables)model.connect(...cable);

  const gateTransitions=[];let previous=null;
  model.withSignalContext('audio',()=>{
    for(let index=0;index<48000;index++){
      const time=index/48000;model.signal('audio.out',time);const gate=model.signal('gate.out',time);
      if(gate!==previous){gateTransitions.push([time,gate]);previous=gate;}
    }
  });
  const counters=model.engine.performanceSnapshot();
  const expectedTransitions=[[0,1],[.187921593,0],[.751686372,1],[.939607965,0]];assert.equal(gateTransitions.length,expectedTransitions.length);
  gateTransitions.forEach(([time,value],index)=>{assert.equal(value,expectedTransitions[index][1]);assert.ok(Math.abs(time-expectedTransitions[index][0])<=1/48000,`El flanco ${index} debe conservar precisión de una muestra`);});
  assert.ok(counters.signalSolves<2000,`La red lenta no debe resolverse por muestra: ${counters.signalSolves} solves`);
  assert.ok(counters.eventCacheHits>90000,'La mayor parte de las muestras debe reutilizar valores válidos hasta el siguiente evento');
});

test('El cache por eventos coincide muestra a muestra con evaluación fresca bajo gate, trigger y CV rápido',()=>{
  const modules=[
    {id:'gateClock',type:'clock',params:{freq:37,shape:.5}},
    {id:'modulator',type:'40106',params:{osc1:113,osc2:53,osc3:89,osc4:137,osc5:211,osc6:347}},
    {id:'attenuator',type:'attenuator',params:{gain1:.5,gain2:1,gain3:1,gain4:1}},
    {id:'trigger',type:'gateTrigger',params:{pulse1:7,pulse2:20,pulse3:20,pulse4:20}},
    {id:'voice',type:'4093',params:{oscA:701,oscB:47,oscC:173,oscD:61}},
    {id:'audio',type:'audioMixer',params:{gain1:.8,gain2:0,gain3:0,gain4:0,gain5:0,gain6:0}}
  ],cables=[
    ['gateClock.out','trigger.in1'],['trigger.out1','voice.gateA'],['modulator.osc1','attenuator.in1'],['attenuator.out1','voice.cvA'],['voice.oscA','audio.in1']
  ];
  const cached=connectAll(createModel(modules,{eventCaching:true}),cables),fresh=connectAll(createModel(modules,{eventCaching:false}),cables),ports=['audio.out','trigger.out1','voice.oscA'];
  cached.withSignalContext('audio',()=>fresh.withSignalContext('audio',()=>{
    for(let index=0;index<3840;index++){
      const time=index/48000;for(const port of ports)assertEquivalentSignal(cached.signal(port,time),fresh.signal(port,time),`${port} en muestra ${index}`);
    }
  }));
  const cachedStats=cached.engine.performanceSnapshot(),freshStats=fresh.engine.performanceSnapshot();
  assert.ok(cachedStats.signalSolves<freshStats.signalSolves/5,`El cache debe reducir solves: ${cachedStats.signalSolves} vs ${freshStats.signalSolves}`);
});

test('El cache conserva la semántica de redes bidireccionales con selectores y enables variables',()=>{
  const modules=[
    {id:'data',type:'clock',params:{freq:91,shape:.4}},{id:'select',type:'clock',params:{freq:13,shape:.5}},{id:'enable',type:'clock',params:{freq:7,shape:.5}},
    {id:'logic',type:'logic',params:{}},{id:'mux',type:'4051',params:{}},{id:'switches',type:'4066',params:{}}
  ],cables=[
    ['data.out','mux.ch0'],['logic.high','mux.ch1'],['select.out','mux.selectA'],['mux.common','switches.a1'],['enable.out','switches.enable1']
  ];
  const cached=connectAll(createModel(modules,{eventCaching:true}),cables),fresh=connectAll(createModel(modules,{eventCaching:false}),cables),ports=['mux.common','switches.a1','switches.b1'];
  cached.withSignalContext('audio',()=>fresh.withSignalContext('audio',()=>{
    for(let index=0;index<1200;index++){
      const time=index/6000;for(const port of ports)assertEquivalentSignal(cached.signal(port,time),fresh.signal(port,time),`${port} bidireccional en muestra ${index}`);
    }
  }));
});

test('Un paso del CD4017 puede gatear un 4093 sin congelar un clock encadenado',()=>{
  const fastClock={...clock,params:{freq:120,shape:.5}};
  const divider={id:'divider',type:'4040',params:{}};
  const counter={id:'counter',type:'4017',params:{}};
  const nand={id:'nand',type:'4093',params:{oscA:83,oscB:47,oscC:173,oscD:61}};
  const model=createModel([fastClock,divider,nand,counter]);
  model.connect('clock.out','divider.clock');
  model.connect('divider.q1','counter.clock');
  model.connect('counter.q0','nand.gateA');

  const steps=[];
  for(let frame=0;frame<=12;frame++){
    const time=frame/60;
    model.signal('nand.oscA',time);
    for(let step=0;step<10;step++)if(model.signal(`counter.q${step}`,time)){steps.push(step);break;}
  }
  assert.ok(new Set(steps).size>1,`El contador quedó congelado en ${steps.join(', ')}`);
});

test('CD4093 aplica gate activo en HIGH y CV digital de 0,25× a 2×',()=>{
  const nand={id:'nand',type:'4093',params:{oscA:10,oscB:20,oscC:30,oscD:40}};
  const model=createModel([logic,nand]);
  assert.equal(model.signal('nand.oscA',.06),0,'Gate sin cable usa pull-up virtual');
  model.connect('logic.low','nand.gateA');
  assert.equal(model.signal('nand.oscA',.01),1,'Una NAND Schmitt detenida por gate LOW reposa en HIGH');
  model.connect('logic.high','nand.gateA');
  assert.equal(model.signal('nand.oscA',.01),1);
  model.connect('logic.low','nand.cvA');
  model.resetSignalRuntime();
  assert.equal(model.signal('nand.oscA',.06),1,'CV LOW reduce la frecuencia a 0,25×');
  model.connect('logic.high','nand.cvA');
  model.resetSignalRuntime();
  assert.equal(model.signal('nand.oscA',.03),0,'CV HIGH eleva la frecuencia a 2×');
});

test('CD40106 expone seis osciladores y aplica la misma modulación CV',()=>{
  const inverter={id:'inverter',type:'40106',params:{osc1:10,osc2:20,osc3:30,osc4:40,osc5:50,osc6:60}};
  const model=createModel([logic,inverter]);
  assert.equal(model.freqOfOutput('inverter.osc6'),60);
  model.connect('logic.low','inverter.cv1');
  assert.equal(model.signal('inverter.osc1',.06),1);
  model.connect('logic.high','inverter.cv1');
  assert.equal(model.signal('inverter.osc1',.03),0);
});

test('CD4051 conecta nueve jacks I/O en ambos sentidos y aísla con INHIBIT',()=>{
  const mux={id:'mux',type:'4051',params:{}};
  const forward=createModel([logic,mux]);
  for(const port of [...Array.from({length:8},(_,index)=>`mux.ch${index}`),'mux.common'])assert.equal(forward.engine.portInfo(port).direction,'io');
  assert.equal(forward.engine.topologySnapshot().bridges.length,8,'Cada canal debe tener su propio puente potencial hacia COMMON');
  forward.connect('logic.high','mux.selectA');forward.connect('logic.high','mux.selectB');
  forward.connectNet('logic.high','mux.ch3');
  assert.equal(forward.signal('mux.common',0),1,'El canal seleccionado debe conducir hacia COMMON');
  assert.equal(forward.engine.diagnostics().status,'acyclic','Compartir un driver fijo entre selector y canal no debe informar feedback');
  assert.equal(forward.signal('mux.ch2',0),forward.SIGNAL_Z,'Los canales no seleccionados quedan aislados');
  forward.connect('logic.high','mux.inhibit');
  assert.equal(forward.signal('mux.common',.01),forward.SIGNAL_Z,'INHIBIT HIGH abre la ruta seleccionada');
  assert.equal(forward.signal('mux.ch3',.01),1,'El driver del canal conserva su propia red al inhibir');

  const reverse=createModel([logic,{id:'mux',type:'4051',params:{}}]);
  reverse.connect('logic.high','mux.selectA');reverse.connect('logic.high','mux.selectB');
  reverse.connectNet('logic.high','mux.common');
  assert.equal(reverse.signal('mux.ch3',0),1,'COMMON también debe conducir hacia el canal seleccionado');
  assert.equal(reverse.signal('mux.ch2',0),reverse.SIGNAL_Z);
});

test('Los selectores del CD4051 usan umbral lógico y una red Z cae al pull-down virtual',()=>{
  const mux={id:'mux',type:'4051',params:{}};
  const zSource={id:'z',type:'4051',params:{}};
  const attenuator={id:'attenuator',type:'attenuator',params:{gain1:.25,gain2:.75,gain3:0,gain4:0}};
  const model=createModel([logic,attenuator,mux,zSource]);
  model.connect('logic.high','attenuator.in1');model.connect('logic.high','attenuator.in2');
  model.connect('attenuator.out1','mux.selectA');model.connectNet('logic.high','mux.ch0');model.connectNet('logic.low','mux.ch1');
  assert.equal(model.signal('mux.common',0),1,'0,25 debe interpretarse como LOW y seleccionar I/O 0');
  model.connect('attenuator.out2','mux.selectA');
  assert.equal(model.signal('mux.common',.01),0,'0,75 debe interpretarse como HIGH y seleccionar I/O 1');
  model.connect('logic.high','z.inhibit');model.connect('z.common','mux.selectA');
  assert.equal(model.signal('mux.common',.02),1,'Una red Z conectada a SELECT usa el estado LOW por defecto');
});

test('CD4051 conmuta el Reset realimentado de un CD4017 a frecuencia de audio sin recalcular canales aislados',()=>{
  const modules=[
    {id:'slowClock',type:'clock',params:{freq:1.8415000000000004,shape:.5,lfoMode:true}},
    {id:'divider',type:'4040',params:{}},
    {id:'mixer',type:'audioMixer',params:{gain1:.8,gain2:.68,gain3:.56,gain4:.44,gain5:.34,gain6:.26}},
    {id:'counter',type:'4017',params:{}},{id:'mux',type:'4051',params:{}},
    {id:'audioClock',type:'clock',params:{freq:1725.0416666666672,shape:.5,lfoMode:false}}
  ],cables=[
    ['slowClock.out','divider.clock'],['audioClock.out','counter.clock'],
    ...Array.from({length:8},(_,channel)=>[`counter.q${channel+1}`,`mux.ch${channel}`]),
    ['mux.common','counter.reset'],['divider.q2','mux.selectA'],['divider.q3','mux.selectB'],['divider.q4','mux.selectC'],['counter.q0','mixer.in1']
  ],renderer=createAudioRenderer(modules,cables),output=new Float32Array(48000);
  renderer.renderBlock(output,0,48000);
  const earlyChanges=output.slice(0,36000).reduce((sum,value,index,array)=>sum+(index>0&&value!==array[index-1]?1:0),0);
  const totalChanges=output.reduce((sum,value,index,array)=>sum+(index>0&&value!==array[index-1]?1:0),0),stats=renderer.performanceSnapshot();
  assert.equal(earlyChanges,0,'Con Q1 seleccionado, el reset asíncrono debe volver a Q0 dentro del mismo evento lógico');
  assert.ok(totalChanges>=300&&totalChanges<=340,`Al seleccionar Q2 debe oírse aproximadamente clock ÷2: ${totalChanges} transiciones`);
  assert.ok(stats.bridgeControlComputes<32,`A/B/C/Inhibit sólo deben recalcularse al cambiar: ${stats.bridgeControlComputes}`);
  assert.ok(stats.signalSolves<24000&&stats.driveComputes<24000,`El lazo debe conservar margen de tiempo real: ${stats.signalSolves}/${stats.driveComputes}`);
});

test('CD4051 propaga clocks por la ruta seleccionada en ambos sentidos',()=>{
  const divider={id:'divider',type:'4040',params:{}},mux={id:'mux',type:'4051',params:{}};
  const forward=createModel([clock,divider,mux]);
  forward.connectNet('clock.out','mux.ch0');forward.connectNet('mux.common','divider.clock');
  assert.equal(forward.freqOfOutput('mux.common'),10);
  assert.equal(forward.signal('divider.q1',.01),0);assert.equal(forward.signal('divider.q1',.051),1);

  const reverse=createModel([clock,{id:'divider',type:'4040',params:{}},{id:'mux',type:'4051',params:{}}]);
  reverse.connectNet('clock.out','mux.common');reverse.connectNet('mux.ch0','divider.clock');
  assert.equal(reverse.transitionFrequency('divider.clock'),10);
  assert.equal(reverse.signal('divider.q1',.01),0);assert.equal(reverse.signal('divider.q1',.051),1);
});

test('CD4051 informa contención sólo cuando la ruta enfrentada está seleccionada',()=>{
  const model=createModel([logic,{id:'mux',type:'4051',params:{}}]);
  model.connectNet('logic.high','mux.ch0');model.connectNet('logic.low','mux.common');
  assert.equal(model.signal('mux.ch0',0),model.SIGNAL_X);
  assert.equal(model.signal('mux.common',0),model.SIGNAL_X);
  assert.equal(model.engine.diagnostics().status,'contention');
  model.connect('logic.high','mux.inhibit');
  assert.equal(model.signal('mux.ch0',.01),1);
  assert.equal(model.signal('mux.common',.01),0);
});

test('Los osciladores conservan fase cuando cambia la frecuencia',()=>{
  const variableClock={id:'clock',type:'clock',params:{freq:10,shape:.5}};
  const model=createModel([variableClock]);
  assert.equal(model.signal('clock.out',.04),1);
  model.modules[0].params.freq=20;
  assert.equal(model.signal('clock.out',.041),1,'El cambio de frecuencia no debe recalcular la fase desde t=0');
  assert.equal(model.signal('clock.out',.047),0,'La fase continúa avanzando con la frecuencia nueva');
});

test('Mixer CV suma ocho entradas atenuadas y el mixer de audio mezcla en bipolar',()=>{
  const gains8=Object.fromEntries(Array.from({length:8},(_,index)=>[`gain${index+1}`,index<2?.5:0]));
  const gains6=Object.fromEntries(Array.from({length:6},(_,index)=>[`gain${index+1}`,index<2?1:0]));
  const cv={id:'cv',type:'cvMixer',params:gains8};
  const audio={id:'audio',type:'audioMixer',params:gains6};
  const model=createModel([logic,cv,audio]);
  model.connect('logic.high','cv.in1');
  model.connect('logic.low','cv.in2');
  assert.equal(model.signal('cv.out',0),.5);
  model.connect('logic.high','audio.in1');
  assert.ok(model.signal('audio.out',0)>.8);
  model.connect('logic.low','audio.in2');
  assert.equal(model.signal('audio.out',.01),0);
});

test('Matrix Mixer 4×4 mantiene dieciséis envíos independientes para CV y audio bipolar',()=>{
  const defaults=Object.fromEntries(Array.from({length:4},(_,input)=>Array.from({length:4},(_,output)=>[`gain${input+1}${output+1}`,0])).flat()),matrix={id:'matrix',type:'matrixMixer',params:{...defaults,gain11:.5,gain21:.5,gain12:1}},model=createModel([logic,clock,matrix]);
  model.connect('logic.high','matrix.in1');model.connect('logic.high','matrix.in2');model.connect('clock.out','matrix.in3');
  assert.equal(model.signal('matrix.out1',.01),1,'Dos envíos de 50 % deben completar la escala de OUT 1');
  assert.equal(model.signal('matrix.out2',.01),1,'OUT 2 debe recibir solamente IN 1');
  assert.equal(model.signal('matrix.out3',.01),0,'Una salida sin envíos debe quedar en cero');
  assert.equal(model.freqOfOutput('matrix.out1'),0);assert.equal(model.freqOfOutput('matrix.out3'),0);
  model.modules[2].params.gain31=1;model.engine.invalidateSamples();
  assert.equal(model.freqOfOutput('matrix.out1'),10,'La frecuencia debe recorrer sólo cruces con nivel mayor que cero');

  const audio={id:'audio',type:'audioMixer',params:{gain1:1,gain2:0,gain3:0,gain4:0,gain5:0,gain6:0}},audioMatrix={id:'matrix',type:'matrixMixer',params:{...defaults,gain11:.25}},audioModel=createModel([clock,audioMatrix,audio]);audioModel.connect('clock.out','matrix.in1');audioModel.connect('matrix.out1','audio.in1');
  const high=audioModel.signal('audio.out',.01),low=audioModel.signal('audio.out',.06);assert.ok(high>0&&low<0);assert.ok(Math.abs(high+low)<1e-12,'La atenuación de matriz no debe introducir offset al audio bipolar');
});

test('Matrix Mixer resuelve feedback pasivo estable y propaga X sólo por cruces activos',()=>{
  const defaults=Object.fromEntries(Array.from({length:4},(_,input)=>Array.from({length:4},(_,output)=>[`gain${input+1}${output+1}`,0])).flat()),feedback=createModel([logic,{id:'matrix',type:'matrixMixer',params:{...defaults,gain11:.25,gain21:.25}}]);feedback.connect('matrix.out1','matrix.in1');feedback.connect('logic.high','matrix.in2');
  const value=feedback.signal('matrix.out1',0);assert.ok(Math.abs(value-1/3)<1e-8,`Feedback esperado 1/3, recibido ${value}`);assert.equal(feedback.engine.diagnostics().status,'stable-feedback');
  assert.ok(feedback.engine.performanceSnapshot().feedbackIterations>0,'La telemetría debe contar las pasadas dedicadas a feedback');

  const unknown=createModel([logic,{id:'matrix',type:'matrixMixer',params:{...defaults,gain11:1}}]);unknown.connectNet('logic.high','matrix.in1');unknown.connectNet('logic.low','matrix.in1');
  assert.equal(unknown.signal('matrix.out1',0),unknown.SIGNAL_X);
  unknown.modules[1].params.gain11=0;unknown.engine.invalidateSamples();assert.equal(unknown.signal('matrix.out1',.01),0,'Un cruce cerrado al 0 % debe aislar su entrada desconocida');
});

test('AudioRenderer genera bloques fuera del DOM y respeta pausa y parámetros',()=>{
  const modules=[
    {id:'clock',type:'clock',params:{freq:100,shape:.5}},
    {id:'audio',type:'audioMixer',params:{gain1:1,gain2:0,gain3:0,gain4:0,gain5:0,gain6:0}}
  ],renderer=createAudioRenderer(modules,[['clock.out','audio.in1']]),output=new Float32Array(480);
  renderer.renderBlock(output,0,48000);assert.ok(output.some(value=>value>0));assert.ok(output.some(value=>value<0));
  const positiveSamples=output.filter(value=>value>0).length;assert.ok(Math.abs(positiveSamples-240)<=1,'El duty 50 % debe ocupar media ventana');
  renderer.renderBlock(output,.01,48000,{paused:true});assert.ok(output.every(value=>value===0),'La pausa debe escribir silencio explícito');
  assert.equal(renderer.updateModuleParams('clock',{freq:200}),true);renderer.renderBlock(output,.02,48000);assert.ok(output.some(value=>value>0)&&output.some(value=>value<0));
  const replacement=structuredClone(renderer.modules);replacement.push({id:'clock2',type:'clock',params:{freq:250,shape:.5}});renderer.setPatch(replacement,[['clock2.out','audio.in1']]);
  renderer.renderBlock(output,.03,48000);assert.ok(output.some(value=>value>0)&&output.some(value=>value<0),'Un cambio de topología en reproducción debe reemplazar la fuente del mixer');
});

test('AudioRenderer agrupa intervalos constantes sin cambiar ninguna muestra',()=>{
  const modules=[
    {id:'clock',type:'clock',params:{freq:1725.0416666666672,shape:.5}},
    {id:'divider',type:'4040',params:{}},{id:'counter',type:'4017',params:{}},
    {id:'mux',type:'4051',params:{}},
    {id:'audio',type:'audioMixer',params:{gain1:.8,gain2:0,gain3:0,gain4:0,gain5:0,gain6:0}}
  ],cables=[
    ['clock.out','divider.clock'],['clock.out','counter.clock'],
    ['divider.q2','mux.selectA'],['divider.q3','mux.selectB'],['divider.q4','mux.selectC'],
    ...Array.from({length:8},(_,channel)=>[`counter.q${channel+1}`,`mux.ch${channel}`]),
    ['mux.common','counter.reset'],['counter.q0','audio.in1']
  ],optimized=createAudioRenderer(modules,cables),reference=createAudioRenderer(modules,cables),actual=new Float32Array(12000),expected=new Float32Array(actual.length);
  let spanReads=0;const readInterval=optimized.engine.signalInterval.bind(optimized.engine);optimized.engine.signalInterval=(...args)=>{spanReads++;return readInterval(...args);};
  optimized.renderBlock(actual,0,48000);
  reference.engine.withContext('audio',()=>{for(let index=0;index<expected.length;index++)expected[index]=reference.engine.signal('audio.out',index/48000);});
  assert.deepEqual(actual,expected,'Agrupar muestras debe conservar bordes, reset y conmutación bidireccional exactamente');
  assert.ok(spanReads<actual.length/4,`El bloque debe requerir muchos menos accesos al motor: ${spanReads}/${actual.length}`);
});

test('AudioRenderer conserva gate, trigger y CV rápido a través de bloques consecutivos',()=>{
  const modules=[
    {id:'gateClock',type:'clock',params:{freq:37,shape:.5}},
    {id:'modulator',type:'40106',params:{osc1:113,osc2:53,osc3:89,osc4:137,osc5:211,osc6:347}},
    {id:'attenuator',type:'attenuator',params:{gain1:.5,gain2:1,gain3:1,gain4:1}},
    {id:'trigger',type:'gateTrigger',params:{pulse1:7,pulse2:20,pulse3:20,pulse4:20}},
    {id:'voice',type:'4093',params:{oscA:701,oscB:47,oscC:173,oscD:61}},
    {id:'audio',type:'audioMixer',params:{gain1:.8,gain2:0,gain3:0,gain4:0,gain5:0,gain6:0}}
  ],cables=[
    ['gateClock.out','trigger.in1'],['trigger.out1','voice.gateA'],['modulator.osc1','attenuator.in1'],['attenuator.out1','voice.cvA'],['voice.oscA','audio.in1']
  ],optimized=createAudioRenderer(modules,cables),reference=createAudioRenderer(modules,cables),actual=new Float32Array(8192),expected=new Float32Array(actual.length),sampleRate=48000,quantum=128;
  let spanReads=0;const readInterval=optimized.engine.signalInterval.bind(optimized.engine);optimized.engine.signalInterval=(...args)=>{spanReads++;return readInterval(...args);};
  for(let offset=0;offset<actual.length;offset+=quantum){
    optimized.renderBlock(actual.subarray(offset,offset+quantum),offset/sampleRate,sampleRate);
    reference.engine.withContext('audio',()=>{for(let index=offset;index<offset+quantum;index++)expected[index]=reference.engine.signal('audio.out',index/sampleRate);});
  }
  const mismatch=actual.findIndex((value,index)=>value!==expected[index]);
  assert.equal(mismatch,-1,`Los intervalos deben preservar fase, flancos y CV entre quantums; primera diferencia en ${mismatch} (${actual[mismatch]} !== ${expected[mismatch]})`);
  assert.ok(spanReads<actual.length*.75,`Gate/CV debe ahorrar consultas sin forzar intervalos dudosos: ${spanReads}/${actual.length}`);
});

test('La telemetría de audio agrega carga, picos y bloques excedidos sin medir por muestra',()=>{
  const {AudioDiagnosticsAccumulator}=createAudioRendererApi(),diagnostics=new AudioDiagnosticsAccumulator(),budget=128/48000*1000;
  assert.equal(diagnostics.record(1,128,48000,0),true);assert.equal(diagnostics.record(3,128,48000,budget),true);assert.equal(diagnostics.record(2,128,48000,budget+4),true);assert.equal(diagnostics.shouldReport(),false);
  const metrics=diagnostics.snapshot({signalSolves:25,eventCacheHits:400,feedbackIterations:3},{reset:true});
  assert.equal(metrics.blockCount,3);assert.equal(metrics.quantumFrames,128);assert.equal(metrics.sampleRate,48000);assert.ok(Math.abs(metrics.budgetMs-8/3)<1e-12);
  assert.equal(metrics.averageRenderMs,2);assert.equal(metrics.maxRenderMs,3);assert.equal(metrics.overBudgetBlocks,1);assert.ok(Math.abs(metrics.overBudgetPercent-100/3)<1e-12);assert.equal(metrics.engine.eventCacheHits,400);
  assert.equal(metrics.cadenceSamples,2);assert.ok(Math.abs(metrics.averageCallbackGapMs-10/3)<1e-12);assert.ok(Math.abs(metrics.maxCallbackGapMs-4)<1e-12);assert.ok(Math.abs(metrics.averageJitterMs-2/3)<1e-12);assert.ok(Math.abs(metrics.maxJitterMs-4/3)<1e-12);
  assert.ok(Math.abs(metrics.maxLateMs-4/3)<1e-12);assert.ok(Math.abs(metrics.lateToleranceMs-2/3)<1e-12);assert.equal(metrics.lateCallbacks,1);assert.equal(metrics.lateCallbackPercent,50);
  assert.equal(diagnostics.snapshot().blockCount,0,'Reiniciar una ventana no debe conservar contadores anteriores');
  diagnostics.record(1,128,48000,budget*2+4);const continued=diagnostics.snapshot();assert.equal(continued.cadenceSamples,1,'El reporte por ventana debe conservar la referencia temporal del callback anterior');assert.ok(Math.abs(continued.averageCallbackGapMs-budget)<1e-12);
  diagnostics.markDiscontinuity();diagnostics.record(1,128,48000,100);assert.equal(diagnostics.snapshot().cadenceSamples,1,'Pausa o sincronización debe excluir el primer callback posterior');
});

test('AudioWorklet reporta diagnóstico agregado y ScriptProcessor queda como fallback',()=>{
  assert.match(audioWorkletSource,/registerProcessor\('lunetta-audio',LunettaAudioProcessor\)/);
  assert.ok(audioWorkletSource.includes("import './signal-engine.js?v=13'"));assert.ok(audioWorkletSource.includes("import './audio-renderer.js?v=5'"));
  assert.ok(appSource.includes("audioWorklet.addModule('lunetta-audio-worklet.js?v=8')"));assert.ok(appSource.includes("state.audioBackend='worklet'"));
  assert.ok(appSource.includes('createLegacyAudioProcessor()'),'La transición debe conservar fallback para orígenes sin AudioWorklet');
  assert.ok(appSource.includes("type:'sync'"));assert.ok(appSource.includes('runtime=visualRuntimeAt(time)')&&appSource.includes('runtime,visualCheckpointsEnabled'),'El Worklet debe iniciar con el runtime visual sincronizado');
  for(const message of ["message.type==='patch'","message.type==='params'","message.type==='momentary'","message.type==='clearMomentary'","message.type==='visualCheckpoints'","message.type==='sync'","message.type==='pause'"])assert.ok(audioWorkletSource.includes(message),'Falta manejar '+message+' en el Worklet');
  assert.ok(audioWorkletSource.includes('this.diagnostics.shouldReport()')&&audioWorkletSource.includes("type:'diagnostics'"),'El Worklet debe agrupar y reportar una ventana, no enviar un mensaje por bloque');
  assert.ok(audioWorkletSource.includes('output.length,sampleRate,startedAt'),'La cadencia debe usar el instante de entrada a process(), separado del tiempo de render');
  assert.ok(audioWorkletSource.includes('this.diagnostics.markDiscontinuity()'),'Pausa y sincronización deben excluir huecos intencionales');
  assert.ok(appSource.includes('out.length,sr,startedAt'),'El fallback legacy debe medir la misma cadencia');
  assert.ok(appSource.includes('state.audioDiagnosticGapPeakMs=Math.max'),'El gap máximo debe conservarse entre ventanas');assert.ok(appSource.includes('state.audioDiagnosticGapPeakMs=0'),'Reiniciar diagnóstico debe limpiar el pico de cadencia');
  assert.ok(audioWorkletSource.includes("message.type==='resetDiagnostics'"));
  assert.ok(audioWorkletSource.includes("type:'visualRuntime'")&&audioWorkletSource.includes('runtime:this.renderer.exportRuntime()'),'El Worklet debe publicar checkpoints del runtime, no volver a resolver todos los jacks');
  assert.ok(appSource.includes('function receiveAudioVisualRuntime(message)')&&appSource.includes("if(frame.runtime){importSignalRuntime(frame.runtime,'visual')"),'El hilo principal debe importar el checkpoint de audio al presentarlo en el contexto visual');
  assert.ok(appSource.includes("if(state.audio&&state.audioBackend==='worklet'){applyQueuedVisualOutputFrame(now);return;}"),'La animación visible no debe volver a simular el patch mientras corre el Worklet');
  for(const id of ['audioDiagStatus','audioDiagBackend','audioDiagDevice','audioDiagBudget','audioDiagRender','audioDiagPeak','audioDiagOverruns','audioDiagCadence','audioDiagJitter','audioDiagLate','audioDiagGapPeak','audioDiagSolves','audioDiagCache','audioDiagVisual','audioDiagFeedback','resetAudioDiagBtn'])assert.ok(indexSource.includes('id="'+id+'"'),'Falta el indicador '+id);
  assert.ok(appSource.includes('updateUndoButton();updateAudioBtn();syncResponsiveLayout();animate()'),'El diagnóstico y el layout responsive deben inicializarse antes de reproducir');
});

test('Los checkpoints de audio actualizan los 47 puertos visuales sin reproducir de nuevo todos los flancos',()=>{
  const template=createCanonicalTemplates().find(item=>item.name==='melodias 5ta y ritmitos'),renderer=createAudioRenderer(template.builder.modules,template.userCables),visual=createModel(template.builder.modules,{eventCaching:true}),output=new Float32Array(128),results=[];
  connectAll(visual,template.userCables);
  const targets=[...visual.engine.ports.entries()].filter(([,info])=>info.direction==='output'||info.direction==='io').map(([id])=>id),mixerIndex=targets.indexOf('u3.out'),sampleRate=48000;
  let nextCheckpoint=0,checkpoints=0;
  for(let offset=0;offset<sampleRate;offset+=output.length){
    const start=offset/sampleRate,end=(offset+output.length-1)/sampleRate;renderer.renderBlock(output,start,sampleRate);
    if(end+1e-12<nextCheckpoint)continue;
    visual.engine.importRuntime(renderer.exportRuntime(),'visual');visual.engine.withContext('visual',()=>visual.engine.signalIntervals(targets,end,results));
    assert.ok(Math.abs(results[mixerIndex].value-output.at(-1))<1e-6,`El checkpoint ${checkpoints} debe coincidir con la última muestra audible`);
    checkpoints++;nextCheckpoint+=1/20;
  }
  const stats=visual.engine.performanceSnapshot();assert.equal(checkpoints,20);assert.equal(targets.length,47);assert.ok(stats.signalSolves<checkpoints*targets.length*2,`El visual debe resolver desde snapshots sin replay masivo: ${stats.signalSolves} solves`);assert.equal(stats.unstableSolves,0);
});

test('Clock, 4093 y 40106 alternan de forma reversible entre AUDIO y LFO',()=>{
  const ranges=createFrequencyRangeMath(),{audio,lfo}=ranges.oscillatorFrequencyRanges;
  assert.deepEqual({...audio},{min:1,max:1800,label:'AUDIO'});
  assert.deepEqual({...lfo},{min:.01,max:10,label:'LFO'});
  assert.equal(ranges.mapFrequencyRange(audio.min,audio,lfo),lfo.min);
  assert.equal(ranges.mapFrequencyRange(audio.max,audio,lfo),lfo.max);
  const audioValue=83,lfoValue=ranges.mapFrequencyRange(audioValue,audio,lfo);
  assert.ok(lfoValue>=lfo.min&&lfoValue<=lfo.max);
  assert.ok(Math.abs(ranges.mapFrequencyRange(lfoValue,lfo,audio)-audioValue)<1e-9,'Cambiar dos veces debe recuperar la frecuencia original');
  assert.equal(ranges.formatFrequency(.01),'0.01');
  assert.ok(appSource.includes("['clock','4093','40106'].includes(module.type)"));
  assert.ok(appSource.includes("['clock','reset']"),'Las salidas del 4040 deben declarar dependencia del Reset');
  assert.ok(appSource.includes("[['clock','CLOCK'],['reset','RESET (HIGH)']]"),'El chip visible debe exponer CLOCK y RESET');
});

test('Shift cambia los knobs de frecuencia a pasos finos de 1 Hz',()=>{
  const knobs=createKnobMath(),frequencyKnob={dataset:{min:'1',max:'1800',fineStep:'1'}};
  assert.ok(knobs.knobDragDelta(frequencyKnob,1,false)>14);
  assert.equal(knobs.knobDragDelta(frequencyKnob,1,true),1);
  assert.equal(knobs.knobWheelDelta(frequencyKnob,100,true),-1);
  assert.equal(knobs.fineAdjustedValue(frequencyKnob,83.4,true),83);
});

test('Shift ajusta el rango LFO en pasos finos de 0,01 Hz',()=>{
  const knobs=createKnobMath(),lfoKnob={dataset:{min:'.01',max:'10',fineStep:'.01'}};
  assert.equal(knobs.knobDragDelta(lfoKnob,1,true),.01);
  assert.equal(knobs.knobWheelDelta(lfoKnob,100,true),-.01);
  assert.equal(knobs.fineAdjustedValue(lfoKnob,.146,true),.15);
});

test('El SVG de cables conserva coordenadas 1:1 dentro del canvas desplazable',()=>{
  const rule=stylesSource.match(/\.cables\{([^}]*)\}/)?.[1]||'';
  assert.ok(rule.includes('top:0')&&rule.includes('left:0'));
  assert.ok(!rule.includes('width:100%'),'CSS no debe comprimir el ancho total del SVG al viewport');
  assert.ok(!rule.includes('height:100%'),'CSS no debe comprimir la altura total del SVG al viewport');
  assert.ok(appSource.includes("svg.setAttribute('width',w);svg.setAttribute('height',h)"),'drawCables debe dimensionar el SVG con todo el contenido desplazable');
});

test('El scroll no reconstruye cables y los redibujados frecuentes se agrupan por frame',()=>{
  assert.ok(appSource.includes('let cableDrawFrame=0'));
  assert.ok(appSource.includes('if(cableDrawFrame)return;'),'El scheduler debe admitir un solo frame pendiente');
  assert.ok(appSource.includes('cancelAnimationFrame(cableDrawFrame)'),'Un dibujo inmediato debe cancelar el frame redundante');
  assert.ok(appSource.includes("window.addEventListener('resize',syncResponsiveLayout)"),'Resize debe realinear el layout y agrupar el redibujado de cables');
  assert.ok(appSource.includes('builderDrag.element.style.top=`${builderDrag.module.y}px`')&&appSource.includes('stage.style.height=`${canvasStageHeight()}px`;scheduleCableDraw()'),'Mover módulos debe agrupar redibujados');
  assert.ok(!appSource.includes("addEventListener('scroll'"),'El SVG comparte las coordenadas del canvas y no debe redibujarse al hacer scroll');
  assert.ok(appSource.includes("el.addEventListener('wheel'"),'La optimización no debe quitar el control de perillas con la rueda');
});

test('Mobile comparte el laboratorio con drawer, pan, zoom y controles táctiles',()=>{
  for(const id of ['sidebarToggle','sidebarClose','sidebarBackdrop','canvasViewport','canvasZoomOut','canvasZoomRead','canvasZoomIn','canvasZoomReset','deleteCableBtn','scopeCollapseBtn'])assert.ok(indexSource.includes(`id="${id}"`),`Falta ${id} en la interfaz responsive`);
  assert.match(stylesSource,/@media \(max-width:760px\), \(max-width:1024px\) and \(pointer:coarse\)/);assert.ok(stylesSource.includes('.mobile-sidebar-open .sidebar')&&stylesSource.includes('.workspace{grid-column:1;grid-row:2'),'El drawer debe liberar el canvas completo');
  assert.ok(appSource.includes("const mobileLayoutQuery=window.matchMedia('(max-width: 760px), ((max-width: 1024px) and (pointer: coarse))')"));assert.ok(appSource.includes('function setCanvasScale(value,{clientX=null,clientY=null,announceResult=false}={})'));
  assert.ok(appSource.includes("event.pointerType!=='touch'||!canvasGestureTarget(event.target)"),'Pan y pinza deben limitarse a punteros táctiles sobre el fondo');
  assert.ok(appSource.includes('state.canvasScale*distance/canvasTouchGesture.lastDistance'),'La pinza debe convertir distancia en escala');
  assert.ok(appSource.includes('const scale=effectiveCanvasScale(),dx=(event.clientX-builderDrag.startX)/scale'),'Mover módulos debe conservar coordenadas lógicas bajo zoom');
  assert.ok(appSource.includes("touchFine=true")&&appSource.includes("el.classList.add('fine-adjusting')"),'La pulsación larga debe activar ajuste fino de perillas');
  assert.ok(appSource.includes("state.audioInterrupted?'REANUDAR AUDIO'"));assert.ok(appSource.includes("document.addEventListener('visibilitychange'"),'Mobile debe suspender audio al salir y pedir reanudación por gesto');
});

test('El arranque restaura el último template seleccionado y usa base como fallback',()=>{
  assert.ok(appSource.includes("name:'base'"));
  assert.ok(appSource.includes("{id:'u1',type:'clock',x:70,y:78"));
  assert.ok(appSource.includes("{id:'u2',type:'4040',x:340,y:72"));
  assert.ok(appSource.includes("{id:'u3',type:'audioMixer',x:710,y:78"));
  assert.ok(appSource.includes("const selectedTemplateStorageKey='lunetta-selected-template-v1'"));
  assert.ok(appSource.includes("remembered=readSelectedTemplate(),name=templates.some(template=>template.name===remembered)?remembered:templates.some(template=>template.name==='base')?'base'"));
  assert.ok(appSource.includes('ensureDefaultTemplates();loadStartupTemplate()'),'La siembra debe ocurrir antes de restaurar el template seleccionado');
});

test('La biblioteca default contiene ocho patches educativos progresivos más Rungler',()=>{
  const templates=createCanonicalTemplates(),names=templates.map(template=>template.name);
  assert.deepEqual(names,['base','01 · Primer pulso','02 · Divisiones binarias','03 · Secuenciador de gates','04 · Selector CD4051','05 · Matriz de ritmos','melodias 5ta y ritmitos','sabroso','4017-en-cadena','Rungler']);
  for(const template of templates){
    const model=createModel(template.builder.modules),occupied=new Set();
    for(const [from,to] of template.userCables){
      const source=model.engine.portInfo(from),target=model.engine.portInfo(to);assert.ok(source,`${template.name}: puerto inexistente ${from}`);assert.ok(target,`${template.name}: puerto inexistente ${to}`);
      assert.ok(['output','io'].includes(source.direction),`${template.name}: origen inválido ${from}`);assert.ok(['input','io'].includes(target.direction),`${template.name}: destino inválido ${to}`);
      for(const claimed of [to,...(source.direction==='io'?[from]:[])]){assert.ok(!occupied.has(claimed),`${template.name}: jack ocupado dos veces ${claimed}`);occupied.add(claimed);}
    }
    connectAll(model,template.userCables);
    for(const target of template.scopeTargets)assert.ok(model.engine.portInfo(target),`${template.name}: señal de analizador inexistente ${target}`);
  }

  const first=createModel(templates[1].builder.modules);connectAll(first,templates[1].userCables);assert.equal(first.signal('u2.high',0),1);assert.equal(first.signal('u2.low',0),0);assert.equal(first.signal('u1.out',.02),1);assert.equal(first.signal('u1.out',.2),0);
  const divisions=createModel(templates[2].builder.modules);connectAll(divisions,templates[2].userCables);assert.equal(divisions.freqOfOutput('u2.q1'),64);assert.equal(divisions.freqOfOutput('u2.q5'),4);
  const sequencer=createModel(templates[3].builder.modules);connectAll(sequencer,templates[3].userCables);assert.equal(sequencer.signal('u5.out',.01),1,'Q0 seleccionado debe dejar pasar el pulso de clock');assert.equal(sequencer.signal('u5.out',.11),0,'AND debe recortar el gate al ancho del clock');assert.equal(sequencer.signal('u4.out',.21),0,'Q1 desactivado no debe entrar al DIODE OR');
  const selector=createModel(templates[4].builder.modules);connectAll(selector,templates[4].userCables);assertEquivalentSignal(selector.signal('u4.common',.01),selector.signal('u3.osc1',.01),'4051 debe comenzar en canal 0');assertEquivalentSignal(selector.signal('u4.common',.07),selector.signal('u3.osc2',.07),'El primer bit debe seleccionar canal 1');
  const matrix=createModel(templates[5].builder.modules);connectAll(matrix,templates[5].userCables);assert.equal(matrix.signal('u4.out1',.01),0);assert.equal(matrix.signal('u4.out1',.05),2/3,'La primera ruta debe abrirse con Q1 y conservar la normalización resistiva');assert.equal(matrix.signal('u4.out4',.05),1/3);assert.equal(matrix.signal('u4.out2',.13),1/3,'La permutación de switches debe llevar Q2 a IN 3');assert.equal(matrix.signal('u4.out3',.13),2/3);
});

test('Melodías 5ta y ritmitos conserva el reset variable y sus dos voces disparadas',()=>{
  const template=createCanonicalTemplates().find(item=>item.name==='melodias 5ta y ritmitos'),types=template.builder.modules.map(module=>module.type);
  for(const type of ['clock','4040','audioMixer','4017','4051','40106','4093','gateTrigger','not'])assert.ok(types.includes(type),`Falta ${type} en melodias 5ta y ritmitos`);
  const expectedMuxRoutes=[['u4.q1','u7.ch0'],['u4.q2','u7.ch1'],['u4.q3','u7.ch2'],['u4.q4','u7.ch3'],['u4.q7','u7.ch4'],['u4.q6','u7.ch5'],['u4.q9','u7.ch6'],['u4.q8','u7.ch7']];
  for(const route of expectedMuxRoutes)assert.ok(template.userCables.some(cable=>cable[0]===route[0]&&cable[1]===route[1]),`Falta la ruta ${route.join(' → ')}`);
  assert.ok(template.userCables.some(cable=>cable[0]==='u7.common'&&cable[1]==='u4.reset'),'COMMON del 4051 debe controlar Reset del 4017');
  assert.ok(template.userCables.some(cable=>cable[0]==='u15.out1'&&cable[1]==='u14.gateA'),'La primera rama debe disparar la voz A');
  assert.ok(template.userCables.some(cable=>cable[0]==='u16.out'&&cable[1]==='u15.in2')&&template.userCables.some(cable=>cable[0]==='u15.out2'&&cable[1]==='u14.gateB'),'La segunda rama invertida debe disparar la voz B');
  assert.equal(template.userCables.length,22);assert.equal(template.scopeTarget,'u14.oscB');assert.equal(template.builder.nextModule,17);
});

test('Sabroso conserva sus combinaciones rítmicas y la automodulación del 4093',()=>{
  const template=createCanonicalTemplates().find(item=>item.name==='sabroso'),types=template.builder.modules.map(module=>module.type);
  for(const type of ['clock','4040','audioMixer','xor','gateTrigger','4093','not'])assert.ok(types.includes(type),`Falta ${type} en sabroso`);
  const expectedRoutes=[
    ['u2.q1','u5.a'],['u2.q3','u5.b'],['u5.out','u6.in1'],['u6.out1','u7.gateA'],
    ['u2.q2','u8.in'],['u8.out','u6.in2'],['u6.out2','u7.gateD'],
    ['u2.q4','u7.gateC'],['u7.oscB','u7.cvA']
  ];
  for(const route of expectedRoutes)assert.ok(template.userCables.some(cable=>cable[0]===route[0]&&cable[1]===route[1]),`Falta la ruta ${route.join(' → ')}`);
  assert.equal(template.userCables.length,13);assert.equal(template.scopeTarget,'u2.q5');assert.equal(template.builder.nextModule,11);
});

test('4017-en-cadena alterna ambos contadores mediante Clock Enable y resets cruzados',()=>{
  const template=createCanonicalTemplates().find(item=>item.name==='4017-en-cadena'),types=template.builder.modules.map(module=>module.type);
  assert.equal(types.filter(type=>type==='4017').length,2);assert.equal(types.filter(type=>type==='leds').length,2);
  for(const type of ['clock','and'])assert.ok(types.includes(type),`Falta ${type} en 4017-en-cadena`);
  const chainRoutes=[
    ['u1.out','u6.clock'],['u1.out','u10.a'],['u6.q9','u10.b'],['u10.out','u7.clock'],
    ['u6.q9','u6.clockEnable'],['u7.q9','u6.reset'],['u6.q0','u7.reset']
  ];
  for(const route of chainRoutes)assert.ok(template.userCables.some(cable=>cable[0]===route[0]&&cable[1]===route[1]),`Falta la ruta ${route.join(' → ')}`);
  for(let step=1;step<=8;step++){
    assert.ok(template.userCables.some(cable=>cable[0]===`u6.q${step}`&&cable[1]===`u12.in${step}`),`Falta Q${step} del primer monitor`);
    assert.ok(template.userCables.some(cable=>cable[0]===`u7.q${step}`&&cable[1]===`u13.in${step}`),`Falta Q${step} del segundo monitor`);
  }
  const model=createModel(template.builder.modules);connectAll(model,template.userCables);let firstReachedQ9=false,restarted=false;const secondStepsDuringHold=new Set();
  for(let sample=0;sample<=560;sample++){
    const time=sample/140,first=Array.from({length:10},(_,step)=>model.signal(`u6.q${step}`,time)).findIndex(Boolean),second=Array.from({length:10},(_,step)=>model.signal(`u7.q${step}`,time)).findIndex(Boolean);
    assert.ok(first>=0&&second>=0,`Ambos contadores deben conservar un paso HIGH en t=${time}`);
    if(first===9){firstReachedQ9=true;secondStepsDuringHold.add(second);}
    if(firstReachedQ9&&first===0&&second===0)restarted=true;
  }
  assert.ok(firstReachedQ9,'El primer 4017 debe alcanzar Q9');assert.ok(secondStepsDuringHold.size>=5,`El segundo 4017 debe avanzar mientras el primero está inhibido, recibió ${[...secondStepsDuringHold]}`);assert.ok(restarted,'Q9 del segundo contador debe reiniciar el ciclo completo');
  assert.equal(template.userCables.length,23);assert.equal(template.scopeTarget,'silence');assert.equal(template.builder.nextModule,14);
});

test('Rungler conserva su registro encadenado y feedback CV como ejemplo más complejo',()=>{
  const template=createRunglerTemplate(),types=template.builder.modules.map(module=>module.type),oscillator=template.builder.modules.find(module=>module.id==='u1');
  const expectedCables=[
    ['u1.osc1','u5.in1'],['u5.out1a','u3.clockA'],['u5.out1b','u3.clockB'],
    ['u1.osc2','u5.in2'],['u5.out2a','u2.a'],['u5.out2b','u8.in2'],
    ['u3.qB4','u5.in3'],['u5.out3a','u2.b'],['u5.out3b','u4.b5'],
    ['u2.out','u3.dataA'],['u3.qA4','u3.dataB'],['u3.qB2','u4.b7'],['u3.qB3','u4.b6'],
    ['u4.out','u5.in4'],['u5.out4a','u6.in1'],['u5.out4b','u6.in2'],
    ['u6.out1','u1.cv1'],['u6.out2','u1.cv2']
  ];
  for(const type of ['40106','xor','4015','r2rDac','buffer','attenuator','audioMixer'])assert.ok(types.includes(type),`Falta ${type} en Rungler`);
  assert.ok(!types.includes('leds'),'El patch modificado no debe reintroducir el monitor LED eliminado');
  assert.equal(oscillator.params.osc1,10);assert.equal(oscillator.params.osc2,334,'El default debe separar un clock lento de la voz de audio');
  assert.deepEqual(template.userCables,expectedCables,'El Rungler default debe conservar exactamente las conexiones del patch de referencia');
  assert.ok(template.userCables.some(cable=>cable[0]==='u3.qA4'&&cable[1]==='u3.dataB'),'Las dos mitades del 4015 deben estar encadenadas');
  assert.ok(template.userCables.some(cable=>cable[0]==='u3.qB4'&&cable[1]==='u5.in3'),'El último bit debe volver al XOR mediante el buffer');
  assert.ok(template.userCables.some(cable=>cable[0]==='u6.out1'&&cable[1]==='u1.cv1')&&template.userCables.some(cable=>cable[0]==='u6.out2'&&cable[1]==='u1.cv2'),'El DAC debe realimentar ambos osciladores con niveles independientes');
  assert.equal(template.scopeTargets.length,6);assert.equal(template.name,'Rungler');
});

test('El builder usa un canvas libre y protoboards repetidas sólo como fondo',()=>{
  assert.ok(appSource.includes('const initialBuilder={modules:[],nextModule:1}'),'El layout vacío no debe mantener placas editables');
  assert.ok(appSource.includes('const decorativeBoardHeight=315,decorativeBoardGap=18,decorativeBoardMinimum=6'));
  assert.ok(appSource.includes('class="breadboard decorative-board" aria-hidden="true"'));
  assert.ok(appSource.includes('<div class="module-layer">${builder.modules.map(builderModuleMarkup).join'), 'Todos los módulos deben compartir una capa global');
  assert.ok(appSource.includes('delete normalized.boardId'),'Los templates antiguos deben migrar sus módulos a coordenadas globales');
  assert.ok(!indexSource.includes('builderBoardSelect')&&!indexSource.includes('addBoardBtn'),'La barra lateral no debe conservar selección ni creación de placas');
  assert.ok(!appSource.includes("closest('.editable-board')"),'Drop y movimiento no deben depender de una protoboard');
  assert.match(stylesSource,/\.decorative-board-layer\{[^}]*pointer-events:none/,'El fondo no debe capturar interacción');
});

test('El analizador es flotante, movible, redimensionable y TIME/DIV adapta el muestreo',()=>{
  const context=createAnalyzerMath(),analyzer=context.analyzer,resizeScope=createScopeResizeMath(),eventDriven=createAnalyzerRuntime(()=>.01),budgeted=createAnalyzerRuntime(time=>time+.001);
  assert.equal(analyzer.logicAnalyzerDivisions,10);
  context.state.scopeTimeDiv=.0005;
  assert.equal(analyzer.logicAnalyzerWindow(),.005);
  assert.equal(analyzer.logicAnalyzerSampleRate(),24000,'0,5 ms/div debe muestrear muy por encima de 1800 Hz');
  context.state.scopeTimeDiv=.2;
  assert.equal(analyzer.logicAnalyzerWindow(),2);
  assert.equal(analyzer.logicAnalyzerSampleRate(),1200);
  assert.deepEqual({...resizeScope('se',470,225,100,50)},{width:570,height:275});
  assert.deepEqual({...resizeScope('sw',470,225,-100,50)},{width:570,height:275});
  assert.deepEqual({...resizeScope('nw',470,225,-100,-50)},{width:570,height:275});
  assert.ok(indexSource.includes('id="scopeTimeDiv"')&&indexSource.includes('value="0.0005"'));
  assert.match(stylesSource,/\.scope-card\{[^}]*resize:both/,'La tarjeta debe poder estirarse desde su esquina');
  assert.match(stylesSource,/\.scope-card\{[^}]*position:absolute;z-index:30/,'El analizador debe flotar por encima del canvas');
  assert.ok(indexSource.includes('id="scopeMoveHandle"')&&indexSource.includes('Mover analizador por el canvas'));
  assert.equal((indexSource.match(/data-scope-resize=/g)||[]).length,4,'Debe haber un tirador explícito en cada esquina');
  assert.ok(appSource.includes('const scopeResizeObserver=new ResizeObserver'));
  assert.ok(appSource.includes("pushHistory('mover analizador')"),'El movimiento debe poder deshacerse');
  assert.ok(appSource.includes("pushHistory('redimensionar analizador')"),'El resize explícito debe poder deshacerse');
  assert.ok(appSource.includes('const logicAnalyzerFrameBudgetMs=3'),'La captura debe tener un presupuesto explícito por frame');
  assert.ok(appSource.includes('signalIntervals(state.scopeTargets,time,logicAnalyzerIntervals)'),'Las seis trazas deben resolverse juntas y reutilizar sus intervalos');
  assert.ok(appSource.includes('performance.now()-startedAt>=logicAnalyzerFrameBudgetMs'),'La captura debe ceder control al agotar su presupuesto');
  assert.ok(appSource.includes('const nextEvent=nextLogicAnalyzerEvent(logicAnalyzerLastTime,step)'),'El cursor debe avanzar al próximo evento previsto');
  assert.ok(!appSource.includes('sampleTimes=[]'),'El analizador no debe reconstruir una grilla completa de muestras por frame');
  assert.ok(appSource.includes('logicAnalyzerIntervals.length=0;logicAnalyzerLastTime=null'),'Reset debe descartar también las predicciones visuales');
  eventDriven.updateLogicAnalyzer(.009);assert.deepEqual(eventDriven.captureTimes,[0],'Un intervalo constante debe saltar toda la grilla intermedia');assert.equal(eventDriven.logicAnalyzerLastTime,.009);
  budgeted.updateLogicAnalyzer(.01);assert.equal(budgeted.captureTimes.length,3,'El frame debe detenerse al consumir sus 3 ms cooperativos');assert.ok(Math.abs(budgeted.logicAnalyzerLastTime-.002)<1e-12);
  budgeted.resetBudgetClock();budgeted.updateLogicAnalyzer(.01);assert.equal(budgeted.captureTimes.length,5,'El siguiente frame debe continuar el trabajo pendiente');assert.ok(Math.abs(budgeted.logicAnalyzerLastTime-.004)<1e-12);
  assert.ok(appSource.includes("patchControlKeys=['masterLevel','scopeTimeDiv','scopeWidth','scopeHeight','scopeX','scopeY']"),'Posición, tamaño y escala deben persistir en templates');
});

test('Templates separa Guardar cambios, Guardar como y borrado confirmado',()=>{
  assert.ok(indexSource.includes('id="saveTemplateBtn"')&&indexSource.includes('GUARDAR CAMBIOS'));
  assert.ok(indexSource.includes('id="saveAsTemplateBtn"')&&indexSource.includes('GUARDAR COMO'));
  assert.ok(appSource.includes('function saveCurrentTemplate()'));
  assert.ok(appSource.includes('templates.splice(existing,1,currentTemplate(name))'),'Guardar debe sobrescribir directamente el template actual');
  assert.ok(appSource.includes('function saveTemplateAs()'));
  assert.ok(appSource.includes('state.templateName=name;rememberSelectedTemplate(name)'),'Guardar como debe convertir el nuevo template en actual');
  assert.ok(appSource.includes("rememberSelectedTemplate(event.target.value||null)"),'El selector debe persistirse aunque todavía no se haya cargado');
  assert.ok(appSource.includes("button.textContent='CONFIRMAR BORRADO'"));
  assert.ok(appSource.includes('writeTemplates(templates.filter(template=>template.name!==name))'));
});

test('Templates se exportan en JSON versionado y se importan sin sobrescribir nombres ni base',()=>{
  const transfer=createTemplateTransfer(),raw={name:'Mi Patch',builder:{modules:[
    {id:'u1',type:'clock',x:-50,y:20,params:{freq:42}},
    {id:'u2',type:'leds',x:400,y:80,params:{color:'blue'}}
  ]},userCables:[['u1.out','u2.in1'],['u1.invalid','u2.in1'],['u1.out','u2.in1']],scopeTargets:['u1.out','u2.in1'],controls:{masterLevel:2,scopeTimeDiv:.001,scopeWidth:1200,scopeHeight:100,scopeX:555,scopeY:888}};
  const bundle={format:transfer.templateExportFormat,version:transfer.templateExportVersion,templates:[raw]};
  assert.equal(transfer.importedTemplateEntries(bundle).length,1);
  assert.equal(transfer.importedTemplateEntries(raw).length,1,'También debe aceptar un template individual');
  assert.throws(()=>transfer.importedTemplateEntries({foo:'bar'}),/Formato de templates no reconocido/);
  assert.equal(transfer.uniqueImportedTemplateName('Mi Patch',new Set(['mi patch'])),'Mi Patch (importado)');
  assert.equal(transfer.uniqueImportedTemplateName('base',new Set()),'','Base nunca debe importarse sobre la copia canónica');
  assert.ok(transfer.uniqueImportedTemplateName('Nombre extremadamente largo para importar templates',new Set(['otro'])).length<=32);

  const imported=transfer.sanitizedImportedTemplate(raw,'Mi Patch (importado)');
  assert.equal(imported.version,6);assert.equal(imported.name,'Mi Patch (importado)');assert.equal(imported.builder.modules.length,2);assert.equal(imported.builder.nextModule,3);
  assert.equal(imported.builder.modules[0].x,24,'Las posiciones importadas deben quedar dentro del canvas');
  assert.equal(imported.builder.modules[0].params.freq,42);assert.equal(imported.builder.modules[0].params.shape,.5,'Los parámetros nuevos deben completar defaults');
  assert.deepEqual(structuredClone(imported.userCables),[['u1.out','u2.in1']]);
  assert.deepEqual(structuredClone(imported.scopeTargets),['u1.out'],'Sólo deben conservarse puertos observables válidos');
  assert.equal(imported.controls.masterLevel,1);assert.equal(imported.controls.scopeWidth,900);assert.equal(imported.controls.scopeHeight,220);assert.equal(imported.controls.scopeX,555);assert.equal(imported.controls.scopeY,888);
  assert.equal(transfer.templateExportFileName('Ácido / Patch'),'Acido-Patch.lunetta.json');
  assert.ok(indexSource.includes('id="exportTemplateBtn"')&&indexSource.includes('EXPORTAR JSON'));
  assert.ok(indexSource.includes('id="importTemplateFile"')&&indexSource.includes('accept="application/json,.json"'));
  assert.ok(appSource.includes('new Blob([JSON.stringify(payload,null,2)]'));
  assert.ok(appSource.includes("reserved.add(name);imported.push(name)"),'Cada nombre importado debe reservarse para evitar colisiones dentro del mismo archivo');
});

test('Todos los templates default son canónicos y obligan a Guardar como',()=>{
  assert.ok(appSource.includes("const canonicalTemplateNames=['base','01 · Primer pulso'"));
  assert.ok(appSource.includes('function isDefaultTemplate(name)'));
  assert.ok(appSource.includes("const retiredDefaultTemplateSignatures=[['bytebeat','2026-08-26T15:00:00.000Z']]"),'La migración debe identificar solamente el antiguo ByteBeat canónico');
  assert.ok(appSource.includes('function isRetiredDefaultTemplate(template)'),'Los defaults retirados deben distinguirse por nombre y fecha');
  assert.ok(appSource.includes('readTemplates().filter(template=>!isDefaultTemplate(template.name)&&!isRetiredDefaultTemplate(template))'),'La siembra debe reemplazar defaults alterados, retirar ByteBeat histórico y conservar templates propios');
  assert.ok(appSource.includes('writeTemplates([...defaultTemplates(),...customTemplates])'),'La biblioteca canónica debe conservar su orden');
  assert.ok(appSource.includes('if(isDefaultTemplate(name)){announce(`“${name}” es un template default de solo lectura.'),'Guardar cambios debe rechazar cualquier default');
  assert.ok(appSource.includes('if(isDefaultTemplate(name)){announce(`El nombre “${name}” está reservado'),'Guardar como no debe sobrescribir un default');
  assert.ok(appSource.includes('if(isDefaultTemplate(name)){resetTemplateDeleteConfirmation()'),'El borrado debe proteger defaults incluso si se invoca programáticamente');
  assert.ok(appSource.includes("isDefaultTemplate(template.name)?' · SOLO LECTURA':''"));
  assert.ok(appSource.includes("save.disabled=!exists||readOnly"));
  assert.ok(appSource.includes("remove.disabled=!select?.value||protectedSelection"));
  assert.ok(indexSource.includes('id="saveAsTemplateBtn"'),'Guardar como debe permanecer disponible para derivar un template editable');
});

test('La UI acepta jacks I/O como origen y destino de cables de red',()=>{
  assert.ok(appSource.includes("['output','io'].includes(jack.dataset.kind)"));
  assert.ok(appSource.includes("['input','io'].includes(jack.dataset.kind)"));
  assert.ok(appSource.includes("occupiedPorts=new Set([to])"),'Entradas e I/O deben reemplazar su conexión anterior');
  assert.ok(stylesSource.includes('.jack.io{background:'),'Los puertos bidireccionales deben distinguirse visualmente');
  assert.ok(appSource.includes("builderDipCore(module,'CD4066BE'"),'El CD4066 debe estar disponible como módulo DIP visual');
  assert.ok(appSource.includes("`a${index+1}`,`CH ${index+1} · A`,'io'"),'Los lados A del CD4066 deben renderizarse como I/O');
  assert.ok(appSource.includes("`b${index+1}`,`CH ${index+1} · B`,'io'"),'Los lados B del CD4066 deben renderizarse como I/O');
  assert.ok(appSource.includes("builderJack(module,'common','COMMON I/O','io',true)"),'COMMON del CD4051 debe ser un único jack I/O');
  assert.ok(appSource.includes("[`ch${index}`,`I/O ${index}`,'io']"),'Los ocho canales del CD4051 deben renderizarse como I/O');
  assert.ok(!appSource.includes('commonOut')&&!appSource.includes('commonIn'),'La UI no debe conservar puertos duplicados del antiguo CD4051');
  for(const [port,label] of [['selectA','SELECT A'],['selectB','SELECT B'],['selectC','SELECT C'],['inhibit','INHIBIT']])assert.ok(appSource.includes(`['${port}','${label}']`),`${label} debe quedar en la columna izquierda`);
  assert.ok(appSource.includes('const right=Array.from({length:8}'),'Los ocho canales I/O deben formar la columna derecha');
  assert.ok(!appSource.includes('CANAL SELECCIONADO ↔ COMMON · INHIBIT HIGH = Z'),'La leyenda redundante debe desaparecer');
  const commonRule=stylesSource.match(/\.mux-common-io\{([^}]*)\}/)?.[1]||'';assert.ok(commonRule&&!commonRule.includes('border-top'),'Common I/O no debe conservar el separador superior');
});

test('La UI ofrece el CD4015 dual como chip DIP con seis entradas y ocho salidas',()=>{
  assert.ok(appSource.includes("'4015':{label:'CD4015 · DUAL 4-BIT SHIFT REGISTER'"),'El CD4015 debe estar disponible en la paleta');
  assert.ok(appSource.includes("builderDipCore(module,'CD4015BE','DUAL 4-BIT SHIFT REGISTER'"),'El módulo debe usar la vista DIP común');
  for(const port of ['dataA','clockA','resetA','dataB','clockB','resetB'])assert.ok(appSource.includes(`['${port}'`),`Falta renderizar ${port}`);
  for(const half of ['A','B'])for(let stage=1;stage<=4;stage++)assert.ok(appSource.includes("['A','B'].flatMap")&&engineSource.includes('`q${register}${i+1}`'),`Falta salida Q${half}${stage}`);
  assert.match(stylesSource,/\.builder-dip-chip\.tone-4015\{[^}]*height:180px[^}]*background:#47415f/);
});

test('La UI ofrece un DAC R-2R de ocho bits con MSB, LSB y salida CV',()=>{
  assert.ok(appSource.includes("r2rDac:{label:'8-BIT R-2R DAC'"));
  assert.ok(appSource.includes('function builderR2rDac(module)'));
  assert.ok(appSource.includes("builderJack(module,'out','CV OUT · 0…1','output'"));
  assert.ok(appSource.includes("bit===7?'MSB':bit===0?'LSB'"));
  assert.match(stylesSource,/\.r2r-grid\{display:grid;grid-template-columns:repeat\(8,1fr\)/);
});

test('La UI ofrece Matrix Mixer y Switch Matrix como módulos 4×4 diferenciados',()=>{
  assert.ok(appSource.includes("matrixMixer:{label:'MATRIX MIXER · 4×4'"));assert.ok(appSource.includes('function builderMatrixMixer(module)'));
  assert.ok(appSource.includes('Array.from({length:4},(_,outputIndex)=>builderKnob(module,`gain${input}${outputIndex+1}`'));
  assert.match(stylesSource,/\.matrix-mixer-levels\{display:grid;grid-template-columns:repeat\(4,1fr\)/);
  assert.ok(appSource.includes("switchMatrix:{label:'SWITCH MATRIX · 4×4'"));assert.ok(appSource.includes('function builderSwitchMatrix(module)'));
  assert.ok(appSource.includes('data-switch-matrix-param="${param}"'));assert.ok(appSource.includes('function bindSwitchMatrixCell(button)'));
  assert.match(stylesSource,/\.switch-matrix-cells\{display:grid;grid-template-columns:repeat\(4,1fr\)/);
});

test('La UI ofrece el buffer 4×4 con cuatro entradas y dieciséis salidas',()=>{
  assert.ok(appSource.includes("buffer:{label:'4× BUFFER · 1→4'"),'El buffer debe estar disponible en la paleta');
  assert.ok(appSource.includes('function builderBuffer(module)'));
  assert.ok(appSource.includes("['A','B','C','D'].map(branch=>builderJack(module,`out${channel}${branch.toLowerCase()}`"),'Cada canal debe renderizar cuatro outputs');
  assert.match(stylesSource,/\.buffer-outputs\{display:grid;grid-template-columns:repeat\(4,1fr\)/,'Las cuatro copias deben conservar una disposición legible');
});
