import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compileSpeechAccents,activeSpeechAccent} from '../src/director/speech-accents.ts';
import {compileEditorialJob} from '../src/director/editorial-job.ts';
import {compileDirectorResponse} from '../src/director/semantic-director.ts';

const words=[
 {text:'ВСЕ',sourceStartMs:0,sourceEndMs:300,startMs:0,endMs:300,clipId:'a'},
 {text:'используют',sourceStartMs:300,sourceEndMs:740,startMs:300,endMs:740,clipId:'a'},
 {text:'AI',sourceStartMs:1200,sourceEndMs:1460,startMs:750,endMs:1010,clipId:'b'},
 {text:'неправильно.',sourceStartMs:1460,sourceEndMs:2010,startMs:1010,endMs:1560,clipId:'b'},
];
test('hero timing uses output timeline after a cut and retains literal source words',()=>{
 const accents=compileSpeechAccents([{id:'hero-ai',sourceStartMs:1200,sourceEndMs:1460,mode:'hero',reason:'the spoken turning point'}],words);
 assert.equal(accents[0].text,'AI');
 assert.deepEqual(accents[0].tokens,[{text:'AI',startMs:750,endMs:1010}]);
 assert.equal(accents[0].startMs,750);
 assert.equal(activeSpeechAccent(accents,23)?.id,'hero-ai');
 assert.equal(activeSpeechAccent(accents,33),undefined);
});
test('rejects invented, cut, overlapping or overlong source spans',()=>{
 const request=(sourceStartMs,sourceEndMs,mode='hero')=>({id:'hero-ai',sourceStartMs,sourceEndMs,mode,reason:'evidenced'});
 assert.throws(()=>compileSpeechAccents([request(1,300)],words),/intact retained/);
 assert.throws(()=>compileSpeechAccents([request(0,1460)],words),/within one clip/);
 assert.throws(()=>compileSpeechAccents([request(9999,10000)],words),/intact retained/);
 assert.throws(()=>compileSpeechAccents([request(0,740),{...request(300,740),id:'other'}],words),/overlapping/);
 assert.throws(()=>compileSpeechAccents([{...request(0,300),reason:''}],words),/purpose/);
 assert.throws(()=>compileSpeechAccents([request(0,2010)],words),/within one clip/);
});
test('historical jobs without accents retain their original presentation',()=>{
 assert.deepEqual(compileSpeechAccents(undefined,words),[]);
});
const editorialFixture=async()=>{
 const preset=JSON.parse(await readFile(new URL('../style-presets/grammars/dry-irony.json',import.meta.url),'utf8'));
 const sourceSha256='a'.repeat(64);
 const prior={
  plan:{version:'0.1.0',source:{path:'source.mp4',durationSeconds:10,sha256:sourceSha256},output:{width:1080,height:1920,fps:30},style:{presetId:'baseline-unbranded',intensity:20,variant:'restrained',subtitleMode:'minimal',visualInsertPolicy:'semantic_only'}},
  transcript:{timeline:'source',sourceSha256,captions:[{text:'first',startMs:280,endMs:620,timestampMs:450,confidence:1},{text:'payoff',startMs:6200,endMs:6930,timestampMs:6700,confidence:1}]},
 };
 const job={
  version:1,id:'accent-fixture',presetId:preset.id,sourceSha256,transcriptFile:'public/generated/fixture.json',
  source:{width:1080,height:1920,face:{x:400,y:500,width:240,height:280}},
  cuts:[{id:'first',start:0,end:1,purpose:'first phrase'},{id:'payoff',start:6,end:8,purpose:'payoff'}],
  scenes:[{from:0,kind:'speaker',purpose:'show the presenter',reference:`${preset.referenceIds[0]}:fixture`}],
  viewports:{speaker:{x:0,y:0,width:1080,height:1920,sourceY:0,zoom:1}},
  refinements:[{text:'payoff',sourceStartMs:6200,correctedStartMs:6500,evidence:'Fixture acoustic correction'}],
  music:{fadeInSeconds:.1,fadeOutSeconds:.1},
 };
 return {job,preset,prior};
};

test('editorial jobs compile accents from refined words on the recalculated output clock',async()=>{
 const {job,preset,prior}=await editorialFixture();
 const baseline=compileEditorialJob(job,preset,prior);
 const spec={id:'payoff',mode:'hero',sourceStartMs:6500,sourceEndMs:6930,reason:'Accent the spoken payoff'};

 const edit=compileEditorialJob({...job,speechAccents:[spec]},preset,prior);
 assert.deepEqual(edit.outputCaptions,baseline.outputCaptions);
 assert.deepEqual(edit.speechAccents[0].tokens,[{text:'payoff',startMs:1500,endMs:1930}]);
 assert.throws(()=>compileEditorialJob({...job,speechAccents:[{...spec,sourceStartMs:6200}]},preset,prior),/intact retained/);
});

test('director distinguishes rendered accents independently of their request metadata',async()=>{
 const {job,preset,prior}=await editorialFixture();
 const requestId='accent-direction',contextSha256='b'.repeat(64);
 const words=[{id:'w0',text:'first',sourceStartMs:280,sourceEndMs:620},{id:'w1',text:'payoff',sourceStartMs:6500,sourceEndMs:6930}];
 const units=[{id:'first',sourceStartFrame:0,sourceEndFrame:30,wordIds:['w0']},{id:'payoff',sourceStartFrame:180,sourceEndFrame:240,wordIds:['w1']}];
 const reference={referenceId:preset.referenceIds[0],startMs:0,endMs:1000};
 const evidence=wordId=>({firstWordId:wordId,lastWordId:wordId});
 const context={version:1,requestId,brief:{preserveAllSpeech:true},words,units,references:[reference],observations:{available:[]},policy:{maximumGapMs:1000,minimumQuoteHoldFrames:15}};
 const treatment={id:'original',beats:units.map(unit=>({id:unit.id,unitIds:[unit.id],intent:'retain its speech',evidence:evidence(unit.wordIds[0])})),omissions:[],scenes:[{id:'presenter',kind:'speaker',anchor:{timeline:'output',kind:'unit-start',unitId:'first',offsetFrames:0},purpose:'show the presenter',evidence:evidence('w0'),reference,quotes:[]}],productionNeeds:[]};
 const accents=words.map(word=>({id:word.id,mode:'emphasis',evidence:evidence(word.id),reason:'Highlight this word'}));
 const compile=(first,second)=>compileDirectorResponse(context,contextSha256,{version:1,requestId,contextSha256,authorship:{kind:'editor-authored'},observationsUsed:[],treatments:[{...treatment,speechAccents:first},{...treatment,id:'alternative',speechAccents:second}],recommendation:{treatmentId:treatment.id}},job,preset,prior);

 assert.throws(()=>compile(undefined,[]),/identical editing direction/);
 const renamed=[...accents].reverse().map(accent=>({...accent,id:`renamed-${accent.id}`,reason:'Different explanation'}));
 assert.throws(()=>compile(accents,renamed),/identical editing direction/);
 const hero=[{...accents[0],mode:'hero'},accents[1]];
 assert.equal(compile(accents,hero).candidates.length,2);
 assert.equal(compile([accents[0]],[accents[1]]).candidates.length,2);
});
