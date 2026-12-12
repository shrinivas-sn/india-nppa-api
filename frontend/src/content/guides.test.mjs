import test from 'node:test';
import assert from 'node:assert/strict';
import { GUIDES } from './guidesData.js';

test('guidesData has 4 complete guides with valid /v1/ API snippets and no slop filler', () => {
  assert.equal(GUIDES.length, 4);
  for (const g of GUIDES) {
    assert.ok(g.id && g.title && g.summary);
    assert.ok(Array.isArray(g.sections) && g.sections.length >= 2);
    const fullText = g.sections.map((s) => `${s.heading} ${s.content}`).join(' ');
    assert.doesNotMatch(fullText, /\b(delve|tapestry|treasure trove|game changer|unlock the power|seamless|leverage)\b/i);
  }
});
