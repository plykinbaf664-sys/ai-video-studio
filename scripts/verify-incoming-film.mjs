import {readFile,access} from 'node:fs/promises';
import {loadJob} from './lib/editorial-job.mjs';
import {fingerprint} from './lib/media.mjs';
import {verifySourceOrigin} from './lib/source-origin.mjs';
import {storySoundEvidence} from './lib/story-sound.mjs';
const ctx=await loadJob(),read=async name=>JSON.parse(await readFile(`${ctx.report}/${name}.json`,'utf8'));
const fail=(ok,message)=>{if(!ok)throw Error(`Incoming delivery: ${message}`);};
const origin=await verifySourceOrigin(ctx);fail(origin,'missing original binding');
const r=await read('final-report'),v=await read('visual-review'),media=await read('media'),proof=await read('original-frames'),asr=await read('final.asr'),frames=await read('final-previews');
const sha=await fingerprint(`out/${ctx.id}.mp4`);
fail(sha===r.technical.sha256&&media.hashes.output===sha&&asr.mediaSha256===sha&&asr.complete&&r.technical.fullDecode==='passed','missing/stale actual media checks');
fail(r.jobSha256===ctx.jobSha256&&r.presetSha256===ctx.presetSha256,'job/preset changed');
fail(media.status==='passed'&&media.hashes.source===origin.sha256&&media.summary.words===ctx.compiled.outputCaptions.length&&media.summary.frames===ctx.compiled.timeline.durationInFrames,'raw voice/frame checks differ from selected source');
fail(proof.status==='passed'&&proof.originalSha256===origin.sha256&&proof.normalizedSha256===ctx.job.sourceSha256&&proof.baseSha256===r.baseSha256&&proof.frames.length===r.technical.frames&&proof.minimumCorrelation>=.97&&r.originalFrameProof?.sha256===await fingerprint(`${ctx.report}/original-frames.json`),'stale raw HEVC proof');
fail(r.visual==='control-stills-inspected'&&v.sha256===sha&&frames.every(f=>f.mediaSha256===sha&&v.frames.includes(f.frame)),'final frame inspection missing');
for(const frame of frames)await access(frame.file);
fail(r.steadyMusic.status==='passed'&&r.steadyMusic.centralGainVariationDb<=.03&&r.loudness.truePeakDbTP<0,'music/peak check failed');
if(ctx.job.soundDesign){const sound=await storySoundEvidence(ctx);fail(media.knownEffectsSubtracted&&media.hashes.effects===sound.effectsSha256&&r.soundDesign?.sha256===sound.sha256&&r.storyComparison?.sameApprovedVoice&&r.storyComparison?.sameApprovedMusicBed&&r.storyComparison?.sameCompletePcm===false&&sound.minimumVoiceAboveCombinedBackgroundDb>=11.999,'declared Foley/approved-stem evidence differs');}
if(r.nativeRangeRepair){const range=await read('native-range-repair');fail(range.status==='passed-metadata-only-range-repair'&&range.afterSha256===sha&&r.nativeRangeRepair.sha256===await fingerprint(`${ctx.report}/native-range-repair.json`)&&range.finisherSha256===await fingerprint('scripts/lib/native-range-finish.mjs')&&range.checkerSha256===await fingerprint('scripts/check-native-range-repair.py')&&range.checks.length>=3&&range.checks.every(c=>c.status==='passed'&&c.afterMeanRgbError<=4&&c.lumaCorrelation>=.99)&&r.technical.colorRange==='pc','actual encoded range/RGB identity evidence differs');}
console.log(JSON.stringify({status:'passed-current-film',job:ctx.id,file:`out/${ctx.id}.mp4`,sha256:sha,words:media.summary.words,frames:r.technical.frames,controlStills:frames.length,original:origin.file,speech:r.speech.status,artisticApproval:'new version awaits user evaluation'},null,2));
