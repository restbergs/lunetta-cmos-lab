(function(global){
'use strict';

const SIGNAL_Z='Z';
const SIGNAL_X='X';
const EVENT_EPSILON=1e-12;
const divider4040PortPattern=/^q(?:10|[1-9])$/;
const bufferOutputPattern=/^out([1-4])([a-d])$/;
const logicGateTypes=new Set(['and','or','not','nand','xor']);

function isHighImpedance(value){return value===SIGNAL_Z;}
function isUnknown(value){return value===SIGNAL_X;}
function signalNumber(value,fallback=0){return isHighImpedance(value)||isUnknown(value)||!Number.isFinite(Number(value))?fallback:Number(value);}
function logicState(value){
  if(isHighImpedance(value))return SIGNAL_Z;
  if(isUnknown(value))return SIGNAL_X;
  return signalNumber(value)>.5?1:0;
}
function logicLevel(value,fallback=false){const state=logicState(value);return state===SIGNAL_X||state===SIGNAL_Z?fallback:state===1;}
function equivalentSignal(a,b){
  if(a===b)return true;
  if(Number.isFinite(a)&&Number.isFinite(b))return Math.abs(a-b)<1e-9;
  return false;
}
function resolveValues(values){
  const active=values.filter(value=>!isHighImpedance(value));
  if(!active.length)return SIGNAL_Z;
  if(active.some(isUnknown))return SIGNAL_X;
  const first=signalNumber(active[0]);
  return active.every(value=>Math.abs(signalNumber(value)-first)<1e-6)
    ?active.reduce((sum,value)=>sum+signalNumber(value),0)/active.length
    :SIGNAL_X;
}
function normalizedPhase(value){let phase=value%1;phase=Math.round(phase*1e12)/1e12;if(phase<0)phase+=1;if(phase>=1)phase=0;return phase;}

function input(pull=0,domain='logic'){return {direction:'input',pull,domain};}
function output(domain='logic'){return {direction:'output',pull:null,domain};}
function io(domain='continuous'){return {direction:'io',pull:null,domain};}

function portDefinitions(module){
  const ports={};
  const add=(names,spec)=>names.forEach(name=>ports[name]={...spec});
  if(module.type==='logic')add(['high','low'],output());
  else if(module.type==='buttons'){
    add(Array.from({length:4},(_,i)=>`in${i+1}`),input(null,'continuous'));
    add(Array.from({length:4},(_,i)=>`out${i+1}`),output('continuous'));
  }
  else if(module.type==='gateTrigger'){
    add(Array.from({length:4},(_,i)=>`in${i+1}`),input(0));
    add(Array.from({length:4},(_,i)=>`out${i+1}`),output());
  }
  else if(module.type==='leds')add(Array.from({length:8},(_,i)=>`in${i+1}`),input(0));
  else if(module.type==='diodeOr'){add(Array.from({length:8},(_,i)=>`in${i+1}`),input(0));add(['out'],output());}
  else if(module.type==='attenuator'){
    add(Array.from({length:4},(_,i)=>`in${i+1}`),input(0,'continuous'));
    add(Array.from({length:4},(_,i)=>`out${i+1}`),output('continuous'));
  }else if(module.type==='buffer'){
    add(Array.from({length:4},(_,i)=>`in${i+1}`),input(null,'continuous'));
    add(Array.from({length:4},(_,i)=>['a','b','c','d'].map(branch=>`out${i+1}${branch}`)).flat(),output('continuous'));
  }else if(logicGateTypes.has(module.type)){
    add(module.type==='not'?['in']:['a','b'],input(0));add(['out'],output());
  }else if(module.type==='clock')add(['out'],output());
  else if(module.type==='4040'){
    add(['clock','reset'],input(0));add(Array.from({length:10},(_,i)=>`q${i+1}`),output());
  }else if(module.type==='4015'){
    add(['dataA','clockA','resetA','dataB','clockB','resetB'],input(0));
    add(['A','B'].flatMap(register=>Array.from({length:4},(_,i)=>`q${register}${i+1}`)),output());
  }else if(module.type==='r2rDac'){
    add(Array.from({length:8},(_,i)=>`b${i}`),input(0));add(['out'],output('continuous'));
  }else if(module.type==='4017'){
    add(['clock','reset','clockEnable'],input(0));add([...Array.from({length:10},(_,i)=>`q${i}`),'carryOut'],output());
  }else if(module.type==='4093'){
    add(['A','B','C','D'].map(channel=>`gate${channel}`),input(1));
    add(['A','B','C','D'].map(channel=>`cv${channel}`),input(null,'continuous'));
    add(['A','B','C','D'].map(channel=>`osc${channel}`),output());
  }else if(module.type==='40106'){
    add(Array.from({length:6},(_,i)=>`cv${i+1}`),input(null,'continuous'));
    add(Array.from({length:6},(_,i)=>`osc${i+1}`),output());
  }else if(module.type==='4051'){
    add(['selectA','selectB','selectC','inhibit'],input(0));
    add([...Array.from({length:8},(_,i)=>`ch${i}`),'common'],io());
  }else if(module.type==='cvMixer'){
    add(Array.from({length:8},(_,i)=>`in${i+1}`),input(null,'continuous'));add(['out'],output('continuous'));
  }else if(module.type==='matrixMixer'){
    add(Array.from({length:4},(_,i)=>`in${i+1}`),input(null,'continuous'));add(Array.from({length:4},(_,i)=>`out${i+1}`),output('continuous'));
  }else if(module.type==='audioMixer'){
    add(Array.from({length:6},(_,i)=>`in${i+1}`),input(null,'audio'));add(['out'],output('audio'));
  }else if(module.type==='switchMatrix'){
    add([...Array.from({length:4},(_,i)=>`row${i+1}`),...Array.from({length:4},(_,i)=>`col${i+1}`)],io());
  }else if(module.type==='switch'){
    add(['a','b'],io());add(['enable'],input(0));
  }else if(module.type==='4066'){
    add(Array.from({length:4},(_,i)=>`a${i+1}`),io());add(Array.from({length:4},(_,i)=>`b${i+1}`),io());add(Array.from({length:4},(_,i)=>`enable${i+1}`),input(0));
  }
  if(module.portDefinitions)for(const [name,spec] of Object.entries(module.portDefinitions))ports[name]={pull:null,domain:'logic',...spec};
  return ports;
}

class UnionFind{
  constructor(){this.parent=new Map();}
  add(value){if(!this.parent.has(value))this.parent.set(value,value);}
  find(value){this.add(value);const parent=this.parent.get(value);if(parent===value)return value;const root=this.find(parent);this.parent.set(value,root);return root;}
  union(a,b){const ra=this.find(a),rb=this.find(b);if(ra!==rb)this.parent.set(rb,ra);}
}

class EventQueue{
  constructor(){this.events=[];this.sequence=0;}
  schedule(time,priority,handler,label=''){this.events.push({time,priority,handler,label,sequence:this.sequence++});}
  drain(until){
    this.events.sort((a,b)=>a.time-b.time||a.priority-b.priority||a.sequence-b.sequence);
    while(this.events.length&&this.events[0].time<=until+1e-12)this.events.shift().handler();
  }
  clear(){this.events.length=0;}
}

class SignalEngine{
  constructor({maxFeedbackIterations=16,eventCaching=true,predictionMemoization=true}={}){
    this.maxFeedbackIterations=maxFeedbackIterations;this.eventCaching=eventCaching;this.predictionMemoization=predictionMemoization;
    this.modules=[];this.cables=[];this.moduleById=new Map();this.ports=new Map();this.networks=new Map();this.portToNetwork=new Map();this.connectedPorts=new Map();this.bridges=[];this.bridgesByNetwork=new Map();this.topologySignature='';this.topologyVersion=0;
    this.context='visual';this.lastDiagnostics=new Map();this.feedbackGuesses=new Map();this.sampleCache=new Map();this.eventValueCache=new Map();this.bridgeControlCache=new Map();
    this.runtimeRevision=0;this.solveDepth=0;this.runtimeSettleDepth=0;this.eventPredictionDepth=0;this.cacheSuppressed=false;this.predictionSessions=null;this.predictionBatchDepth=0;
    this.performanceCounters={signalSolves:0,driveComputes:0,eventCacheHits:0,predictionCacheHits:0,bridgeControlComputes:0,feedbackIterations:0,unstableSolves:0};
    this.runtime={oscillators:new Map(),counter4040:new Map(),shift4015:new Map(),counter4017:new Map(),gateToTrigger:new Map(),momentaryButtons:new Set(),eventQueues:new Map()};
  }

  setPatch(modules=[],cables=[]){
    this.modules=modules;this.cables=cables;
    const normalizedCables=cables.map(cable=>Array.isArray(cable)?cable:[cable.from,cable.to]);
    const networkEdges=normalizedCables.map(cable=>cable.slice().sort().join('~')).sort();
    const signature=`${modules.map(module=>`${module.id}:${module.type}:${JSON.stringify(module.portDefinitions||{})}:${JSON.stringify(module.bridges||[])}:${module.params?.activeHigh??''}`).join('|')}::${networkEdges.join('|')}`;
    if(signature===this.topologySignature){
      const referencesChanged=modules.some(module=>this.moduleById.get(module.id)!==module);
      this.moduleById=new Map(modules.map(module=>[module.id,module]));
      for(const info of this.ports.values())info.module=this.moduleById.get(info.module.id)||info.module;
      if(referencesChanged){this.sampleCache.clear();this.eventValueCache.clear();this.bridgeControlCache.clear();}
      return false;
    }
    this.topologySignature=signature;this.topologyVersion++;this._compileTopology(normalizedCables);this.feedbackGuesses.clear();this.sampleCache.clear();this.eventValueCache.clear();this.bridgeControlCache.clear();return true;
  }

  _compileTopology(cables){
    const union=new UnionFind();this.moduleById=new Map(this.modules.map(module=>[module.id,module]));this.ports=new Map();this.connectedPorts=new Map();this.bridges=[];
    for(const module of this.modules){
      const definitions=portDefinitions(module);
      for(const [name,spec] of Object.entries(definitions)){const id=`${module.id}.${name}`;this.ports.set(id,{id,module,name,...spec});this.connectedPorts.set(id,new Set());union.add(id);}
    }
    for(const [from,to] of cables){
      if(!this.ports.has(from)){const info=this._inferPort(from);if(info){this.ports.set(from,info);this.connectedPorts.set(from,new Set());}}
      if(!this.ports.has(to)){const info=this._inferPort(to);if(info){this.ports.set(to,info);this.connectedPorts.set(to,new Set());}}
      if(this.ports.has(from)&&this.ports.has(to)){
        union.union(from,to);this.connectedPorts.get(from).add(to);this.connectedPorts.get(to).add(from);
      }
    }
    const groups=new Map();
    for(const id of this.ports.keys()){const root=union.find(id);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(id);}
    this.networks=new Map();this.portToNetwork=new Map();
    [...groups.values()].sort((a,b)=>a.slice().sort()[0].localeCompare(b.slice().sort()[0])).forEach((ports,index)=>{
      const id=`net:${index}`,sorted=ports.sort(),drivers=sorted.filter(port=>this.ports.get(port).direction==='output'),pulls=sorted.map(port=>this.ports.get(port).pull).filter(value=>value!==null&&value!==undefined);
      this.networks.set(id,{id,ports:sorted,drivers,pulls});for(const port of sorted)this.portToNetwork.set(port,id);
    });
    for(const module of this.modules)this._compileModuleBridges(module);
    this.bridgesByNetwork=new Map();for(const bridge of this.bridges)for(const network of [bridge.netA,bridge.netB]){if(!this.bridgesByNetwork.has(network))this.bridgesByNetwork.set(network,[]);this.bridgesByNetwork.get(network).push(bridge);}
  }

  _inferPort(id){const dot=id.indexOf('.');if(dot<1)return null;const module=this.moduleById.get(id.slice(0,dot));return module?{id,module,name:id.slice(dot+1),...io()}:null;}
  _addBridge(module,a,b,control,activeHigh=true){
    const portA=`${module.id}.${a}`,portB=`${module.id}.${b}`,controlPort=`${module.id}.${control}`;
    if(this.portToNetwork.has(portA)&&this.portToNetwork.has(portB)&&this.ports.has(controlPort))this.bridges.push({moduleId:module.id,a:portA,b:portB,netA:this.portToNetwork.get(portA),netB:this.portToNetwork.get(portB),control:controlPort,activeHigh});
  }
  _add4051Bridge(module,channel){
    const portA=`${module.id}.ch${channel}`,portB=`${module.id}.common`;
    if(this.portToNetwork.has(portA)&&this.portToNetwork.has(portB))this.bridges.push({moduleId:module.id,a:portA,b:portB,netA:this.portToNetwork.get(portA),netB:this.portToNetwork.get(portB),selector:'4051',channel});
  }
  _addParameterBridge(module,a,b,parameter){
    const portA=`${module.id}.${a}`,portB=`${module.id}.${b}`;
    if(this.portToNetwork.has(portA)&&this.portToNetwork.has(portB))this.bridges.push({moduleId:module.id,a:portA,b:portB,netA:this.portToNetwork.get(portA),netB:this.portToNetwork.get(portB),parameter});
  }
  _compileModuleBridges(module){
    if(module.type==='4051')for(let channel=0;channel<8;channel++)this._add4051Bridge(module,channel);
    if(module.type==='switch')this._addBridge(module,'a','b','enable',module.params?.activeHigh!==false);
    if(module.type==='4066')for(let channel=1;channel<=4;channel++)this._addBridge(module,`a${channel}`,`b${channel}`,`enable${channel}`,true);
    if(module.type==='switchMatrix')for(let row=1;row<=4;row++)for(let column=1;column<=4;column++)this._addParameterBridge(module,`row${row}`,`col${column}`,`cell${row}${column}`);
    for(const bridge of module.bridges||[])this._addBridge(module,bridge.a,bridge.b,bridge.control,bridge.activeHigh!==false);
  }

  connectionsFor(portId){return [...(this.connectedPorts.get(portId)||[])];}
  sourceFor(inputId){return this.connectionsFor(inputId).at(-1)||null;}
  portInfo(id){const info=this.ports.get(id);return info?{module:info.module,port:info.name,direction:info.direction,domain:info.domain,network:this.portToNetwork.get(id)}:null;}
  networkFor(id){return this.networks.get(this.portToNetwork.get(id))||null;}
  topologySnapshot(){return {version:this.topologyVersion,networks:[...this.networks.values()].map(net=>({id:net.id,ports:[...net.ports],drivers:[...net.drivers],pulls:[...net.pulls]})),bridges:this.bridges.map(bridge=>({...bridge}))};}

  withContext(context,callback){const previous=this.context;this.context=context;try{return callback();}finally{this.context=previous;}}
  _clearBridgeControlCache(context=null){if(context===null){this.bridgeControlCache.clear();return;}const prefix=`${context}:`;for(const key of this.bridgeControlCache.keys())if(key.startsWith(prefix))this.bridgeControlCache.delete(key);}
  _invalidateBridgeControlDependencies(changedModuleId){const prefix=`${this.context}:`;for(const [key,entry] of this.bridgeControlCache)if(key.startsWith(prefix)&&(!changedModuleId||entry.dependencies.has(changedModuleId)))this.bridgeControlCache.delete(key);}
  invalidateSamples(context=null){
    if(context===null){this.sampleCache.clear();this.eventValueCache.clear();}
    else{this.sampleCache.delete(context);this.eventValueCache.delete(context);}this._clearBridgeControlCache(context);
  }
  _invalidateRuntimeCaches(changedModuleId=null){
    this.sampleCache.delete(this.context);this.eventValueCache.delete(this.context);this.runtimeRevision++;this.cacheSuppressed=true;
    this._invalidateBridgeControlDependencies(changedModuleId);
  }
  _runtimeKey(id){return `${this.context}:${id}`;}
  _resetMap(map,context=null){if(context===null){map.clear();return;}for(const key of map.keys())if(key.startsWith(`${context}:`))map.delete(key);}
  resetRuntime(context=null){
    this._resetMap(this.runtime.oscillators,context);this._resetMap(this.runtime.counter4040,context);this._resetMap(this.runtime.shift4015,context);this._resetMap(this.runtime.counter4017,context);this._resetMap(this.runtime.gateToTrigger,context);
    if(context===null){this.feedbackGuesses.clear();this.lastDiagnostics.clear();}else{this.feedbackGuesses.delete(context);this.lastDiagnostics.delete(context);}this.invalidateSamples(context);
    if(context===null){for(const queue of this.runtime.eventQueues.values())queue.clear();this.runtime.eventQueues.clear();}
    else{this.runtime.eventQueues.get(context)?.clear();this.runtime.eventQueues.delete(context);}
  }
  syncRuntime(sourceContext,targetContext){
    for(const map of [this.runtime.oscillators,this.runtime.counter4040,this.runtime.shift4015,this.runtime.counter4017,this.runtime.gateToTrigger]){
      this._resetMap(map,targetContext);
      for(const [key,value] of map.entries())if(key.startsWith(`${sourceContext}:`)&&!value.updating)map.set(`${targetContext}:${key.slice(sourceContext.length+1)}`,{...value,history:[],updating:false});
    }
    const guesses=this.feedbackGuesses.get(sourceContext);if(guesses)this.feedbackGuesses.set(targetContext,new Map(guesses));
    this.runtime.eventQueues.delete(targetContext);this.invalidateSamples(targetContext);
  }
  exportRuntime(context=this.context){
    const entries=map=>[...map.entries()].filter(([key])=>key.startsWith(`${context}:`)).map(([key,value])=>{const {history,...runtime}=value;return [key.slice(context.length+1),{...runtime,updating:false}];});
    return {
      oscillators:entries(this.runtime.oscillators),counter4040:entries(this.runtime.counter4040),shift4015:entries(this.runtime.shift4015),counter4017:entries(this.runtime.counter4017),gateToTrigger:entries(this.runtime.gateToTrigger),
      momentaryButtons:[...this.runtime.momentaryButtons],feedbackGuesses:[...(this.feedbackGuesses.get(context)||new Map()).entries()]
    };
  }
  importRuntime(snapshot={},context=this.context){
    this.resetRuntime(context);
    const restore=(map,entries)=>{for(const [id,value] of entries||[])map.set(`${context}:${id}`,{...value,history:[],updating:false});};
    restore(this.runtime.oscillators,snapshot.oscillators);restore(this.runtime.counter4040,snapshot.counter4040);restore(this.runtime.shift4015,snapshot.shift4015);restore(this.runtime.counter4017,snapshot.counter4017);restore(this.runtime.gateToTrigger,snapshot.gateToTrigger);
    this.runtime.momentaryButtons=new Set(snapshot.momentaryButtons||[]);this.feedbackGuesses.set(context,new Map(snapshot.feedbackGuesses||[]));this.invalidateSamples(context);
  }
  runtimeSnapshot(){return {oscillators:this.runtime.oscillators.size,counter4040:this.runtime.counter4040.size,shift4015:this.runtime.shift4015.size,counter4017:this.runtime.counter4017.size,gateToTrigger:this.runtime.gateToTrigger.size,eventQueues:this.runtime.eventQueues.size};}
  performanceSnapshot({reset=false}={}){const snapshot={...this.performanceCounters};if(reset)this.performanceCounters={signalSolves:0,driveComputes:0,eventCacheHits:0,predictionCacheHits:0,bridgeControlComputes:0,feedbackIterations:0,unstableSolves:0};return snapshot;}
  setMomentaryButton(port,pressed){pressed?this.runtime.momentaryButtons.add(port):this.runtime.momentaryButtons.delete(port);this.invalidateSamples();}
  clearMomentaryButtons(moduleId=null){
    if(!moduleId){this.runtime.momentaryButtons.clear();this.invalidateSamples();return;}
    const prefix=`${moduleId}.`;for(const port of this.runtime.momentaryButtons)if(port.startsWith(prefix))this.runtime.momentaryButtons.delete(port);this.invalidateSamples();
  }
  _eventQueue(){if(!this.runtime.eventQueues.has(this.context))this.runtime.eventQueues.set(this.context,new EventQueue());return this.runtime.eventQueues.get(this.context);}

  signal(id,t){return this._signalResult(id,t,null);}
  signalInterval(id,t,result={}){return this._signalResult(id,t,result);}
  signalIntervals(ids,t,results=[]){
    const rootBatch=this.predictionBatchDepth===0&&this.solveDepth===0;if(rootBatch)this.predictionSessions=null;this.predictionBatchDepth++;
    try{
      results.length=ids.length;
      for(let index=0;index<ids.length;index++)results[index]=this._signalResult(ids[index],t,results[index]||{});
      return results;
    }finally{this.predictionBatchDepth--;if(rootBatch)this.predictionSessions=null;}
  }
  _signalResult(id,t,result){
    const rootSolve=this.solveDepth===0;if(rootSolve){this.cacheSuppressed=false;if(!this.predictionBatchDepth)this.predictionSessions=null;}this.solveDepth++;
    try{
      if(!id||id==='silence'){if(result){result.value=0;result.until=Infinity;return result;}return 0;}
      const eventCached=this._eventCachedValue('signal',id,t);if(eventCached.hit){this.performanceCounters.eventCacheHits++;if(result){result.value=eventCached.value;result.until=eventCached.until;return result;}return eventCached.value;}
      let cache=this.sampleCache.get(this.context);if(!cache||cache.time!==t||cache.version!==this.topologyVersion){cache={time:t,version:this.topologyVersion,values:new Map()};this.sampleCache.set(this.context,cache);}
      if(cache.values.has(id)){const value=cache.values.get(id);if(result){result.value=value;result.until=t;return result;}return value;}
      const revision=this.runtimeRevision,value=this._solvePort(id,t,this.context!=='audio');cache.values.set(id,value);let until=t;
      if(!this.cacheSuppressed&&revision===this.runtimeRevision){const nextChange=this._nextPortChange(id,t);if(this._cacheEventValue('signal',id,t,value,nextChange))until=nextChange;}
      if(result){result.value=value;result.until=until;return result;}return value;
    }finally{this.solveDepth--;if(rootSolve&&!this.predictionBatchDepth)this.predictionSessions=null;}
  }
  _solvePort(id,t,recordDiagnostics=false){
    this.performanceCounters.signalSolves++;
    let guesses=new Map(this.feedbackGuesses.get(this.context)||[]),lastValue=SIGNAL_Z,lastSession=null;
    for(let iteration=1;iteration<=this.maxFeedbackIterations;iteration++){
      const session={memo:new Map(),visiting:new Set(),observed:new Map(),guesses,cycles:new Set(),signalCycles:new Set(),bridgeControlNetworkStack:[],contentions:new Set()};
      lastValue=this._readPort(id,t,session);lastSession=session;
      if(session.cycles.size)this.performanceCounters.feedbackIterations++;
      if(!session.cycles.size){
        for(const [network,value] of session.observed)guesses.set(network,value);this.feedbackGuesses.set(this.context,guesses);
        if(recordDiagnostics)this.lastDiagnostics.set(this.context,{status:session.contentions.size?'contention':'acyclic',iterations:iteration,cycles:[],contentions:[...session.contentions]});
        return lastValue;
      }
      const stable=[...session.observed].every(([network,value])=>equivalentSignal(guesses.get(network),value));
      for(const [network,value] of session.observed)guesses.set(network,value);
      if(stable){
        const unknown=isUnknown(lastValue)||[...session.observed.values()].some(isUnknown),status=session.contentions.size?'contention':unknown?'unstable':session.signalCycles.size?'stable-feedback':'acyclic';
        this.feedbackGuesses.set(this.context,guesses);
        if(recordDiagnostics)this.lastDiagnostics.set(this.context,{status,iterations:iteration,cycles:[...session.signalCycles],contentions:[...session.contentions]});
        return status==='unstable'?SIGNAL_X:lastValue;
      }
    }
    this.performanceCounters.unstableSolves++;
    if(recordDiagnostics)this.lastDiagnostics.set(this.context,{status:'unstable',iterations:this.maxFeedbackIterations,cycles:[...(lastSession?.cycles||[])],contentions:[...(lastSession?.contentions||[])]});
    return SIGNAL_X;
  }
  diagnostics(context=this.context){return this.lastDiagnostics.get(context)||{status:'idle',iterations:0,cycles:[],contentions:[]};}

  _readPort(id,t,session){
    const network=this.portToNetwork.get(id);if(!network)return SIGNAL_Z;
    return this._resolveNetwork(network,t,session);
  }
  _bridgeState(bridge,t,session){
    if(bridge.selector==='4051'){
      const selections=session.bridgeSelections||(session.bridgeSelections=new Map()),key=`4051:${bridge.moduleId}`;
      if(selections.has(key)){const selected=selections.get(key);return selected===SIGNAL_X?SIGNAL_X:selected===bridge.channel?1:0;}
    }
    const stack=session.bridgeControlNetworkStack||(session.bridgeControlNetworkStack=[]);stack.push({moduleId:bridge.moduleId,networks:new Set([bridge.netA,bridge.netB])});
    try{
      if(bridge.selector==='4051'){
        const selected=this._selected4051Channel(this.moduleById.get(bridge.moduleId),t,session);
        session.bridgeSelections.set(`4051:${bridge.moduleId}`,selected);
        return selected===SIGNAL_X?SIGNAL_X:selected===bridge.channel?1:0;
      }
      if(bridge.parameter)return this.moduleById.get(bridge.moduleId)?.params?.[bridge.parameter]?1:0;
      const control=logicState(this._readPort(bridge.control,t,session));
      if(control===SIGNAL_X||control===SIGNAL_Z)return control;
      return bridge.activeHigh?(control===1?1:0):(control===0?1:0);
    }finally{stack.pop();}
  }
  _reachableNetworks(start,t,session){
    const found=new Set([start]),queue=[start];let unknownBridge=false;
    while(queue.length){
      const current=queue.shift();
      for(const bridge of this.bridgesByNetwork.get(current)||[]){
        const other=bridge.netA===current?bridge.netB:bridge.netB===current?bridge.netA:null;if(!other||found.has(other))continue;
        const state=this._bridgeState(bridge,t,session);
        if(state===SIGNAL_X||state===SIGNAL_Z){unknownBridge=true;continue;}
        if(state===1){found.add(other);queue.push(other);}
      }
    }
    return {networks:found,unknownBridge};
  }
  _potentialNetworks(start){
    const found=new Set([start]),queue=[start];
    while(queue.length){
      const current=queue.shift();
      for(const bridge of this.bridgesByNetwork.get(current)||[]){
        const other=bridge.netA===current?bridge.netB:bridge.netB===current?bridge.netA:null;
        if(other&&!found.has(other)){found.add(other);queue.push(other);}
      }
    }
    return found;
  }
  _networkDriverPorts(portId,{potential=false,time=0}={}){
    const networkId=this.portToNetwork.get(portId);if(!networkId)return [];
    const session={memo:new Map(),visiting:new Set(),observed:new Map(),guesses:new Map(this.feedbackGuesses.get(this.context)||[]),cycles:new Set(),contentions:new Set()};
    const networks=potential?this._potentialNetworks(networkId):this._reachableNetworks(networkId,time,session).networks,drivers=new Set();
    for(const id of networks)for(const driver of this.networks.get(id)?.drivers||[])if(driver!==portId)drivers.add(driver);
    return [...drivers];
  }
  _resolveNetwork(networkId,t,session){
    if(session.memo.has(networkId))return session.memo.get(networkId);
    if(session.visiting.has(networkId)){
      session.cycles.add(networkId);
      const network=this.networks.get(networkId);
      const bridgeControlCycle=session.bridgeControlNetworkStack?.some(frame=>frame.networks.has(networkId)||network?.ports.some(port=>{
        const info=this.ports.get(port);return info?.module.id===frame.moduleId&&info.direction==='io';
      }));
      if(!bridgeControlCycle)session.signalCycles?.add(networkId);
      return session.guesses.get(networkId)??SIGNAL_Z;
    }
    session.visiting.add(networkId);
    const bridgeResolution=this._reachableNetworks(networkId,t,session),reachable=bridgeResolution.networks;for(const id of reachable)session.visiting.add(id);
    const driverPorts=new Set(),pulls=[];
    for(const id of reachable){const network=this.networks.get(id);for(const driver of network.drivers)driverPorts.add(driver);pulls.push(...network.pulls);}
    const driverValues=[...driverPorts].map(port=>this._localDrive(this.ports.get(port),t,session));
    const activeDrivers=driverValues.filter(value=>!isHighImpedance(value));let value=activeDrivers.length?resolveValues(activeDrivers):resolveValues(pulls);
    if(!activeDrivers.length&&bridgeResolution.unknownBridge)value=SIGNAL_X;
    if(isUnknown(value)&&activeDrivers.length>1)for(const id of reachable)session.contentions.add(id);
    for(const id of reachable){session.memo.set(id,value);session.observed.set(id,value);session.visiting.delete(id);}
    return value;
  }

  _rawInput(module,port,t,session){return this._readPort(`${module.id}.${port}`,t,session);}
  _input(module,port,t,session,fallback=0){const value=this._rawInput(module,port,t,session);return isHighImpedance(value)?fallback:value;}
  _logicInput(module,port,t,session){return logicState(this._input(module,port,t,session,0));}
  _logicNot(value){return value===0?1:value===1?0:SIGNAL_X;}
  _logicAnd(a,b){if(a===0||b===0)return 0;if(a===1&&b===1)return 1;return SIGNAL_X;}
  _logicOr(a,b){if(a===1||b===1)return 1;if(a===0&&b===0)return 0;return SIGNAL_X;}
  _buttonActive(module,port){const channel=port.slice(3);return module.params.toggleMode?Boolean(module.params[`toggle${channel}`]):this.runtime.momentaryButtons.has(`${module.id}.${port}`);}

  _contextEventCache(){if(!this.eventValueCache.has(this.context))this.eventValueCache.set(this.context,new Map());return this.eventValueCache.get(this.context);}
  _eventCacheParametersMatch(entry,id){
    const params=this.ports.get(id)?.module.params||{},snapshot=entry.params||{},keys=Object.keys(params);if(keys.length!==Object.keys(snapshot).length)return false;
    return keys.every(key=>params[key]===snapshot[key]);
  }
  _eventCachedValue(kind,id,t){
    if(!this.eventCaching||this.runtimeSettleDepth)return {hit:false,value:undefined};
    const cache=this.eventValueCache.get(this.context),key=`${kind}:${id}`,entry=cache?.get(key);
    if(entry&&!this._eventCacheParametersMatch(entry,id)){cache.delete(key);return {hit:false,value:undefined};}
    return entry&&t+EVENT_EPSILON>=entry.from&&t<entry.until-EVENT_EPSILON?{hit:true,value:entry.value,until:entry.until}:{hit:false,value:undefined};
  }
  _cacheEventValue(kind,id,t,value,until){
    if(!this.eventCaching||this.cacheSuppressed||this.runtimeSettleDepth)return false;
    if(!(until>t+EVENT_EPSILON))return false;
    this._contextEventCache().set(`${kind}:${id}`,{from:t,until,value,params:{...(this.ports.get(id)?.module.params||{})}});
    return true;
  }
  _minimumChange(times){let next=Infinity;for(const time of times)if(Number.isFinite(time)&&time<next)next=time;return next;}
  _bridgeControlEntry(moduleId,t){
    if(!this.eventCaching)return null;const entry=this.bridgeControlCache.get(`${this.context}:${moduleId}`);
    return entry&&t+EVENT_EPSILON>=entry.from&&t<entry.until-EVENT_EPSILON?entry:null;
  }
  _bridgeSelectionDependencies(module){
    const dependencies=new Set(),directSources=new Set(['logic','buttons','clock','4040','4015','4017','gateTrigger','4093','40106']);let safe=true;
    for(const name of ['selectA','selectB','selectC','inhibit']){
      const networkId=this.portToNetwork.get(`${module.id}.${name}`);if(!networkId)continue;const potential=this._potentialNetworks(networkId);if(potential.size>1)safe=false;
      for(const id of potential)for(const driver of this.networks.get(id)?.drivers||[]){const source=this.ports.get(driver)?.module;if(source){dependencies.add(source.id);if(!directSources.has(source.type))safe=false;}}
    }
    return {dependencies,safe};
  }
  _nextOscillatorEdge(id,t,duty=.5){
    const runtime=this.runtime.oscillators.get(this._runtimeKey(id));if(!runtime?.running||!(runtime.frequency>0))return Infinity;
    const phase=normalizedPhase(runtime.phase+(t-runtime.anchorTime)*runtime.frequency),remaining=phase<duty?duty-phase:1-phase,delta=(remaining>EVENT_EPSILON?remaining:1)/runtime.frequency;
    return t+delta;
  }
  _newPredictionSession(t){return {time:t,context:this.context,runtimeRevision:this.runtimeRevision,memo:new Map(),active:new Set(),emptyCutoffs:new Set(),cutoffKeys:new WeakMap()};}
  _predictionSession(t){
    if(!this.predictionMemoization||!this.solveDepth)return this._newPredictionSession(t);
    if(!this.predictionSessions)this.predictionSessions=new Map();let prediction=this.predictionSessions.get(t);
    if(!prediction||prediction.context!==this.context||prediction.runtimeRevision!==this.runtimeRevision){prediction=this._newPredictionSession(t);this.predictionSessions.set(t,prediction);}
    return prediction;
  }
  _predictionCutoffKey(prediction,cutoffs){
    let key=prediction.cutoffKeys.get(cutoffs);if(key===undefined){key=cutoffs.size?[...cutoffs].sort().join(','):'';prediction.cutoffKeys.set(cutoffs,key);}return key;
  }
  _nextNetworkChange(portId,t,prediction,statefulCutoffs){
    const networkId=this.portToNetwork.get(portId);if(!networkId)return Infinity;
    const solveSession={memo:new Map(),visiting:new Set(),observed:new Map(),guesses:new Map(this.feedbackGuesses.get(this.context)||[]),cycles:new Set(),signalCycles:new Set(),bridgeControlNetworkStack:[],contentions:new Set()};let activeResolution;this.eventPredictionDepth++;try{activeResolution=this._reachableNetworks(networkId,t,solveSession);}finally{this.eventPredictionDepth--;}
    const active=activeResolution.unknownBridge?this._potentialNetworks(networkId):activeResolution.networks,times=[],controls=new Set(),selectors=new Set();
    for(const id of active)for(const driver of this.networks.get(id)?.drivers||[]){if(driver!==portId)times.push(this._nextPortChange(driver,t,prediction,statefulCutoffs));}
    const adjacentBridges=new Set();for(const network of active)for(const bridge of this.bridgesByNetwork.get(network)||[])adjacentBridges.add(bridge);
    for(const bridge of adjacentBridges){
      if(bridge.selector==='4051'){selectors.add(bridge.moduleId);continue;}
      const names=bridge.control?[bridge.control.split('.').at(-1)]:[];
      for(const name of names)controls.add(`${bridge.moduleId}.${name}`);
    }
    for(const moduleId of selectors){const cached=this._bridgeControlEntry(moduleId,t);if(cached)times.push(cached.until);else for(const name of ['selectA','selectB','selectC','inhibit'])controls.add(`${moduleId}.${name}`);}
    for(const control of controls)times.push(this._nextPortChange(control,t,prediction,statefulCutoffs));
    return this._minimumChange(times);
  }
  _nextInputsChange(module,names,t,prediction,statefulCutoffs){return this._minimumChange(names.map(name=>this._nextPortChange(`${module.id}.${name}`,t,prediction,statefulCutoffs)));}
  _nextPortChange(id,t,prediction=null,statefulCutoffs=null){
    const currentPrediction=prediction||this._predictionSession(t),cutoffs=statefulCutoffs||currentPrediction.emptyCutoffs;
    if(currentPrediction.runtimeRevision!==this.runtimeRevision){currentPrediction.runtimeRevision=this.runtimeRevision;currentPrediction.memo.clear();currentPrediction.cutoffKeys=new WeakMap();}
    if(currentPrediction.active.has(id))return cutoffs.size?Infinity:t;
    const memoKey=`${id}|${this._predictionCutoffKey(currentPrediction,cutoffs)}`;
    if(this.predictionMemoization&&currentPrediction.memo.has(memoKey)){this.performanceCounters.predictionCacheHits++;return currentPrediction.memo.get(memoKey);}
    const runtimeRevision=this.runtimeRevision;currentPrediction.active.add(id);let result;
    try{result=this._computeNextPortChange(id,t,currentPrediction,cutoffs);}finally{currentPrediction.active.delete(id);}
    if(runtimeRevision!==this.runtimeRevision)return t;
    if(this.predictionMemoization)currentPrediction.memo.set(memoKey,result);return result;
  }
  _computeNextPortChange(id,t,prediction,statefulCutoffs){
    const info=this.ports.get(id);if(!info)return t;
    const {module,name:port,direction}=info;
    if(direction==='input'||direction==='io')return this._nextNetworkChange(id,t,prediction,statefulCutoffs);
    if(module.type==='logic')return Infinity;
    if(module.type==='buttons'&&/^out[1-4]$/.test(port))return this._buttonActive(module,port)&&module.params.signalMode?this._nextPortChange(`${module.id}.in${port.slice(3)}`,t,prediction,statefulCutoffs):Infinity;
    if(module.type==='gateTrigger'&&/^out[1-4]$/.test(port)){
      if(statefulCutoffs.has(module.id))return Infinity;
      const channel=port.slice(3),runtime=this.runtime.gateToTrigger.get(this._runtimeKey(`${module.id}.out${channel}`)),cutoffs=new Set(statefulCutoffs).add(module.id),times=[this._nextPortChange(`${module.id}.in${channel}`,t,prediction,cutoffs)];
      if(runtime?.triggerUntil>t+EVENT_EPSILON)times.push(runtime.triggerUntil);return this._minimumChange(times);
    }
    if(module.type==='diodeOr'&&port==='out')return this._nextInputsChange(module,Array.from({length:8},(_,index)=>`in${index+1}`),t,prediction,statefulCutoffs);
    if(module.type==='attenuator'&&/^out[1-4]$/.test(port))return this._nextPortChange(`${module.id}.in${port.slice(3)}`,t,prediction,statefulCutoffs);
    if(module.type==='buffer'&&bufferOutputPattern.test(port))return this._nextPortChange(`${module.id}.in${port.match(bufferOutputPattern)[1]}`,t,prediction,statefulCutoffs);
    if(logicGateTypes.has(module.type)&&port==='out')return this._nextInputsChange(module,module.type==='not'?['in']:['a','b'],t,prediction,statefulCutoffs);
    if(module.type==='clock'&&port==='out')return this._nextOscillatorEdge(`${module.id}.out`,t,module.params.shape);
    if(module.type==='4040'&&divider4040PortPattern.test(port)){if(statefulCutoffs.has(module.id))return Infinity;return this._nextInputsChange(module,['clock','reset'],t,prediction,new Set(statefulCutoffs).add(module.id));}
    if(module.type==='4015'&&/^q[AB][1-4]$/.test(port)){
      if(statefulCutoffs.has(module.id))return Infinity;
      const register=port.at(1);return this._nextInputsChange(module,[`data${register}`,`clock${register}`,`reset${register}`],t,prediction,new Set(statefulCutoffs).add(module.id));
    }
    if(module.type==='r2rDac'&&port==='out')return this._nextInputsChange(module,Array.from({length:8},(_,index)=>`b${index}`),t,prediction,statefulCutoffs);
    if(module.type==='4017'&&(/^q[0-9]$/.test(port)||port==='carryOut')){if(statefulCutoffs.has(module.id))return Infinity;return this._nextInputsChange(module,['clock','reset','clockEnable'],t,prediction,new Set(statefulCutoffs).add(module.id));}
    if(module.type==='4093'&&/^osc[A-D]$/.test(port)){
      const channel=port.at(-1);return this._minimumChange([this._nextOscillatorEdge(`${module.id}.${port}`,t,.5),this._nextPortChange(`${module.id}.gate${channel}`,t,prediction,statefulCutoffs),this._nextPortChange(`${module.id}.cv${channel}`,t,prediction,statefulCutoffs)]);
    }
    if(module.type==='40106'&&/^osc[1-6]$/.test(port)){
      const channel=port.slice(3);return this._minimumChange([this._nextOscillatorEdge(`${module.id}.${port}`,t,.5),this._nextPortChange(`${module.id}.cv${channel}`,t,prediction,statefulCutoffs)]);
    }
    if(module.type==='cvMixer'&&port==='out')return this._nextInputsChange(module,Array.from({length:8},(_,index)=>`in${index+1}`),t,prediction,statefulCutoffs);
    if(module.type==='matrixMixer'&&/^out[1-4]$/.test(port))return this._nextInputsChange(module,Array.from({length:4},(_,index)=>`in${index+1}`),t,prediction,statefulCutoffs);
    if(module.type==='audioMixer'&&port==='out')return this._nextInputsChange(module,Array.from({length:6},(_,index)=>`in${index+1}`),t,prediction,statefulCutoffs);
    return t;
  }

  _localDrive(info,t,session){
    if(!info||info.direction!=='output')return SIGNAL_Z;
    const cached=this._eventCachedValue('drive',info.id,t);if(cached.hit){this.performanceCounters.eventCacheHits++;return cached.value;}
    const revision=this.runtimeRevision,value=this._computeLocalDrive(info,t,session);if(!this.cacheSuppressed&&!this.runtimeSettleDepth&&!this.eventPredictionDepth&&revision===this.runtimeRevision)this._cacheEventValue('drive',info.id,t,value,this._nextPortChange(info.id,t));return value;
  }
  _computeLocalDrive(info,t,session){
    this.performanceCounters.driveComputes++;
    if(!info||info.direction!=='output')return SIGNAL_Z;
    const {module,name:port}=info;
    if(module.type==='logic')return port==='high'?1:0;
    if(module.type==='buttons'&&/^out[1-4]$/.test(port)){
      const defaultValue=module.params.pullUp?1:0,channel=port.slice(3),active=this._buttonActive(module,port);
      if(!active)return defaultValue;
      if(!module.params.signalMode)return 1-defaultValue;
      const inputValue=this._rawInput(module,`in${channel}`,t,session);
      return isHighImpedance(inputValue)?defaultValue:inputValue;
    }
    if(module.type==='gateTrigger'&&/^out[1-4]$/.test(port))return this._gateToTriggerSignal(module,port.slice(3),t);
    if(module.type==='diodeOr'&&port==='out'){let value=0;for(let channel=1;channel<=8;channel++)value=this._logicOr(value,this._logicInput(module,`in${channel}`,t,session));return value;}
    if(module.type==='attenuator'&&/^out[1-4]$/.test(port)){const channel=port.slice(3),value=this._input(module,`in${channel}`,t,session,0);return isUnknown(value)?SIGNAL_X:signalNumber(value)*module.params[`gain${channel}`];}
    if(module.type==='buffer'&&bufferOutputPattern.test(port)){const channel=port.match(bufferOutputPattern)[1];return this._rawInput(module,`in${channel}`,t,session);}
    if(logicGateTypes.has(module.type)&&port==='out'){
      const a=this._logicInput(module,module.type==='not'?'in':'a',t,session);if(module.type==='not')return this._logicNot(a);
      const b=this._logicInput(module,'b',t,session);if(module.type==='and')return this._logicAnd(a,b);if(module.type==='or')return this._logicOr(a,b);if(module.type==='nand')return this._logicNot(this._logicAnd(a,b));
      return a===SIGNAL_X||a===SIGNAL_Z||b===SIGNAL_X||b===SIGNAL_Z?SIGNAL_X:a!==b?1:0;
    }
    if(module.type==='clock'&&port==='out')return this._oscillatorSquare(`${module.id}.out`,t,module.params.freq,module.params.shape);
    if(module.type==='4040'&&divider4040PortPattern.test(port)){const runtime=this._counter4040State(module.id,t);return runtime.unknown?SIGNAL_X:runtime.count>>(+port.slice(1)-1)&1;}
    if(module.type==='4015'&&/^q[AB][1-4]$/.test(port)){
      const runtime=this._shift4015State(module.id,t),bit=runtime[`bits${port.at(1)}`].at(+port.at(2)-1);return bit==='X'?SIGNAL_X:Number(bit);
    }
    if(module.type==='r2rDac'&&port==='out'){
      let code=0;for(let bit=0;bit<8;bit++){const value=this._logicInput(module,`b${bit}`,t,session);if(value===SIGNAL_X)return SIGNAL_X;code+=value*Math.pow(2,bit);}return code/255;
    }
    if(module.type==='4017'&&(/^q[0-9]$/.test(port)||port==='carryOut')){const runtime=this._counter4017State(module.id,t);if(runtime.unknown)return SIGNAL_X;return port==='carryOut'?runtime.step<5?1:0:runtime.step===+port.slice(1)?1:0;}
    if(module.type==='4093'&&/^osc[A-D]$/.test(port)){
      const channel=port.at(-1),gate=this._logicInput(module,`gate${channel}`,t,session);if(gate===SIGNAL_X)return SIGNAL_X;
      const cv=this._rawInput(module,`cv${channel}`,t,session);if(isUnknown(cv))return SIGNAL_X;const scale=isHighImpedance(cv)?1:.25+Math.max(0,Math.min(1,signalNumber(cv)))*1.75;
      return this._oscillatorSquare(`${module.id}.${port}`,t,module.params[port]*scale,.5,{running:gate===1,offValue:1});
    }
    if(module.type==='40106'&&/^osc[1-6]$/.test(port)){
      const channel=port.slice(3),cv=this._rawInput(module,`cv${channel}`,t,session);if(isUnknown(cv))return SIGNAL_X;const scale=isHighImpedance(cv)?1:.25+Math.max(0,Math.min(1,signalNumber(cv)))*1.75;
      return this._oscillatorSquare(`${module.id}.${port}`,t,module.params[port]*scale);
    }
    if(module.type==='cvMixer'&&port==='out')return this._cvMixSignal(module,t,session);
    if(module.type==='matrixMixer'&&/^out[1-4]$/.test(port))return this._matrixMixSignal(module,+port.slice(3),t,session);
    if(module.type==='audioMixer'&&port==='out')return this._audioMixSignal(module,t,session);
    return SIGNAL_Z;
  }

  _selected4051Channel(module,t,session){
    const cached=this._bridgeControlEntry(module.id,t);if(cached){this.performanceCounters.eventCacheHits++;return cached.value;}
    this.performanceCounters.bridgeControlComputes++;const cyclesBefore=session.cycles.size;
    const inhibit=this._logicInput(module,'inhibit',t,session);if(inhibit===SIGNAL_X)return SIGNAL_X;
    const bits=inhibit===1?null:['selectA','selectB','selectC'].map(port=>this._logicInput(module,port,t,session));if(bits?.some(value=>value===SIGNAL_X))return SIGNAL_X;
    const selected=inhibit===1?-1:bits[0]+bits[1]*2+bits[2]*4;
    if(!this.eventPredictionDepth&&session.cycles.size===cyclesBefore){const prediction=this._predictionSession(t),until=this._nextInputsChange(module,['selectA','selectB','selectC','inhibit'],t,prediction,prediction.emptyCutoffs),dependencyInfo=this._bridgeSelectionDependencies(module);if(dependencyInfo.safe&&until>t+EVENT_EPSILON)this.bridgeControlCache.set(`${this.context}:${module.id}`,{from:t,until,value:selected,dependencies:dependencyInfo.dependencies});}
    return selected;
  }
  _cvMixSignal(module,t,session){
    let sum=0,totalGain=0;
    for(let channel=1;channel<=8;channel++){const value=this._rawInput(module,`in${channel}`,t,session),gain=module.params[`gain${channel}`];if(isUnknown(value))return SIGNAL_X;if(!isHighImpedance(value)){sum+=Math.max(0,Math.min(1,signalNumber(value)))*gain;totalGain+=gain;}}
    return totalGain?Math.min(1,sum/Math.max(1,totalGain)):0;
  }
  _matrixMixSignal(module,outputChannel,t,session){
    let sum=0,totalGain=0;
    for(let inputChannel=1;inputChannel<=4;inputChannel++){
      const gain=Math.max(0,Math.min(1,Number(module.params[`gain${inputChannel}${outputChannel}`])||0));if(!gain)continue;
      const value=this._rawInput(module,`in${inputChannel}`,t,session);if(isUnknown(value))return SIGNAL_X;if(isHighImpedance(value))continue;
      sum+=Math.max(0,Math.min(1,signalNumber(value)))*gain;totalGain+=gain;
    }
    return totalGain?Math.min(1,sum/Math.max(1,totalGain)):0;
  }
  _matrixMixBipolar(module,outputChannel,t,session){
    let sum=0,totalGain=0;
    for(let inputChannel=1;inputChannel<=4;inputChannel++){
      const gain=Math.max(0,Math.min(1,Number(module.params[`gain${inputChannel}${outputChannel}`])||0));if(!gain)continue;
      const value=this._rawInput(module,`in${inputChannel}`,t,session);if(isHighImpedance(value)||isUnknown(value))continue;
      sum+=this._bipolar(`${module.id}.in${inputChannel}`,t,session)*gain;totalGain+=gain;
    }
    return totalGain?sum/Math.max(1,totalGain):0;
  }
  _audioMixSignal(module,t,session){
    let sum=0,norm=0;
    for(let channel=1;channel<=6;channel++){const value=this._rawInput(module,`in${channel}`,t,session),gain=module.params[`gain${channel}`];if(isUnknown(value))return SIGNAL_X;if(!isHighImpedance(value)){sum+=this._bipolar(`${module.id}.in${channel}`,t,session)*gain;norm+=gain;}}
    return norm?Math.tanh(sum/Math.max(.7,norm*.72)):0;
  }
  _bipolar(id,t,session){
    const info=this.portInfo(id),network=this.networkFor(id);
    if(info?.direction!=='output'&&network?.drivers.length===1)return this._bipolar(network.drivers[0],t,session);
    if(info?.module.type==='matrixMixer'&&/^out[1-4]$/.test(info.port))return this._matrixMixBipolar(info.module,+info.port.slice(3),t,session);
    const value=this._readPort(id,t,session);if(isHighImpedance(value)||isUnknown(value))return 0;
    if(info?.module.type==='attenuator'&&/^out[1-4]$/.test(info.port)){const channel=info.port.slice(3),gain=info.module.params[`gain${channel}`];return this._bipolar(`${info.module.id}.in${channel}`,t,session)*gain;}
    if(info?.module.type==='buffer'&&bufferOutputPattern.test(info.port))return this._bipolar(`${info.module.id}.in${info.port.match(bufferOutputPattern)[1]}`,t,session);
    return info?.module.type==='audioMixer'&&info.port==='out'?signalNumber(value):signalNumber(value)*2-1;
  }
  bipolarSignal(id,t){return this._solveWithSession(id,t,(session)=>this._bipolar(id,t,session));}
  _solveWithSession(id,t,callback){const session={memo:new Map(),visiting:new Set(),observed:new Map(),guesses:new Map(this.feedbackGuesses.get(this.context)||[]),cycles:new Set(),contentions:new Set()};return callback(session,id);}

  _oscillatorSquare(id,t,frequency,duty=.5,{running=true,offValue=0}={}){
    const key=this._runtimeKey(id),safeFrequency=Math.max(0,Number(frequency)||0);let runtime=this.runtime.oscillators.get(key),predictionChanged=false;
    if(!runtime||t<runtime.lastTime){runtime={phase:running?normalizedPhase(t*safeFrequency):0,anchorTime:t,lastTime:t,frequency:safeFrequency,running};this.runtime.oscillators.set(key,runtime);predictionChanged=true;}
    else{if(runtime.frequency!==safeFrequency||runtime.running!==running){if(runtime.running)runtime.phase=normalizedPhase(runtime.phase+(t-runtime.anchorTime)*runtime.frequency);runtime.anchorTime=t;runtime.frequency=safeFrequency;runtime.running=running;predictionChanged=true;}runtime.lastTime=t;}
    if(predictionChanged)this._invalidateRuntimeCaches(id.split('.')[0]);
    if(!running)return offValue;const phase=normalizedPhase(runtime.phase+(t-runtime.anchorTime)*safeFrequency);return safeFrequency>0&&phase<duty?1:0;
  }
  _gateToTriggerSignal(module,channel,t){
    const key=this._runtimeKey(`${module.id}.out${channel}`),inputPort=`${module.id}.in${channel}`,signature=this._networkSignature(module.id,[`in${channel}`]),pulseWidth=Math.max(.001,Math.min(.25,(Number(module.params[`pulse${channel}`])||20)/1000));
    let runtime=this.runtime.gateToTrigger.get(key);
    if(!runtime||t<runtime.time)runtime={lastClock:0,time:0,signature,initialized:false,unknown:false,triggerUntil:-Infinity};
    if(runtime.signature!==signature)runtime={lastClock:0,time:t,signature,initialized:false,unknown:false,triggerUntil:-Infinity};
    this.runtime.gateToTrigger.set(key,runtime);
    const sample=sampleTime=>{
      const previousUnknown=runtime.unknown,previousTriggerUntil=runtime.triggerUntil;
      const input=this._sampleLogicInput(module.id,`in${channel}`,sampleTime);
      if(input===SIGNAL_X){runtime.unknown=true;runtime.lastClock=SIGNAL_X;runtime.time=sampleTime;runtime.initialized=true;if(runtime.unknown!==previousUnknown||runtime.triggerUntil!==previousTriggerUntil)this._invalidateRuntimeCaches(module.id);return;}
      const rising=(!runtime.initialized||runtime.lastClock!==1)&&input===1;
      if(rising)runtime.triggerUntil=sampleTime+pulseWidth;
      runtime.unknown=false;runtime.lastClock=input;runtime.time=sampleTime;runtime.initialized=true;
      if(runtime.unknown!==previousUnknown||runtime.triggerUntil!==previousTriggerUntil)this._invalidateRuntimeCaches(module.id);
    };
    if(!runtime.initialized)sample(runtime.time);
    if(t>runtime.time)this._advanceEdgeRuntime(runtime,t,inputPort,sample);
    return runtime.unknown?SIGNAL_X:t<runtime.triggerUntil-EVENT_EPSILON?1:0;
  }
  _samplePort(id,t){return this._solvePort(id,t,false);}
  _sampleLogicInput(moduleId,port,t){return logicState(this._samplePort(`${moduleId}.${port}`,t));}
  _networkSignature(moduleId,ports){return ports.map(port=>this.networkFor(`${moduleId}.${port}`)?.ports.join('&')||'OPEN').join('|');}
  _recordRuntimeHistory(runtime,fields){
    if(!Array.isArray(runtime.history))runtime.history=[];const snapshot={time:runtime.time};for(const field of fields)snapshot[field]=runtime[field];
    const previous=runtime.history.at(-1),changed=!previous||fields.some(field=>previous[field]!==snapshot[field]);if(changed)runtime.history.push(snapshot);
    if(runtime.history.length>4096)runtime.history.splice(0,runtime.history.length-4096);
  }
  _runtimeStateAt(runtime,t){
    const history=runtime?.history;if(!Array.isArray(history)||!history.length)return null;
    for(let index=history.length-1;index>=0;index--)if(history[index].time<=t+EVENT_EPSILON)return {...runtime,...history[index],updating:false};
    return null;
  }
  _advanceEdgeRuntime(runtime,t,clockPort,sample){
    if(!runtime.initialized||t<=runtime.time){sample(t);return;}
    if(t-runtime.time<=1/28800){sample(t);return;}
    const nextChange=this._nextPortChange(clockPort,runtime.time);if(nextChange>runtime.time+EVENT_EPSILON&&t<=nextChange+1/28800){sample(t);return;}
    const clockFrequency=Math.min(3600,Math.max(0,this.transitionFrequency(clockPort))),maxInterval=clockFrequency?1/(clockFrequency*10):t-runtime.time;
    const intervals=Math.min(8192,Math.max(1,Math.ceil((t-runtime.time)/Math.max(1/28800,maxInterval)))),from=t-runtime.time>maxInterval*8192?t-maxInterval*8192:runtime.time;
    if(from>runtime.time){runtime.time=from;runtime.lastClock=this._sampleLogicInput(clockPort.split('.')[0],clockPort.split('.')[1],from);}
    const start=runtime.time;for(let index=1;index<=intervals;index++)sample(start+(t-start)*index/intervals);
  }
  _counter4040State(counterId,t){
    const key=this._runtimeKey(counterId),signature=this._networkSignature(counterId,['clock','reset']);let runtime=this.runtime.counter4040.get(key);
    if(runtime?.updating||runtime?.initialized&&Math.abs(runtime.time-t)<=EVENT_EPSILON)return runtime;
    if(runtime&&t<runtime.time-EVENT_EPSILON){const historical=this._runtimeStateAt(runtime,t);if(historical)return historical;}
    if(!runtime||t<runtime.time-EVENT_EPSILON){runtime={count:0,lastClock:0,time:t,signature,initialized:false,updating:false,unknown:false,history:[]};this.runtime.counter4040.set(key,runtime);}
    if(runtime.signature!==signature){runtime.signature=signature;runtime.time=t;runtime.initialized=false;runtime.history=[];}
    runtime.updating=true;
    try{this._advanceEdgeRuntime(runtime,t,`${counterId}.clock`,sampleTime=>{
      const previousCount=runtime.count,previousUnknown=runtime.unknown;
      const clock=this._sampleLogicInput(counterId,'clock',sampleTime),reset=this._sampleLogicInput(counterId,'reset',sampleTime),queue=this._eventQueue();
      if(reset===1)queue.schedule(sampleTime,0,()=>{runtime.count=0;runtime.unknown=false;},`${counterId}:reset`);
      else if(reset===SIGNAL_X||clock===SIGNAL_X)queue.schedule(sampleTime,0,()=>{runtime.unknown=true;},`${counterId}:unknown`);
      else if(runtime.initialized&&runtime.lastClock===1&&clock===0)queue.schedule(sampleTime,10,()=>{if(!runtime.unknown)runtime.count=(runtime.count+1)%4096;},`${counterId}:falling-clock`);
      runtime.lastClock=clock;runtime.time=sampleTime;runtime.initialized=true;queue.drain(sampleTime);
      this._recordRuntimeHistory(runtime,['count','unknown']);
      if(runtime.count!==previousCount||runtime.unknown!==previousUnknown)this._invalidateRuntimeCaches(counterId);
    });}finally{runtime.updating=false;}
    return runtime;
  }
  _shift4015State(registerId,t){
    const key=this._runtimeKey(registerId),inputNames=['dataA','clockA','resetA','dataB','clockB','resetB'],signature=this._networkSignature(registerId,inputNames);let runtime=this.runtime.shift4015.get(key);
    if(runtime?.updating||runtime?.initialized&&Math.abs(runtime.time-t)<=EVENT_EPSILON)return runtime;
    if(!runtime||t<runtime.time-EVENT_EPSILON){runtime={bitsA:'0000',bitsB:'0000',lastClockA:0,lastClockB:0,time:t,signature,initialized:false,updating:false};this.runtime.shift4015.set(key,runtime);}
    if(runtime.signature!==signature){runtime.signature=signature;runtime.time=t;runtime.initialized=false;}
    const sample=sampleTime=>{
      const previousBitsA=runtime.bitsA,previousBitsB=runtime.bitsB;
      const values={};
      for(const register of ['A','B']){
        values[`clock${register}`]=this._sampleLogicInput(registerId,`clock${register}`,sampleTime);
        values[`reset${register}`]=this._sampleLogicInput(registerId,`reset${register}`,sampleTime);
        values[`data${register}`]=this._sampleLogicInput(registerId,`data${register}`,sampleTime);
      }
      const queue=this._eventQueue();
      for(const register of ['A','B']){
        const clock=values[`clock${register}`],reset=values[`reset${register}`],data=values[`data${register}`],lastClock=runtime[`lastClock${register}`];
        if(reset===1)queue.schedule(sampleTime,0,()=>{runtime[`bits${register}`]='0000';},`${registerId}:${register}:reset`);
        else if(reset===SIGNAL_X||clock===SIGNAL_X)queue.schedule(sampleTime,0,()=>{runtime[`bits${register}`]='XXXX';},`${registerId}:${register}:unknown-clock`);
        else if(runtime.initialized&&lastClock===0&&clock===1)queue.schedule(sampleTime,10,()=>{runtime[`bits${register}`]=`${data===SIGNAL_X?'X':data}${runtime[`bits${register}`].slice(0,3)}`;},`${registerId}:${register}:rising-clock`);
      }
      runtime.lastClockA=values.clockA;runtime.lastClockB=values.clockB;runtime.time=sampleTime;runtime.initialized=true;queue.drain(sampleTime);
      if(runtime.bitsA!==previousBitsA||runtime.bitsB!==previousBitsB)this._invalidateRuntimeCaches(registerId);
    };
    runtime.updating=true;
    try{
      if(!runtime.initialized||t<=runtime.time)sample(t);
      else{
        const transitionRate=Math.min(3600,Math.max(this.transitionFrequency(`${registerId}.clockA`),this.transitionFrequency(`${registerId}.clockB`))),maxInterval=transitionRate?1/(transitionRate*10):t-runtime.time;
        const intervals=Math.min(8192,Math.max(1,Math.ceil((t-runtime.time)/Math.max(1/28800,maxInterval)))),from=t-runtime.time>maxInterval*8192?t-maxInterval*8192:runtime.time;
        if(from>runtime.time){runtime.time=from;runtime.lastClockA=this._sampleLogicInput(registerId,'clockA',from);runtime.lastClockB=this._sampleLogicInput(registerId,'clockB',from);}
        const start=runtime.time;for(let index=1;index<=intervals;index++)sample(start+(t-start)*index/intervals);
      }
    }finally{runtime.updating=false;}
    return runtime;
  }
  _counter4017State(counterId,t){
    const key=this._runtimeKey(counterId),signature=this._networkSignature(counterId,['clock','reset','clockEnable']);let runtime=this.runtime.counter4017.get(key);
    if(runtime?.updating||runtime?.initialized&&Math.abs(runtime.time-t)<=EVENT_EPSILON)return runtime;
    if(!runtime){const visual=this.context==='audio'?this.runtime.counter4017.get(`visual:${counterId}`):null;runtime=visual?.initialized&&visual.signature===signature&&visual.time<=t?{...visual,updating:false}:{step:0,lastClock:0,time:t,signature,initialized:false,updating:false,unknown:false};this.runtime.counter4017.set(key,runtime);}
    else if(t<runtime.time-EVENT_EPSILON){runtime={step:0,lastClock:0,time:t,signature,initialized:false,updating:false,unknown:false};this.runtime.counter4017.set(key,runtime);}
    if(runtime.signature!==signature){runtime.signature=signature;runtime.time=t;runtime.initialized=false;}
    runtime.updating=true;
    try{this._advanceEdgeRuntime(runtime,t,`${counterId}.clock`,sampleTime=>{
      const previousStep=runtime.step,previousUnknown=runtime.unknown;
      const clock=this._sampleLogicInput(counterId,'clock',sampleTime),reset=this._sampleLogicInput(counterId,'reset',sampleTime),inhibit=this._sampleLogicInput(counterId,'clockEnable',sampleTime),queue=this._eventQueue();
      if(reset===1)queue.schedule(sampleTime,0,()=>{runtime.step=0;runtime.unknown=false;},`${counterId}:reset`);
      else if(reset===SIGNAL_X||clock===SIGNAL_X||inhibit===SIGNAL_X)queue.schedule(sampleTime,0,()=>{runtime.unknown=true;},`${counterId}:unknown`);
      else if(runtime.initialized&&runtime.lastClock===0&&clock===1&&inhibit===0)queue.schedule(sampleTime,10,()=>{if(!runtime.unknown)runtime.step=(runtime.step+1)%10;},`${counterId}:rising-clock`);
      runtime.lastClock=clock;runtime.time=sampleTime;runtime.initialized=true;queue.drain(sampleTime);
      if(runtime.step!==previousStep||runtime.unknown!==previousUnknown){
        this._invalidateBridgeControlDependencies(counterId);
        this.runtimeSettleDepth++;
        try{
          const settledReset=this._sampleLogicInput(counterId,'reset',sampleTime);
          if(settledReset===SIGNAL_X)runtime.unknown=true;
          else if(settledReset===1){runtime.step=0;runtime.unknown=false;}
        }finally{this.runtimeSettleDepth--;}
      }
      if(runtime.step!==previousStep||runtime.unknown!==previousUnknown)this._invalidateRuntimeCaches(counterId);
    });}finally{runtime.updating=false;}
    return runtime;
  }

  frequency(id,visited=new Set()){return this._frequency(id,visited,false);}
  transitionFrequency(id,visited=new Set()){return this._frequency(id,visited,true);}
  _frequency(id,visited=new Set(),potential=false){
    if(!id||visited.has(id))return 0;visited.add(id);const info=this.portInfo(id);if(!info)return 0;const {module,port,direction}=info;
    if(direction==='input'||direction==='io'){
      const drivers=this._networkDriverPorts(id,{potential});
      return Math.min(3600,drivers.reduce((sum,driver)=>sum+this._frequency(driver,new Set(visited),potential),0));
    }
    if(module.type==='clock'&&port==='out')return module.params.freq;
    if(module.type==='4040'&&divider4040PortPattern.test(port))return this._frequency(`${module.id}.clock`,visited,potential)/Math.pow(2,+port.slice(1));
    if(module.type==='4015'&&/^q[AB][1-4]$/.test(port))return this._frequency(`${module.id}.clock${port.at(1)}`,visited,potential);
    if(module.type==='r2rDac'&&port==='out')return Math.min(3600,Array.from({length:8},(_,bit)=>this._frequency(`${module.id}.b${bit}`,new Set(visited),potential)).reduce((sum,value)=>sum+value,0));
    if(module.type==='4017'&&(/^q[0-9]$/.test(port)||port==='carryOut'))return this._frequency(`${module.id}.clock`,visited,potential)/10;
    if(module.type==='4093'&&/^osc[A-D]$/.test(port)||module.type==='40106'&&/^osc[1-6]$/.test(port))return module.params[port];
    if(module.type==='buttons'&&/^out[1-4]$/.test(port)&&module.params.signalMode&&this._buttonActive(module,port))return this._frequency(`${module.id}.in${port.slice(3)}`,visited,potential);
    if(module.type==='gateTrigger'&&/^out[1-4]$/.test(port))return this._frequency(`${module.id}.in${port.slice(3)}`,visited,potential);
    if(module.type==='diodeOr'&&port==='out')return Math.min(1800,Array.from({length:8},(_,index)=>this._frequency(`${module.id}.in${index+1}`,new Set(visited),potential)).reduce((sum,value)=>sum+value,0));
    if(module.type==='attenuator'&&/^out[1-4]$/.test(port)){const channel=port.slice(3);return module.params[`gain${channel}`]>0?this._frequency(`${module.id}.in${channel}`,visited,potential):0;}
    if(module.type==='buffer'&&bufferOutputPattern.test(port))return this._frequency(`${module.id}.in${port.match(bufferOutputPattern)[1]}`,visited,potential);
    if(logicGateTypes.has(module.type)&&port==='out'){const inputs=module.type==='not'?['in']:['a','b'];return Math.min(1800,inputs.reduce((sum,inputName)=>sum+this._frequency(`${module.id}.${inputName}`,new Set(visited),potential),0));}
    if(module.type==='matrixMixer'&&/^out[1-4]$/.test(port)){
      const outputChannel=+port.slice(3);return Math.min(3600,Array.from({length:4},(_,index)=>index+1).filter(inputChannel=>module.params[`gain${inputChannel}${outputChannel}`]>0).reduce((sum,inputChannel)=>sum+this._frequency(`${module.id}.in${inputChannel}`,new Set(visited),potential),0));
    }
    return 0;
  }
}

global.LunettaSignalEngine={SignalEngine,EventQueue,SIGNAL_Z,SIGNAL_X,isHighImpedance,isUnknown,signalNumber,logicState,logicLevel,resolveValues,portDefinitions};
})(globalThis);
