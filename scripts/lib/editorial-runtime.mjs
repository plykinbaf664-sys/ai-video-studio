import {mkdir,symlink,lstat,realpath} from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {root,fingerprint} from './media.mjs';

/** Throwaway local bundle: point at real public assets rather than copy every
 * historical movie/WAV. Never use this local junction bundle for deployment. */
export const editorialRuntime=async(id)=>{
 const scratch=path.resolve(process.env.AI_VIDEO_SCRATCH??path.join(root,'.cache/runtime'));
 const runtime=path.join(scratch,'jobs',id),temp=path.join(runtime,'tmp');await mkdir(temp,{recursive:true});
 process.env.TEMP=temp;process.env.TMP=temp;
 const outDir=path.join(runtime,'bundle'),publicLink=path.join(outDir,'public');
 const existing=await lstat(publicLink).catch(e=>{if(e.code!=='ENOENT')throw e;return null;});
 if(existing&&(await realpath(publicLink)).toLowerCase()!==path.join(root,'public').toLowerCase())throw new Error('Local runtime public target is unexpected; preserve it for review');
 return {runtime,outDir,temp,bundle:async(expectedSha256)=>{
  // The successful storyboard may have already built this exact local bundle.
  // Reuse its bound bytes when a low-memory final render cannot afford webpack.
  if(expectedSha256&&existing){try{if(await fingerprint(path.join(outDir,'bundle.js'))===expectedSha256)return outDir;}catch(e){if(e.code!=='ENOENT')throw e;}}
  // nonexistent publicDir deliberately skips bundler's Windows copy operation.
  // Release webpack's compilation heap by ending the worker before Chrome /
  const worker=spawnSync(process.execPath,[path.join(root,'scripts/bundle-editorial-worker.mjs'),outDir],{cwd:root,stdio:'inherit',env:process.env});
  if(worker.error)throw worker.error;if(worker.status!==0)throw new Error('Local bundle worker failed');
  if(!existing)await symlink(path.join(root,'public'),publicLink,process.platform==='win32'?'junction':'dir');
  return outDir;
 }};
};
