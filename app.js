const state = {
  masterLevel:.58,audio:false,simulationPaused:false,pausedSimulationTime:0,
  selected:null,userCables:[],selectedCable:null,scopeTarget:'silence',scopeTargets:[],templateName:null,
  scopeTimeDiv:.05,scopeWidth:470,scopeHeight:225,scopeX:null,scopeY:null,scopeCollapsed:false,canvasScale:1,
  ctx:null,processor:null,gain:null,audioBackend:null,audioStarting:false,audioReady:false,audioInterrupted:false,audioTimeOffset:0,audioRevision:0,audioTimelineRevision:0,audioDiagnostics:null,audioDiagnosticPeakMs:0,audioDiagnosticGapPeakMs:0
};

const wireColors=['#e65c44','#2f92c9','#7ba64e','#ad65b6','#e5a738','#4fa69b','#d94d83','#6f86d8','#d47737','#3f9c68'];
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const mobileLayoutQuery=window.matchMedia('(max-width: 760px), ((max-width: 1024px) and (pointer: coarse))');
const coarsePointerQuery=window.matchMedia('(pointer: coarse)');
const canvasScaleMinimum=.45,canvasScaleMaximum=1.5;
const patchControlKeys=['masterLevel','scopeTimeDiv','scopeWidth','scopeHeight','scopeX','scopeY'];
const undoStack=[];
const templateStorageKey='lunetta-custom-templates-v6';
const selectedTemplateStorageKey='lunetta-selected-template-v1';
const canonicalTemplateNames=['base','01 · Primer pulso','02 · Divisiones binarias','03 · Secuenciador de gates','04 · Selector CD4051','05 · Matriz de ritmos','melodias 5ta y ritmitos','sabroso','4017-en-cadena','Rungler'];
const retiredDefaultTemplateSignatures=[['bytebeat','2026-08-26T15:00:00.000Z']];
const moduleCatalog={
  '4051':{label:'CD4051 · MUX/DEMUX 8:1',shortLabel:'4051',defaults:{}},
  '4066':{label:'CD4066 · QUAD BILATERAL SWITCH',shortLabel:'4066',defaults:{}},
  logic:{label:'FIXED LOGIC',shortLabel:'LOGIC',defaults:{}},
  buttons:{label:'4 BUTTONS · PULL / TOGGLE / INPUT',shortLabel:'4 BUTTONS',defaults:{pullUp:false,toggleMode:false,signalMode:false,toggle1:false,toggle2:false,toggle3:false,toggle4:false}},
  gateTrigger:{label:'4× GATE TO TRIGGER',shortLabel:'GATE → TRIG',defaults:{pulse1:20,pulse2:20,pulse3:20,pulse4:20}},
  leds:{label:'8 LED MONITOR',shortLabel:'8 LEDS',defaults:{color:'red'}},
  diodeOr:{label:'8× DIODE OR',shortLabel:'DIODE OR',defaults:{}},
  r2rDac:{label:'8-BIT R-2R DAC',shortLabel:'R-2R DAC',defaults:{}},
  attenuator:{label:'4× ATTENUATOR · IN/OUT',shortLabel:'4 ATTEN',defaults:{gain1:1,gain2:1,gain3:1,gain4:1}},
  buffer:{label:'4× BUFFER · 1→4',shortLabel:'4 BUFFER',defaults:{}},
  and:{label:'AND · LOGIC GATE',shortLabel:'AND',defaults:{}},
  or:{label:'OR · LOGIC GATE',shortLabel:'OR',defaults:{}},
  not:{label:'NOT · LOGIC GATE',shortLabel:'NOT',defaults:{}},
  nand:{label:'NAND · LOGIC GATE',shortLabel:'NAND',defaults:{}},
  xor:{label:'XOR · LOGIC GATE',shortLabel:'XOR',defaults:{}},
  clock:{label:'VARIABLE CLOCK',shortLabel:'CLOCK',defaults:{freq:120,shape:.5,lfoMode:false}},
  '4040':{label:'CD4040 · DIVIDER',shortLabel:'4040',defaults:{}},
  '4015':{label:'CD4015 · DUAL 4-BIT SHIFT REGISTER',shortLabel:'4015',defaults:{}},
  '4017':{label:'CD4017 · 10 STEPS',shortLabel:'4017',defaults:{}},
  '4093':{label:'CD4093 · 4× RC',shortLabel:'4093 + RC',defaults:{oscA:83,oscB:47,oscC:173,oscD:61,lfoMode:false}},
  '40106':{label:'CD40106 · 6× RC',shortLabel:'40106 + RC',defaults:{osc1:31,osc2:53,osc3:89,osc4:137,osc5:211,osc6:347,lfoMode:false}},
  cvMixer:{label:'CV MIXER · 8 CH',shortLabel:'CV MIX',defaults:{gain1:.8,gain2:.68,gain3:.58,gain4:.49,gain5:.40,gain6:.32,gain7:.24,gain8:.18}},
  matrixMixer:{label:'MATRIX MIXER · 4×4',shortLabel:'MATRIX MIX',defaults:Object.fromEntries(Array.from({length:4},(_,input)=>Array.from({length:4},(_,output)=>[`gain${input+1}${output+1}`,0])).flat())},
  switchMatrix:{label:'SWITCH MATRIX · 4×4',shortLabel:'SWITCH MATRIX',defaults:Object.fromEntries(Array.from({length:4},(_,row)=>Array.from({length:4},(_,column)=>[`cell${row+1}${column+1}`,false])).flat())},
  audioMixer:{label:'AUDIO MIXER · 6 CH',shortLabel:'AUDIO MIX',defaults:{gain1:.8,gain2:.68,gain3:.56,gain4:.44,gain5:.34,gain6:.26}}
};
const modulePaletteMeta={
  '4051':{code:'CD4051',detail:'MUX 8:1',kind:'chip',tone:'brown'},
  '4066':{code:'CD4066',detail:'4× SWITCH',kind:'chip',tone:'indigo'},
  logic:{code:'HIGH/LOW',detail:'FIXED LOGIC',kind:'box',tone:'red'},
  buttons:{code:'4 BUTTONS',detail:'PUSH · TOGGLE · IN',kind:'box',tone:'orange'},
  gateTrigger:{code:'GATE → TRIG',detail:'4× WIDTH',kind:'box',tone:'trigger'},
  leds:{code:'8 LEDS',detail:'HIGH MONITOR',kind:'box',tone:'led'},
  diodeOr:{code:'DIODE OR',detail:'8 → 1',kind:'box',tone:'diode'},
  r2rDac:{code:'R-2R DAC',detail:'8-BIT → CV',kind:'box',tone:'dac'},
  attenuator:{code:'4× ATTEN',detail:'IN · LEVEL · OUT',kind:'box',tone:'violet'},
  buffer:{code:'4× BUFFER',detail:'4 × (1→4)',kind:'box',tone:'navy'},
  and:{code:'AND',detail:'A · B',kind:'box',tone:'blue'},
  or:{code:'OR',detail:'A + B',kind:'box',tone:'green'},
  not:{code:'NOT',detail:'¬ IN',kind:'box',tone:'gray'},
  nand:{code:'NAND',detail:'¬(A · B)',kind:'box',tone:'burgundy'},
  xor:{code:'XOR',detail:'A ⊕ B',kind:'box',tone:'cyan'},
  clock:{code:'CLOCK',detail:'VARIABLE',kind:'box',tone:'cyan'},
  '4040':{code:'CD4040',detail:'DIVIDER',kind:'chip',tone:'gray'},
  '4015':{code:'CD4015',detail:'DUAL 4-BIT',kind:'chip',tone:'indigo'},
  '4017':{code:'CD4017',detail:'10 STEPS',kind:'chip',tone:'olive'},
  '4093':{code:'CD4093',detail:'4× OSC',kind:'chip',tone:'burgundy'},
  '40106':{code:'CD40106',detail:'6× OSC',kind:'chip',tone:'teal'},
  cvMixer:{code:'CV MIX',detail:'8 CHANNELS',kind:'box',tone:'blue'},
  matrixMixer:{code:'MATRIX',detail:'MIXER 4×4',kind:'box',tone:'matrix'},
  switchMatrix:{code:'SWITCH',detail:'MATRIX 4×4',kind:'box',tone:'switchmatrix'},
  audioMixer:{code:'AUDIO',detail:'6 CH MIX',kind:'box',tone:'orange'}
};
const initialBuilder={modules:[],nextModule:1};
const builder=cloneData(initialBuilder);
let simulationEpoch=performance.now()/1000;
function simulationTime(){return state.simulationPaused?state.pausedSimulationTime:Math.max(0,performance.now()/1000-simulationEpoch);}

function cloneData(value){return JSON.parse(JSON.stringify(value));}
function defaultBaseTemplate(){
  return {
    version:6,name:'base',updatedAt:'2026-08-24T00:00:00.000Z',scopeTarget:'silence',scopeTargets:[],userCables:[],controls:{masterLevel:.58,scopeTimeDiv:.05,scopeWidth:470,scopeHeight:225},
    builder:{
      modules:[
        {id:'u1',type:'clock',x:70,y:78,params:moduleDefaults('clock')},
        {id:'u2',type:'4040',x:340,y:72,params:moduleDefaults('4040')},
        {id:'u3',type:'audioMixer',x:710,y:78,params:moduleDefaults('audioMixer')}
      ],
      nextModule:4
    }
  };
}
function canonicalPatchTemplate(name,modules,userCables,scopeTargets,controls={}){
  const numericIds=modules.map(module=>Number(String(module.id).replace(/^u/,''))||0),normalizedTargets=[...new Set(scopeTargets)].slice(-6);
  return {version:6,name,updatedAt:'2026-08-25T00:00:00.000Z',scopeTarget:normalizedTargets.at(-1)||'silence',scopeTargets:normalizedTargets,userCables,controls:{masterLevel:.5,scopeTimeDiv:.05,scopeWidth:560,scopeHeight:260,...controls},builder:{modules,nextModule:Math.max(0,...numericIds)+1}};
}
function defaultLearningTemplates(){
  const firstPulse=canonicalPatchTemplate('01 · Primer pulso',[
    {id:'u1',type:'clock',x:45,y:75,params:{...moduleDefaults('clock'),freq:2,shape:.2,lfoMode:true}},
    {id:'u2',type:'logic',x:330,y:95,params:moduleDefaults('logic')},
    {id:'u3',type:'leds',x:45,y:390,params:{...moduleDefaults('leds'),color:'green'}}
  ],[['u1.out','u3.in1'],['u2.high','u3.in2'],['u2.low','u3.in3']],['u2.low','u2.high','u1.out'],{scopeTimeDiv:.1});

  const binaryDivisions=canonicalPatchTemplate('02 · Divisiones binarias',[
    {id:'u1',type:'clock',x:45,y:75,params:{...moduleDefaults('clock'),freq:128,shape:.5,lfoMode:false}},
    {id:'u2',type:'4040',x:330,y:70,params:moduleDefaults('4040')},
    {id:'u3',type:'leds',x:700,y:85,params:{...moduleDefaults('leds'),color:'amber'}},
    {id:'u4',type:'audioMixer',x:45,y:440,params:{...moduleDefaults('audioMixer'),gain1:.5,gain2:.34,gain3:.22,gain4:0,gain5:0,gain6:0}}
  ],[
    ['u1.out','u2.clock'],...Array.from({length:8},(_,index)=>[`u2.q${index+1}`,`u3.in${index+1}`]),
    ['u2.q1','u4.in1'],['u2.q3','u4.in2'],['u2.q5','u4.in3']
  ],['u1.out','u2.q1','u2.q2','u2.q3','u2.q4','u2.q5'],{scopeTimeDiv:.01});

  const gateSequencer=canonicalPatchTemplate('03 · Secuenciador de gates',[
    {id:'u1',type:'clock',x:45,y:70,params:{...moduleDefaults('clock'),freq:5,shape:.5,lfoMode:true}},
    {id:'u2',type:'4017',x:330,y:65,params:moduleDefaults('4017')},
    {id:'u3',type:'buttons',x:750,y:75,params:{...moduleDefaults('buttons'),toggleMode:true,signalMode:true,toggle1:true,toggle2:false,toggle3:true,toggle4:true}},
    {id:'u4',type:'diodeOr',x:45,y:430,params:moduleDefaults('diodeOr')},
    {id:'u5',type:'and',x:590,y:455,params:moduleDefaults('and')},
    {id:'u6',type:'4093',x:45,y:750,params:{...moduleDefaults('4093'),oscA:220}},
    {id:'u7',type:'leds',x:650,y:775,params:{...moduleDefaults('leds'),color:'red'}},
    {id:'u8',type:'audioMixer',x:45,y:1110,params:{...moduleDefaults('audioMixer'),gain1:.75,gain2:0,gain3:0,gain4:0,gain5:0,gain6:0}}
  ],[
    ['u1.out','u2.clock'],['u1.out','u5.a'],
    ...Array.from({length:4},(_,index)=>[`u2.q${index}`,`u3.in${index+1}`]),...Array.from({length:4},(_,index)=>[`u3.out${index+1}`,`u4.in${index+1}`]),
    ['u4.out','u5.b'],['u5.out','u6.gateA'],['u6.oscA','u8.in1'],
    ...Array.from({length:8},(_,index)=>[`u2.q${index}`,`u7.in${index+1}`])
  ],['u1.out','u2.q0','u2.q1','u4.out','u5.out','u6.oscA'],{scopeTimeDiv:.02});

  const selector4051=canonicalPatchTemplate('04 · Selector CD4051',[
    {id:'u1',type:'clock',x:45,y:70,params:{...moduleDefaults('clock'),freq:8,shape:.5,lfoMode:true}},
    {id:'u2',type:'4040',x:330,y:65,params:moduleDefaults('4040')},
    {id:'u3',type:'40106',x:700,y:70,params:{...moduleDefaults('40106'),osc1:110,osc2:165,osc3:220,osc4:330,osc5:440,osc6:660}},
    {id:'u4',type:'4051',x:45,y:430,params:moduleDefaults('4051')},
    {id:'u5',type:'buffer',x:570,y:455,params:moduleDefaults('buffer')},
    {id:'u6',type:'audioMixer',x:45,y:810,params:{...moduleDefaults('audioMixer'),gain1:.72,gain2:0,gain3:0,gain4:0,gain5:0,gain6:0}},
    {id:'u7',type:'leds',x:520,y:820,params:{...moduleDefaults('leds'),color:'blue'}}
  ],[
    ['u1.out','u2.clock'],['u2.q1','u4.selectA'],['u2.q2','u4.selectB'],['u2.q3','u4.selectC'],
    ...Array.from({length:6},(_,index)=>[`u3.osc${index+1}`,`u4.ch${index}`]),['u2.q4','u4.ch6'],
    ['u4.common','u5.in1'],['u5.out1a','u6.in1'],['u5.out1b','u7.in5'],
    ...Array.from({length:4},(_,index)=>[`u2.q${index+1}`,`u7.in${index+1}`])
  ],['u2.q1','u2.q2','u2.q3','u4.common','u5.out1a','u6.out'],{scopeTimeDiv:.02});

  const rhythmMatrix=canonicalPatchTemplate('05 · Matriz de ritmos',[
    {id:'u1',type:'clock',x:45,y:70,params:{...moduleDefaults('clock'),freq:12,shape:.5,lfoMode:true}},
    {id:'u2',type:'4040',x:330,y:65,params:moduleDefaults('4040')},
    {id:'u3',type:'switchMatrix',x:720,y:70,params:{...moduleDefaults('switchMatrix'),cell11:true,cell23:true,cell34:true,cell42:true}},
    {id:'u4',type:'matrixMixer',x:45,y:430,params:{...moduleDefaults('matrixMixer'),gain11:1,gain21:.5,gain22:1,gain32:.5,gain33:1,gain43:.5,gain14:.5,gain44:1}},
    {id:'u5',type:'40106',x:680,y:455,params:{...moduleDefaults('40106'),osc1:95,osc2:143,osc3:214,osc4:321}},
    {id:'u6',type:'leds',x:45,y:900,params:{...moduleDefaults('leds'),color:'amber'}},
    {id:'u7',type:'audioMixer',x:650,y:920,params:{...moduleDefaults('audioMixer'),gain1:.38,gain2:.33,gain3:.28,gain4:.23,gain5:0,gain6:0}}
  ],[
    ['u1.out','u2.clock'],...Array.from({length:4},(_,index)=>[`u2.q${index+1}`,`u3.row${index+1}`]),...Array.from({length:4},(_,index)=>[`u3.col${index+1}`,`u4.in${index+1}`]),
    ...Array.from({length:4},(_,index)=>[`u4.out${index+1}`,`u5.cv${index+1}`]),...Array.from({length:4},(_,index)=>[`u5.osc${index+1}`,`u7.in${index+1}`]),
    ...Array.from({length:4},(_,index)=>[`u4.out${index+1}`,`u6.in${index+1}`]),...Array.from({length:4},(_,index)=>[`u2.q${index+1}`,`u6.in${index+5}`])
  ],['u2.q1','u2.q2','u4.out1','u4.out2','u5.osc1','u5.osc2'],{scopeTimeDiv:.02,scopeWidth:620,scopeHeight:300});

  return [firstPulse,binaryDivisions,gateSequencer,selector4051,rhythmMatrix];
}
function defaultMelodiesAndRhythmsTemplate(){
  const modules=[
    {id:'u1',type:'clock',x:24,y:55,params:{freq:10,shape:.5,lfoMode:true}},
    {id:'u2',type:'4040',x:291,y:58,params:{}},
    {id:'u3',type:'audioMixer',x:710,y:78,params:{gain1:.8,gain2:.68,gain3:.9171428571428573,gain4:.44,gain5:.34,gain6:.26}},
    {id:'u4',type:'4017',x:527,y:342,params:{}},
    {id:'u7',type:'4051',x:746,y:340,params:{}},
    {id:'u10',type:'40106',x:508,y:738,params:{osc1:1800,osc2:1,osc3:89,osc4:137,osc5:211,osc6:347,lfoMode:false}},
    {id:'u14',type:'4093',x:24,y:359,params:{oscA:150.91666666666688,oscB:1800,oscC:173,oscD:61,lfoMode:false}},
    {id:'u15',type:'gateTrigger',x:28,y:648,params:{pulse1:15.525000000000006,pulse2:21.749999999999996,pulse3:20,pulse4:20}},
    {id:'u16',type:'not',x:279,y:911,params:{}}
  ];
  const userCables=[
    ['u1.out','u2.clock'],
    ['u4.q1','u7.ch0'],['u4.q2','u7.ch1'],['u4.q3','u7.ch2'],['u4.q4','u7.ch3'],
    ['u4.q6','u7.ch5'],['u4.q8','u7.ch7'],['u7.common','u4.reset'],
    ['u2.q2','u7.selectA'],['u2.q3','u7.selectB'],['u4.q0','u3.in1'],
    ['u4.q9','u7.ch6'],['u4.q7','u7.ch4'],['u2.q6','u7.selectC'],
    ['u10.osc1','u4.clock'],['u15.out1','u14.gateA'],['u14.oscA','u3.in2'],
    ['u2.q2','u15.in1'],['u2.q4','u16.in'],['u16.out','u15.in2'],
    ['u15.out2','u14.gateB'],['u14.oscB','u3.in3']
  ];
  const scopeTargets=['u14.oscA','u2.q2','u2.q4','u16.out','u15.out2','u14.oscB'];
  return {version:6,name:'melodias 5ta y ritmitos',updatedAt:'2026-08-26T14:03:29.324Z',scopeTarget:'u14.oscB',scopeTargets,userCables,controls:{masterLevel:.58,scopeTimeDiv:.05,scopeWidth:900,scopeHeight:406},builder:{modules,nextModule:17}};
}
function defaultSabrosoTemplate(){
  const modules=[
    {id:'u1',type:'clock',x:70,y:78,params:{freq:7.897249999999962,shape:.5,lfoMode:true}},
    {id:'u2',type:'4040',x:252,y:66,params:{}},
    {id:'u3',type:'audioMixer',x:710,y:78,params:{gain1:.6000000000000001,gain2:1,gain3:.56,gain4:.44,gain5:.34,gain6:.26}},
    {id:'u5',type:'xor',x:575,y:304,params:{}},
    {id:'u6',type:'gateTrigger',x:766,y:440,params:{pulse1:15.524999999999999,pulse2:19.674999999999997,pulse3:20,pulse4:20}},
    {id:'u7',type:'4093',x:109,y:422,params:{oscA:1207.375,oscB:1800,oscC:60.96666666666667,oscD:45.975,lfoMode:false}},
    {id:'u8',type:'not',x:830,y:327,params:{}}
  ];
  const userCables=[
    ['u1.out','u2.clock'],['u2.q1','u5.a'],['u7.oscA','u3.in1'],
    ['u5.out','u6.in1'],['u6.out1','u7.gateA'],['u2.q3','u5.b'],
    ['u6.out2','u7.gateD'],['u7.oscD','u3.in2'],['u2.q2','u8.in'],
    ['u8.out','u6.in2'],['u7.oscB','u7.cvA'],['u7.oscC','u3.in3'],
    ['u2.q4','u7.gateC']
  ];
  const scopeTargets=['u7.oscC','u2.q4','u2.q6','u2.q7','u2.q5'];
  return {version:6,name:'sabroso',updatedAt:'2026-08-26T14:25:36.607Z',scopeTarget:'u2.q5',scopeTargets,userCables,controls:{masterLevel:.9466666666666665,scopeTimeDiv:.1,scopeWidth:830,scopeHeight:404},builder:{modules,nextModule:11}};
}
function defaultChained4017Template(){
  const modules=[
    {id:'u1',type:'clock',x:24,y:365,params:{freq:7.003000000000005,shape:.5,lfoMode:true}},
    {id:'u6',type:'4017',x:229,y:300,params:{}},
    {id:'u7',type:'4017',x:235,y:621,params:{}},
    {id:'u10',type:'and',x:24,y:630,params:{}},
    {id:'u12',type:'leds',x:609,y:501,params:{color:'red'}},
    {id:'u13',type:'leds',x:617,y:749,params:{color:'green'}}
  ];
  const userCables=[
    ['u1.out','u6.clock'],['u1.out','u10.a'],['u10.out','u7.clock'],
    ['u6.q0','u7.reset'],['u6.q9','u10.b'],['u6.q9','u6.clockEnable'],['u7.q9','u6.reset'],
    ...Array.from({length:8},(_,index)=>[`u6.q${index+1}`,`u12.in${index+1}`]),
    ...Array.from({length:8},(_,index)=>[`u7.q${index+1}`,`u13.in${index+1}`])
  ];
  return {version:6,name:'4017-en-cadena',updatedAt:'2026-08-26T16:39:44.036Z',scopeTarget:'silence',scopeTargets:[],userCables,controls:{masterLevel:.58,scopeTimeDiv:.05,scopeWidth:900,scopeHeight:378},builder:{modules,nextModule:14}};
}
function defaultRunglerTemplate(){
  const modules=[
    {id:'u1',type:'40106',x:45,y:70,params:{...moduleDefaults('40106'),osc1:10,osc2:334}},
    {id:'u2',type:'xor',x:650,y:105,params:moduleDefaults('xor')},
    {id:'u3',type:'4015',x:45,y:440,params:moduleDefaults('4015')},
    {id:'u4',type:'r2rDac',x:470,y:450,params:moduleDefaults('r2rDac')},
    {id:'u5',type:'buffer',x:45,y:740,params:moduleDefaults('buffer')},
    {id:'u6',type:'attenuator',x:586,y:695.2,params:{...moduleDefaults('attenuator'),gain1:.55,gain2:.38,gain3:0,gain4:0}},
    {id:'u8',type:'audioMixer',x:534.4,y:1018.4,params:{...moduleDefaults('audioMixer'),gain1:.55,gain2:.24428623744419642,gain3:.25,gain4:.2,gain5:0,gain6:0}}
  ];
  const userCables=[
    ['u1.osc1','u5.in1'],['u5.out1a','u3.clockA'],['u5.out1b','u3.clockB'],
    ['u1.osc2','u5.in2'],['u5.out2a','u2.a'],['u5.out2b','u8.in2'],
    ['u3.qB4','u5.in3'],['u5.out3a','u2.b'],['u5.out3b','u4.b5'],
    ['u2.out','u3.dataA'],['u3.qA4','u3.dataB'],['u3.qB2','u4.b7'],['u3.qB3','u4.b6'],
    ['u4.out','u5.in4'],['u5.out4a','u6.in1'],['u5.out4b','u6.in2'],['u6.out1','u1.cv1'],['u6.out2','u1.cv2']
  ];
  const scopeTargets=['u1.osc1','u1.osc2','u3.qB2','u3.qB3','u3.qB4','u4.out'];
  return {version:6,name:'Rungler',updatedAt:'2026-08-28T23:19:11.401Z',scopeTarget:'u4.out',scopeTargets,userCables,controls:{masterLevel:.48,scopeTimeDiv:.002,scopeWidth:620,scopeHeight:300,scopeX:null,scopeY:null},builder:{modules,nextModule:9}};
}
function defaultTemplates(){return [defaultBaseTemplate(),...defaultLearningTemplates(),defaultMelodiesAndRhythmsTemplate(),defaultSabrosoTemplate(),defaultChained4017Template(),defaultRunglerTemplate()];}
function builderSnapshot(){return cloneData(builder);}
function normalizedCanvasModules(snapshot){
  const boards=snapshot?.boards||[],legacy=boards.length>0;
  return cloneData(snapshot?.modules||[]).map(module=>{
    const x=Number(module.x),y=Number(module.y),boardIndex=Math.max(0,boards.findIndex(board=>board.id===module.boardId)),normalized={...module,x:Number.isFinite(x)?x:45,y:(Number.isFinite(y)?y:78)+(legacy?boardIndex*333:0)};
    delete normalized.boardId;return normalized;
  });
}
function restoreBuilder(snapshot){
  clearMomentaryButtonRuntime();
  builder.modules=normalizedCanvasModules(snapshot);
  builder.nextModule=snapshot?.nextModule||Math.max(0,...builder.modules.map(module=>Number(String(module.id).replace(/^u/,''))||0))+1;
  renderBuilder({redraw:false});
}
function resetBuilder(){restoreBuilder(initialBuilder);}

