import {openBrowser,selectComposition,renderFrames} from '@remotion/renderer';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {root,fingerprint} from './media.mjs';
import {python} from './editorial-job.mjs';

export const renderLiveStory=async({ctx,runtime,pending})=>{
 const {id,report,work,folder,compiled:edit}=ctx,preflight=JSON.parse(await readFile(`${report}/native-preflight.json`,'utf8'));
 if(preflight.status!=='passed'||preflight.baseSha256!==await fingerprint(`${folder}/footage.mp4`)||preflight.jobSha256!==ctx.jobSha256)throw Error('Native story export requires its current browser/native preflight');
 const overlays=path.join(runtime.runtime,'overlay-frames');await mkdir(overlays,{recursive:true});
 const serveUrl=await runtime.bundle(),inputProps={jobId:id,overlayOnly:true};
 const browser=await openBrowser('chrome',{browserExecutable:'C:/Program Files/Google/Chrome/Application/chrome.exe',chromiumOptions:process.env.AI_VIDEO_SOFTWARE_GL==='1'?{gl:'swangle'}:{}});
 try{
  const composition=await selectComposition({serveUrl,id:ctx.compositionId,inputProps,puppeteerInstance:browser,port:3113});let last=-1;
  await renderFrames({serveUrl,composition,inputProps,puppeteerInstance:browser,port:3113,outputDir:null,imageFormat:'png',scale:1,concurrency:1,muted:true,mediaCacheSizeInBytes:128*1024*1024,logLevel:'error',onStart:()=>{},onFrameBuffer:async(buffer,frame)=>writeFile(path.join(overlays,`frame-${String(frame).padStart(6,'0')}.png`),buffer),onFrameUpdate:count=>{const step=Math.floor(count/edit.timeline.durationInFrames*10);if(step!==last){last=step;console.log(`${id} overlay ${step*10}%`);}}});
 }finally{await browser.close({silent:true});}
 const video=path.join(runtime.runtime,'native-video.mp4');
 python(['scripts/compose-live-story.py','--folder',folder,'--overlays',overlays,'--output',video,'--report',`${report}/native-render.json`]);
 const ffmpeg=path.join(root,'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe');
 const mux=spawnSync(ffmpeg,['-v','error','-y','-threads','1','-i',video,'-i',path.join(root,folder,'continuous.mix.wav'),'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','libfdk_aac','-b:a','192k','-ar','48000','-movflags','+faststart',pending],{cwd:root,stdio:'inherit'});
 if(mux.error)throw mux.error;if(mux.status!==0)throw Error('Native story audio mux failed');
 console.log(`${id} native render 100%`);
};
