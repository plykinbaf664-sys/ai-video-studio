import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileSpeechAccents,activeSpeechAccent} from '../src/director/speech-accents.ts';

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
