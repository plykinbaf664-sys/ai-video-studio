import {loadJob} from './lib/editorial-job.mjs';
import {storySoundEvidence} from './lib/story-sound.mjs';
console.log(JSON.stringify(await storySoundEvidence(await loadJob(),{prepareParent:true}),null,2));
