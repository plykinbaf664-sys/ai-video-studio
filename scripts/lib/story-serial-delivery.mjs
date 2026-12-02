import {readFile} from 'node:fs/promises';
import {loadJob} from './editorial-job.mjs';
import {storySoundEvidence} from './story-sound.mjs';
import {fingerprint} from './media.mjs';
export const bindPhotoSerialDelivery=async({id,report,edit,r})=>{
 const read=async n=>JSON.parse(await readFile(`${report}/${n}.json`,'utf8')),identity=await read('parent-identity'),native=await read('native-render'),preflight=await read('native-preflight'),media=await read('media'),sound=await read('sound-design'),ctx=await loadJob(id),bound=await storySoundEvidence(ctx),parent=edit.job.soundDesign.referenceJobId;
 if(identity.status!=='passed-identical-source-voice-bed-plus-declared-effects'||identity.mixSha256!==r.mixSha256||identity.parentJobId!==parent||identity.jobSha256!==ctx.jobSha256||sound.hashes['continuous.effects.wav']!==media.hashes.effects||native.status!=='passed'||native.frames!==r.technical.frames||preflight.status!=='passed'||r.jobSha256!==ctx.jobSha256)throw Error('Photo serial source/effects/native evidence differs');
 r.storyComparison={parentJobId:parent,sameWords:true,sameSourceFrames:true,sameApprovedVoice:true,sameApprovedMusicBed:true,sameCompletePcm:false,addedDeclaredEffects:true,parentIdentityFile:`${report}/parent-identity.json`,sourceFrames:identity.frames,words:identity.words};r.soundDesign=bound;r.nativeComposition={file:`${report}/native-render.json`,sha256:await fingerprint(`${report}/native-render.json`),preflightFile:`${report}/native-preflight.json`,preflightSha256:await fingerprint(`${report}/native-preflight.json`)};
 return parent;
};

export const bindApprovedStoryComparison=async({id,report,edit,r})=>{
 const manifestFile=`${report}/approved-story-comparison.json`;
 const read=async file=>JSON.parse(await readFile(file,'utf8'));
 let identity;
 try{
  identity=await read(manifestFile);
 }catch(error){
  if(error.code==='ENOENT')return null;
  throw error;
 }

 const parent=identity?.parentJobId;
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(parent??'')||parent===id||
  identity.status!=='passed-identical-source-and-approved-pcm'||
  identity.jobId!==id||identity.jobSha256!==r.jobSha256||
  identity.frames!==r.technical.frames||identity.words!==edit.outputCaptions.length||
  identity.hashes?.['continuous.mix.wav']!==r.mixSha256||
  identity.hashes?.['footage.mp4']!==r.baseSha256){
  throw Error('Approved story comparison is stale or incomplete');
 }

 const nativeFile=`${report}/native-render.json`,preflightFile=`${report}/native-preflight.json`;
 const native=await read(nativeFile),preflight=await read(preflightFile);
 if(native.status!=='passed'||native.frames!==r.technical.frames||preflight.status!=='passed'){
  throw Error('Approved story comparison lacks native render evidence');
 }

 const parentSelection=await read(`artifacts/jobs/${parent}/selection.json`);
 if(JSON.stringify(parentSelection.timeline)!==JSON.stringify(edit.timeline)||
  JSON.stringify(parentSelection.outputCaptions)!==JSON.stringify(edit.outputCaptions)){
  throw Error('Approved parent speech or source timeline changed');
 }
 const parentInput=`public/generated/jobs/${parent}`;
 for(const name of ['continuous.mix.wav','footage.mp4']){
  if(await fingerprint(`${parentInput}/${name}`)!==identity.hashes[name]){
   throw Error(`Approved parent input changed: ${name}`);
  }
 }

 r.storyComparison={
  parentJobId:parent,sameWords:true,sameSourceFrames:true,sameApprovedPcm:true,
  parentIdentityFile:manifestFile,parentIdentitySha256:await fingerprint(manifestFile),
  sourceFrames:identity.frames,words:identity.words,
 };
 r.nativeComposition={
  file:nativeFile,sha256:await fingerprint(nativeFile),
  preflightFile,preflightSha256:await fingerprint(preflightFile),
 };
 return parent;
};