function patchSnapshot(label){
  return {
    label,scopeTarget:state.scopeTarget,scopeTargets:[...state.scopeTargets],templateName:state.templateName,
    userCables:state.userCables.map(c=>[...c]),controls:Object.fromEntries(patchControlKeys.map(key=>[key,state[key]])),builder:builderSnapshot()
  };
}
function updateUndoButton(){
  const button=$('#undoBtn'); if(!button)return;
  button.disabled=!undoStack.length;
  button.title=undoStack.length?`Deshacer: ${undoStack.at(-1).label}`:'No hay cambios para deshacer';
}
function pushHistory(label){ undoStack.push(patchSnapshot(label)); if(undoStack.length>50)undoStack.shift(); updateUndoButton(); }
function undo(){
  const snapshot=undoStack.pop();
  if(!snapshot){announce('No hay cambios para deshacer.');return;}
  state.scopeTarget=snapshot.scopeTarget||'silence';state.scopeTargets=normalizeScopeTargets(snapshot.scopeTargets||[state.scopeTarget]);state.templateName=snapshot.templateName||null;state.userCables=snapshot.userCables.map(c=>[...c]);
  Object.assign(state,snapshot.controls);restoreBuilder(snapshot.builder||builderSnapshot());resetSignalRuntime();resetLogicAnalyzer();clearSelection(); clearCableSelection(); clearCablePreview();
  $('#patchTitle').textContent=state.templateName?`Template · ${state.templateName}`:'Laboratorio vacío';
  rememberSelectedTemplate(state.templateName);renderTemplateOptions(state.templateName||'base');
  updateScopeLabel();
  syncControls(); drawCables(); updateUndoButton(); announce(`Deshacer: ${snapshot.label}.`);
}

