import assert from 'node:assert/strict';
import test from 'node:test';
import {validateMeaningMotion} from '../src/director/meaning-motion.ts';

const words = [
  {text: 'compare', sourceStartMs: 2000, sourceEndMs: 2200, startMs: 200, endMs: 400},
  {text: 'fit', sourceStartMs: 3400, sourceEndMs: 3600, startMs: 1600, endMs: 1800},
];
const makeBeat = () => ({
  from: 0, until: 100, sourceStartMs: 2000, sourceEndMs: 3600,
  meaning: {
    version: 1, stage: 'task-fit', heading: 'Pick a lamp', subject: 'A reading desk',
    action: 'Compare options', viewerTakeaway: 'Choose the focused beam',
    continuity: 'result-artifact-v1',
    cues: [
      {id: 'variants', label: 'Compare lamps', object: 'deck', action: 'compare',
       sourceStartMs: 2000, sourceEndMs: 2200, anchor: 'start', frame: 6,
       role: 'editorial-explanation'},
      {id: 'target', label: 'Focused beam', object: 'target', action: 'select',
       sourceStartMs: 3400, sourceEndMs: 3600, anchor: 'end', frame: 56,
       role: 'editorial-explanation'},
    ],
  },
});

test('authored motion resolves against synthetic retained words', () => {
  const beat = makeBeat();
  assert.equal(validateMeaningMotion(beat, words), beat.meaning);
});

test('motion rejects detached timing, missing evidence and premature selection', () => {
  const changes = [
    [beat => { beat.meaning.cues[0].frame += 15; }, /detached from speech/],
    [beat => { beat.meaning.cues[0].sourceStartMs++; }, /retained speech evidence/],
    [beat => { beat.meaning.cues[0].action = 'transfer'; }, /action does not match/],
    [beat => { beat.meaning.cues[1].anchor = 'start'; beat.meaning.cues[1].frame = 48; },
     /winner must wait/],
    [beat => { beat.meaning.cues[0].id = 'unrelated'; }, /cue identities/],
    [beat => { beat.meaning.subject = ''; }, /explicit subject/],
    [beat => { beat.until = 65; }, /detached from speech/],
  ];
  for (const [change, error] of changes) {
    const beat = makeBeat();
    change(beat);
    assert.throws(() => validateMeaningMotion(beat, words), error);
  }
});
