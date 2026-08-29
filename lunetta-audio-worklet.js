import './signal-engine.js?v=13';
import './audio-renderer.js?v=5';

const {AudioRenderer,AudioDiagnosticsAccumulator}=globalThis.LunettaAudioRenderer;
const diagnosticClockMs=()=>globalThis.performance?.now?.()??Date.now();

class LunettaAudioProcessor extends AudioWorkletProcessor{
  constructor(){
    super();this.renderer=new AudioRenderer({context:'audio'});this.diagnostics=new AudioDiagnosticsAccumulator();this.timeOffset=0;this.paused=true;this.ready=false;this.patchRevision=-1;
    this.port.onmessage=event=>this.handleMessage(event.data||{});
  }
  handleMessage(message){
    try{
      if(message.type==='init'){
        this.renderer.setPatch(message.modules||[],message.cables||[]);if(message.runtime)this.renderer.importRuntime(message.runtime);
        this.diagnostics.reset();this.renderer.performanceSnapshot({reset:true});this.timeOffset=Number(message.timeOffset)||0;this.paused=Boolean(message.paused);this.patchRevision=Number(message.revision)||0;this.ready=true;this.port.postMessage({type:'ready',revision:this.patchRevision});return;
      }
      if(message.type==='patch'&&Number(message.revision)>=this.patchRevision){this.renderer.setPatch(message.modules||[],message.cables||[]);this.patchRevision=Number(message.revision);return;}
      if(message.type==='params'){this.renderer.updateModuleParams(message.moduleId,message.params);return;}
      if(message.type==='momentary'){this.renderer.setMomentaryButton(message.port,Boolean(message.pressed));return;}
      if(message.type==='clearMomentary'){this.renderer.clearMomentaryButtons(message.moduleId||null);return;}
      if(message.type==='sync'){
        if(message.runtime)this.renderer.importRuntime(message.runtime);this.timeOffset=Number(message.timeOffset)||0;this.paused=Boolean(message.paused);this.diagnostics.markDiscontinuity();return;
      }
      if(message.type==='reset'){this.renderer.resetRuntime();this.timeOffset=Number(message.timeOffset)||0;this.paused=Boolean(message.paused);this.diagnostics.markDiscontinuity();return;}
      if(message.type==='pause'){this.paused=Boolean(message.paused);this.diagnostics.markDiscontinuity();}
      if(message.type==='resetDiagnostics'){this.diagnostics.reset();this.renderer.performanceSnapshot({reset:true});}
    }catch(error){this.ready=false;this.port.postMessage({type:'error',message:error?.message||String(error)});}
  }
  process(inputs,outputs){
    const output=outputs[0]?.[0];if(!output)return true;
    if(!this.ready||this.paused){output.fill(0);this.diagnostics.markDiscontinuity();return true;}
    const startedAt=diagnosticClockMs();this.renderer.renderBlock(output,currentFrame/sampleRate+this.timeOffset,sampleRate);this.diagnostics.record(diagnosticClockMs()-startedAt,output.length,sampleRate,startedAt);
    if(this.diagnostics.shouldReport()){const engine=this.renderer.performanceSnapshot({reset:true}),metrics=this.diagnostics.snapshot(engine,{reset:true});this.port.postMessage({type:'diagnostics',metrics});}
    return true;
  }
}

registerProcessor('lunetta-audio',LunettaAudioProcessor);
