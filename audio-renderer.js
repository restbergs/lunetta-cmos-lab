(function(global){
'use strict';

const engineApi=global.LunettaSignalEngine;
if(!engineApi)throw new Error('LunettaSignalEngine debe cargarse antes de audio-renderer.js');
const {SignalEngine,signalNumber}=engineApi;

class AudioRenderer{
  constructor({context='audio'}={}){
    this.context=context;this.engine=new SignalEngine();this.modules=[];this.cables=[];this.audioPort=null;
  }
  setPatch(modules=[],cables=[]){
    this.modules=modules;this.cables=cables;this.engine.setPatch(modules,cables);const mixer=this.modules.find(module=>module.type==='audioMixer');this.audioPort=mixer?`${mixer.id}.out`:null;
  }
  updateModuleParams(moduleId,params={}){
    const module=this.modules.find(item=>item.id===moduleId);if(!module)return false;
    Object.assign(module.params||(module.params={}),params);this.engine.invalidateSamples(this.context);return true;
  }
  setMomentaryButton(port,pressed){this.engine.setMomentaryButton(port,pressed);}
  clearMomentaryButtons(moduleId=null){this.engine.clearMomentaryButtons(moduleId);}
  resetRuntime(){this.engine.resetRuntime(this.context);}
  importRuntime(snapshot){this.engine.importRuntime(snapshot,this.context);}
  exportRuntime(){return this.engine.exportRuntime(this.context);}
  renderBlock(output,startTime,sampleRate,{paused=false}={}){
    if(paused||!this.audioPort){output.fill(0);return output;}
    this.engine.withContext(this.context,()=>{for(let index=0;index<output.length;index++)output[index]=signalNumber(this.engine.signal(this.audioPort,startTime+index/sampleRate));});
    return output;
  }
  performanceSnapshot(options){return this.engine.performanceSnapshot(options);}
}

global.LunettaAudioRenderer={AudioRenderer};
})(globalThis);
