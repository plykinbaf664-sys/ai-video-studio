import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateExplainerPlan} from '../src/director/explainer-plan.ts';

const words = [{text: 'lamp', sourceStartMs: 1100, sourceEndMs: 1350, startMs: 100, endMs: 350, clipId: 'demo'}];
const plan = () => ({
  version: 1, authorship: 'manual-editorial', referenceFile: 'inbox/demo.jpg', referenceSha256: 'a'.repeat(64),
  scenes: [{id: 'idea', from: 0, until: 60, layout: 'cutaway', kind: 'process', title: 'Lighting a desk',
    purpose: 'Show placement', items: [{id: 'node', label: 'Lamp placement', from: 6, role: 'editorial-explanation',
      evidence: {sourceStartMs: 1100, sourceEndMs: 1350, quote: 'lamp'}}]}],
});
const validate = input => validateExplainerPlan(input, 84, words, [0, 60], 100);

test('explainer binds its reveal to retained source words', () => {
  validate(plan());
  for (const change of [
    x => { x.scenes[0].items[0].evidence.quote = 'invented'; },
    x => { x.scenes[0].items[0].evidence.sourceStartMs++; },
    x => { x.scenes[0].items[0].from = 0; },
    x => { x.scenes[0].items[0].from = 58; },
    x => { x.scenes.push({...x.scenes[0], id: 'overlap'}); },
    x => { x.referenceFile = 'inbox/../unsafe.jpg'; },
  ]) {
    const input = plan();
    change(input);
    assert.throws(() => validate(input), /Explainer plan/);
  }
});

test('quote reprise requires exact wording and waits for the subtitle tail', () => {
  const input = plan();
  const item = input.scenes[0].items[0];
  item.role = 'quote-reprise';
  assert.throws(() => validate(input), /quote must follow/);
  item.label = 'lamp';
  assert.throws(() => validate(input), /quote must follow/);
  item.from = 14;
  validate(input);
});
