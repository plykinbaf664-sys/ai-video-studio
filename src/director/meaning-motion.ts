/** A bounded authored thought, not a claim of autonomous semantic inference. */
export type MeaningStage='deliverables'|'autopilot'|'appearance'|'delegation'|'criteria'|'task-fit';
export type MeaningCue={id:string;label:string;object:'deck'|'website'|'post'|'reply'|'document'|'assessment'|'criterion'|'target';action:'create'|'edit'|'accept'|'compare'|'transfer'|'set'|'select';sourceStartMs:number;sourceEndMs:number;anchor:'start'|'end';frame:number;role:'editorial-explanation'};
export type MeaningMotionPlan={version:1;stage:MeaningStage;heading:string;subject:string;action:string;viewerTakeaway:string;continuity:'result-artifact-v1';cues:MeaningCue[]};
type Word={text:string;sourceStartMs:number;sourceEndMs:number;startMs:number;endMs:number};
type Beat={from:number;until:number;sourceStartMs:number;sourceEndMs:number;meaning?:MeaningMotionPlan};
const demand=(ok:unknown,message:string)=>{if(!ok)throw Error(`Meaning motion: ${message}`);};
export const validateMeaningMotion=(beat:Beat,words:Word[])=>{
 const m=beat.meaning;
 demand(m?.version===1&&['deliverables','autopilot','appearance','delegation','criteria','task-fit'].includes(m.stage),'unsupported authored thought');
 if(!m)throw Error('Missing meaning');
 demand([m.heading,m.subject,m.action,m.viewerTakeaway].every(s=>typeof s==='string'&&s.trim().length>=3&&s.length<=180),'thought needs explicit subject/action/takeaway');
 demand(m.continuity==='result-artifact-v1'&&m.cues.length>=2&&m.cues.length<=4&&new Set(m.cues.map(c=>c.id)).size===m.cues.length,'bounded objects and visual continuity required');
 const actions:Record<MeaningStage,string[]>= {deliverables:['create'],autopilot:['edit','accept'],appearance:['compare'],delegation:['transfer'],criteria:['set'], 'task-fit':['compare','select']};
 const identities:Record<MeaningStage,string>={deliverables:'deck,site,post,reply',autopilot:'edit,accept,automatic',appearance:'solid,rich,question',delegation:'production,judgment',criteria:'own,criteria','task-fit':'variants,target'};
 demand(m.cues.map(c=>c.id).join(',')===identities[m.stage],'cue identities must match the bounded scene actions');
 for(const [i,c] of m.cues.entries()){
  demand(/^[a-z][a-z-]*$/.test(c.id)&&c.label.trim().length>=2&&c.label.length<=38&&c.role==='editorial-explanation','unbound object label');
  demand(['deck','website','post','reply','document','assessment','criterion','target'].includes(c.object)&&actions[m.stage].includes(c.action),'action does not match the thought');
  const proof=words.filter(w=>w.sourceStartMs>=c.sourceStartMs&&w.sourceEndMs<=c.sourceEndMs);
  demand(proof.length&&proof[0].sourceStartMs===c.sourceStartMs&&proof[proof.length-1].sourceEndMs===c.sourceEndMs&&c.sourceStartMs>=beat.sourceStartMs&&c.sourceEndMs<=beat.sourceEndMs,'cue lacks exact retained speech evidence');
  demand(['start','end'].includes(c.anchor),'cue must declare spoken onset or completed evidence');
  const expected=Math.max(beat.from,c.anchor==='start'?Math.round(proof[0].startMs*30/1000):Math.ceil(proof[proof.length-1].endMs*30/1000)+2);
  demand(Number.isInteger(c.frame)&&c.frame===expected&&c.frame<=beat.until-18&&(i===0||c.frame>=m.cues[i-1].frame),'motion timing is detached from speech or unreadable');
 }
 if(m.stage==='deliverables')demand(m.cues.map(c=>c.object).join(',')==='deck,website,post,reply','named tasks must remain recognizable distinct deliverables');
 if(m.stage==='delegation')demand(m.cues.map(c=>c.object).join(',')==='document,assessment','separate making from judging');
 const last=m.cues[m.cues.length-1];
 if(m.stage==='task-fit')demand(last.action==='select'&&last.anchor==='end'&&last.frame-m.cues[0].frame>=30,'winner must wait for its spoken criterion');
 return m;
};
