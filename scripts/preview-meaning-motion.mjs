/** Real short videos, with the approved speech/music, before the long export. */
import {openBrowser,selectComposition,renderMedia} from '@remotion/renderer';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {loadJob,python} from './lib/editorial-job.mjs';
import {root,fingerprint} from './lib/media.mjs';
import {editorialRuntime} from './lib/editorial-runtime.mjs';
import {rendererBindings} from './lib/renderer-bindings.mjs';
import {contactSheet} from './lib/contact-sheet.mjs';
const ctx=await loadJob(),{id,compiled:edit,folder,report,work}=ctx;
const beats=edit.job.visualPlan?.beats.filter(b=>b.presentation==='meaning-motion');if(!beats?.length)throw Error('No authored motion scenes');
const runtime=await editorialRuntime(id),serveUrl=await runtime.bundle(),bindings=await rendererBindings(),mix=`${folder}/continuous.mix.wav`,mixSha=await fingerprint(mix),inputProps={jobId:id,overlayOnly:true};
await mkdir(`${work}/motion-clips`,{recursive:true});
const browser=await openBrowser('chrome',{browserExecutable:'C:/Program Files/Google/Chrome/Application/chrome.exe',chromiumOptions:{gl:'swangle'}}),clips=[];
const run=args=>{const r=spawnSync(path.join(root,'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe'),args,{stdio:'inherit'});if(r.error)throw r.error;if(r.status!==0)throw Error('Motion preview mux failed');};
try{
 const composition=await selectComposition({serveUrl,id:ctx.compositionId,inputProps,puppeteerInstance:browser,port:3116});let cursor=0;
 for(const b of beats){
  const video=`${work}/motion-clips/${b.meaning.stage}-silent.mp4`,file=`${work}/motion-clips/${b.meaning.stage}.mp4`;
  await renderMedia({serveUrl,composition,inputProps,puppeteerInstance:browser,port:3116,outputLocation:video,frameRange:[b.from,b.until-1],codec:'h264',crf:19,x264Preset:'veryfast',scale:.5,pixelFormat:'yuv420p',concurrency:1,muted:true,disallowParallelEncoding:true,logLevel:'error',ffmpegOverride:({args})=>args.includes('libx264')?[...args.slice(0,-1),'-threads','1',args[args.length-1]]:args});
  run(['-v','error','-y','-i',video,'-ss',String(b.from/30),'-t',String((b.until-b.from)/30),'-i',mix,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','libfdk_aac','-b:a','192k','-ar','48000','-movflags','+faststart',file]);
  clips.push({id:b.id,stage:b.meaning.stage,file,sha256:await fingerprint(file),originalFrom:b.from,frames:b.until-b.from,previewFrom:cursor,cues:b.meaning.cues});cursor+=b.until-b.from;console.log(`Motion preview ${b.meaning.stage}: ${b.until-b.from} consecutive frames`);
 }
 const list=`${work}/motion-clips/concat.txt`;await writeFile(list,clips.map(c=>`file '${path.join(root,c.file).replaceAll('\\','/')}'`).join('\n')+'\n');
 const file=`${report}/motion-preview.mp4`;run(['-v','error','-y','-f','concat','-safe','0','-i',list,'-map','0','-c','copy','-movflags','+faststart',file]);
 if(JSON.stringify(bindings)!==JSON.stringify(await rendererBindings())||mixSha!==await fingerprint(mix))throw Error('Motion preview inputs changed');
 await writeFile(`${report}/motion-preview.json`,JSON.stringify({status:'actual-motion-preview-awaiting-inspection',file,sha256:await fingerprint(file),jobSha256:ctx.jobSha256,presetSha256:ctx.presetSha256,rendererBindings:bindings,mixFile:mix,mixSha256:mixSha,fps:30,width:540,height:960,frames:cursor,clips,limitations:['Actual consecutive graphic scenes with current captions and approved speech/music; not final MP4 QC.','No presenter hidden beneath these opaque graphic-only preflight clips. Full export keeps the advancing source and checks every visible frame.']},null,2)+'\n');
}finally{await browser.close({silent:true});}
python(['scripts/extract-motion-preview.py','--report',report]);
const stills=JSON.parse(await readFile(`${report}/motion-previews.json`,'utf8'));
await contactSheet({output:`${report}/motion-frames.png`,title:'Смысловой моушен · последовательности реального preview',items:stills,columns:4,width:270});
console.log('Actual motion preview: '+report+'/motion-preview.mp4');