function allCables(){
  return state.userCables.map((x,i)=>({from:x[0],to:x[1],index:i}));
}
const {SignalEngine,isHighImpedance,isUnknown: isUnknownSignal,signalNumber,logicLevel,portDefinitions}=globalThis.LunettaSignalEngine;
const {AudioDiagnosticsAccumulator}=globalThis.LunettaAudioRenderer;
const signalEngine=new SignalEngine();
const divider4040PortPattern=/^q(?:10|[1-9])$/;
const logicGateTypes=new Set(['and','or','not','nand','xor']);
const visualOutputFrames=[];
const visualOutputIntervals=[];
const audioVisualCheckpointRate=20;
let appliedVisualOutputFrame=null;
let lastAudioPatchSignature='';
function clearVisualOutputFrames(){visualOutputFrames.length=0;appliedVisualOutputFrame=null;}
function audioPatchData(){return {modules:builder.modules.map(module=>({id:module.id,type:module.type,params:cloneData(module.params||{}),...(module.portDefinitions?{portDefinitions:cloneData(module.portDefinitions)}:{}),...(module.bridges?{bridges:cloneData(module.bridges)}:{})})),cables:state.userCables.map(cable=>[...cable])};}
function postAudioMessage(message){if(state.audioBackend==='worklet'&&state.processor?.port)state.processor.port.postMessage(message);}
function publishAudioPatch({force=false}={}){
  const patch=audioPatchData(),signature=JSON.stringify(patch);if(!force&&signature===lastAudioPatchSignature)return false;
  lastAudioPatchSignature=signature;state.audioRevision++;postAudioMessage({type:'patch',revision:state.audioRevision,...patch});return true;
}
function publishAudioModuleParams(module){
  if(!module)return;lastAudioPatchSignature=JSON.stringify(audioPatchData());postAudioMessage({type:'params',moduleId:module.id,params:cloneData(module.params||{})});
}
function syncSignalEnginePatch(){signalEngine.setPatch(builder.modules,state.userCables);publishAudioPatch();}
function connectionFor(input){return signalEngine.sourceFor(input);}
function connectionsFor(port){return signalEngine.connectionsFor(port);}
function setMomentaryButton(port,pressed){signalEngine.setMomentaryButton(port,pressed);postAudioMessage({type:'momentary',port,pressed});}
function clearMomentaryButtonRuntime(moduleId=null){signalEngine.clearMomentaryButtons(moduleId);postAudioMessage({type:'clearMomentary',moduleId});}
function withSignalContext(context,callback){return signalEngine.withContext(context,callback);}
function resetSignalRuntime(context=null){signalEngine.resetRuntime(context);}
function syncSignalRuntime(sourceContext,targetContext){signalEngine.syncRuntime(sourceContext,targetContext);}
function exportSignalRuntime(context){return signalEngine.exportRuntime(context);}
function importSignalRuntime(snapshot,context){return signalEngine.importRuntime(snapshot,context);}
function dynamicPortInfo(id){return signalEngine.portInfo(id);}
function freqOfOutput(id){return signalEngine.frequency(id);}
function signal(id,t){return signalEngine.signal(id,t);}
function signalIntervals(ids,t,results){return signalEngine.signalIntervals(ids,t,results);}
syncSignalEnginePatch();
function escapeHtml(value){return String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));}
function renderModulePalette(){
  const palette=$('#modulePalette');if(!palette)return;
  palette.innerHTML=Object.entries(moduleCatalog).map(([type,spec])=>{
    const meta=modulePaletteMeta[type];
    return `<button class="module-card" draggable="true" data-module-type="${type}" aria-label="Agregar o arrastrar ${escapeHtml(spec.label)}" title="Arrastrar al canvas o hacer clic para agregar"><span class="module-card-preview ${meta.kind} palette-${meta.tone}"><b>${escapeHtml(meta.code)}</b><small>${escapeHtml(meta.detail)}</small></span><span class="module-card-name">${escapeHtml(spec.shortLabel)}</span></button>`;
  }).join('');
}
function builderJack(module,port,label,kind='input',vertical=false){
  const jack=`<button class="jack ${kind}" data-port="${module.id}.${port}" data-kind="${kind}" title="${escapeHtml(label)}"></button>`;
  return `<div class="builder-port${vertical?' vertical':''}">${kind==='output'||kind==='io'?`<span>${escapeHtml(label)}</span>${jack}`:`${jack}<span>${escapeHtml(label)}</span>`}</div>`;
}
const oscillatorFrequencyRanges={audio:{min:1,max:1800,label:'AUDIO'},lfo:{min:.01,max:10,label:'LFO'}};
function oscillatorFrequencyRange(module){return module.params.lfoMode?oscillatorFrequencyRanges.lfo:oscillatorFrequencyRanges.audio;}
function oscillatorFrequencyParams(module){
  if(module.type==='clock')return ['freq'];
  if(module.type==='4093')return ['oscA','oscB','oscC','oscD'];
  if(module.type==='40106')return ['osc1','osc2','osc3','osc4','osc5','osc6'];
  return [];
}
function mapFrequencyRange(value,fromRange,toRange){
  const normalized=Math.max(0,Math.min(1,(Number(value)-fromRange.min)/(fromRange.max-fromRange.min)));
  return toRange.min+normalized*(toRange.max-toRange.min);
}
function formatFrequency(value){
  const rounded=Math.round(Number(value)*100)/100;
  return Number.isInteger(rounded)?String(rounded):rounded.toFixed(2).replace(/0+$/,'').replace(/\.$/,'');
}
function builderKnob(module,param,label,min,max,unit='Hz'){
  const value=module.params[param],fineStep=unit==='Hz'?(min<1?.01:1):0,fine=fineStep?` data-fine-step="${fineStep}" title="Shift + arrastre o rueda: ajuste fino de ${fineStep} Hz"`:'',readValue=unit==='%'?Math.round(value*100):unit==='Hz'?formatFrequency(value):Math.round(value);
  return `<div class="knob-wrap"><div class="knob smallknob" data-module-id="${module.id}" data-param="${param}" data-min="${min}" data-max="${max}" data-value="${value}"${fine}><i></i></div><span>${escapeHtml(label)}</span><b data-read-module="${module.id}" data-read-param="${param}" data-unit="${unit}">${readValue} ${unit}</b></div>`;
}
function oscillatorRangeSelector(module){
  const lfo=Boolean(module.params.lfoMode),range=oscillatorFrequencyRange(module);
  return `<div class="osc-range-selector"><b class="${lfo?'':'active'}">AUDIO</b><button class="range-mode-switch${lfo?' is-lfo':''}" type="button" role="switch" data-toggle-osc-range="${module.id}" aria-checked="${lfo}" aria-label="Cambiar entre rango audio y LFO"><span></span></button><b class="${lfo?'active':''}">LFO</b><small>${range.min}–${range.max} Hz</small></div>`;
}
function builderFader(module,param,label){
  const value=module.params[param];
  return `<div class="mix-strip"><button class="jack input" data-port="${module.id}.in${label}" data-kind="input"></button><div class="mini-fader" data-module-id="${module.id}" data-param="${param}" data-value="${value}"></div><b>${label}</b></div>`;
}
const builderChipTypes=new Set(['4051','4066','4040','4015','4017','4093','40106']);
function builderDipBank(module,ports){return ports.map(([port,label,kind='input'])=>builderJack(module,port,label,kind)).join('');}
function builderDipCore(module,title,subtitle,tone,leftPorts,rightPorts,extra=''){
  return `<div class="builder-dip-layout builder-dip-${module.type}"><div class="builder-dip-bank left-bank">${builderDipBank(module,leftPorts)}</div><div class="builder-dip-chip ${tone}"><div class="notch"></div><div class="pins leftpins"></div><div class="pins rightpins"></div><div class="chip-title">${escapeHtml(title)}</div><div class="chip-sub">${escapeHtml(subtitle)}</div></div><div class="builder-dip-bank right-bank">${builderDipBank(module,rightPorts)}</div></div>${extra}`;
}
function oscillatorPanel(module,label,tone,content,extraClass=''){
  const collapsed=Boolean(module.oscPanelCollapsed),action=collapsed?'MOSTRAR':'OCULTAR';
  return `<div class="module rc-module builder-rc-module ${extraClass}${collapsed?' osc-panel-collapsed':''}"><div class="module-tag ${tone}"><span>${escapeHtml(label)}</span><button class="osc-panel-toggle" data-toggle-osc-panel="${module.id}" aria-expanded="${!collapsed}" title="${action.toLowerCase()} controles de osciladores">${action}</button></div><div class="osc-panel-content"${collapsed?' hidden':''}>${content}</div></div>`;
}
function builderLogicGate(module){
  const inputs=module.type==='not'?[['in','IN']]:[['a','A'],['b','B']];
  return `<div class="logic-gate-layout"><div class="gate-inputs">${inputs.map(([port,label])=>builderJack(module,port,label)).join('')}</div><div class="logic-gate-symbol">${module.type.toUpperCase()}</div><div class="gate-output">${builderJack(module,'out','OUT','output')}</div></div><div class="gate-default-note">INPUT${inputs.length>1?'S':''} SIN CABLE = LOW</div>`;
}
function builderButtons(module){
  const pullUp=Boolean(module.params.pullUp),toggleMode=Boolean(module.params.toggleMode),signalMode=Boolean(module.params.signalMode),defaultLevel=pullUp?'HIGH':'LOW',activeLevel=signalMode?'IN N':pullUp?'LOW':'HIGH';
  const channels=Array.from({length:4},(_,index)=>{
    const channel=index+1,port=`${module.id}.out${channel}`,active=toggleMode&&Boolean(module.params[`toggle${channel}`]);
    return `<div class="logic-button-channel"><div class="button-signal-input${signalMode?' is-active':''}">${builderJack(module,`in${channel}`,`IN ${channel}`,'input',true)}</div><button class="logic-push-button${active?' is-pressed':''}" data-momentary-port="${port}" data-button-module="${module.id}" data-button-channel="${channel}" aria-label="${toggleMode?'Toggle':'Pulsador'} ${channel}" aria-pressed="${active}"><span>${channel}</span></button>${builderJack(module,`out${channel}`,`OUT ${channel}`,'output',true)}</div>`;
  }).join('');
  return `<div class="button-selectors"><div class="button-pull-selector"><b class="${pullUp?'':'active'}">PULL-DOWN</b><button class="pull-mode-switch${pullUp?' is-up':''}" type="button" role="switch" data-toggle-button-pull="${module.id}" aria-checked="${pullUp}" aria-label="Cambiar entre pull-down y pull-up"><span></span></button><b class="${pullUp?'active':''}">PULL-UP</b></div><div class="button-behavior-selector"><b class="${toggleMode?'':'active'}">PULSADOR</b><button class="behavior-mode-switch${toggleMode?' is-toggle':''}" type="button" role="switch" data-toggle-button-behavior="${module.id}" aria-checked="${toggleMode}" aria-label="Cambiar entre pulsador y toggle"><span></span></button><b class="${toggleMode?'active':''}">TOGGLE</b></div><div class="button-source-selector"><b class="${signalMode?'':'active'}">INTERNO</b><button class="source-mode-switch${signalMode?' is-signal':''}" type="button" role="switch" data-toggle-button-source="${module.id}" aria-checked="${signalMode}" aria-label="Cambiar entre nivel interno y señal de entrada"><span></span></button><b class="${signalMode?'active':''}">SEÑAL</b></div></div><div class="button-level-note">LIBRE = ${defaultLevel} · ACTIVO = ${activeLevel}</div><div class="logic-button-grid">${channels}</div>`;
}
function builderGateTrigger(module){
  const channels=Array.from({length:4},(_,index)=>{const channel=index+1;return `<div class="gate-trigger-channel"><b>CH ${channel}</b>${builderJack(module,`in${channel}`,`GATE ${channel}`,'input',true)}${builderKnob(module,`pulse${channel}`,'WIDTH',1,250,'ms')}${builderJack(module,`out${channel}`,`TRIG ${channel}`,'output',true)}</div>`;}).join('');
  return `<div class="gate-trigger-grid">${channels}</div><div class="gate-trigger-note">FLANCO ↑ → PULSO 1–250 ms · NO RETRIGGER MIENTRAS GATE SIGA HIGH</div>`;
}
const ledMonitorColors={red:'ROJO',green:'VERDE',amber:'ÁMBAR',blue:'AZUL'};
function normalizedLedColor(color){return color in ledMonitorColors?color:'red';}
function builderLedMonitor(module){
  const color=normalizedLedColor(module.params.color),channels=Array.from({length:8},(_,index)=>{const channel=index+1,port=`${module.id}.in${channel}`;return `<div class="led-monitor-channel">${builderJack(module,`in${channel}`,`IN ${channel}`,'input',true)}<span class="monitor-led" data-led-port="${port}" role="img" aria-label="LED ${channel}"></span><b>${channel}</b></div>`;}).join('');
  const options=Object.entries(ledMonitorColors).map(([value,label])=>`<option value="${value}"${value===color?' selected':''}>${label}</option>`).join('');
  return `<div class="led-monitor-panel led-color-${color}"><label class="led-color-selector">COLOR <select data-led-color-module="${module.id}" aria-label="Color de los LEDs">${options}</select></label><div class="led-monitor-grid">${channels}</div><div class="led-monitor-note">8 ENTRADAS LÓGICAS · HIGH = LED ENCENDIDO</div></div>`;
}
function builderDiodeOr(module){
  const inputs=Array.from({length:8},(_,index)=>{const channel=index+1;return `<div class="diode-or-channel">${builderJack(module,`in${channel}`,`IN ${channel}`,'input',true)}<span class="diode-symbol" aria-hidden="true">▷│</span></div>`;}).join('');
  return `<div class="diode-or-inputs">${inputs}</div><div class="diode-or-bus"><span>DIODES</span><i></i><b>OR</b><i></i></div><div class="diode-or-output">${builderJack(module,'out','OR OUT','output',true)}</div><div class="diode-or-note">HIGH EN CUALQUIER INPUT = HIGH · SIN SUMA DE AMPLITUD</div>`;
}
function builderR2rDac(module){
  const bits=Array.from({length:8},(_,index)=>7-index).map(bit=>`<div class="r2r-bit">${builderJack(module,`b${bit}`,`B${bit}`,'input',true)}<span class="monitor-led" data-led-port="${module.id}.b${bit}" role="img" aria-label="Bit ${bit}"></span><b>${bit===7?'MSB':bit===0?'LSB':`×${Math.pow(2,bit)}`}</b></div>`).join('');
  return `<div class="r2r-grid">${bits}</div><div class="r2r-ladder" aria-hidden="true"><span>R</span><i></i><span>2R</span><i></i><span>R</span><i></i><span>2R</span></div><div class="r2r-output">${builderJack(module,'out','CV OUT · 0…1','output',true)}</div><div class="r2r-note">B7 = MSB · B0 = LSB · CÓDIGO / 255 · MODELO IDEAL</div>`;
}
function builderAttenuator(module){
  const channels=Array.from({length:4},(_,index)=>{
    const channel=index+1;
    return `<div class="attenuator-channel"><b>CH ${channel}</b>${builderJack(module,`in${channel}`,'IN','input',true)}${builderKnob(module,`gain${channel}`,'LEVEL',0,1,'%')}${builderJack(module,`out${channel}`,'OUT','output',true)}</div>`;
  }).join('');
  return `<div class="attenuator-grid">${channels}</div><div class="attenuator-note">4 CANALES INDEPENDIENTES · 0–100 % · SIN MEZCLA</div>`;
}
function builderBuffer(module){
  const channels=Array.from({length:4},(_,index)=>{
    const channel=index+1;
    const outputs=['A','B','C','D'].map(branch=>builderJack(module,`out${channel}${branch.toLowerCase()}`,`OUT ${channel}${branch}`,'output',true)).join('');
    return `<div class="buffer-channel"><b>CH ${channel}</b><div class="buffer-input">${builderJack(module,`in${channel}`,`IN ${channel}`,'input',true)}</div><span class="buffer-arrow">→</span><div class="buffer-outputs">${outputs}</div></div>`;
  }).join('');
  return `<div class="buffer-grid">${channels}</div><div class="buffer-note">4 CANALES INDEPENDIENTES · CADA IN ALIMENTA 4 OUT</div>`;
}
function builderMatrixMixer(module){
  const outputs=Array.from({length:4},(_,index)=>builderJack(module,`out${index+1}`,`OUT ${index+1}`,'output',true)).join(''),rows=Array.from({length:4},(_,inputIndex)=>{
    const input=inputIndex+1,levels=Array.from({length:4},(_,outputIndex)=>builderKnob(module,`gain${input}${outputIndex+1}`,`${input}→${outputIndex+1}`,0,1,'%')).join('');
    return `<div class="matrix-mixer-row"><b>IN ${input}</b>${builderJack(module,`in${input}`,`IN ${input}`,'input',true)}<div class="matrix-mixer-levels">${levels}</div></div>`;
  }).join('');
  return `<div class="matrix-mixer-outputs"><span>TO</span>${outputs}</div><div class="matrix-mixer-grid">${rows}</div><div class="matrix-note">16 ENVÍOS ATENUADOS · CV 0…1 / AUDIO BIPOLAR · FEEDBACK CONTROLADO</div>`;
}
function builderSwitchMatrix(module){
  const columns=Array.from({length:4},(_,index)=>builderJack(module,`col${index+1}`,`COL ${index+1}`,'io',true)).join(''),rows=Array.from({length:4},(_,rowIndex)=>{
    const row=rowIndex+1,cells=Array.from({length:4},(_,columnIndex)=>{const column=columnIndex+1,param=`cell${row}${column}`,active=Boolean(module.params[param]);return `<button class="switch-matrix-cell${active?' is-active':''}" type="button" data-switch-matrix-module="${module.id}" data-switch-matrix-param="${param}" aria-pressed="${active}" aria-label="Unir fila ${row} y columna ${column}"><span></span></button>`;}).join('');
    return `<div class="switch-matrix-row">${builderJack(module,`row${row}`,`ROW ${row}`,'io',true)}<div class="switch-matrix-cells">${cells}</div></div>`;
  }).join('');
  return `<div class="switch-matrix-columns"><span>↔</span>${columns}</div><div class="switch-matrix-grid">${rows}</div><div class="matrix-note">CRUCES PASIVOS BIDIRECCIONALES · VARIAS RUTAS PUEDEN FORMAR UNA RED · CONFLICTO = X</div>`;
}
function builderModuleBody(module){
  if(module.type==='4051'){
    const left=[['selectA','SELECT A'],['selectB','SELECT B'],['selectC','SELECT C'],['inhibit','INHIBIT']];
    const right=Array.from({length:8},(_,index)=>[`ch${index}`,`I/O ${index}`,'io']);
    const common=`<div class="mux-common-io">${builderJack(module,'common','COMMON I/O','io',true)}</div>`;
    return builderDipCore(module,'CD4051BE','8-CHANNEL MUX / DEMUX','tone-4051',left,right,common);
  }
  if(module.type==='4066'){
    const left=Array.from({length:4},(_,index)=>[`a${index+1}`,`CH ${index+1} · A`,'io']);
    const right=Array.from({length:4},(_,index)=>[`b${index+1}`,`CH ${index+1} · B`,'io']);
    const controls=`<div class="builder-dip-controls cols-4">${Array.from({length:4},(_,index)=>builderJack(module,`enable${index+1}`,`CTRL ${index+1}`)).join('')}</div><div class="bilateral-note">CONTROL HIGH = A ↔ B · LOW = Z</div>`;
    return builderDipCore(module,'CD4066BE','QUAD BILATERAL SWITCH','tone-4066',left,right,controls);
  }
  if(module.type==='logic')return `<div class="builder-port-grid cols-2">${builderJack(module,'high','+ HIGH','output',true)}${builderJack(module,'low','– LOW','output',true)}</div>`;
  if(module.type==='buttons')return builderButtons(module);
  if(module.type==='gateTrigger')return builderGateTrigger(module);
  if(module.type==='leds')return builderLedMonitor(module);
  if(module.type==='diodeOr')return builderDiodeOr(module);
  if(module.type==='r2rDac')return builderR2rDac(module);
  if(module.type==='attenuator')return builderAttenuator(module);
  if(module.type==='buffer')return builderBuffer(module);
  if(logicGateTypes.has(module.type))return builderLogicGate(module);
  if(module.type==='clock'){
    const range=oscillatorFrequencyRange(module);
    return `${oscillatorRangeSelector(module)}<div class="builder-control-grid cols-2">${builderKnob(module,'freq','FREQ',range.min,range.max)}${builderKnob(module,'shape','DUTY',.1,.9,'%')}</div><div class="builder-section-label">OUTPUT</div>${builderJack(module,'out','CLOCK OUT','output')}`;
  }
  if(module.type==='4040')return builderDipCore(module,'CD4040BE','12-STAGE COUNTER · 10 OUT','tone-4040',[['clock','CLOCK'],['reset','RESET (HIGH)']],Array.from({length:10},(_,i)=>[`q${i+1}`,`Q${i+1}`,'output']));
  if(module.type==='4015')return builderDipCore(module,'CD4015BE','DUAL 4-BIT SHIFT REGISTER','tone-4015',[
    ['dataA','A · DATA'],['clockA','A · CLOCK ↑'],['resetA','A · RESET HIGH'],['dataB','B · DATA'],['clockB','B · CLOCK ↑'],['resetB','B · RESET HIGH']
  ],['A','B'].flatMap(register=>Array.from({length:4},(_,i)=>[`q${register}${i+1}`,`${register} · Q${i+1}`,'output'])));
  if(module.type==='4017')return builderDipCore(module,'CD4017BE','DECADE COUNTER','tone-4017',[['clock','CLOCK INPUT'],['reset','RESET'],['clockEnable','CLK ENABLE (LOW)']],[...Array.from({length:10},(_,i)=>[`q${i}`,`Q${i}`,'output']),['carryOut','CARRY OUT','output']]);
  if(module.type==='4093'){
    const range=oscillatorFrequencyRange(module);
    const left=['A','B','C','D'].map(channel=>`<div class="builder-dip-pair"><b>${channel}</b>${builderJack(module,`gate${channel}`,'GATE')}${builderJack(module,`cv${channel}`,'CV')}</div>`).join('');
    const chip=`<div class="builder-dip-layout builder-dip-4093"><div class="builder-dip-bank left-bank">${left}</div><div class="builder-dip-chip tone-4093"><div class="notch"></div><div class="pins leftpins"></div><div class="pins rightpins"></div><div class="chip-title">CD4093BE</div><div class="chip-sub">QUAD NAND SCHMITT</div></div><div class="builder-dip-bank right-bank">${builderDipBank(module,['A','B','C','D'].map(channel=>[`osc${channel}`,`OSC ${channel}`,'output']))}</div></div>`;
    const rcBox=oscillatorPanel(module,'4093 4 RC','violet',`${oscillatorRangeSelector(module)}<div class="osc-grid">${['A','B','C','D'].map(channel=>builderKnob(module,`osc${channel}`,`OSC ${channel}`,range.min,range.max)).join('')}</div>`);
    return `<div class="builder-osc-assembly builder-4093-assembly">${chip}${rcBox}</div>`;
  }
  if(module.type==='40106'){
    const range=oscillatorFrequencyRange(module);
    const chip=builderDipCore(module,'CD40106BE','HEX SCHMITT OSC','tone-40106',Array.from({length:6},(_,i)=>[`cv${i+1}`,`CV ${i+1}`]),Array.from({length:6},(_,i)=>[`osc${i+1}`,`OSC ${i+1}`,'output']));
    const rcBox=oscillatorPanel(module,'40106 · 6× RC','green',`${oscillatorRangeSelector(module)}<div class="osc-grid six-osc-grid">${Array.from({length:6},(_,i)=>builderKnob(module,`osc${i+1}`,`OSC ${i+1}`,range.min,range.max)).join('')}</div><div class="cv-note">CV DIGITAL: 0,25× → 2× · NO 1 V/OCT</div>`,'hex-rc-module');
    return `<div class="builder-osc-assembly builder-40106-assembly">${chip}${rcBox}</div>`;
  }
  if(module.type==='cvMixer')return `<div class="builder-fader-grid cols-8">${Array.from({length:8},(_,i)=>builderFader(module,`gain${i+1}`,i+1)).join('')}</div><div class="builder-section-label">UNIPOLAR 0…1</div>${builderJack(module,'out','CV OUT','output')}`;
  if(module.type==='matrixMixer')return builderMatrixMixer(module);
  if(module.type==='switchMatrix')return builderSwitchMatrix(module);
  if(module.type==='audioMixer')return `<div class="builder-fader-grid cols-6">${Array.from({length:6},(_,i)=>builderFader(module,`gain${i+1}`,i+1)).join('')}</div><div class="builder-section-label">AUDIO BUS</div>${builderJack(module,'out','MIX OUT','output')}`;
  return '';
}
function builderModuleHeight(type){return ({'4051':280,'4066':250,logic:125,buttons:285,gateTrigger:235,leds:195,diodeOr:190,r2rDac:215,attenuator:220,buffer:265,and:145,or:145,not:145,nand:145,xor:145,clock:205,'4040':300,'4015':265,'4017':315,'4093':295,'40106':345,cvMixer:175,matrixMixer:390,switchMatrix:315,audioMixer:175})[type]||190;}
function builderModuleWidth(type){return ({'4051':480,'4066':390,logic:200,buttons:350,gateTrigger:430,leds:520,diodeOr:500,r2rDac:520,attenuator:410,buffer:470,and:220,or:220,not:220,nand:220,xor:220,clock:230,'4040':330,'4015':390,'4017':380,'4093':550,'40106':580,cvMixer:430,matrixMixer:590,switchMatrix:480,audioMixer:420})[type]||260;}
function builderModuleMarkup(module){
  const spec=moduleCatalog[module.type];
  return `<div class="builder-module builder-${module.type}${builderChipTypes.has(module.type)?' builder-chip-module':''}" data-module-id="${module.id}" style="left:${module.x}px;top:${module.y}px"><div class="module-tag"><span class="module-title">MOVER · ${escapeHtml(spec.shortLabel)}</span><span class="module-instance">${module.id.toUpperCase()}</span><button class="module-remove" data-remove-module="${module.id}" title="Quitar módulo" aria-label="Quitar ${escapeHtml(spec.label)}">×</button></div><div class="builder-module-body">${builderModuleBody(module)}</div></div>`;
}
const decorativeBoardHeight=315,decorativeBoardGap=18,decorativeBoardMinimum=6;
function canvasStageHeight(){
  const moduleBottom=Math.max(0,...builder.modules.map(module=>module.y+builderModuleHeight(module.type)+70));
  return Math.max(decorativeBoardMinimum*(decorativeBoardHeight+decorativeBoardGap),moduleBottom);
}
function decorativeBoardMarkup(index){
  return `<section class="breadboard decorative-board" aria-hidden="true"><div class="rail rail-top"><span>+</span><span>–</span></div><div class="holes holes-top"></div><div class="trench"></div><div class="holes holes-bottom"></div><div class="rail rail-bottom"><span>+</span><span>–</span></div><div class="decorative-board-label">PROTOBOARD · FONDO ${index+1}</div></section>`;
}
function isMobileLayout(){return mobileLayoutQuery.matches;}
function effectiveCanvasScale(){return isMobileLayout()?state.canvasScale:1;}
function updateCanvasZoomControls(){const read=$('#canvasZoomRead');if(read)read.value=Math.round(effectiveCanvasScale()*100)+'%';}
function applyCanvasScale({redraw=true}={}){
  const stage=$('#customBoards'),viewport=$('#canvasViewport'),workspace=$('#workspace');if(!stage||!viewport||!workspace)return;
  if(!isMobileLayout()){
    state.canvasScale=1;for(const property of ['width','max-width','margin','position','left','top','transform'])stage.style.removeProperty(property);
    for(const property of ['width','height','max-width'])viewport.style.removeProperty(property);updateCanvasZoomControls();if(redraw)scheduleCableDraw();return;
  }
  state.canvasScale=Math.max(canvasScaleMinimum,Math.min(canvasScaleMaximum,Number(state.canvasScale)||1));
  const logicalWidth=1250,logicalHeight=Number.parseFloat(stage.style.height)||canvasStageHeight();
  Object.assign(stage.style,{width:logicalWidth+'px',maxWidth:'none',margin:'0',position:'absolute',left:'0',top:'0',transform:`scale(${state.canvasScale})`,transformOrigin:'0 0'});
  Object.assign(viewport.style,{width:Math.ceil(logicalWidth*state.canvasScale)+'px',height:Math.ceil(logicalHeight*state.canvasScale)+'px',maxWidth:'none'});
  updateCanvasZoomControls();if(redraw)scheduleCableDraw();
}
function setCanvasScale(value,{clientX=null,clientY=null,announceResult=false}={}){
  if(!isMobileLayout())return;
  const workspace=$('#workspace'),stage=$('#customBoards');if(!workspace||!stage)return;
  const next=Math.max(canvasScaleMinimum,Math.min(canvasScaleMaximum,Math.round(Number(value)*100)/100)),previous=effectiveCanvasScale();if(Math.abs(next-previous)<.001)return;
  const workspaceRect=workspace.getBoundingClientRect(),anchorX=Number.isFinite(clientX)?clientX:workspaceRect.left+workspace.clientWidth/2,anchorY=Number.isFinite(clientY)?clientY:workspaceRect.top+workspace.clientHeight/2,before=stage.getBoundingClientRect(),logicalX=(anchorX-before.left)/previous,logicalY=(anchorY-before.top)/previous;
  state.canvasScale=next;applyCanvasScale({redraw:false});const after=stage.getBoundingClientRect();workspace.scrollLeft+=after.left+logicalX*next-anchorX;workspace.scrollTop+=after.top+logicalY*next-anchorY;scheduleCableDraw();
  if(announceResult)announce(`Zoom del canvas: ${Math.round(next*100)}%.`);
}
function renderBuilder({redraw=true}={}){
  syncSignalEnginePatch();
  const host=$('#customBoards');if(!host)return;
  const height=canvasStageHeight(),boardCount=Math.max(decorativeBoardMinimum,Math.ceil(height/(decorativeBoardHeight+decorativeBoardGap)));
  host.className='canvas-stage';host.style.height=`${height}px`;
  host.innerHTML=`<div class="decorative-board-layer">${Array.from({length:boardCount},(_,index)=>decorativeBoardMarkup(index)).join('')}</div><div class="module-layer">${builder.modules.map(builderModuleMarkup).join('')}</div>${builder.modules.length?'':'<div class="canvas-empty">CANVAS LIBRE · ARRASTRÁ UN MÓDULO PARA COMENZAR</div>'}`;
  bindInteractiveElements($('#workspace'));updateReads();applyCanvasScale({redraw:false});
  if(redraw)scheduleCableDraw();
}
function moduleDefaults(type){return cloneData(moduleCatalog[type]?.defaults||{});}
function automaticModulePosition(type){
  const stageWidth=$('#customBoards')?.clientWidth||1250,width=builderModuleWidth(type),height=builderModuleHeight(type),rightX=Math.max(45,stageWidth-width-45),columns=[...new Set([45,rightX])];
  const overlaps=(x,y,module)=>x<module.x+builderModuleWidth(module.type)+24&&x+width+24>module.x&&y<module.y+builderModuleHeight(module.type)+24&&y+height+24>module.y;
  for(let row=0;row<builder.modules.length+1;row++)for(const x of columns){const y=78+row*390;if(!builder.modules.some(module=>overlaps(x,y,module)))return {x,y};}
  return {x:45,y:78+builder.modules.length*390};
}
function addModule(type,{x=null,y=null}={}){
  if(!moduleCatalog[type])return;
  pushHistory(`agregar ${moduleCatalog[type].label}`);
  const automatic=automaticModulePosition(type),id=`u${builder.nextModule++}`;
  builder.modules.push({id,type,x:Number.isFinite(x)?x:automatic.x,y:Number.isFinite(y)?y:automatic.y,params:moduleDefaults(type)});
  renderBuilder();announce(`${moduleCatalog[type].label} agregado al canvas libre.`);
}
function moduleDropPosition(stage,type,clientX,clientY){
  const rect=stage.getBoundingClientRect(),scale=effectiveCanvasScale(),width=builderModuleWidth(type),maxX=Math.max(24,stage.clientWidth-width-24);
  return {x:Math.round(Math.max(24,Math.min(maxX,(clientX-rect.left)/scale-width/2))),y:Math.round(Math.max(24,(clientY-rect.top)/scale-18))};
}
function removeModule(moduleId){
  const module=builder.modules.find(item=>item.id===moduleId);if(!module)return;
  pushHistory(`quitar ${moduleCatalog[module.type].label}`);
  const prefix=`${moduleId}.`;builder.modules=builder.modules.filter(item=>item.id!==moduleId);
  state.userCables=state.userCables.filter(([from,to])=>!from.startsWith(prefix)&&!to.startsWith(prefix));
  clearMomentaryButtonRuntime(moduleId);
  state.scopeTargets=state.scopeTargets.filter(port=>!port.startsWith(prefix));state.scopeTarget=state.scopeTargets.at(-1)||'silence';resetLogicAnalyzer();updateScopeLabel();
  renderBuilder();announce(`${moduleCatalog[module.type].label} quitado junto con sus cables.`);
}
function toggleButtonPull(moduleId){
  const module=builder.modules.find(item=>item.id===moduleId);if(!module||module.type!=='buttons')return;
  pushHistory(`cambiar resistencia de ${moduleId}`);clearMomentaryButtonRuntime(moduleId);module.params.pullUp=!module.params.pullUp;renderBuilder();
  announce(`${moduleId.toUpperCase()}: ${module.params.pullUp?'pull-up, libre HIGH y pulsado LOW':'pull-down, libre LOW y pulsado HIGH'}.`);
}
function toggleButtonBehavior(moduleId){
  const module=builder.modules.find(item=>item.id===moduleId);if(!module||module.type!=='buttons')return;
  pushHistory(`cambiar comportamiento de ${moduleId}`);clearMomentaryButtonRuntime(moduleId);module.params.toggleMode=!Boolean(module.params.toggleMode);for(let channel=1;channel<=4;channel++)module.params[`toggle${channel}`]=false;signalEngine.invalidateSamples();renderBuilder();
  announce(`${moduleId.toUpperCase()}: modo ${module.params.toggleMode?'TOGGLE, cada toque alterna el estado':'PULSADOR, activo sólo mientras se mantiene presionado'}.`);
}
function toggleButtonSource(moduleId){
  const module=builder.modules.find(item=>item.id===moduleId);if(!module||module.type!=='buttons')return;
  pushHistory(`cambiar fuente de ${moduleId}`);clearMomentaryButtonRuntime(moduleId);module.params.signalMode=!Boolean(module.params.signalMode);signalEngine.invalidateSamples();renderBuilder();
  announce(`${moduleId.toUpperCase()}: fuente ${module.params.signalMode?'SEÑAL, activo copia IN y libre usa el pull':'INTERNA, activo usa el nivel opuesto al pull'}.`);
}
function toggleButtonState(moduleId,channel){
  const module=builder.modules.find(item=>item.id===moduleId);if(!module||module.type!=='buttons'||!module.params.toggleMode)return;
  pushHistory(`alternar ${moduleId}.out${channel}`);module.params[`toggle${channel}`]=!Boolean(module.params[`toggle${channel}`]);signalEngine.invalidateSamples();
  publishAudioModuleParams(module);
  const button=document.querySelector(`[data-button-module="${moduleId}"][data-button-channel="${channel}"]`);if(button)syncButtonControlVisual(button);
  announce(`${moduleId.toUpperCase()} · OUT ${channel}: ${module.params[`toggle${channel}`]?'ACTIVO':'LIBRE'}.`);
}
function updateLedMonitorColor(moduleId,color){
  const module=builder.modules.find(item=>item.id===moduleId);if(!module||module.type!=='leds')return;
  const normalized=normalizedLedColor(color);if(module.params.color===normalized)return;
  pushHistory(`cambiar color de LEDs de ${moduleId}`);module.params.color=normalized;renderBuilder();announce(`${moduleId.toUpperCase()}: LEDs en color ${ledMonitorColors[normalized]}.`);
}
function toggleOscillatorPanel(moduleId){
  const module=builder.modules.find(item=>item.id===moduleId);if(!module||!['4093','40106'].includes(module.type))return;
  pushHistory(`${module.oscPanelCollapsed?'mostrar':'ocultar'} panel RC de ${moduleId}`);
  module.oscPanelCollapsed=!module.oscPanelCollapsed;renderBuilder();
  announce(`Panel de osciladores de ${moduleId.toUpperCase()} ${module.oscPanelCollapsed?'oculto':'visible'}.`);
}
function toggleOscillatorRange(moduleId){
  const module=builder.modules.find(item=>item.id===moduleId);if(!module||!['clock','4093','40106'].includes(module.type))return;
  const fromRange=oscillatorFrequencyRange(module),nextLfoMode=!Boolean(module.params.lfoMode),toRange=nextLfoMode?oscillatorFrequencyRanges.lfo:oscillatorFrequencyRanges.audio;
  pushHistory(`cambiar rango de osciladores de ${moduleId}`);
  for(const param of oscillatorFrequencyParams(module))module.params[param]=mapFrequencyRange(module.params[param],fromRange,toRange);
  module.params.lfoMode=nextLfoMode;signalEngine.invalidateSamples();renderBuilder();
  announce(`${moduleId.toUpperCase()}: rango ${toRange.label} ${toRange.min}–${toRange.max} Hz.`);
}
function defaultAudioPort(){
  const dynamicMixer=builder.modules.find(module=>module.type==='audioMixer');
  return dynamicMixer?`${dynamicMixer.id}.out`:null;
}
const maxScopeTargets=6;
const scopeTraceColors=['#9de9b4','#ffd166','#6ec7ff','#ff8fa3','#c8a8ff','#ffad66'];
const logicAnalyzerDivisions=10;
const logicAnalyzerFrameBudgetMs=3;
const logicAnalyzerEventEpsilon=1e-12;
function formatScopeTime(seconds){
  const milliseconds=seconds*1000;
  return `${Number.isInteger(milliseconds)?milliseconds:milliseconds.toFixed(1).replace('.',',')} ms`;
}
function logicAnalyzerWindow(){return Math.max(.0005,Number(state.scopeTimeDiv)||.05)*logicAnalyzerDivisions;}
function logicAnalyzerSampleRate(){return Math.min(48000,Math.max(1200,120/logicAnalyzerWindow()));}
function updateScopeWindowLabel(){
  const label=$('#scopeWindowLabel');if(label)label.textContent=`${logicAnalyzerDivisions} DIV · ${formatScopeTime(Number(state.scopeTimeDiv)||.05)}/DIV · LOW / HIGH / Z / X`;
}
function normalizeScopeTargets(targets){return [...new Set((targets||[]).filter(port=>port&&port!=='silence'))].slice(-maxScopeTargets);}
function updateScopeLabel(){
  state.scopeTargets=normalizeScopeTargets(state.scopeTargets);state.scopeTarget=state.scopeTargets.at(-1)||'silence';
  $('#scopeLabel').textContent=state.scopeTargets.length?`${state.scopeTargets.length}/${maxScopeTargets} SEÑALES`:'SIN SEÑAL';updateScopeWindowLabel();renderScopeLegend();
}
function watchScopeTarget(port){
  if(!port||port==='silence')return;
  const previous=state.scopeTargets.join('|');state.scopeTargets=state.scopeTargets.filter(target=>target!==port);state.scopeTargets.push(port);
  if(state.scopeTargets.length>maxScopeTargets)state.scopeTargets.shift();state.scopeTarget=port;
  if(previous!==state.scopeTargets.join('|'))resetLogicAnalyzer();updateScopeLabel();
}
function removeScopeTarget(port){
  state.scopeTargets=state.scopeTargets.filter(target=>target!==port);state.scopeTarget=state.scopeTargets.at(-1)||'silence';resetLogicAnalyzer();updateScopeLabel();
}
function clearScopeTargets(){state.scopeTargets=[];state.scopeTarget='silence';resetLogicAnalyzer();updateScopeLabel();announce('Analizador lógico vacío.');}
function readTemplates(){
  try{const value=JSON.parse(localStorage.getItem(templateStorageKey)||'[]');return Array.isArray(value)?value:[];}catch{return [];}
}
function writeTemplates(templates){localStorage.setItem(templateStorageKey,JSON.stringify(templates));}
function readSelectedTemplate(){try{return localStorage.getItem(selectedTemplateStorageKey)||'';}catch{return '';}}
function rememberSelectedTemplate(name){try{name?localStorage.setItem(selectedTemplateStorageKey,name):localStorage.removeItem(selectedTemplateStorageKey);}catch{}}
function isBaseTemplate(name){return String(name||'').trim().toLowerCase()==='base';}
function isDefaultTemplate(name){const normalized=String(name||'').trim().toLowerCase();return canonicalTemplateNames.some(item=>item.toLowerCase()===normalized);}
function isRetiredDefaultTemplate(template){const name=String(template?.name||'').trim().toLowerCase(),updatedAt=String(template?.updatedAt||'');return retiredDefaultTemplateSignatures.some(([retiredName,retiredDate])=>name===retiredName&&updatedAt===retiredDate);}
function ensureDefaultTemplates(){
  try{
    const customTemplates=readTemplates().filter(template=>!isDefaultTemplate(template.name)&&!isRetiredDefaultTemplate(template));writeTemplates([...defaultTemplates(),...customTemplates]);
  }catch{}
}
let templateDeleteCandidate=null;
function resetTemplateDeleteConfirmation(){
  templateDeleteCandidate=null;
  const button=$('#deleteTemplateBtn');if(!button)return;
  button.textContent='ELIMINAR TEMPLATE';button.classList.remove('confirm-delete');
}
function updateCurrentTemplateLabel(){
  const current=$('#templateCurrent'),save=$('#saveTemplateBtn'),remove=$('#deleteTemplateBtn'),select=$('#templateSelect'),exists=state.templateName&&readTemplates().some(template=>template.name===state.templateName),readOnly=exists&&isDefaultTemplate(state.templateName);
  if(current){current.textContent=exists?`ACTUAL · ${state.templateName}${readOnly?' · SOLO LECTURA':''}`:'ACTUAL · SIN GUARDAR';current.classList.toggle('read-only',Boolean(readOnly));}
  if(save){save.disabled=!exists||readOnly;save.title=readOnly?'Este template default es de solo lectura: usá Guardar como con otro nombre':exists?`Sobrescribir ${state.templateName}`:'Usá Guardar como para crear un template';}
  if(remove){const protectedSelection=isDefaultTemplate(select?.value);remove.disabled=!select?.value||protectedSelection;remove.title=protectedSelection?'Los templates default son de solo lectura y no se pueden eliminar':'Eliminar el template seleccionado';}
}
function renderTemplateOptions(selected=state.templateName||readSelectedTemplate()||'base'){
  const select=$('#templateSelect');if(!select)return;const templates=readTemplates();
  select.innerHTML=templates.length?templates.map(template=>`<option value="${escapeHtml(template.name)}">${escapeHtml(template.name)}${isDefaultTemplate(template.name)?' · SOLO LECTURA':''}</option>`).join(''):'<option value="">Sin templates guardados</option>';
  const preferred=templates.some(template=>template.name===selected)?selected:templates.some(template=>template.name==='base')?'base':templates[0]?.name||'';
  if(preferred)select.value=preferred;
  const hasTemplates=templates.length>0;select.disabled=!hasTemplates;$('#loadTemplateBtn').disabled=!hasTemplates;$('#deleteTemplateBtn').disabled=!hasTemplates;$('#exportTemplateBtn').disabled=!hasTemplates;resetTemplateDeleteConfirmation();
  updateCurrentTemplateLabel();
}
function currentTemplate(name){return {version:6,name,updatedAt:new Date().toISOString(),scopeTarget:state.scopeTarget,scopeTargets:[...state.scopeTargets],userCables:cloneData(state.userCables),controls:Object.fromEntries(patchControlKeys.map(key=>[key,state[key]])),builder:builderSnapshot()};}
const templateExportFormat='lunetta-cmos-lab.templates',templateExportVersion=1,maximumImportedTemplates=128,maximumImportedModules=256,maximumImportedCables=2048;
function importedTemplateEntries(payload){
  if(Array.isArray(payload))return payload;
  if(payload&&typeof payload==='object'&&payload.format===templateExportFormat&&payload.version===templateExportVersion&&Array.isArray(payload.templates))return payload.templates;
  if(payload&&typeof payload==='object'&&payload.builder)return [payload];
  throw new Error('Formato de templates no reconocido');
}
function normalizedImportedTemplateName(value){return String(value??'').trim().replace(/\s+/g,' ').slice(0,32);}
function uniqueImportedTemplateName(value,reservedNames){
  const name=normalizedImportedTemplateName(value);if(!name||isBaseTemplate(name))return '';
  const reserved=new Set([...reservedNames].map(item=>String(item).toLowerCase()));if(!reserved.has(name.toLowerCase()))return name;
  for(let index=1;index<1000;index++){const suffix=index===1?' (importado)':` (importado ${index})`,candidate=`${name.slice(0,Math.max(1,32-suffix.length)).trim()}${suffix}`;if(!reserved.has(candidate.toLowerCase()))return candidate;}
  return '';
}
function sanitizedImportedParams(type,value){
  const safe={};if(value&&typeof value==='object')for(const [key,param] of Object.entries(value))if(/^[A-Za-z][A-Za-z0-9]*$/.test(key)&&(typeof param==='boolean'||typeof param==='string'||Number.isFinite(param)))safe[key]=param;
  return {...moduleDefaults(type),...safe};
}
function sanitizedImportedControls(value){
  const source=value&&typeof value==='object'?value:{},timeDivisions=new Set([.0005,.001,.002,.005,.01,.02,.05,.1,.2]);
  const masterLevel=Number(source.masterLevel),scopeTimeDiv=Number(source.scopeTimeDiv),scopeWidth=Number(source.scopeWidth),scopeHeight=Number(source.scopeHeight),scopeX=source.scopeX===null?NaN:Number(source.scopeX),scopeY=source.scopeY===null?NaN:Number(source.scopeY);
  return {masterLevel:Number.isFinite(masterLevel)?Math.max(0,Math.min(1,masterLevel)):.58,scopeTimeDiv:timeDivisions.has(scopeTimeDiv)?scopeTimeDiv:.05,scopeWidth:Number.isFinite(scopeWidth)?Math.max(320,Math.min(900,scopeWidth)):470,scopeHeight:Number.isFinite(scopeHeight)?Math.max(220,Math.min(700,scopeHeight)):225,scopeX:Number.isFinite(scopeX)?Math.max(0,Math.min(5000,scopeX)):null,scopeY:Number.isFinite(scopeY)?Math.max(0,Math.min(100000,scopeY)):null};
}
function sanitizedImportedTemplate(value,name){
  if(!value||typeof value!=='object'||!value.builder||typeof value.builder!=='object')throw new Error('Template incompleto');
  const rawModules=normalizedCanvasModules(value.builder);if(rawModules.length>maximumImportedModules)throw new Error('Demasiados módulos');
  const ids=new Set(),modules=rawModules.map(raw=>{
    if(!raw||typeof raw!=='object'||!moduleCatalog[raw.type]||!/^u[1-9]\d*$/.test(String(raw.id))||ids.has(String(raw.id)))throw new Error('Módulo inválido');
    const id=String(raw.id),x=Number(raw.x),y=Number(raw.y);ids.add(id);
    return {id,type:raw.type,x:Number.isFinite(x)?Math.max(24,Math.min(1220,x)):45,y:Number.isFinite(y)?Math.max(24,Math.min(100000,y)):78,params:sanitizedImportedParams(raw.type,raw.params)};
  });
  const portSpecs=new Map();for(const module of modules)for(const [port,spec] of Object.entries(portDefinitions(module)))portSpecs.set(`${module.id}.${port}`,spec);
  const cables=[],occupied=new Set(),rawCables=Array.isArray(value.userCables)?value.userCables:[];if(rawCables.length>maximumImportedCables)throw new Error('Demasiados cables');
  for(const cable of rawCables){
    if(!Array.isArray(cable)||cable.length!==2)continue;let [from,to]=cable.map(String),fromSpec=portSpecs.get(from),toSpec=portSpecs.get(to);
    if(!fromSpec||!toSpec)continue;
    if(!['output','io'].includes(fromSpec.direction)&&['output','io'].includes(toSpec.direction)){[from,to]=[to,from];[fromSpec,toSpec]=[toSpec,fromSpec];}
    if(!['output','io'].includes(fromSpec.direction)||!['input','io'].includes(toSpec.direction))continue;
    const claimed=[to,...(fromSpec.direction==='io'?[from]:[])];if(claimed.some(port=>occupied.has(port)))continue;claimed.forEach(port=>occupied.add(port));cables.push([from,to]);
  }
  const observable=new Set([...portSpecs].filter(([,spec])=>['output','io'].includes(spec.direction)).map(([port])=>port)),scopeTargets=normalizeScopeTargets(Array.isArray(value.scopeTargets)?value.scopeTargets:[]).filter(port=>observable.has(port));
  const numericIds=modules.map(module=>Number(module.id.slice(1)));return {version:6,name,updatedAt:new Date().toISOString(),scopeTarget:scopeTargets.at(-1)||'silence',scopeTargets,userCables:cables,controls:sanitizedImportedControls(value.controls),builder:{modules,nextModule:Math.max(0,...numericIds)+1}};
}
function templateExportFileName(name){const safe=String(name||'template').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,48);return `${safe||'template'}.lunetta.json`;}
function exportSelectedTemplate(){
  const name=$('#templateSelect').value,template=readTemplates().find(item=>item.name===name);if(!template){announce('Seleccioná un template guardado para exportar.');return false;}
  const payload={format:templateExportFormat,version:templateExportVersion,exportedAt:new Date().toISOString(),templates:[cloneData(template)]},blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download=templateExportFileName(name);document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),0);announce(`Template “${name}” exportado como JSON.`);return true;
}
async function importTemplatesFromFile(file){
  const input=$('#importTemplateFile');try{
    if(!file)return false;if(file.size>5*1024*1024)throw new Error('El archivo supera 5 MB');
    const entries=importedTemplateEntries(JSON.parse(await file.text()));if(entries.length>maximumImportedTemplates)throw new Error('El archivo contiene demasiados templates');
    const templates=readTemplates(),reserved=new Set(templates.map(template=>template.name)),imported=[];let skipped=0;
    for(const entry of entries){try{const name=uniqueImportedTemplateName(entry?.name,reserved);if(!name){skipped++;continue;}const template=sanitizedImportedTemplate(entry,name);templates.push(template);reserved.add(name);imported.push(name);}catch{skipped++;}}
    if(!imported.length){announce(`No se importaron templates.${skipped?' Las entradas eran inválidas, duplicaban base o no eran compatibles.':''}`);return false;}
    writeTemplates(templates);const selected=imported[0];rememberSelectedTemplate(selected);renderTemplateOptions(selected);announce(`${imported.length} template${imported.length===1?'':'s'} importado${imported.length===1?'':'s'}: ${imported.join(', ')}.${skipped?` ${skipped} omitido${skipped===1?'':'s'}.`:''} Seleccioná CARGAR para abrirlo.`);return true;
  }catch(error){announce(`No se pudo importar el JSON: ${error.message}.`);return false;}finally{if(input)input.value='';}
}
function saveCurrentTemplate(){
  const name=state.templateName,templates=readTemplates(),existing=templates.findIndex(template=>template.name===name);
  if(!name||existing<0){state.templateName=null;rememberSelectedTemplate(null);renderTemplateOptions();announce('Este patch todavía no tiene template. Usá GUARDAR COMO para crear uno.');$('#templateName').focus();return;}
  if(isDefaultTemplate(name)){announce(`“${name}” es un template default de solo lectura. Escribí otro nombre y usá GUARDAR COMO.`);$('#templateName').focus();return;}
  templates.splice(existing,1,currentTemplate(name));writeTemplates(templates);rememberSelectedTemplate(name);renderTemplateOptions(name);$('#patchTitle').textContent=`Template · ${name}`;announce(`Cambios guardados en “${name}”.`);
}
function saveTemplateAs(){
  const input=$('#templateName'),name=input.value.trim();if(!name){announce('Escribí un nombre para guardar el template.');input.focus();return;}
  if(isDefaultTemplate(name)){announce(`El nombre “${name}” está reservado para un template default de solo lectura. Elegí otro nombre.`);input.focus();input.select();return;}
  const templates=readTemplates(),existing=templates.findIndex(template=>template.name===name);
  if(existing>=0&&!confirm(`Ya existe “${name}”. ¿Sobrescribirlo?`))return;
  const value=currentTemplate(name);existing>=0?templates.splice(existing,1,value):templates.push(value);writeTemplates(templates);state.templateName=name;rememberSelectedTemplate(name);input.value='';renderTemplateOptions(name);$('#patchTitle').textContent=`Template · ${name}`;announce(`Template “${name}” guardado y establecido como actual.`);
}
function loadTemplate({name=$('#templateSelect').value,record=true,announceResult=true}={}){
  resetTemplateDeleteConfirmation();
  const template=readTemplates().find(item=>item.name===name);if(!template)return false;
  if(record)pushHistory(`cargar template ${name}`);state.templateName=name;rememberSelectedTemplate(name);state.scopeTarget=template.scopeTarget||'silence';state.scopeTargets=normalizeScopeTargets(template.scopeTargets||[state.scopeTarget]);
  state.userCables=cloneData(template.userCables||[]);Object.assign(state,sanitizedImportedControls(template.controls));restoreBuilder(template.builder||initialBuilder);
  state.scopeTargets=state.scopeTargets.filter(port=>portCenter(port));state.scopeTarget=state.scopeTargets.at(-1)||'silence';resetSimulation({announceResult:false});clearSelection();clearCableSelection();renderTemplateOptions(name);$('#patchTitle').textContent=`Template · ${name}`;updateScopeLabel();syncControls();drawCables();if(announceResult)announce(`Template “${name}” cargado y simulación sincronizada.`);return true;
}
function loadStartupTemplate(){
  const templates=readTemplates(),remembered=readSelectedTemplate(),name=templates.some(template=>template.name===remembered)?remembered:templates.some(template=>template.name==='base')?'base':templates[0]?.name;
  if(name&&loadTemplate({name,record:false,announceResult:false})){announce(`Template “${name}” restaurado al iniciar.`);return;}
  resetLab({record:false});
}
function deleteTemplate(){
  const name=$('#templateSelect').value,templates=readTemplates();
  if(!name||!templates.some(template=>template.name===name)){renderTemplateOptions();announce('No hay un template guardado para eliminar.');return;}
  if(isDefaultTemplate(name)){resetTemplateDeleteConfirmation();updateCurrentTemplateLabel();announce(`“${name}” es un template default de solo lectura y no se puede eliminar.`);return;}
  if(templateDeleteCandidate!==name){
    templateDeleteCandidate=name;const button=$('#deleteTemplateBtn');button.textContent='CONFIRMAR BORRADO';button.classList.add('confirm-delete');
    announce(`Confirmá para eliminar definitivamente el template “${name}”.`);return;
  }
  const deletingLoaded=state.templateName===name;
  writeTemplates(templates.filter(template=>template.name!==name));
  if($('#templateName').value.trim()===name)$('#templateName').value='';
  if(deletingLoaded){state.templateName=null;$('#patchTitle').textContent='Patch activo · sin guardar';}
  renderTemplateOptions();rememberSelectedTemplate($('#templateSelect').value||null);announce(`Template “${name}” eliminado.${deletingLoaded?' El patch actual permanece abierto y sin guardar; al recargar se abrirá base.':''}`);
}

