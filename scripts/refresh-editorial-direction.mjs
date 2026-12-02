/** Refresh graphic metadata only; reject changes that require new audio/footage preparation. */
import {readFile,writeFile} from 'node:fs/promises';
import {loadJob} from './lib/editorial-job.mjs';
import {fingerprint} from './lib/media.mjs';
const ctx=await loadJob(),before=JSON.parse(await readFile(`${ctx.folder}/edit.json`,'utf8'));
for(const key of ['sourceSha256','sourceFile','sourceVideoOffsetFrames','originalSource','source','cuts','music','color','refinements','transcriptFile','visualPlan'])if(JSON.stringify(before.job[key])!==JSON.stringify(ctx.job[key]))throw Error(`Direction-only refresh rejected changed ${key}; run full prepare`);
if(before.presetSha256!==ctx.presetSha256||JSON.stringify(before.outputCaptions)!==JSON.stringify(ctx.compiled.outputCaptions)||JSON.stringify(before.timeline)!==JSON.stringify(ctx.compiled.timeline))throw Error('Direction-only refresh changed preset, speech or timeline');
const manifest=JSON.parse(await readFile(`${ctx.folder}/base.manifest.json`,'utf8')),baseSha256=await fingerprint(`${ctx.folder}/footage.mp4`);
if(manifest.sha256!==baseSha256||manifest.sourceSha256!==ctx.job.sourceSha256||await fingerprint(ctx.sourcePath)!==ctx.job.sourceSha256)throw Error('Direction-only source/cache proof changed');
const metadata={...ctx.compiled,input:ctx.prior,jobSha256:ctx.jobSha256,presetSha256:ctx.presetSha256};
await writeFile(`${ctx.folder}/edit.json`,JSON.stringify(metadata,null,2)+'\n');
await writeFile(`${ctx.report}/selection.json`,JSON.stringify({...metadata,sourceSha256:ctx.job.sourceSha256},null,2)+'\n');
await writeFile(`${ctx.report}/direction-refresh.json`,JSON.stringify({oldJobSha256:before.jobSha256,newJobSha256:ctx.jobSha256,baseSha256,mixSha256:await fingerprint(`${ctx.folder}/continuous.mix.wav`),method:'Graphic direction and caption geometry only; source, cuts, captions, music/profile and cache unchanged. New storyboard required.'},null,2)+'\n');
console.log(`Direction refreshed: ${ctx.id}; unchanged footage/audio; run preview`);
