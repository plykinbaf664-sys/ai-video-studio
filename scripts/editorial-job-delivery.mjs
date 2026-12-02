import {readFile,writeFile} from 'node:fs/promises';
import {loadJob,python} from './lib/editorial-job.mjs';
import {fingerprint} from './lib/media.mjs';
import {contactSheet} from './lib/contact-sheet.mjs';
import {editorialRuntime} from './lib/editorial-runtime.mjs';
import {auditSpeechPacing} from '../src/director/pacing.ts';
import {bindVisualAssets} from './lib/visual-library.mjs';
import {directionEvidence} from './lib/direction-evidence.mjs';
import {bindApprovedStoryComparison,bindPhotoSerialDelivery} from './lib/story-serial-delivery.mjs';
const {id,compositionId,report,compiled:edit,jobSha256,presetSha256}=await loadJob();
await editorialRuntime(id);
const r=JSON.parse(await readFile(`${report}/validation.json`,'utf8')),sha=await fingerprint(r.technical.file);
const read=async name=>JSON.parse(await readFile(`${report}/${name}.json`,'utf8'));
const media=await read('media'),asr=await read('final.asr'),base=await read('base.validation'),steady=await read('steady-music'),loudness=await read('loudness');
if(sha!==r.technical.sha256||media.hashes.output!==sha||asr.mediaSha256!==sha||!asr.complete||media.status!=='passed'||base.status!=='passed'||steady.status!=='passed'||steady.bedSha256!==media.hashes.bed||jobSha256!==r.jobSha256||presetSha256!==r.presetSha256)throw new Error('Delivery evidence is stale/failed');
if(r.director?.storyboardFile)await directionEvidence(id,jobSha256);
python(['scripts/editorial-job-frames.py','--report',report]);
const stills=await read('final-previews');
await contactSheet({output:`${report}/final-frames.png`,title:`${edit.preset.id} · ${r.technical.videoDuration} с · кадры готового MP4`,items:stills.map(s=>({...s,label:`${s.seconds.toFixed(2)} с · ${edit.scenes.find(c=>s.frame>=c.from&&s.frame<c.until).kind}`})),columns:4,width:270});
let review;try{review=await read('visual-review');}catch{/* Await inspection. */}
const visual=review?.sha256===sha?'control-stills-inspected':'control-stills-awaiting-inspection';
if(edit.job.visualPlan){r.contextualVisuals={authorship:edit.job.visualPlan.authorship,plan:edit.job.visualPlan,bindings:await bindVisualAssets(edit.job)};await writeFile(`${report}/validation.json`,JSON.stringify(r,null,2)+'\n');}
const pacing=edit.job.pacing?auditSpeechPacing(edit.outputCaptions,edit.job.pacing.maximumGapMs):null;
if(edit.job.color.highlightShoulder){
 const file=`${report}/color/review.json`,color=JSON.parse(await readFile(file,'utf8'));
 if(color.jobSha256!==jobSha256||color.sourceSha256!==edit.job.sourceSha256||JSON.stringify(color.profile)!==JSON.stringify(edit.job.color)||color.gradeModuleSha256!==await fingerprint('scripts/lib/editorial_grade.py'))throw Error('Color comparison is stale; run color:review for this job');
 r.colorReview={file,sha256:await fingerprint(file),profile:color.profile,limitations:color.limitations};
 await writeFile(`${report}/validation.json`,JSON.stringify(r,null,2)+'\n');
}

let comparisonParent;
if(edit.job.soundDesign){
 comparisonParent=await bindPhotoSerialDelivery({id,report,edit,r});
}else if(edit.job.visualPlan?.treatment==='live-story-v1'){
 delete r.storyComparison;
 delete r.nativeComposition;
 comparisonParent=await bindApprovedStoryComparison({id,report,edit,r});
}

await writeFile(`${report}/validation.json`,JSON.stringify(r,null,2)+'\n');
await writeFile(`${report}/final-report.json`,JSON.stringify({...r,visual,loudness,steadyMusic:steady,pacing,previews:stills},null,2)+'\n');

const reportLines=[
 `# Editorial delivery: ${id}`,
 `Output: out/${id}.mp4. SHA256: ${sha}.`,
 `Video: ${r.technical.videoDuration}s, ${r.technical.frames} frames, full decode: ${r.technical.fullDecode}.`,
 `Speech: ${r.speech.status}, ${r.physical.words} retained words, maximum measured lag ${r.physical.maximumWordLagMs}ms. See final-report.json for the evidence and open review items.`,
 `Audio: ${loudness.integratedLufs} LUFS, ${loudness.truePeakDbTP} dBTP, bed gain variation ${steady.centralGainVariationDb} dB.`,
 `Visual review: ${visual}, ${stills.length} control frames.`,
];
if(pacing)reportLines.push(`Largest measured pause: ${pacing.largestGapMs.toFixed(2)}ms.`);
if(edit.job.visualPlan)reportLines.push(`Visual direction: ${edit.job.visualPlan.authorship}. See validation.json for the plan and asset bindings.`);
if(edit.job.explainerPlan)reportLines.push(`Explanation treatment: ${edit.job.explainerPlan.treatment??'default'}.`);
if(comparisonParent)reportLines.push(`Comparison: ${comparisonParent}. See the bound evidence in final-report.json and the comparison page.`);
if(r.soundDesign)reportLines.push('The revision includes a separately bound effects stem. See sound-design.json.');
await writeFile(`${report}/REPORT.md`,reportLines.join('\n\n')+'\n');

const page=(title,body)=>`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>body{margin:24px;background:#18191b;color:#f3eee6;font:17px/1.5 system-ui}a{color:#ffc692}main,.pair{display:flex;gap:24px;flex-wrap:wrap}video{width:350px;max-width:95vw;max-height:80vh;background:#111}.frames{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:12px}.frames img{width:100%}</style>${body}</html>`;
const video=(job,attributes='')=>`<video controls playsinline preload="metadata" src="../../../out/${job}.mp4" ${attributes}></video>`;
const frameLinks=stills.map(({frame,seconds})=>`<a href="final-frames/frame-${frame}.png"><img src="final-frames/frame-${frame}.png" alt="${seconds.toFixed(2)}s"></a>`).join('');
const compareLink=comparisonParent?' <a href="comparison.html">Compare</a>':'';
await writeFile(`${report}/index.html`,page('Editorial delivery',`<h1>Editorial delivery</h1><main>${video(id)}<section><p>${r.technical.videoDuration}s. ${stills.length} control frames.</p><p><a href="../../../out/${id}.mp4" download>Download MP4</a> <a href="REPORT.md">Report</a>${compareLink}</p><p>Studio composition: ${compositionId}</p></section></main><h2>Control frames</h2><div class="frames">${frameLinks}</div>`));
if(comparisonParent){
 if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(comparisonParent))throw Error('Invalid comparison job ID');
 await writeFile(`${report}/comparison.html`,page('Compare revisions',`<h1>Compare revisions</h1><p><a href="index.html">Delivery</a></p><div class="pair"><section><h2>Parent</h2>${video(comparisonParent,'id="parent" muted')}</section><section><h2>Revision</h2>${video(id,'id="revision"')}</section></div><script>const a=document.querySelector('#parent'),b=document.querySelector('#revision');b.onplay=()=>a.play().catch(()=>{});b.onpause=()=>a.pause();b.onseeking=()=>{a.currentTime=b.currentTime};b.ontimeupdate=()=>{if(Math.abs(a.currentTime-b.currentTime)>.15)a.currentTime=b.currentTime};</script>`));
}
