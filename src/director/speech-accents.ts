/** Source-word-anchored kinetic typography, not arbitrary generated subtitles. */
export type SpeechAccentSpec={
 id:string;sourceStartMs:number;sourceEndMs:number;mode:'emphasis'|'hero';reason:string;
};
export type RetainedSpeechWord={
 sourceStartMs:number;sourceEndMs:number;startMs:number;endMs:number;text:string;clipId:string;
};
export type CompiledSpeechAccent=SpeechAccentSpec&{
 text:string;startMs:number;endMs:number;
 tokens:{text:string;startMs:number;endMs:number}[];
 fromFrame:number;untilFrame:number;
};
const fail=(msg:string):never=>{throw new Error(`Speech accent: ${msg}`);};
/** Reject missing/cut words, cross-clip accents, unsupported text and duplicate times. */
export const compileSpeechAccents=(specs:SpeechAccentSpec[]|undefined,words:RetainedSpeechWord[],fps=30):CompiledSpeechAccent[]=>{
 if(specs===undefined)return [];
 if(!Array.isArray(specs)||specs.length>30)fail('too many accent requests');
 const ids=new Set<string>(),compiled:CompiledSpeechAccent[]=[];
 for(const spec of specs){
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(spec.id)||ids.has(spec.id))fail('invalid or duplicate id');
  ids.add(spec.id);
  if(!['hero','emphasis'].includes(spec.mode)||!spec.reason?.trim())fail('mode and purpose required');
  if(![spec.sourceStartMs,spec.sourceEndMs].every(Number.isFinite)||spec.sourceStartMs<0||spec.sourceEndMs<=spec.sourceStartMs)fail('invalid source interval');
  const proof=words.filter(w=>w.sourceStartMs>=spec.sourceStartMs&&w.sourceEndMs<=spec.sourceEndMs);
  if(!proof.length||proof[0].sourceStartMs!==spec.sourceStartMs||proof[proof.length-1].sourceEndMs!==spec.sourceEndMs||new Set(proof.map(w=>w.clipId)).size!==1)fail('accent must match intact retained words within one clip');
  if(proof.length>(spec.mode==='hero'?3:6))fail('too many words for treatment');
  const text=proof.map(w=>w.text.trim()).join(' '),startMs=proof[0].startMs,endMs=proof[proof.length-1].endMs;
  if(endMs-startMs>(spec.mode==='hero'?1800:2800)||endMs<=startMs)fail('accent overlong or invalid');
  compiled.push({...spec,text,startMs,endMs,tokens:proof.map(w=>({text:w.text.trim(),startMs:w.startMs,endMs:w.endMs})),fromFrame:Math.floor(startMs*fps/1000),untilFrame:Math.ceil(endMs*fps/1000)});
 }
 compiled.sort((a,b)=>a.startMs-b.startMs);
 for(let i=1;i<compiled.length;i++)if(compiled[i].startMs<compiled[i-1].endMs)fail('overlapping accents');
 return compiled;
};
export const activeSpeechAccent=(accents:CompiledSpeechAccent[],frame:number)=>accents.find(a=>frame>=a.fromFrame&&frame<a.untilFrame);
export const speechAccentContains=(accent:CompiledSpeechAccent,word:{startMs:number;endMs:number})=>
 accent.tokens.some(token=>token.startMs===word.startMs&&token.endMs===word.endMs);
