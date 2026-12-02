import {readFile} from 'node:fs/promises';
import {fingerprint} from './media.mjs';
/** An optional normalized input never replaces the project's preserved legacy source. */
export const verifySourceOrigin=async ctx=>{
 if(!ctx.job.originalSource)return null;
 const origin=ctx.job.originalSource,manifest=JSON.parse(await readFile(origin.manifestFile,'utf8')),asr=JSON.parse(await readFile(origin.asrFile,'utf8'));
 if(manifest.originalFile!==origin.file||manifest.normalizedFile!==ctx.job.sourceFile||manifest.originalSha256!==origin.sha256||manifest.normalizedSha256!==ctx.job.sourceSha256||manifest.clock.scale!==1||manifest.clock.offsetSeconds!==0||await fingerprint(origin.file)!==origin.sha256||await fingerprint(ctx.sourcePath)!==ctx.job.sourceSha256||asr.mediaSha256!==origin.sha256||!asr.complete||asr.timeline!=='source')throw Error('Original/normalized source or ASR evidence changed');
 return {...origin,normalizedFile:ctx.job.sourceFile,normalizedSha256:ctx.job.sourceSha256,videoSamplingOffsetFrames:ctx.job.sourceVideoOffsetFrames??0,manifestSha256:await fingerprint(origin.manifestFile),asrSha256:await fingerprint(origin.asrFile)};
};
