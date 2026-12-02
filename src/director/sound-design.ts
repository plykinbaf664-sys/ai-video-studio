import type {VisualPlan} from './visual-plan';
export type SoundDesign={version:1;authorship:'editor-directed';policy:'preserve-approved-voice-and-bed';referenceJobId:string;assets:{id:string;sha256:string}[];events:{id:string;assetId:string;from:number;duration:number;gain:number;kind:'typing'|'tap'|'reaction';visualBeatId:string;why:string}[]};
export const validateSoundDesign=(p:SoundDesign,duration:number,visual:VisualPlan|undefined)=>{
 const check=(ok:unknown,message:string)=>{if(!ok)throw Error(`Sound design: ${message}`);};
 check(p.version===1&&p.authorship==='editor-directed'&&p.policy==='preserve-approved-voice-and-bed'&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.referenceJobId)&&visual?.treatment==='live-story-v1','unsupported policy/reference');
 check(p.assets.length>0&&new Set(p.assets.map(a=>a.id)).size===p.assets.length&&p.assets.every(a=>/^sfx-[a-z0-9-]+$/.test(a.id)&&/^[a-f0-9]{64}$/.test(a.sha256)),'unsafe or duplicate sound asset');
 check(p.events.length>0&&p.events.length<=90&&new Set(p.events.map(e=>e.id)).size===p.events.length,'unbounded/duplicate cues');
 for(const e of p.events){
  const beat=visual!.beats.find(b=>b.id===e.visualBeatId);
  check(beat&&p.assets.some(a=>a.id===e.assetId)&&e.why.trim()&&Number.isInteger(e.from)&&Number.isInteger(e.duration)&&e.duration>0&&e.duration<=9&&e.from>=beat.from&&e.from+e.duration<=beat.until&&e.from>=15&&e.from+e.duration<duration-15&&Number.isFinite(e.gain)&&e.gain>0&&e.gain<=.35,'unbound/unsafe cue');
  check(e.kind==='typing'?beat!.presentation==='prompt-draft'&&e.from>=beat!.from+9&&e.from<=beat!.from+39:e.kind==='tap'?beat!.presentation==='story-photo':e.kind==='reaction'&&beat!.presentation==='reaction-meme','effect does not follow visible action');
 }
 check(p.events.reduce((sum,e)=>sum+e.duration,0)<=300,'effects overwhelm the story');
 return p;
};
