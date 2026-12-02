import {openBrowser,selectComposition,renderStill,renderFrames} from '@remotion/renderer';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import path from 'node:path';
import {root,fingerprint} from './lib/media.mjs';
import {loadJob,python} from './lib/editorial-job.mjs';
import {contactSheet} from './lib/contact-sheet.mjs';
import {editorialRuntime} from './lib/editorial-runtime.mjs';
import {bindVisualAssets} from './lib/visual-library.mjs';
import {rendererBindings} from './lib/renderer-bindings.mjs';
import {editorialCues} from '../src/director/editorial-job.ts';
const ctx=await loadJob(),{compiled:edit,folder,report,id}=ctx;
const generated=JSON.parse(await readFile(`${folder}/edit.json`,'utf8'));
if(generated.jobSha256!==ctx.jobSha256||generated.presetSha256!==ctx.presetSha256)throw new Error('Run prepare:story for the changed job/preset');
const baseBefore=await fingerprint(`${folder}/footage.mp4`),baseManifest=JSON.parse(await readFile(`${folder}/base.manifest.json`,'utf8')),bindingsBefore=await rendererBindings();
if(baseManifest.sha256!==baseBefore)throw Error('Footage is being prepared or changed; wait for preparation to finish');
await mkdir(`${report}/storyboard`,{recursive:true});
const runtime=await editorialRuntime(id),serveUrl=await runtime.bundle();
const newBrowser=()=>openBrowser('chrome',{browserExecutable:'C:/Program Files/Google/Chrome/Application/chrome.exe',chromiumOptions:process.env.AI_VIDEO_SOFTWARE_GL==='1'?{gl:'swangle'}:{}});
let browser=await newBrowser();const stills=[];
const visualBindings=await bindVisualAssets(edit.job);
const revision=Boolean(edit.job.explainerPlan?.treatment||edit.job.visualPlan?.treatment),cueBoundaries=revision?[...edit.scenes.map(s=>s.from*1000/30),...edit.timeline.clips.map(c=>c.outputStartFrame*1000/30)]:[],cues=editorialCues(edit.outputCaptions,edit.preset,edit.timeline.durationInFrames/30*1000,revision,cueBoundaries);
const worstCaptionFrames=revision?edit.scenes.filter(s=>s.captionBand).flatMap(s=>{const c=cues.filter(c=>c.startMs*30/1000>=s.from&&c.startMs*30/1000<s.until).sort((a,b)=>b.text.length-a.text.length)[0];return c?[Math.min(s.until-1,Math.ceil(c.startMs*30/1000)+8)]:[];}):[];
const frames=[...new Set([...edit.scenes.flatMap(s=>[Math.min(s.from+30,s.until-1),Math.max(s.from,s.until-16)]),...worstCaptionFrames,...(edit.job.explainerPlan?.scenes.flatMap(s=>(edit.job.explainerPlan.treatment==='motion-explainer-v2'&&!['network','task-week','action-collapse'].includes(s.kind)?s.items.slice(-1):s.items).map(n=>n.from+9))??[]),...(edit.job.visualPlan?.beats.flatMap(b=>[b.from,b.from+12,b.until-1,...(b.nodes??[]).map(n=>n.revealFrame+9),...(b.meaning?.cues.flatMap(c=>[c.frame,Math.min(b.until-1,c.frame+10),Math.min(b.until-1,c.frame+26)])??[])])??[])])].sort((a,b)=>a-b);
if(edit.job.visualPlan?.treatment==='live-story-v1'){for(const c of edit.timeline.clips)frames.push(c.outputStartFrame+12);frames.push(Math.round((edit.outputCaptions.at(-1).startMs+edit.outputCaptions.at(-1).endMs)*30/2000));frames.splice(0,frames.length,...[...new Set(frames)].sort((a,b)=>a-b));}
const motionBoundaries=edit.job.visualPlan?.beats.filter(b=>b.presentation==='meaning-motion').flatMap(b=>[b.from-1,b.until,Math.min(edit.timeline.durationInFrames-1,b.until+8)])??[];
frames.push(...motionBoundaries);frames.splice(0,frames.length,...[...new Set(frames)].sort((a,b)=>a-b));
try{
 const composition=await selectComposition({serveUrl,id:ctx.compositionId,puppeteerInstance:browser,port:3112,inputProps:{jobId:id},timeoutInMilliseconds:120000});
 if(!composition||composition.durationInFrames!==edit.timeline.durationInFrames)throw new Error('Wrong job composition/clock');
 if(revision){
  await renderFrames({serveUrl,composition,inputProps:{jobId:id},puppeteerInstance:browser,port:3112,frames,outputDir:null,imageFormat:'png',scale:1/3,concurrency:1,muted:true,mediaCacheSizeInBytes:256*1024*1024,offthreadVideoCacheSizeInBytes:64*1024*1024,offthreadVideoThreads:1,logLevel:'error',onStart:()=>{},onFrameBuffer:async(buffer,frame)=>{if(frames.includes(frame))await writeFile(path.join(root,`${report}/storyboard/frame-${frame}.png`),buffer);},onFrameUpdate:(_count,frame)=>console.log(`Storyboard ${frame}: layout guard passed`)});
  for(const frame of frames)stills.push({frame,file:`${report}/storyboard/frame-${frame}.png`,label:`${(frame/30).toFixed(2)} с · ${edit.scenes.find(s=>frame>=s.from&&frame<s.until).kind}`});
 }else for(const frame of frames){const file=`${report}/storyboard/frame-${frame}.png`;await renderStill({serveUrl,composition,inputProps:{jobId:id},puppeteerInstance:browser,port:3112,frame,output:path.join(root,file),imageFormat:'png',scale:1/3,mediaCacheSizeInBytes:256*1024*1024,logLevel:'error'});stills.push({frame,file,label:`${(frame/30).toFixed(2)} с · ${edit.scenes.find(s=>frame>=s.from&&frame<s.until).kind}`});console.log(`Storyboard ${frame}: layout guard passed`);}
 if(edit.job.visualPlan?.treatment==='live-story-v1'){
  const beats=edit.job.visualPlan.beats,draft=beats.find(b=>b.presentation==='prompt-draft'),samples=[...new Set([30,...beats.map(b=>b.from+Math.min(24,b.until-b.from-1)),...beats.filter(b=>['story-photo','essay-board','meaning-motion'].includes(b.presentation)).map(b=>b.until-1),...beats.flatMap(b=>b.meaning?.cues.slice(-1).map(c=>Math.min(b.until-1,c.frame+14))??[]),...(draft?[draft.from+54]:[]),...essayGesture])].sort((a,b)=>a-b);
  await mkdir(`${report}/native-preview`,{recursive:true});await mkdir(`${ctx.work}/native-overlays`,{recursive:true});
  const manifest=[];
  // One renderFrames invocation shares one asset download. renderStill per
  // sample left repeated126MB footage downloads in native temp directories.
  await renderFrames({serveUrl,composition,inputProps:{jobId:id},puppeteerInstance:browser,port:3112,frames:samples,outputDir:null,imageFormat:'png',scale:1,concurrency:1,muted:true,mediaCacheSizeInBytes:256*1024*1024,offthreadVideoCacheSizeInBytes:64*1024*1024,offthreadVideoThreads:1,logLevel:'error',onStart:()=>{},onFrameUpdate:()=>{},onFrameBuffer:async(buffer,frame)=>writeFile(`${report}/native-preview/browser-${frame}.png`,buffer)});
  for(const frame of samples)manifest.push({frame,normal:`${report}/native-preview/browser-${frame}.png`,native:`${report}/native-preview/native-${frame}.png`});
  const inputProps={jobId:id,overlayOnly:true},overlay=await selectComposition({serveUrl,id:ctx.compositionId,inputProps,puppeteerInstance:browser,port:3112});
  await renderFrames({serveUrl,composition:overlay,inputProps,puppeteerInstance:browser,port:3112,frames:samples,outputDir:null,imageFormat:'png',scale:1,concurrency:1,muted:true,logLevel:'error',onStart:()=>{},onFrameUpdate:()=>{},onFrameBuffer:async(buffer,frame)=>writeFile(`${ctx.work}/native-overlays/frame-${String(frame).padStart(6,'0')}.png`,buffer)});
  await writeFile(`${ctx.work}/native-samples.json`,JSON.stringify(manifest,null,2)+'\n');
 }
 let studioRunning=false;try{const response=await fetch('http://localhost:3001',{signal:AbortSignal.timeout(1500)});studioRunning=response.ok;await response.body?.cancel();}catch{/* Interactive Studio is optional for an unattended render. */}
 if(studioRunning&&['dry-irony-story','dry-irony-tight'].includes(id)){
 const page=await browser.newPage({context:()=>null,logLevel:'error',indent:false,pageIndex:0,onBrowserLog:null,onLog:()=>{}});await page.setViewport({width:1440,height:1000,deviceScaleFactor:1});
 await page.goto({url:`http://localhost:3001/${ctx.compositionId}`,timeout:60000});
 const studio=await page.evaluate(async()=>{for(let i=0;i<100;i++){const el=document.querySelector('[data-editorial-job]');if(el?.getAttribute('data-visual-qc')==='passed'&&el.querySelector('canvas'))return {loaded:true,job:el.getAttribute('data-editorial-job'),geometry:'passed',text:el.querySelector('[data-current-speech]')?.textContent};await new Promise(r=>setTimeout(r,250));}throw new Error(document.body.innerText.slice(0,1600));});
 await writeFile(`${report}/studio.json`,JSON.stringify(studio,null,2)+'\n');
 }else await writeFile(`${report}/studio.json`,JSON.stringify({loaded:false,status:'not-checked',reason:studioRunning?'Custom job: use the inputProps-selected headless storyboard; Studio defaults to dry-irony-story.':'Studio is not running; headless storyboard is valid. Start npm run studio for interactive preview.'},null,2)+'\n');
}finally{await browser.close({silent:true});}
if(edit.job.visualPlan?.treatment==='live-story-v1')python(['scripts/compose-live-story.py','--folder',folder,'--overlays',`${ctx.work}/native-overlays`,'--stills',`${ctx.work}/native-samples.json`,'--report',`${report}/native-preflight.json`]);
if(await fingerprint(`${folder}/footage.mp4`)!==baseBefore||await fingerprint(ctx.jobFile)!==ctx.jobSha256||await fingerprint(ctx.presetFile)!==ctx.presetSha256||JSON.stringify(await rendererBindings())!==JSON.stringify(bindingsBefore))throw Error('Preview inputs changed during capture; do not credit old stills to new code/source');
await contactSheet({output:`${report}/storyboard.png`,title:`${edit.preset.id} · сцены до рендера`,items:stills,columns:4,width:270});
await writeFile(`${report}/storyboard.json`,JSON.stringify({stills,rendererBindings:bindingsBefore,bundleSha256:await fingerprint(path.join(runtime.outDir,'bundle.js')),baseSha256:baseBefore,jobSha256:ctx.jobSha256,presetSha256:ctx.presetSha256,explainerRendererSha256:bindingsBefore['src/design/scenes/ContextExplainer.tsx'],explainerContractSha256:bindingsBefore['src/director/explainer-plan.ts'],visualBindings,visualRendererSha256:bindingsBefore['src/design/scenes/VisualComponents.tsx']},null,2)+'\n');
