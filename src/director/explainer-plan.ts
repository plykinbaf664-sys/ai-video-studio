export type ExplainerEvidence={sourceStartMs:number;sourceEndMs:number;quote:string};
export type ExplainerItem={id:string;label:string;detail?:string;from:number;evidence:ExplainerEvidence;role:'editorial-explanation'|'quote-reprise';tone?:'accent'|'muted'|'negative'};
export type ExplainerScene={id:string;from:number;until:number;layout:'upper'|'cutaway';kind:'process'|'comparison'|'telegram'|'decision'|'network'|'task-week'|'task-list'|'control-map'|'reality-tree'|'action-collapse'|'input-lens'|'confirmation-loop'|'opposing-briefs'|'question-steps';title:string;eyebrow?:string;items:ExplainerItem[];note?:string;purpose:string};
export type ExplainerPlan={version:1;treatment?:'motion-explainer-v2'|'evidence-desk-v1'|'process-decision-v1';authorship:'manual-editorial';referenceFile:string;referenceSha256:string;scenes:ExplainerScene[]};
export const activeExplainer=(plan:ExplainerPlan|undefined,frame:number)=>plan?.scenes.find(s=>frame>=s.from&&frame<s.until);
const clean=(s:string)=>s.toLocaleLowerCase().replace(/ё/g,'е').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export const validateExplainerPlan=(plan:ExplainerPlan,duration:number,words:{text:string;sourceStartMs:number;sourceEndMs:number;startMs:number;endMs:number;clipId:string}[],boundaries:number[],captionTail:number)=>{
 const demand=(ok:unknown,message:string)=>{if(!ok)throw Error(`Explainer plan: ${message}`);};
 demand(plan.version===1&&plan.authorship==='manual-editorial'&&plan.referenceFile.startsWith('inbox/')&&!plan.referenceFile.includes('..')&&!plan.referenceFile.includes('\\')&&/^[a-f0-9]{64}$/.test(plan.referenceSha256),'unbound reference');
 demand(plan.treatment===undefined||['motion-explainer-v2','evidence-desk-v1','process-decision-v1'].includes(plan.treatment),'unknown diagram treatment');
 const ids=new Set<string>();let end=0;
 for(const scene of plan.scenes){
  demand(!ids.has(scene.id)&&Number.isInteger(scene.from)&&Number.isInteger(scene.until)&&scene.from>=end&&scene.until<=duration&&scene.until-scene.from>=24&&boundaries.includes(scene.from)&&['upper','cutaway'].includes(scene.layout)&&['process','comparison','telegram','decision','network','task-week','task-list','control-map','reality-tree','action-collapse','input-lens','confirmation-loop','opposing-briefs','question-steps'].includes(scene.kind)&&scene.title.trim()&&scene.title.length<=64&&scene.purpose.trim(),'invalid/overlapping scene');
  ids.add(scene.id);end=scene.until;demand(scene.items.length>=1&&scene.items.length<=6,'unreadable item count');
  if(['task-week','task-list','control-map','reality-tree','action-collapse'].includes(scene.kind))demand(plan.treatment==='motion-explainer-v2','diagram requires its implemented treatment');
  if(['input-lens','confirmation-loop','opposing-briefs','question-steps'].includes(scene.kind))demand(plan.treatment==='evidence-desk-v1','evidence diagram requires its implemented treatment');
  const itemIds=new Set<string>();
  for(const item of scene.items){
   demand(!itemIds.has(item.id)&&item.label.trim()&&item.label.length<=56&&(!item.detail||item.detail.length<=72)&&Number.isInteger(item.from)&&item.from>=scene.from&&item.from+15<scene.until&&['editorial-explanation','quote-reprise'].includes(item.role),'invalid/late item');itemIds.add(item.id);
   const e=item.evidence,proof=words.filter(w=>w.sourceStartMs>=e.sourceStartMs&&w.sourceEndMs<=e.sourceEndMs);
   demand(proof.length&&proof[0].sourceStartMs===e.sourceStartMs&&proof[proof.length-1].sourceEndMs===e.sourceEndMs&&proof.every(w=>w.clipId===proof[0].clipId)&&clean(e.quote)===clean(proof.map(w=>w.text.trim()).join(' ')),'removed/fabricated source evidence');
   demand(item.from>=Math.floor(proof[0].startMs*30/1000),'reveal precedes source phrase');
   if(item.role==='quote-reprise')demand(clean(item.label)===clean(e.quote)&&item.from>=Math.ceil((proof[proof.length-1].endMs+captionTail)*30/1000),'quote must follow retained words and subtitle tail');
  }
 }
};
