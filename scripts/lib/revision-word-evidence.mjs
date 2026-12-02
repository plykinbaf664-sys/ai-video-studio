import {normalizeSpeech} from '../../src/director/speech-integrity.ts';

export const revisionWordEvidence=({p,windows,source})=>{
 if(!windows?.complete||windows.sourceSha256!==source.mediaSha256)return null;
 const decoded=windows.windows.filter(w=>w.prompt===null).flatMap(w=>w.words);
 const match=decoded.find(w=>normalizeSpeech(w.text)===normalizeSpeech(p.text)&&w.startMs<=p.sourceEndMs&&w.endMs>=p.sourceStartMs);
 if(match)return {classification:'preserved-word-independent-source-window',sourceWindowWord:match,humanPhoneticApproval:false,reason:'An unprompted hash-bound source window independently recognizes the retained word. Original waveform remains at zero lag; primary final ASR disagreement stays review-required.'};
 return null;
};