function audioBusSignal(t){
  const port=defaultAudioPort();return port?signalNumber(signal(port,t)):0;
}
function visualRuntimeAt(time){
  const port=defaultAudioPort();if(port)withSignalContext('visual',()=>signal(port,time));return exportSignalRuntime('visual');
}
function syncAudioGain(){
  if(!state.gain||!state.ctx)return;const value=.22*Math.max(0,Math.min(1,Number(state.masterLevel)||0));
  try{state.gain.gain.setTargetAtTime(value,state.ctx.currentTime,.008);}catch{state.gain.gain.value=value;}
}
function alignAudioTimeline(){
  if(!state.ctx)return;
  const time=simulationTime();state.audioTimeOffset=time-state.ctx.currentTime;clearVisualOutputFrames();
  if(state.audioBackend==='worklet'){
    const runtime=visualRuntimeAt(time);queueVisualOutputFrame(captureVisualOutputFrame(time));state.audioTimelineRevision++;
    postAudioMessage({type:'sync',timelineRevision:state.audioTimelineRevision,timeOffset:state.audioTimeOffset,paused:state.simulationPaused,runtime});
  }
  else{syncSignalRuntime('visual','audio');state.processor?.lunettaDiagnostics?.markDiscontinuity();}
}
function updateSimulationTransport(){
  $('#pauseSimBtn').disabled=state.simulationPaused;$('#continueSimBtn').disabled=!state.simulationPaused;
  $('#statusLed').classList.toggle('paused',state.simulationPaused);
  $('#simStatus').textContent=state.simulationPaused?'SIM PAUSADA':state.audio?'SIM + AUDIO':'SIM ACTIVA';
}
function pauseSimulation(){
  if(state.simulationPaused)return;
  state.pausedSimulationTime=simulationTime();state.simulationPaused=true;clearVisualOutputFrames();postAudioMessage({type:'pause',paused:true});updateSimulationTransport();updateAudioDiagnosticsPanel();
  announce(`Simulación pausada en ${state.pausedSimulationTime.toFixed(3)} s.`);
}
function continueSimulation(){
  if(!state.simulationPaused)return;
  simulationEpoch=performance.now()/1000-state.pausedSimulationTime;state.simulationPaused=false;alignAudioTimeline();updateSimulationTransport();updateAudioDiagnosticsPanel();announce('Simulación reanudada desde el mismo instante.');
}
function resetSimulation({announceResult=true}={}){
  simulationEpoch=performance.now()/1000;state.pausedSimulationTime=0;resetSignalRuntime();resetLogicAnalyzer();clearMomentaryButtonRuntime();releaseMomentaryControls();clearVisualOutputFrames();alignAudioTimeline();updateSimulationTransport();
  if(announceResult)announce(`Simulación reiniciada en fase cero${state.simulationPaused?' y mantenida en pausa':''}.`);
}
function formatAudioDiagnosticNumber(value){
  const number=Number(value)||0;if(number>=1000000)return (number/1000000).toFixed(1)+'M';if(number>=1000)return (number/1000).toFixed(1)+'k';return String(Math.round(number));
}
function updateAudioDiagnosticsPanel(){
  const metrics=state.audioDiagnostics,engine=metrics?.engine||{},context=state.ctx,budget=Number(metrics?.budgetMs)||0,peakMs=Number(state.audioDiagnosticPeakMs)||0,peakLoad=budget?peakMs/budget*100:0,cadenceSamples=Number(metrics?.cadenceSamples)||0,lateCallbacks=Number(metrics?.lateCallbacks)||0,latePercent=Number(metrics?.lateCallbackPercent)||0,gapPeakMs=Number(state.audioDiagnosticGapPeakMs)||0,latencyMs=context?((Number(context.baseLatency)||0)+(Number(context.outputLatency)||0))*1000:0;
  let status='SIN AUDIO',tone='idle';
  if(state.audioStarting){status='INICIANDO';tone='pending';}
  else if(state.audio){
    if(state.audioInterrupted){status='AUDIO SUSPENDIDO';tone='warning';}
    else if(state.simulationPaused){status='SIM PAUSADA';tone='idle';}
    else if(state.audioBackend==='worklet'&&!state.audioReady){status='ESPERANDO WORKLET';tone='pending';}
    else if(!metrics){status='MIDIENDO';tone='pending';}
    else if(metrics.overBudgetBlocks>0||metrics.peakLoadPercent>=100||peakLoad>=100){status='RENDER > BUDGET';tone='danger';}
    else if(latencyMs>0&&gapPeakMs>=latencyMs){status='CADENCIA EN RIESGO';tone='danger';}
    else if(metrics.peakLoadPercent>=70||peakLoad>=70){status='CARGA ALTA';tone='warning';}
    else if(budget>0&&gapPeakMs>budget*2){status='CALLBACKS AGRUPADOS';tone='ok';}
    else{status='TIEMPO REAL OK';tone='ok';}
  }
  const host=$('.audio-diagnostics'),statusEl=$('#audioDiagStatus'),led=$('#audioDiagLed');if(host)host.dataset.tone=tone;if(statusEl)statusEl.textContent=status;if(led)led.className='audio-diag-led '+tone;
  const write=(selector,value)=>{const element=$(selector);if(element)element.textContent=value;};
  write('#audioDiagBackend',state.audioBackend?state.audioBackend.toUpperCase()+(state.audioReady?' · READY':''):'—');
  write('#audioDiagDevice',context?Math.round(context.sampleRate/100)/10+' kHz · '+latencyMs.toFixed(1)+' ms':'—');
  write('#audioDiagBudget',metrics?metrics.quantumFrames+' fr · '+metrics.budgetMs.toFixed(2)+' ms':'—');
  write('#audioDiagRender',metrics?metrics.averageRenderMs.toFixed(3)+' / '+metrics.maxRenderMs.toFixed(3)+' ms':'—');
  write('#audioDiagPeak',metrics?peakMs.toFixed(3)+' ms · '+peakLoad.toFixed(1)+' %':'—');
  write('#audioDiagOverruns',metrics?metrics.overBudgetBlocks+' / '+metrics.blockCount+' · '+metrics.overBudgetPercent.toFixed(2)+' %':'—');
  write('#audioDiagCadence',metrics&&cadenceSamples?metrics.averageCallbackGapMs.toFixed(3)+' / '+metrics.maxCallbackGapMs.toFixed(3)+' ms':metrics?'MIDIENDO':'—');
  write('#audioDiagJitter',metrics&&cadenceSamples?metrics.averageJitterMs.toFixed(3)+' / '+metrics.maxJitterMs.toFixed(3)+' ms':metrics?'MIDIENDO':'—');
  write('#audioDiagLate',metrics&&cadenceSamples?lateCallbacks+' / '+cadenceSamples+' · '+latePercent.toFixed(2)+' %':metrics?'MIDIENDO':'—');
  write('#audioDiagGapPeak',metrics?gapPeakMs.toFixed(3)+' ms':'—');
  write('#audioDiagSolves',metrics?formatAudioDiagnosticNumber(engine.signalSolves)+' / '+formatAudioDiagnosticNumber(engine.driveComputes):'—');
  write('#audioDiagCache',metrics?formatAudioDiagnosticNumber(engine.eventCacheHits)+' / '+formatAudioDiagnosticNumber(engine.bridgeControlComputes):'—');
  write('#audioDiagVisual',metrics?formatAudioDiagnosticNumber(metrics.visualCheckpoints)+' / s · '+audioVisualCheckpointRate+' Hz':'—');
  write('#audioDiagFeedback',metrics?formatAudioDiagnosticNumber(engine.feedbackIterations)+' / '+formatAudioDiagnosticNumber(engine.unstableSolves):'—');
  const reset=$('#resetAudioDiagBtn');if(reset)reset.disabled=!state.audio;
}
function receiveAudioDiagnostics(metrics){
  if(!metrics||typeof metrics!=='object')return;
  state.audioDiagnostics=metrics;state.audioDiagnosticPeakMs=Math.max(state.audioDiagnosticPeakMs,Number(metrics.maxRenderMs)||0);state.audioDiagnosticGapPeakMs=Math.max(state.audioDiagnosticGapPeakMs,Number(metrics.maxCallbackGapMs)||0);updateAudioDiagnosticsPanel();
}
function receiveAudioVisualRuntime(message){
  const time=Number(message?.time),revision=Number(message?.revision),timelineRevision=Number(message?.timelineRevision);
  if(document.hidden||state.audioBackend!=='worklet'||!message?.runtime||!Number.isFinite(time)||revision!==state.audioRevision||timelineRevision!==state.audioTimelineRevision)return false;
  queueVisualOutputFrame({time,runtime:message.runtime,values:null});return true;
}
function resetAudioDiagnostics({notifyWorklet=true}={}){
  state.audioDiagnostics=null;state.audioDiagnosticPeakMs=0;state.audioDiagnosticGapPeakMs=0;if(notifyWorklet){if(state.audioBackend==='worklet')postAudioMessage({type:'resetDiagnostics'});else state.processor?.lunettaDiagnostics?.reset();}updateAudioDiagnosticsPanel();
}
function createLegacyAudioProcessor(){
  const proc=state.ctx.createScriptProcessor(1024,0,1),diagnostics=new AudioDiagnosticsAccumulator();signalEngine.performanceSnapshot({reset:true});
  proc.onaudioprocess=e=>{
    const out=e.outputBuffer.getChannelData(0);if(state.simulationPaused){out.fill(0);diagnostics.markDiscontinuity();return;}
    const sr=e.outputBuffer.sampleRate,contextBase=Number.isFinite(e.playbackTime)?e.playbackTime:state.ctx.currentTime,base=contextBase+state.audioTimeOffset,startedAt=performance.now();
    withSignalContext('audio',()=>{for(let i=0;i<out.length;i++){ const t=base+i/sr; out[i]=audioBusSignal(t); }});
    diagnostics.record(performance.now()-startedAt,out.length,sr,startedAt);if(diagnostics.shouldReport())receiveAudioDiagnostics(diagnostics.snapshot(signalEngine.performanceSnapshot({reset:true}),{reset:true}));
  };
  proc.lunettaDiagnostics=diagnostics;proc.connect(state.gain);state.processor=proc;state.audioBackend='legacy';alignAudioTimeline();return proc;
}
async function startAudio(){
  if(state.audioStarting)return;state.audioStarting=true;updateAudioBtn();
  try{
    if(state.ctx){alignAudioTimeline();await state.ctx.resume();state.audio=true;state.audioInterrupted=false;updateAudioBtn();return;}
    const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw new Error('Web Audio no está disponible en este navegador');
    resetAudioDiagnostics({notifyWorklet:false});state.ctx=new AC();state.ctx.onstatechange=()=>{if(state.audio&&state.ctx?.state==='suspended'&&!state.audioStarting){state.audioInterrupted=true;updateAudioBtn();}};state.gain=state.ctx.createGain();state.gain.gain.value=.22*Math.max(0,Math.min(1,Number(state.masterLevel)||0));state.gain.connect(state.ctx.destination);let fallbackReason='';
    try{
      if(!state.ctx.audioWorklet||typeof AudioWorkletNode==='undefined')throw new Error('AudioWorklet no está disponible en este origen');
      await state.ctx.audioWorklet.addModule('lunetta-audio-worklet.js?v=8');
      const processor=new AudioWorkletNode(state.ctx,'lunetta-audio',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[1]});
      processor.connect(state.gain);processor.port.onmessage=event=>{if(event.data?.type==='ready'){state.audioReady=true;updateAudioBtn();}else if(event.data?.type==='diagnostics')receiveAudioDiagnostics(event.data.metrics);else if(event.data?.type==='visualRuntime')receiveAudioVisualRuntime(event.data);else if(event.data?.type==='error'){state.audioReady=false;updateAudioDiagnosticsPanel();announce(`Error en AudioWorklet: ${event.data.message}.`);}};
      state.processor=processor;state.audioBackend='worklet';state.audioReady=false;
      const time=simulationTime(),patch=audioPatchData(),runtime=visualRuntimeAt(time);state.audioTimeOffset=time-state.ctx.currentTime;lastAudioPatchSignature=JSON.stringify(patch);clearVisualOutputFrames();queueVisualOutputFrame(captureVisualOutputFrame(time));state.audioTimelineRevision++;
      processor.port.postMessage({type:'init',revision:state.audioRevision,timelineRevision:state.audioTimelineRevision,timeOffset:state.audioTimeOffset,paused:state.simulationPaused,runtime,visualCheckpointsEnabled:!document.hidden,visualCheckpointRate:audioVisualCheckpointRate,...patch});
    }catch(error){fallbackReason=error?.message||String(error);createLegacyAudioProcessor();}
    await state.ctx.resume();state.audio=true;state.audioInterrupted=false;updateAudioBtn();if(fallbackReason)announce(`Audio iniciado con compatibilidad ScriptProcessor: ${fallbackReason}.`);
  }catch(error){state.audio=false;state.audioInterrupted=false;announce(`No se pudo iniciar el audio: ${error?.message||error}.`);updateAudioBtn();}
  finally{state.audioStarting=false;updateAudioBtn();}
}
async function resumeInterruptedAudio(){
  if(!state.ctx||state.audioStarting)return;state.audioStarting=true;updateAudioBtn();
  try{await state.ctx.resume();alignAudioTimeline();state.audio=true;state.audioInterrupted=false;announce('Audio reanudado y sincronizado después de volver a la aplicación.');}
  catch(error){state.audioInterrupted=true;announce(`Tocá nuevamente PLAY para reanudar el audio: ${error?.message||error}.`);}
  finally{state.audioStarting=false;updateAudioBtn();}
}
function stopAudio(){if(state.ctx)state.ctx.suspend();state.audio=false;state.audioInterrupted=false;clearVisualOutputFrames();updateAudioBtn();}
function updateAudioBtn(){const b=$('#audioBtn'),label=state.audioStarting?'INICIANDO AUDIO':state.audioInterrupted?'REANUDAR AUDIO':state.audio?'STOP AUDIO':'PLAY AUDIO';b.classList.toggle('playing',state.audio&&!state.audioInterrupted);b.disabled=state.audioStarting;b.dataset.audioBackend=state.audioBackend||'none';b.dataset.audioReady=String(state.audioReady);b.dataset.audioInterrupted=String(state.audioInterrupted);b.innerHTML=`<span class="led"></span>${label}`;updateSimulationTransport();updateAudioDiagnosticsPanel();}

