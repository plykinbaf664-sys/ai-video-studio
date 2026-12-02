import {readFile,writeFile,copyFile,mkdir,rename,access} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {root,fingerprint,probe} from './media.mjs';
import {python} from './editorial-job.mjs';
// Remuxing can round the last AAC packet to the track's millisecond edit-list
// duration. Keep every original packet/table byte and transplant only the two
// same-size range metadata atoms from FFmpeg's validated H264 metadata output.
export const patchNativeRangeAtoms=(original,remuxed)=>{
 const output=Buffer.from(original);
 const atom=(buffer,type)=>{
  const found=[];let start=0;
  while((start=buffer.indexOf(type,start,'ascii'))>=0){
   if(start>=4){const size=buffer.readUInt32BE(start-4);if(size>=8&&size<=4096&&start-4+size<=buffer.length)found.push({offset:start-4,size,data:buffer.subarray(start+4,start-4+size)});}
   start+=4;
  }
  if(found.length!==1)throw Error(`Range metadata requires one unambiguous ${type} atom`);return found[0];
 };
 for(const type of ['avcC','colr']){
  const before=atom(original,type),after=atom(remuxed,type);
  if(before.size!==after.size)throw Error(`Range metadata ${type} size changed`);
  const differences=[...before.data.keys()].filter(i=>before.data[i]!==after.data[i]);
  if(type==='avcC'){
   if(before.data[0]!==1||differences.length!==1)throw Error('Expected exactly one H264 VUI range bit change');
   const i=differences[0],delta=before.data[i]^after.data[i];if(!delta||(delta&(delta-1)))throw Error('H264 metadata changed more than one bit');
  }else if(before.data.toString('ascii',0,4)!=='nclx'||before.data.length!==11||differences.length!==1||differences[0]!==10||(before.data[10]^after.data[10])!==128||!(after.data[10]&128))throw Error('Expected only the nclx full-range bit change');
  after.data.copy(output,before.offset+8);
 }
 return output;
};
export const finishNativeRange=async(ctx,pending,{beforeSha256}={})=>{
 const file=`${ctx.report}/native-range-repair.json`,current=await fingerprint(pending);let prior;try{prior=JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
 if(prior?.afterSha256===current){if(prior.status!=='passed-metadata-only-range-repair'||prior.jobSha256!==ctx.jobSha256||beforeSha256&&beforeSha256!==current&&beforeSha256!==prior.beforeSha256)throw Error('Prior range proof differs');return {file,sha256:await fingerprint(file),beforeSha256:prior.beforeSha256,afterSha256:current};}
 if(ctx.job.visualPlan?.treatment!=='live-story-v1'||beforeSha256&&beforeSha256!==current)throw Error('Native range input differs');
 const video=probe(pending).streams.find(s=>s.codec_type==='video');if(video.color_range==='pc')return null;
 const candidate=path.join(root,ctx.work,'range-corrected.mp4'),ffmpeg=path.join(root,'node_modules/@remotion/compositor-win32-x64-msvc/ffmpeg.exe');
 const mux=spawnSync(ffmpeg,['-v','error','-y','-i',pending,'-map','0','-c','copy','-bsf:v','h264_metadata=video_full_range_flag=1','-color_range','pc','-movflags','+faststart',candidate],{cwd:root,stdio:'inherit'});if(mux.error)throw mux.error;if(mux.status!==0)throw Error('Range metadata remux failed');
 await writeFile(candidate,patchNativeRangeAtoms(await readFile(pending),await readFile(candidate)));
 python(['scripts/check-native-range-repair.py','--before',pending,'--after',candidate,'--preflight',`${ctx.report}/native-preflight.json`,'--report',file]);
 const proof=JSON.parse(await readFile(file,'utf8'));if(proof.beforeSha256!==current||proof.jobSha256!==ctx.jobSha256||proof.status!=='passed-metadata-only-range-repair')throw Error('Range proof differs');
 const history=`artifacts/history/${ctx.id}-native-range-${current.slice(0,12)}`;await mkdir(history,{recursive:true});await copyFile(pending,`${history}/render.mp4`);if(await fingerprint(`${history}/render.mp4`)!==current)throw Error('Range history copy differs');
 for(const name of ['validation.json','final-report.json','media.json','final.asr.json','final.windows.asr.json','speech-review.json','disagreement-energy.json','asr-onset-candidate.json','asr-onset-decision.json','final-previews.json','REPORT.md']){try{await access(`${ctx.report}/${name}`);await copyFile(`${ctx.report}/${name}`,`${history}/${name}`);}catch(e){if(e.code!=='ENOENT')throw e;}}
 // Fresh final-media ASR is required after the container hash changes; retain its prior evidence.
 for(const name of ['final.asr.json','final.windows.asr.json','speech-review.json']){try{await rename(`${ctx.report}/${name}`,`${history}/retained-${name}`);}catch(e){if(e.code!=='ENOENT')throw e;}}
 const delivered=`out/${ctx.id}.mp4`;try{await access(delivered);if(await fingerprint(delivered)!==current)throw Error('Unexpected delivered bytes; preserve user changes');await rename(delivered,`${history}/rejected-range-delivery.mp4`);}catch(e){if(e.code!=='ENOENT')throw e;}
 // A source-specific review request may follow the byte-identical audio, never a recognition result.
 const requestFile=`${ctx.report}/asr-onset-candidate.json`;try{const request=JSON.parse(await readFile(requestFile,'utf8'));if(request.outputSha256===current){request.reboundFromOutputSha256=current;request.outputSha256=proof.afterSha256;request.audioIdentityProof=file;await writeFile(requestFile,JSON.stringify(request,null,2)+'\n');}}catch(e){if(e.code!=='ENOENT')throw e;}
 proof.history=history;proof.finisherSha256=await fingerprint('scripts/lib/native-range-finish.mjs');proof.checkerSha256=await fingerprint('scripts/check-native-range-repair.py');await writeFile(file,JSON.stringify(proof,null,2)+'\n');await copyFile(candidate,pending);if(await fingerprint(pending)!==proof.afterSha256)throw Error('Corrected bytes changed');
 return {file,sha256:await fingerprint(file),beforeSha256:current,afterSha256:proof.afterSha256};
};
