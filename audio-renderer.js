(function(global){
'use strict';

const engineApi=global.LunettaSignalEngine;
if(!engineApi)throw new Error('LunettaSignalEngine debe cargarse antes de audio-renderer.js');
const {SignalEngine,signalNumber}=engineApi;
const EVENT_SPAN_EPSILON=1e-12;
const MIN_FILL_SPAN=8;

class AudioDiagnosticsAccumulator{
  constructor(){this.reset();}
  reset(){
    this.frames=0;this.blocks=0;this.totalRenderMs=0;this.totalBudgetMs=0;this.maxRenderMs=0;this.maxLoadPercent=0;this.overBudgetBlocks=0;this.sampleRate=0;this.quantumFrames=0;
  }
  record(renderMs,quantumFrames,sampleRate){
    const elapsed=Number(renderMs),frames=Number(quantumFrames),rate=Number(sampleRate);if(!Number.isFinite(elapsed)||elapsed<0||!Number.isFinite(frames)||frames<=0||!Number.isFinite(rate)||rate<=0)return false;
    const budgetMs=frames/rate*1000,loadPercent=budgetMs?elapsed/budgetMs*100:0;
    this.frames+=frames;this.blocks++;this.totalRenderMs+=elapsed;this.totalBudgetMs+=budgetMs;this.maxRenderMs=Math.max(this.maxRenderMs,elapsed);this.maxLoadPercent=Math.max(this.maxLoadPercent,loadPercent);this.overBudgetBlocks+=elapsed>budgetMs?1:0;this.sampleRate=rate;this.quantumFrames=frames;return true;
  }
  shouldReport(intervalSeconds=1){return this.sampleRate>0&&this.frames/this.sampleRate>=intervalSeconds;}
  snapshot(engineCounters={},options={}){
    const averageRenderMs=this.blocks?this.totalRenderMs/this.blocks:0,budgetMs=this.quantumFrames&&this.sampleRate?this.quantumFrames/this.sampleRate*1000:0,result={
      sampleRate:this.sampleRate,quantumFrames:this.quantumFrames,intervalSeconds:this.sampleRate?this.frames/this.sampleRate:0,blockCount:this.blocks,budgetMs,averageRenderMs,maxRenderMs:this.maxRenderMs,
      averageLoadPercent:this.totalBudgetMs?this.totalRenderMs/this.totalBudgetMs*100:0,peakLoadPercent:this.maxLoadPercent,overBudgetBlocks:this.overBudgetBlocks,overBudgetPercent:this.blocks?this.overBudgetBlocks/this.blocks*100:0,engine:{...engineCounters}
    };
    if(options.reset)this.reset();return result;
  }
}

class AudioRenderer{
  constructor({context='audio'}={}){
    this.context=context;this.engine=new SignalEngine();this.modules=[];this.cables=[];this.audioPort=null;this.intervalResult={value:0,until:0};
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
    this.engine.withContext(this.context,()=>{
      const samplePeriod=1/sampleRate;let index=0;
      while(index<output.length){
        const time=startTime+index*samplePeriod,{value,until}=this.engine.signalInterval(this.audioPort,time,this.intervalResult);let end=index+1;
        if(until===Infinity)end=output.length;
        else if(until>time+samplePeriod+EVENT_SPAN_EPSILON){
          const firstInvalidSample=Math.ceil((until-EVENT_SPAN_EPSILON-startTime)*sampleRate);
          end=Math.min(output.length,Math.max(end,firstInvalidSample));
        }
        const numericValue=signalNumber(value),length=end-index;
        if(length>=MIN_FILL_SPAN)output.fill(numericValue,index,end);
        else while(index<end)output[index++]=numericValue;
        if(length>=MIN_FILL_SPAN)index=end;
      }
    });
    return output;
  }
  performanceSnapshot(options){return this.engine.performanceSnapshot(options);}
}

global.LunettaAudioRenderer={AudioRenderer,AudioDiagnosticsAccumulator};
})(globalThis);