function portCenter(port){ const el=document.querySelector(`[data-port="${port}"]`); if(!el||!el.getClientRects().length)return null; const r=el.getBoundingClientRect(), wr=$('#workspace').getBoundingClientRect(); return {x:r.left+r.width/2-wr.left+$('#workspace').scrollLeft,y:r.top+r.height/2-wr.top+$('#workspace').scrollTop}; }
function workspacePoint(clientX,clientY){ const wr=$('#workspace').getBoundingClientRect(); return {x:clientX-wr.left+$('#workspace').scrollLeft,y:clientY-wr.top+$('#workspace').scrollTop}; }
function pathFor(a,b){ const direction=b.x>=a.x?1:-1,dx=Math.max(70,Math.abs(b.x-a.x)*.48); const c1={x:a.x+dx*direction,y:a.y}; const c2={x:b.x-dx*direction,y:b.y}; return `M ${a.x} ${a.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${b.x} ${b.y}`; }
function announce(message){ $('#patchFeedback').textContent=message; }
function cableKey(cable){ return `${cable.from}|${cable.to}`; }
function updateCableSelectionStyles(){
  const svg=$('#cables'),key=state.selectedCable;
  const selectedPath=key?[...svg.querySelectorAll('[data-cable-key]')].find(el=>el.dataset.cableKey===key):null;
  if(key&&!selectedPath)state.selectedCable=null;
  svg.classList.toggle('has-selection',Boolean(state.selectedCable));
  svg.querySelectorAll('.cable').forEach(path=>path.classList.toggle('selected-cable',path.dataset.cableKey===state.selectedCable));
  svg.querySelectorAll('.cable-glow').forEach(path=>path.classList.toggle('selected-cable-glow',path.dataset.cableKey===state.selectedCable));
  const deleteButton=$('#deleteCableBtn');if(deleteButton)deleteButton.disabled=!state.selectedCable;
}
function clearCableSelection(){ state.selectedCable=null; updateCableSelectionStyles(); }
function selectCable(cable){
  clearSelection(); state.selectedCable=cableKey(cable); updateCableSelectionStyles();
  announce(`Cable seleccionado: ${cable.from} → ${cable.to}. Doble clic o Supr para quitarlo.`);
}
function deleteSelectedCable(){
  const cable=allCables().find(item=>cableKey(item)===state.selectedCable);
  if(cable)removeCable(cable);
}
function updatePortIndicators(){
  $$('.jack').forEach(j=>{
    const port=j.dataset.port;
    if(!j.dataset.baseTitle) j.dataset.baseTitle=j.title||port;
    const linked=connectionsFor(port),source=j.dataset.kind==='input'?linked.at(-1):null,connected=j.dataset.kind==='io'?linked.length>0:Boolean(source);
    j.classList.toggle('connected',connected);
    j.title=linked.length?`${port} ↔ ${linked.join(', ')}`:j.dataset.baseTitle;
    j.setAttribute('aria-label',j.title);
  });
}
function removeCable(cable){
  pushHistory(`quitar ${cable.from} → ${cable.to}`);
  state.selectedCable=null;
  state.userCables.splice(cable.index,1);
  syncSignalEnginePatch();
  const fallback=connectionFor(cable.to);
  announce(fallback?`Cable quitado. ${cable.to} vuelve a recibir ${fallback}.`:`Cable ${cable.from} → ${cable.to} quitado.`);
  drawCables();
}
function trimmedPathData(path,padding=24){
  const length=path.getTotalLength(); if(length<=padding*2)return path.getAttribute('d');
  const steps=Math.max(4,Math.ceil((length-padding*2)/10)); let d='';
  for(let i=0;i<=steps;i++){ const point=path.getPointAtLength(padding+(length-padding*2)*i/steps); d+=`${i?' L':'M'} ${point.x} ${point.y}`; }
  return d;
}
function addCablePath(svg,cable,idx){
  const a=portCenter(cable.from),b=portCenter(cable.to); if(!a||!b)return;
  const d=pathFor(a,b), color=wireColors[idx%wireColors.length],key=cableKey(cable);
  const path=document.createElementNS('http://www.w3.org/2000/svg','path');
  path.setAttribute('d',d); path.setAttribute('class','cable'); path.setAttribute('stroke',color); path.dataset.cableKey=key; svg.appendChild(path);
  const glow=path.cloneNode(); glow.setAttribute('class','cable-glow'); glow.dataset.cableKey=key; svg.appendChild(glow);
  const hit=path.cloneNode(); hit.setAttribute('d',trimmedPathData(path)); hit.setAttribute('class','cable-hit'); hit.setAttribute('tabindex','0'); hit.setAttribute('role','button'); hit.setAttribute('aria-label',`Seleccionar cable ${cable.from} a ${cable.to}; doble clic o Supr para quitarlo`); hit.dataset.cableKey=key; svg.appendChild(hit);
  const showHover=()=>path.classList.add('hover-preview'),hideHover=()=>path.classList.remove('hover-preview');
  hit.addEventListener('pointerenter',showHover); hit.addEventListener('pointerleave',hideHover); hit.addEventListener('focus',showHover); hit.addEventListener('blur',hideHover);
  let lastTouchTap=0,suppressTouchClick=false;
  hit.addEventListener('pointerup',event=>{if(event.pointerType!=='touch')return;const now=performance.now();if(now-lastTouchTap<360){suppressTouchClick=true;lastTouchTap=0;event.preventDefault();event.stopPropagation();removeCable(cable);}else lastTouchTap=now;});
  hit.addEventListener('click',e=>{e.stopPropagation();if(suppressTouchClick){suppressTouchClick=false;return;}selectCable(cable)});
  hit.addEventListener('dblclick',e=>{e.preventDefault();e.stopPropagation();removeCable(cable)});
  hit.addEventListener('keydown',e=>{
    if(['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();selectCable(cable)}
    if(['Delete','Backspace'].includes(e.key)){e.preventDefault();e.stopPropagation();removeCable(cable)}
  });
}
let cableDrawFrame=0;
function scheduleCableDraw(){
  if(cableDrawFrame)return;
  cableDrawFrame=requestAnimationFrame(()=>{cableDrawFrame=0;drawCables();});
}
function drawCables(){
  if(cableDrawFrame){cancelAnimationFrame(cableDrawFrame);cableDrawFrame=0;}
  syncSignalEnginePatch();
  const svg=$('#cables'),workspace=$('#workspace');svg.setAttribute('width',0);svg.setAttribute('height',0);const w=workspace.scrollWidth,h=workspace.scrollHeight;svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.setAttribute('width',w);svg.setAttribute('height',h);svg.innerHTML='';
  allCables().forEach((c,idx)=>addCablePath(svg,c,idx));
  updatePortIndicators();
  updateCableSelectionStyles();
  $('#patchCount').textContent=`${allCables().length} cables`;
}

function drawCablePreview(from,point){
  const svg=$('#cables'),start=portCenter(from); if(!start)return;
  let preview=$('#cablePreview');
  if(!preview){ preview=document.createElementNS('http://www.w3.org/2000/svg','path');preview.id='cablePreview';preview.setAttribute('class','cable-preview');svg.appendChild(preview); }
  preview.setAttribute('d',pathFor(start,point));
}
function clearCablePreview(){ $('#cablePreview')?.remove(); $$('.jack.drop-target').forEach(j=>j.classList.remove('drop-target')); }
function clearSelection(){ state.selected=null; $$('.jack.selected').forEach(j=>j.classList.remove('selected')); }
function selectPatchSource(port){
  clearSelection(); clearCableSelection(); state.selected=port; watchScopeTarget(port);
  const jack=document.querySelector(`[data-port="${port}"]`); jack?.classList.add('selected');
  announce(`${port} seleccionado y agregado al analizador. Elegí o arrastrá hasta una entrada o I/O.`);
}
function outputDependsOn(outputId,targetId,visited=new Set()){
  if(!outputId)return false;
  if(outputId===targetId)return true;
  if(visited.has(outputId))return false;
  visited.add(outputId);
  const info=dynamicPortInfo(outputId);if(!info)return false;
  const {module,port}=info;let inputs=[];
  if(module.type==='4040'&&divider4040PortPattern.test(port))inputs=['clock','reset'];
  else if(module.type==='4015'&&/^q[AB][1-4]$/.test(port)){const register=port.at(1);inputs=[`data${register}`,`clock${register}`,`reset${register}`];}
  else if(module.type==='4017'&&(/^q[0-9]$/.test(port)||port==='carryOut'))inputs=['clock'];
  else if(module.type==='attenuator'&&/^out[1-4]$/.test(port))inputs=[`in${port.slice(3)}`];
  else if(module.type==='buffer'&&/^out[1-4][a-d]$/.test(port))inputs=[`in${port.slice(3,4)}`];
  else if(module.type==='buttons'&&/^out[1-4]$/.test(port)&&module.params.signalMode)inputs=[`in${port.slice(3)}`];
  else if(module.type==='gateTrigger'&&/^out[1-4]$/.test(port))inputs=[`in${port.slice(3)}`];
  else if(module.type==='diodeOr'&&port==='out')inputs=Array.from({length:8},(_,index)=>`in${index+1}`);
  else if(module.type==='r2rDac'&&port==='out')inputs=Array.from({length:8},(_,index)=>`b${index}`);
  else if(logicGateTypes.has(module.type)&&port==='out')inputs=module.type==='not'?['in']:['a','b'];
  else if(module.type==='cvMixer'&&port==='out')inputs=Array.from({length:8},(_,index)=>`in${index+1}`);
  else if(module.type==='matrixMixer'&&/^out[1-4]$/.test(port))inputs=Array.from({length:4},(_,index)=>`in${index+1}`);
  else if(module.type==='audioMixer'&&port==='out')inputs=Array.from({length:6},(_,index)=>`in${index+1}`);
  return inputs.some(input=>outputDependsOn(connectionFor(`${module.id}.${input}`),targetId,visited));
}
function feedbackWarning(from,to){
  const source=dynamicPortInfo(from),target=dynamicPortInfo(to);
  if(source?.module.type!=='4017'||!/^q[0-9]$/.test(source.port)||target?.module.type!=='4093'||!/^gate[A-D]$/.test(target.port))return '';
  const channel=target.port.at(-1),gatedOscillator=`${target.module.id}.osc${channel}`,clockSource=connectionFor(`${source.module.id}.clock`);
  if(!outputDependsOn(clockSource,gatedOscillator))return '';
  return ` Atención: ${gatedOscillator.toUpperCase()} también alimenta el clock de ${source.module.id.toUpperCase()}; este lazo puede detener físicamente el 4017. Usá otro oscilador para su clock.`;
}
function networkDiagnosticWarning(port){
  signalEngine.invalidateSamples('visual');withSignalContext('visual',()=>signal(port,simulationTime()));const diagnostic=signalEngine.diagnostics('visual');
  if(diagnostic.status==='unstable')return ' Feedback inestable detectado: la red se representa como X.';
  if(diagnostic.status==='stable-feedback')return ' Feedback estable detectado y resuelto por convergencia.';
  if(diagnostic.status==='contention')return ' Contención detectada entre drivers: la red se representa como X.';
  return '';
}
function connectPorts(from,to){
  const fromDirection=dynamicPortInfo(from)?.direction,toDirection=dynamicPortInfo(to)?.direction;
  if(from===to||!['output','io'].includes(fromDirection)||!['input','io'].includes(toDirection)){
    clearSelection();announce('Conexión no válida. Usá una salida o I/O como origen y una entrada o I/O como destino.');return;
  }
  pushHistory(`conectar ${from} → ${to}`);
  const occupiedPorts=new Set([to]);if(fromDirection==='io')occupiedPorts.add(from);
  state.userCables=state.userCables.filter(cable=>!cable.some(port=>occupiedPorts.has(port)));state.userCables.push([from,to]);
  syncSignalEnginePatch();
  const warning=`${feedbackWarning(from,to)}${networkDiagnosticWarning(from)}`;
  clearSelection(); announce(`Cable conectado: ${from} → ${to}.${warning}`); drawCables();
}
function patchTargetAtPoint(clientX,clientY,sourcePort=state.selected){
  const eligible=jack=>jack&&jack.dataset.port!==sourcePort&&['input','io'].includes(jack.dataset.kind);
  const stacked=document.elementsFromPoint(clientX,clientY).map(el=>el.closest?.('.jack.input,.jack.io')).find(eligible);
  if(stacked)return stacked;
  return $$('.jack.input,.jack.io').filter(eligible).find(j=>{const r=j.getBoundingClientRect(),padding=6;return clientX>=r.left-padding&&clientX<=r.right+padding&&clientY>=r.top-padding&&clientY<=r.bottom+padding})||null;
}

function resetLab({record=true}={}){
  if(record)pushHistory('reiniciar laboratorio');
  state.templateName=null;rememberSelectedTemplate(null);state.userCables=[];resetBuilder();state.scopeTarget='silence';state.scopeTargets=[];state.scopeX=null;state.scopeY=null;clearSelection();clearCableSelection();resetSimulation({announceResult:false});renderTemplateOptions('base');$('#patchTitle').textContent='Laboratorio vacío';updateScopeLabel();
  syncControls(); drawCables();
  announce('Laboratorio reiniciado: canvas libre vacío y simulación en fase cero.');
}
function syncControls(){
  $$('.knob').forEach(knob=>{const value=controlValueForElement(knob);if(value!=null){knob.dataset.value=value;setKnobVisual(knob,value);}});
  $$('.mini-fader').forEach(fader=>{const value=controlValueForElement(fader);if(value!=null){fader.dataset.value=value;fader.style.setProperty('--value',value);}});
  const timeDiv=$('#scopeTimeDiv');if(timeDiv)timeDiv.value=String(state.scopeTimeDiv);
  applyScopeLayout();updateScopeWindowLabel();updateReads();syncAudioGain();
}
function dynamicModuleForControl(el){return el.dataset.moduleId?builder.modules.find(module=>module.id===el.dataset.moduleId):null;}
function controlValueForElement(el){const module=dynamicModuleForControl(el);return module?module.params[el.dataset.param]:state[el.dataset.control];}
function controlName(el){return el.dataset.moduleId?`${el.dataset.moduleId}.${el.dataset.param}`:el.dataset.control;}
function updateReads(){
  $('#masterLevelRead').textContent=`${Math.round(state.masterLevel*100)}%`;
  $$('[data-read-module]').forEach(readout=>{const module=builder.modules.find(item=>item.id===readout.dataset.readModule);if(!module)return;const value=module.params[readout.dataset.readParam],unit=readout.dataset.unit||'',display=unit==='%'?Math.round(value*100):unit==='Hz'?formatFrequency(value):Math.round(value);readout.textContent=`${display} ${unit}`.trim();});
}
function setKnobVisual(el,val){ const min=+el.dataset.min,max=+el.dataset.max,n=(val-min)/(max-min),angle=-135+n*270; el.style.setProperty('--angle',`${angle}deg`); }
function setControl(el,val){ const min=+(el.dataset.min??0),max=+(el.dataset.max??1);val=Math.max(min,Math.min(max,val));const module=dynamicModuleForControl(el);if(module){module.params[el.dataset.param]=val;publishAudioModuleParams(module);}else{state[el.dataset.control]=val;syncAudioGain();}signalEngine.invalidateSamples();el.dataset.value=val;if(el.classList.contains('knob'))setKnobVisual(el,val);else el.style.setProperty('--value',val);updateReads(); }
function knobDragDelta(el,pixels,fine=false){
  const min=+el.dataset.min,max=+el.dataset.max,fineStep=+el.dataset.fineStep||0;
  return pixels*(fine&&fineStep?fineStep:(max-min)/120);
}
function knobWheelDelta(el,deltaY,fine=false){
  const min=+el.dataset.min,max=+el.dataset.max,fineStep=+el.dataset.fineStep||0;
  return fine&&fineStep?-Math.sign(deltaY)*fineStep:-(deltaY/1000)*(max-min);
}
function fineAdjustedValue(el,value,fine=false){const step=+el.dataset.fineStep||0;return fine&&step?Math.round(value/step)*step:value;}
function bindKnob(el){
  if(el.dataset.knobBound)return;el.dataset.knobBound='true';setKnobVisual(el,+el.dataset.value);let previousY,pressStartY,activePointer=null,historySaved=false,touchFine=false,longPressTimer=0;
  const clearLongPress=()=>{if(longPressTimer){clearTimeout(longPressTimer);longPressTimer=0;}};
  const finish=event=>{if(activePointer!==null&&event.pointerId!==activePointer)return;clearLongPress();previousY=null;pressStartY=null;activePointer=null;touchFine=false;el.classList.remove('fine-adjusting');};
  el.addEventListener('pointerdown',event=>{if(event.button!==0)return;previousY=pressStartY=event.clientY;activePointer=event.pointerId;historySaved=false;touchFine=false;el.setPointerCapture(event.pointerId);if(event.pointerType==='touch')longPressTimer=setTimeout(()=>{longPressTimer=0;touchFine=true;previousY=pressStartY;el.classList.add('fine-adjusting');announce(`${controlName(el)}: ajuste fino táctil activo.`);},450);});
  el.addEventListener('pointermove',event=>{if(previousY==null||event.pointerId!==activePointer)return;if(event.pointerType==='touch'&&!touchFine&&Math.abs(event.clientY-pressStartY)>6)clearLongPress();const pixels=previousY-event.clientY;previousY=event.clientY,fine=event.shiftKey||touchFine,delta=knobDragDelta(el,pixels,fine);if(!historySaved&&Math.abs(delta)>.0001){pushHistory(`ajustar ${controlName(el)}`);historySaved=true}setControl(el,fineAdjustedValue(el,+el.dataset.value+delta,fine));});
  el.addEventListener('pointerup',finish);el.addEventListener('pointercancel',finish);el.addEventListener('lostpointercapture',finish);
  el.addEventListener('wheel',e=>{e.preventDefault();const delta=knobWheelDelta(el,e.deltaY,e.shiftKey);if(!delta)return;pushHistory(`ajustar ${controlName(el)}`);setControl(el,fineAdjustedValue(el,+el.dataset.value+delta,e.shiftKey))},{passive:false});
}
function bindFader(el){ if(el.dataset.faderBound)return;el.dataset.faderBound='true';let sy,sv,historySaved=false; el.style.setProperty('--value',el.dataset.value); el.addEventListener('pointerdown',e=>{sy=e.clientY;sv=+el.dataset.value;historySaved=false;el.setPointerCapture(e.pointerId)}); el.addEventListener('pointermove',e=>{if(sy==null)return;const value=sv+(sy-e.clientY)/70;if(!historySaved&&Math.abs(value-sv)>.0001){pushHistory(`ajustar ${controlName(el)}`);historySaved=true}setControl(el,value)});el.addEventListener('pointerup',()=>sy=null);el.addEventListener('pointercancel',()=>sy=null); }

function buttonModuleForControl(button){return builder.modules.find(module=>module.id===button.dataset.buttonModule);}
function syncButtonControlVisual(button){
  const module=buttonModuleForControl(button),active=Boolean(module?.params.toggleMode&&module.params[`toggle${button.dataset.buttonChannel}`]);button.classList.toggle('is-pressed',active);button.setAttribute('aria-pressed',String(active));
}
function setMomentaryControlVisual(button,pressed){
  setMomentaryButton(button.dataset.momentaryPort,pressed);button.classList.toggle('is-pressed',pressed);button.setAttribute('aria-pressed',String(pressed));
}
function releaseMomentaryControls(root=document){
  root.querySelectorAll?.('.logic-push-button').forEach(button=>{const module=buttonModuleForControl(button);module?.params.toggleMode?syncButtonControlVisual(button):setMomentaryControlVisual(button,false);});
}
function bindMomentaryControl(button){
  if(button.dataset.momentaryBound)return;button.dataset.momentaryBound='true';
  const isToggle=()=>Boolean(buttonModuleForControl(button)?.params.toggleMode),press=()=>isToggle()?toggleButtonState(button.dataset.buttonModule,button.dataset.buttonChannel):setMomentaryControlVisual(button,true),release=()=>{if(!isToggle())setMomentaryControlVisual(button,false);};
  button.addEventListener('pointerdown',event=>{if(event.button!==0)return;event.preventDefault();button.focus({preventScroll:true});if(!isToggle())button.setPointerCapture(event.pointerId);press();});
  button.addEventListener('pointerup',release);button.addEventListener('pointercancel',release);button.addEventListener('lostpointercapture',release);
  button.addEventListener('keydown',event=>{if(![' ','Enter'].includes(event.key)||event.repeat)return;event.preventDefault();press();});
  button.addEventListener('keyup',event=>{if(![' ','Enter'].includes(event.key))return;event.preventDefault();release();});button.addEventListener('blur',release);
}
function bindSwitchMatrixCell(button){
  if(button.dataset.switchMatrixBound)return;button.dataset.switchMatrixBound='true';
  button.addEventListener('click',()=>{
    const module=builder.modules.find(item=>item.id===button.dataset.switchMatrixModule),param=button.dataset.switchMatrixParam;if(!module||!(param in module.params))return;
    pushHistory(`conmutar ${module.id}.${param}`);module.params[param]=!module.params[param];button.classList.toggle('is-active',module.params[param]);button.setAttribute('aria-pressed',String(module.params[param]));signalEngine.invalidateSamples();publishAudioModuleParams(module);announce(`${module.id.toUpperCase()} ${param.toUpperCase()} ${module.params[param]?'CERRADO':'ABIERTO'}.`);
  });
}

let dragGesture=null,suppressClickFor=null;
function bindJack(jack){
  if(jack.dataset.jackBound)return;jack.dataset.jackBound='true';
  if(['output','io'].includes(jack.dataset.kind)){
    jack.addEventListener('pointerdown',event=>{if(event.button!==0)return;dragGesture={jack,port:jack.dataset.port,startX:event.clientX,startY:event.clientY,active:false};jack.setPointerCapture(event.pointerId)});
    jack.addEventListener('pointermove',event=>{
      if(!dragGesture||dragGesture.jack!==jack)return;
      if(!dragGesture.active&&Math.hypot(event.clientX-dragGesture.startX,event.clientY-dragGesture.startY)>4){dragGesture.active=true;selectPatchSource(dragGesture.port)}
      if(!dragGesture.active)return;drawCablePreview(dragGesture.port,workspacePoint(event.clientX,event.clientY));const target=patchTargetAtPoint(event.clientX,event.clientY,dragGesture.port);$$('.jack.input,.jack.io').forEach(input=>input.classList.toggle('drop-target',input===target));
    });
    jack.addEventListener('pointerup',event=>{
      if(!dragGesture||dragGesture.jack!==jack)return;const wasDrag=dragGesture.active,target=patchTargetAtPoint(event.clientX,event.clientY,dragGesture.port);dragGesture=null;clearCablePreview();
      if(wasDrag){suppressClickFor=jack;setTimeout(()=>{if(suppressClickFor===jack)suppressClickFor=null},0);event.preventDefault();target?connectPorts(jack.dataset.port,target.dataset.port):(clearSelection(),announce('Conexión cancelada.'))}
    });
    jack.addEventListener('pointercancel',()=>{dragGesture=null;clearCablePreview();clearSelection()});
  }
  jack.addEventListener('click',()=>{
    if(suppressClickFor===jack){suppressClickFor=null;return;}
    const kind=jack.dataset.kind,port=jack.dataset.port;
    if(kind==='input'){if(state.selected)connectPorts(state.selected,port);return;}
    if(kind==='io'&&state.selected&&state.selected!==port){connectPorts(state.selected,port);return;}
    if(['output','io'].includes(kind))state.selected===port?(clearSelection(),announce('Selección cancelada.')):selectPatchSource(port);
  });
}
function bindInteractiveElements(root=document){
  root.querySelectorAll('.jack').forEach(bindJack);root.querySelectorAll('.knob').forEach(bindKnob);root.querySelectorAll('.mini-fader').forEach(bindFader);root.querySelectorAll('.logic-push-button').forEach(bindMomentaryControl);root.querySelectorAll('.switch-matrix-cell').forEach(bindSwitchMatrixCell);
}
function setSidebarOpen(open,{restoreFocus=false}={}){
  const allowed=Boolean(open&&isMobileLayout()),toggle=$('#sidebarToggle'),sidebar=$('#sidebar');document.body.classList.toggle('mobile-sidebar-open',allowed);toggle?.setAttribute('aria-expanded',String(allowed));if(sidebar)sidebar.setAttribute('aria-hidden',String(isMobileLayout()&&!allowed));if(allowed)$('#sidebarClose')?.focus({preventScroll:true});else if(restoreFocus)toggle?.focus({preventScroll:true});
}
function syncResponsiveLayout(){if(!isMobileLayout())setSidebarOpen(false);else $('#sidebar')?.setAttribute('aria-hidden',String(!document.body.classList.contains('mobile-sidebar-open')));applyCanvasScale({redraw:false});applyScopeLayout();scheduleCableDraw();}

$('#sidebarToggle').addEventListener('click',()=>setSidebarOpen(!document.body.classList.contains('mobile-sidebar-open')));$('#sidebarClose').addEventListener('click',()=>setSidebarOpen(false,{restoreFocus:true}));$('#sidebarBackdrop').addEventListener('click',()=>setSidebarOpen(false,{restoreFocus:true}));
$('#canvasZoomOut').addEventListener('click',()=>setCanvasScale(state.canvasScale-.1,{announceResult:true}));$('#canvasZoomIn').addEventListener('click',()=>setCanvasScale(state.canvasScale+.1,{announceResult:true}));$('#canvasZoomReset').addEventListener('click',()=>setCanvasScale(1,{announceResult:true}));
$('#audioBtn').addEventListener('click',()=>state.audio&&state.audioInterrupted?resumeInterruptedAudio():state.audio?stopAudio():startAudio());
document.addEventListener('visibilitychange',()=>{
  postAudioMessage({type:'visualCheckpoints',enabled:!document.hidden,rate:audioVisualCheckpointRate});
  if(document.hidden)clearVisualOutputFrames();
  if(!(isMobileLayout()||coarsePointerQuery.matches)||!state.ctx||!state.audio)return;
  if(document.hidden){state.audioInterrupted=true;state.ctx.suspend().catch(()=>{}).finally(updateAudioBtn);}
  else if(state.audioInterrupted){updateAudioBtn();announce('El audio quedó suspendido al salir de la aplicación. Tocá REANUDAR AUDIO para continuar sincronizado.');}
});
$('#resetAudioDiagBtn').addEventListener('click',()=>{resetAudioDiagnostics();announce('Picos y ventana de diagnóstico de audio reiniciados.');});
$('#pauseSimBtn').addEventListener('click',pauseSimulation);$('#continueSimBtn').addEventListener('click',continueSimulation);$('#resetSimBtn').addEventListener('click',()=>resetSimulation());
$('#resetBtn').addEventListener('click',()=>resetLab());
$('#undoBtn').addEventListener('click',undo);
$('#deleteCableBtn').addEventListener('click',deleteSelectedCable);
$('#clearAllBtn').addEventListener('click',()=>{const count=state.userCables.length;if(count)pushHistory('quitar todos los cables');state.userCables=[];clearSelection();clearCableSelection();clearCablePreview();drawCables();announce(count?`${count} cable${count===1?'':'s'} quitado${count===1?'':'s'} del patch. Ctrl+Z puede restaurarlo${count===1?'':'s'}.`:'El patch ya está sin cables.')});
$('#clearScopeBtn').addEventListener('click',clearScopeTargets);
$('#scopeTraces').addEventListener('click',event=>{const button=event.target.closest('[data-remove-scope]');if(button)removeScopeTarget(button.dataset.removeScope);});
$('#scopeTimeDiv').addEventListener('change',event=>{
  const value=Number(event.target.value);if(!Number.isFinite(value)||value===state.scopeTimeDiv)return;
  pushHistory('cambiar TIME/DIV del analizador');state.scopeTimeDiv=value;resetLogicAnalyzer();updateScopeWindowLabel();announce(`Analizador: ${formatScopeTime(value)} por división, ventana total ${formatScopeTime(logicAnalyzerWindow())}.`);
});
$('#saveTemplateBtn').addEventListener('click',saveCurrentTemplate);$('#saveAsTemplateBtn').addEventListener('click',saveTemplateAs);$('#loadTemplateBtn').addEventListener('click',()=>loadTemplate());$('#deleteTemplateBtn').addEventListener('click',deleteTemplate);
$('#exportTemplateBtn').addEventListener('click',exportSelectedTemplate);$('#importTemplateBtn').addEventListener('click',()=>$('#importTemplateFile').click());$('#importTemplateFile').addEventListener('change',event=>importTemplatesFromFile(event.target.files?.[0]));
$('#templateSelect').addEventListener('change',event=>{resetTemplateDeleteConfirmation();rememberSelectedTemplate(event.target.value||null);updateCurrentTemplateLabel()});
$('#templateName').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();saveTemplateAs()}});

