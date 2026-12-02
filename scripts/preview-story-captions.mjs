import {openBrowser,selectComposition,renderFrames,renderStill} from '@remotion/renderer';
import {mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {loadJob} from './lib/editorial-job.mjs';
import {editorialRuntime} from './lib/editorial-runtime.mjs';
import {rendererBindings} from './lib/renderer-bindings.mjs';
import {fingerprint} from './lib/media.mjs';
import {editorialCues} from '../src/director/editorial-job.ts';
import {formatSpokenCaption} from '../src/director/caption-safe-band.ts';
const ctx=await loadJob(),runtime=await editorialRuntime(ctx.id),story=JSON.parse(await readFile(`${ctx.report}/storyboard.json`,'utf8')),bindings=await rendererBindings();
if(ctx.job.visualPlan?.treatment!=='live-story-v1'||JSON.stringify(bindings)!==JSON.stringify(story.rendererBindings))throw Error('Caption regression needs the current live-story preview');
const dir=`${ctx.work}/caption-regression`;await mkdir(dir,{recursive:true});
const browser=await openBrowser('chrome',{browserExecutable:'C:/Program Files/Google/Chrome/Application/chrome.exe',chromiumOptions:{gl:'swangle'}});
try{
 const inputProps={jobId:ctx.id,overlayOnly:true},serveUrl=runtime.outDir,composition=await selectComposition({serveUrl,id:ctx.compositionId,inputProps,puppeteerInstance:browser,port:3113});
 const edit=ctx.compiled,boundaries=[...edit.scenes.map(s=>s.from*1000/30),...edit.timeline.clips.map(c=>c.outputStartFrame*1000/30)],cues=editorialCues(edit.outputCaptions,edit.preset,edit.timeline.durationInFrames*1000/30,true,boundaries);
 const candidates=cues.map(c=>({cue:c,text:formatSpokenCaption(c.words.map(w=>w.text.trim()).join(' ')),frame:Math.ceil(c.words.at(-1).startMs*30/1000)+2})).filter(c=>c.frame>90&&c.frame<composition.durationInFrames-80).sort((a,b)=>b.text.length-a.text.length||b.cue.words.length-a.cue.words.length);
 if(!candidates.length)throw Error('No bounded dense-caption case for regression');
 const selected=candidates[0],probe=selected.frame,frames=[probe-70,probe-58,...Array.from({length:40},(_,i)=>probe-20+i)];
 await renderFrames({serveUrl,composition,inputProps,puppeteerInstance:browser,port:3113,frames,outputDir:null,imageFormat:'png',scale:1,concurrency:1,muted:true,logLevel:'error',onStart:()=>{},onFrameUpdate:()=>{},onFrameBuffer:async(buffer,frame)=>writeFile(`${dir}/frame-${frame}.png`,buffer)});
 await renderStill({serveUrl,composition,inputProps,puppeteerInstance:browser,port:3113,frame:probe,output:`${dir}/fresh-${probe}.png`,imageFormat:'png',scale:1,logLevel:'error'});
 const batchSha256=await fingerprint(`${dir}/frame-${probe}.png`),freshSha256=await fingerprint(`${dir}/fresh-${probe}.png`);if(batchSha256!==freshSha256)throw Error('Batch caption raster differs from isolated fresh render');
 const testFrameFile=`${ctx.report}/caption-regression-${probe}.png`;await copyFile(`${dir}/fresh-${probe}.png`,testFrameFile);
 if(JSON.stringify(bindings)!==JSON.stringify(await rendererBindings()))throw Error('Renderer changed during caption regression');
 const result={status:'passed-identical-batch-and-isolated-caption-raster',jobSha256:ctx.jobSha256,rendererBindings:bindings,probeFrame:probe,captionText:selected.text,frames,batchSha256,freshSha256,testFrameFile,humanPlayback:false};await writeFile(`${ctx.report}/caption-regression.json`,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({status:result.status,frames:frames.length,probeFrame:probe,captionText:selected.text,batchSha256}));
}finally{await browser.close({silent:true});}