let paletteDragType=null,suppressPaletteClick=false;
function clearPaletteDrag(){
  paletteDragType=null;$$('.module-card.dragging').forEach(card=>card.classList.remove('dragging'));$('#customBoards')?.classList.remove('module-drop-target');
}
$('#modulePalette').addEventListener('click',event=>{
  const card=event.target.closest('[data-module-type]');if(!card)return;
  if(suppressPaletteClick){event.preventDefault();return;}
  addModule(card.dataset.moduleType);if(isMobileLayout())setSidebarOpen(false,{restoreFocus:true});
});
$('#modulePalette').addEventListener('dragstart',event=>{
  const card=event.target.closest('[data-module-type]');if(!card)return;
  paletteDragType=card.dataset.moduleType;suppressPaletteClick=true;card.classList.add('dragging');
  event.dataTransfer.effectAllowed='copy';event.dataTransfer.setData('text/x-lunetta-module',paletteDragType);event.dataTransfer.setData('text/plain',paletteDragType);
});
$('#modulePalette').addEventListener('dragend',()=>{clearPaletteDrag();setTimeout(()=>suppressPaletteClick=false,0)});
$('#workspace').addEventListener('dragover',event=>{
  const stage=event.target.closest('#customBoards');$('#customBoards')?.classList.toggle('module-drop-target',Boolean(stage&&paletteDragType));
  if(!stage||!paletteDragType)return;event.preventDefault();event.dataTransfer.dropEffect='copy';
});
$('#workspace').addEventListener('drop',event=>{
  const stage=event.target.closest('#customBoards'),type=paletteDragType||event.dataTransfer.getData('text/x-lunetta-module');
  if(!stage||!moduleCatalog[type]){clearPaletteDrag();return;}
  event.preventDefault();const position=moduleDropPosition(stage,type,event.clientX,event.clientY);clearPaletteDrag();addModule(type,position);
});

let builderDrag=null;
$('#workspace').addEventListener('click',event=>{
  const pullToggle=event.target.closest('[data-toggle-button-pull]');if(pullToggle){event.stopPropagation();toggleButtonPull(pullToggle.dataset.toggleButtonPull);return;}
  const behaviorToggle=event.target.closest('[data-toggle-button-behavior]');if(behaviorToggle){event.stopPropagation();toggleButtonBehavior(behaviorToggle.dataset.toggleButtonBehavior);return;}
  const sourceToggle=event.target.closest('[data-toggle-button-source]');if(sourceToggle){event.stopPropagation();toggleButtonSource(sourceToggle.dataset.toggleButtonSource);return;}
  const rangeToggle=event.target.closest('[data-toggle-osc-range]');if(rangeToggle){event.stopPropagation();toggleOscillatorRange(rangeToggle.dataset.toggleOscRange);return;}
  const panelToggle=event.target.closest('[data-toggle-osc-panel]');if(panelToggle){event.stopPropagation();toggleOscillatorPanel(panelToggle.dataset.toggleOscPanel);return;}
  const removeModuleButton=event.target.closest('[data-remove-module]');if(removeModuleButton){event.stopPropagation();removeModule(removeModuleButton.dataset.removeModule);return;}
});
$('#workspace').addEventListener('change',event=>{const selector=event.target.closest('[data-led-color-module]');if(selector)updateLedMonitorColor(selector.dataset.ledColorModule,selector.value);});
$('#workspace').addEventListener('pointerdown',event=>{
  const header=event.target.closest('.builder-module>.module-tag');if(!header||event.target.closest('button'))return;
  const element=header.closest('.builder-module'),module=builder.modules.find(item=>item.id===element.dataset.moduleId);if(!module)return;
  builderDrag={header,element,module,startX:event.clientX,startY:event.clientY,x:module.x,y:module.y,moved:false};header.setPointerCapture(event.pointerId);event.preventDefault();
});
$('#workspace').addEventListener('pointermove',event=>{
  if(!builderDrag)return;const scale=effectiveCanvasScale(),dx=(event.clientX-builderDrag.startX)/scale,dy=(event.clientY-builderDrag.startY)/scale;if(!builderDrag.moved&&Math.hypot(dx,dy)>3){pushHistory(`mover ${moduleCatalog[builderDrag.module.type].label}`);builderDrag.moved=true;}
  if(!builderDrag.moved)return;const stage=$('#customBoards'),maxX=Math.max(24,stage.clientWidth-builderDrag.element.offsetWidth-24);
  builderDrag.module.x=Math.max(24,Math.min(maxX,builderDrag.x+dx));builderDrag.module.y=Math.max(24,builderDrag.y+dy);builderDrag.element.style.left=`${builderDrag.module.x}px`;builderDrag.element.style.top=`${builderDrag.module.y}px`;stage.style.height=`${canvasStageHeight()}px`;scheduleCableDraw();
});
$('#workspace').addEventListener('pointerup',()=>{if(builderDrag?.moved){renderBuilder();announce(`${moduleCatalog[builderDrag.module.type].label} movido.`)}builderDrag=null});
$('#workspace').addEventListener('pointercancel',()=>{builderDrag=null});

const canvasTouchPointers=new Map();let canvasTouchGesture=null;
function canvasGestureTarget(target){return !target.closest?.('.builder-module,.scope-card,.canvas-zoom-controls,.mobile-cable-delete,.cable-hit,.jack,button,input,select,textarea,label');}
function touchPair(){return [...canvasTouchPointers.values()].slice(0,2);}
function touchCenter(points){return {x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2};}
function touchDistance(points){return Math.hypot(points[1].x-points[0].x,points[1].y-points[0].y);}
$('#workspace').addEventListener('pointerdown',event=>{
  if(!isMobileLayout()||event.pointerType!=='touch'||!canvasGestureTarget(event.target))return;canvasTouchPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});$('#workspace').setPointerCapture(event.pointerId);event.preventDefault();
  if(canvasTouchPointers.size===1)canvasTouchGesture={mode:'pan',lastX:event.clientX,lastY:event.clientY};
  else{const points=touchPair();canvasTouchGesture={mode:'pinch',lastCenter:touchCenter(points),lastDistance:Math.max(1,touchDistance(points))};}
});
$('#workspace').addEventListener('pointermove',event=>{
  if(!canvasTouchPointers.has(event.pointerId))return;canvasTouchPointers.set(event.pointerId,{x:event.clientX,y:event.clientY});const workspace=$('#workspace');event.preventDefault();
  if(canvasTouchPointers.size>=2){const points=touchPair(),center=touchCenter(points),distance=Math.max(1,touchDistance(points));if(canvasTouchGesture?.mode!=='pinch')canvasTouchGesture={mode:'pinch',lastCenter:center,lastDistance:distance};else{workspace.scrollLeft-=center.x-canvasTouchGesture.lastCenter.x;workspace.scrollTop-=center.y-canvasTouchGesture.lastCenter.y;setCanvasScale(state.canvasScale*distance/canvasTouchGesture.lastDistance,{clientX:center.x,clientY:center.y});canvasTouchGesture.lastCenter=center;canvasTouchGesture.lastDistance=distance;}return;}
  const point=[...canvasTouchPointers.values()][0];if(canvasTouchGesture?.mode!=='pan')canvasTouchGesture={mode:'pan',lastX:point.x,lastY:point.y};else{workspace.scrollLeft+=canvasTouchGesture.lastX-point.x;workspace.scrollTop+=canvasTouchGesture.lastY-point.y;canvasTouchGesture.lastX=point.x;canvasTouchGesture.lastY=point.y;}
});
const finishCanvasTouch=event=>{if(!canvasTouchPointers.has(event.pointerId))return;canvasTouchPointers.delete(event.pointerId);if(canvasTouchPointers.size===1){const point=[...canvasTouchPointers.values()][0];canvasTouchGesture={mode:'pan',lastX:point.x,lastY:point.y};}else if(!canvasTouchPointers.size)canvasTouchGesture=null;};
$('#workspace').addEventListener('pointerup',finishCanvasTouch);$('#workspace').addEventListener('pointercancel',finishCanvasTouch);

window.addEventListener('resize',syncResponsiveLayout);if(mobileLayoutQuery.addEventListener)mobileLayoutQuery.addEventListener('change',syncResponsiveLayout);else mobileLayoutQuery.addListener?.(syncResponsiveLayout);
$('#workspace').addEventListener('click',e=>{if(!e.target.closest?.('.cable-hit,.jack'))clearCableSelection()});
window.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!e.shiftKey){e.preventDefault();undo();return;}
  if(['Delete','Backspace'].includes(e.key)&&state.selectedCable){e.preventDefault();deleteSelectedCable();return;}
  if(e.key==='Escape'){if(document.body.classList.contains('mobile-sidebar-open')){setSidebarOpen(false,{restoreFocus:true});return;}dragGesture=null;clearCablePreview();clearSelection();clearCableSelection();announce('Selección cancelada.')}
});

const scope=$('#scope'),scopeCard=$('.scope-card'),scopeMoveHandle=$('#scopeMoveHandle'),sctx=scope.getContext('2d');
const logicAnalyzerHistory=[],logicAnalyzerIntervals=[];
let logicAnalyzerLastTime=null,logicAnalyzerTargetSignature='';
function syncScopeCanvasSize(){
  const rect=scope.getBoundingClientRect(),width=Math.max(1,Math.round(rect.width)),height=Math.max(1,Math.round(rect.height));
  if(scope.width!==width)scope.width=width;if(scope.height!==height)scope.height=height;
}
function scopeCardPosition(){
  const workspace=$('#workspace'),workspaceRect=workspace.getBoundingClientRect(),rect=scopeCard.getBoundingClientRect();
  return {x:rect.left-workspaceRect.left+workspace.scrollLeft,y:rect.top-workspaceRect.top+workspace.scrollTop};
}
function defaultScopePosition(width){
  const workspace=$('#workspace'),head=$('.workspace-head'),workspaceRect=workspace.getBoundingClientRect(),headRect=head.getBoundingClientRect();
  return {x:headRect.right-workspaceRect.left+workspace.scrollLeft-width,y:headRect.top-workspaceRect.top+workspace.scrollTop};
}
function clampedScopePosition(x,y,width,height){
  const workspace=$('#workspace'),maxX=Math.max(0,workspace.scrollWidth-width),maxY=Math.max(0,workspace.scrollHeight-height);
  return {x:Math.max(0,Math.min(maxX,x)),y:Math.max(0,Math.min(maxY,y))};
}
function scopeSizeLimits(){const workspace=$('#workspace'),mobileMaximum=Math.max(280,(workspace?.clientWidth||320)-20);return {minimumWidth:isMobileLayout()?Math.min(320,mobileMaximum):320,maximumWidth:isMobileLayout()?Math.min(900,mobileMaximum):900,minimumHeight:220,maximumHeight:isMobileLayout()?Math.max(220,Math.min(700,(workspace?.clientHeight||700)-24)):700};}
function setScopeCollapsed(collapsed){
  state.scopeCollapsed=Boolean(collapsed);scopeCard.classList.toggle('scope-collapsed',state.scopeCollapsed);const button=$('#scopeCollapseBtn');if(button){button.textContent=state.scopeCollapsed?'+':'—';button.setAttribute('aria-expanded',String(!state.scopeCollapsed));button.setAttribute('aria-label',state.scopeCollapsed?'Expandir analizador':'Minimizar analizador');}
  const head=$('.workspace-head');if(state.scopeCollapsed){if(head)head.style.minHeight='30px';applyScopePosition();syncScopeCanvasSize();}else applyScopeLayout();
}
function applyScopePosition(){
  if(!scopeCard)return;
  const rect=scopeCard.getBoundingClientRect(),width=rect.width||state.scopeWidth,height=rect.height||state.scopeHeight,fallback=defaultScopePosition(width);
  const position=clampedScopePosition(Number.isFinite(state.scopeX)?state.scopeX:fallback.x,Number.isFinite(state.scopeY)?state.scopeY:fallback.y,width,height);
  scopeCard.style.left=position.x+'px';scopeCard.style.top=position.y+'px';
}
function applyScopeLayout(){
  if(!scopeCard)return;
  if(state.scopeCollapsed){setScopeCollapsed(true);return;}
  const limits=scopeSizeLimits(),storedWidth=Math.max(320,Math.min(900,Number(state.scopeWidth)||470)),storedHeight=Math.max(220,Math.min(700,Number(state.scopeHeight)||225)),width=Math.max(limits.minimumWidth,Math.min(limits.maximumWidth,storedWidth)),height=Math.max(limits.minimumHeight,Math.min(limits.maximumHeight,storedHeight));
  if(!isMobileLayout()){state.scopeWidth=storedWidth;state.scopeHeight=storedHeight;}scopeCard.style.width=width+'px';scopeCard.style.height=height+'px';
  const head=$('.workspace-head');if(head)head.style.minHeight=height+'px';
  applyScopePosition();requestAnimationFrame(syncScopeCanvasSize);
}
function scopeResizeDimensions(direction,width,height,dx,dy){
  return {width:width+(direction.includes('e')?dx:-dx),height:height+(direction.includes('s')?dy:-dy)};
}
const scopeResizeObserver=new ResizeObserver(entries=>{
  const rect=entries[0]?.target.getBoundingClientRect();if(!rect)return;
  if(state.scopeCollapsed){syncScopeCanvasSize();return;}
  if(isMobileLayout()){const head=$('.workspace-head');if(head)head.style.minHeight=Math.round(rect.height)+'px';applyScopePosition();syncScopeCanvasSize();scheduleCableDraw();return;}
  state.scopeWidth=Math.round(rect.width);state.scopeHeight=Math.round(rect.height);
  const head=$('.workspace-head');if(head)head.style.minHeight=state.scopeHeight+'px';
  applyScopePosition();syncScopeCanvasSize();scheduleCableDraw();
});
scopeResizeObserver.observe(scopeCard);
let scopeMoveDrag=null;
if(scopeMoveHandle){
  scopeMoveHandle.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    const position=scopeCardPosition();
    scopeMoveDrag={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,x:position.x,y:position.y,moved:false};
    scopeMoveHandle.setPointerCapture(event.pointerId);scopeCard.classList.add('scope-moving');event.preventDefault();
  });
  scopeMoveHandle.addEventListener('pointermove',event=>{
    if(!scopeMoveDrag||scopeMoveDrag.pointerId!==event.pointerId)return;
    const dx=event.clientX-scopeMoveDrag.startX,dy=event.clientY-scopeMoveDrag.startY;
    if(!scopeMoveDrag.moved&&Math.hypot(dx,dy)>3){pushHistory('mover analizador');scopeMoveDrag.moved=true;}
    if(!scopeMoveDrag.moved)return;
    const rect=scopeCard.getBoundingClientRect(),position=clampedScopePosition(scopeMoveDrag.x+dx,scopeMoveDrag.y+dy,rect.width,rect.height);
    state.scopeX=position.x;state.scopeY=position.y;applyScopePosition();
  });
  const finishScopeMove=event=>{
    if(!scopeMoveDrag||scopeMoveDrag.pointerId!==event.pointerId)return;
    const moved=scopeMoveDrag.moved;scopeMoveDrag=null;scopeCard.classList.remove('scope-moving');
    if(moved)announce('Analizador movido a '+Math.round(state.scopeX)+' × '+Math.round(state.scopeY)+' px.');
  };
  scopeMoveHandle.addEventListener('pointerup',finishScopeMove);scopeMoveHandle.addEventListener('pointercancel',finishScopeMove);
  scopeMoveHandle.addEventListener('keydown',event=>{
    const changes={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]},change=changes[event.key];if(!change)return;
    event.preventDefault();pushHistory('mover analizador');
    const current=scopeCardPosition(),rect=scopeCard.getBoundingClientRect(),step=event.shiftKey?2:10,position=clampedScopePosition(current.x+Math.sign(change[0])*step,current.y+Math.sign(change[1])*step,rect.width,rect.height);
    state.scopeX=position.x;state.scopeY=position.y;applyScopePosition();announce('Analizador movido a '+Math.round(state.scopeX)+' × '+Math.round(state.scopeY)+' px.');
  });
}
let scopeResizeDrag=null;
$$('[data-scope-resize]').forEach(handle=>{
  handle.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    const rect=scopeCard.getBoundingClientRect(),position=scopeCardPosition();
    scopeResizeDrag={handle,direction:handle.dataset.scopeResize,startX:event.clientX,startY:event.clientY,width:rect.width,height:rect.height,x:position.x,y:position.y,moved:false};
    handle.setPointerCapture(event.pointerId);event.preventDefault();
  });
  handle.addEventListener('pointermove',event=>{
    if(!scopeResizeDrag||scopeResizeDrag.handle!==handle)return;
    const dx=event.clientX-scopeResizeDrag.startX,dy=event.clientY-scopeResizeDrag.startY;
    if(!scopeResizeDrag.moved&&Math.hypot(dx,dy)>3){pushHistory('redimensionar analizador');scopeResizeDrag.moved=true;}
    if(!scopeResizeDrag.moved)return;
    const dimensions=scopeResizeDimensions(scopeResizeDrag.direction,scopeResizeDrag.width,scopeResizeDrag.height,dx,dy);
    const limits=scopeSizeLimits(),width=Math.max(limits.minimumWidth,Math.min(limits.maximumWidth,dimensions.width)),height=Math.max(limits.minimumHeight,Math.min(limits.maximumHeight,dimensions.height));
    const x=scopeResizeDrag.x+(scopeResizeDrag.direction.includes('w')?scopeResizeDrag.width-width:0),y=scopeResizeDrag.y+(scopeResizeDrag.direction.includes('n')?scopeResizeDrag.height-height:0),position=clampedScopePosition(x,y,width,height);
    state.scopeWidth=width;state.scopeHeight=height;state.scopeX=position.x;state.scopeY=position.y;applyScopeLayout();
  });
  const finish=()=>{if(scopeResizeDrag?.handle!==handle)return;const moved=scopeResizeDrag.moved;scopeResizeDrag=null;if(moved)announce('Analizador redimensionado a '+Math.round(state.scopeWidth)+' × '+Math.round(state.scopeHeight)+' px.');};
  handle.addEventListener('pointerup',finish);handle.addEventListener('pointercancel',finish);
  handle.addEventListener('keydown',event=>{
    const changes={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,-10],ArrowDown:[0,10]},change=changes[event.key];if(!change)return;
    event.preventDefault();pushHistory('redimensionar analizador');state.scopeWidth+=change[0];state.scopeHeight+=change[1];applyScopeLayout();announce('Analizador redimensionado a '+Math.round(state.scopeWidth)+' × '+Math.round(state.scopeHeight)+' px.');
  });
});
$('#scopeCollapseBtn').addEventListener('click',()=>setScopeCollapsed(!state.scopeCollapsed));
function resetLogicAnalyzer(){
  logicAnalyzerHistory.length=0;logicAnalyzerIntervals.length=0;logicAnalyzerLastTime=null;logicAnalyzerTargetSignature='';resetSignalRuntime('analyzer');
}
function renderScopeLegend(){
  const host=$('#scopeTraces'),clearButton=$('#clearScopeBtn');if(!host||!clearButton)return;
  host.innerHTML=state.scopeTargets.map((port,index)=>`<div class="scope-trace" style="--trace-color:${scopeTraceColors[index]}" title="${escapeHtml(port)}"><span>${escapeHtml(port.toUpperCase())}</span><button type="button" data-remove-scope="${escapeHtml(port)}" aria-label="Dejar de observar ${escapeHtml(port)}">×</button></div>`).join('');
  clearButton.disabled=!state.scopeTargets.length;
}
function analyzerDisplayValue(port,value){
  if(isHighImpedance(value)||isUnknownSignal(value))return .5;
  const dynamic=dynamicPortInfo(port),number=signalNumber(value);
  return dynamic?.module.type==='audioMixer'&&dynamic.port==='out'?Math.max(0,Math.min(1,(number+1)/2)):Math.max(0,Math.min(1,number));
}
function captureLogicAnalyzerFrame(time){
  signalIntervals(state.scopeTargets,time,logicAnalyzerIntervals);
  const previous=logicAnalyzerHistory.at(-1)?.values,values={};let changed=!previous;
  for(let index=0;index<state.scopeTargets.length;index++){
    const port=state.scopeTargets[index],value=logicAnalyzerIntervals[index].value;values[port]=value;if(previous&&previous[port]!==value)changed=true;
  }
  if(changed)logicAnalyzerHistory.push({time,values});
}
function nextLogicAnalyzerEvent(time,step){
  let next=Infinity;
  for(const interval of logicAnalyzerIntervals){const until=Number(interval?.until),candidate=until>time+logicAnalyzerEventEpsilon?until:time+step;if(candidate<next)next=candidate;}
  return next;
}
function updateLogicAnalyzer(now){
  const signature=state.scopeTargets.join('|');
  if(!signature){logicAnalyzerHistory.length=0;logicAnalyzerIntervals.length=0;logicAnalyzerLastTime=now;logicAnalyzerTargetSignature='';return;}
  if(signature!==logicAnalyzerTargetSignature||logicAnalyzerLastTime===null||now<logicAnalyzerLastTime||now-logicAnalyzerLastTime>1){
    resetLogicAnalyzer();logicAnalyzerTargetSignature=signature;syncSignalRuntime('visual','analyzer');logicAnalyzerLastTime=now;
  }
  const windowSeconds=logicAnalyzerWindow(),step=1/logicAnalyzerSampleRate(),oldest=now-windowSeconds-step,startedAt=performance.now();
  if(logicAnalyzerLastTime<oldest){logicAnalyzerLastTime=oldest;logicAnalyzerIntervals.length=0;}
  withSignalContext('analyzer',()=>{
    if(logicAnalyzerIntervals.length!==state.scopeTargets.length)captureLogicAnalyzerFrame(logicAnalyzerLastTime);
    while(logicAnalyzerLastTime<now-logicAnalyzerEventEpsilon){
      if(performance.now()-startedAt>=logicAnalyzerFrameBudgetMs)break;
      const nextEvent=nextLogicAnalyzerEvent(logicAnalyzerLastTime,step);
      if(!Number.isFinite(nextEvent)||nextEvent>now+logicAnalyzerEventEpsilon){logicAnalyzerLastTime=now;break;}
      const captureTime=Math.min(now,nextEvent);captureLogicAnalyzerFrame(captureTime);logicAnalyzerLastTime=captureTime;
    }
  });
  while(logicAnalyzerHistory.length>1&&logicAnalyzerHistory[1].time<oldest)logicAnalyzerHistory.shift();
}
function drawLogicAnalyzer(now){
  const width=scope.width,height=scope.height,targets=state.scopeTargets;sctx.clearRect(0,0,width,height);sctx.fillStyle='#17282d';sctx.fillRect(0,0,width,height);
  sctx.strokeStyle='#2e4a50';sctx.lineWidth=1;
  for(let division=0;division<=logicAnalyzerDivisions;division++){const x=division/logicAnalyzerDivisions*width;sctx.beginPath();sctx.moveTo(x,0);sctx.lineTo(x,height);sctx.stroke();}
  if(!targets.length){sctx.fillStyle='#71858b';sctx.font='700 10px monospace';sctx.textAlign='center';sctx.fillText('SELECCIONÁ HASTA 6 SALIDAS',width/2,height/2+3);return;}
  const laneHeight=height/targets.length;
  for(let lane=0;lane<targets.length;lane++){
    const port=targets[lane],top=lane*laneHeight,highY=top+5,lowY=top+laneHeight-5,midY=top+laneHeight/2;
    sctx.strokeStyle='#31484f';sctx.beginPath();sctx.moveTo(0,top);sctx.lineTo(width,top);sctx.stroke();
    sctx.strokeStyle=scopeTraceColors[lane];sctx.lineWidth=1.7;sctx.beginPath();let started=false,previousY=midY;
    for(const frame of logicAnalyzerHistory){
      if(!(port in frame.values))continue;
      const x=width-(now-frame.time)/logicAnalyzerWindow()*width;if(x>width)continue;
      const value=frame.values[port],level=analyzerDisplayValue(port,value),y=isHighImpedance(value)?midY:lowY-(lowY-highY)*level;
      if(x<0){sctx.moveTo(0,y);started=true;previousY=y;continue;}
      if(!started){sctx.moveTo(0,y);sctx.lineTo(x,y);started=true;}else{sctx.lineTo(x,previousY);sctx.lineTo(x,y);}previousY=y;
    }
    if(started){const capturedX=Math.max(0,Math.min(width,width-(now-logicAnalyzerLastTime)/logicAnalyzerWindow()*width));sctx.lineTo(capturedX,previousY);sctx.stroke();}
    sctx.fillStyle=scopeTraceColors[lane];sctx.font='800 8px monospace';sctx.textAlign='left';sctx.fillText(String(lane+1),4,top+11);
  }
}
function audioPresentationSimulationTime(now){
  if(state.simulationPaused||!state.audio||!state.ctx)return now;
  try{
    const timestamp=state.ctx.getOutputTimestamp?.();
    if(timestamp&&Number.isFinite(timestamp.contextTime))return Math.max(0,timestamp.contextTime+state.audioTimeOffset);
  }catch{}
  const latency=(state.ctx.baseLatency||0)+(state.ctx.outputLatency||0);
  return Math.max(0,state.ctx.currentTime+state.audioTimeOffset-latency);
}
function applyVisualOutputFrame(frame){
  $$('.jack.output,.jack.io').forEach(jack=>{const value=frame.values[jack.dataset.port];jack.classList.toggle('signal-z',isHighImpedance(value));jack.classList.toggle('signal-x',isUnknownSignal(value));jack.classList.toggle('signal-high',!isHighImpedance(value)&&!isUnknownSignal(value)&&logicLevel(value));});
  $$('[data-led-port]').forEach(led=>{const value=frame.values[led.dataset.ledPort];led.classList.toggle('signal-z',isHighImpedance(value));led.classList.toggle('signal-x',isUnknownSignal(value));led.classList.toggle('signal-high',!isHighImpedance(value)&&!isUnknownSignal(value)&&logicLevel(value));});
}
function captureVisualOutputFrame(time){
  const ports=[],seen=new Set();
  $$('.jack.output,.jack.io,[data-led-port]').forEach(element=>{const port=element.dataset.port||element.dataset.ledPort;if(port&&!seen.has(port)){seen.add(port);ports.push(port);}});
  withSignalContext('visual',()=>signalIntervals(ports,time,visualOutputIntervals));
  const values={};for(let index=0;index<ports.length;index++)values[ports[index]]=visualOutputIntervals[index].value;
  return {time,values};
}
function queueVisualOutputFrame(frame){
  if(!frame||!Number.isFinite(frame.time))return;
  const previous=visualOutputFrames.at(-1);if(previous&&frame.time<previous.time){clearVisualOutputFrames();}
  visualOutputFrames.push(frame);while(visualOutputFrames.length>180)visualOutputFrames.shift();
}
function applyQueuedVisualOutputFrame(now){
  if(!visualOutputFrames.length)return;
  const presentedAt=audioPresentationSimulationTime(now);
  while(visualOutputFrames.length>1&&visualOutputFrames[1].time<=presentedAt)visualOutputFrames.shift();
  const frame=visualOutputFrames[0];
  if(frame.runtime&&frame.time>presentedAt)return;
  if(frame.runtime){importSignalRuntime(frame.runtime,'visual');const captured=captureVisualOutputFrame(frame.time);frame.values=captured.values;frame.runtime=null;}
  if(frame.values&&frame!==appliedVisualOutputFrame){applyVisualOutputFrame(frame);appliedVisualOutputFrame=frame;}
}
function updateVisualOutputs(now){
  if(state.audio&&state.audioBackend==='worklet'){applyQueuedVisualOutputFrame(now);return;}
  const current=captureVisualOutputFrame(now);
  if(!state.audio){clearVisualOutputFrames();applyVisualOutputFrame(current);appliedVisualOutputFrame=current;return;}
  queueVisualOutputFrame(current);applyQueuedVisualOutputFrame(now);
}
let lastVisualAnimationAt=-Infinity;
function animate(frameTime=performance.now()){
  const minimumFrameTime=(isMobileLayout()||coarsePointerQuery.matches)?1000/30:0;if(!document.hidden&&frameTime-lastVisualAnimationAt>=minimumFrameTime){lastVisualAnimationAt=frameTime;const now=simulationTime();updateVisualOutputs(now);if(!state.scopeCollapsed){updateLogicAnalyzer(now);drawLogicAnalyzer(now);}}
  requestAnimationFrame(animate);
}
renderModulePalette();renderBuilder({redraw:false});bindInteractiveElements(document);ensureDefaultTemplates();loadStartupTemplate();updateUndoButton();updateAudioBtn();syncResponsiveLayout();animate();
