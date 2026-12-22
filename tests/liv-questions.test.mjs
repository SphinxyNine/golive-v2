import test from 'node:test';
import assert from 'node:assert/strict';
import { faqs } from '../src/data/faqs.ts';
import { matchQuestion, suggestions } from '../src/data/liv-questions.ts';

test('Liv offers each FAQ once and uses the published answer for every suggestion', () => {
  const options = suggestions([]);
  assert.equal(new Set(options).size, faqs.length + 1);
  assert.equal(matchQuestion(options[0]).id, 'international');
  for (const faq of faqs) {
    assert.ok(options.includes(faq.question));
    assert.equal(matchQuestion(faq.question).answer, faq.answer);
  }
});

test('follow-ups reflect the last topic and skip questions already answered', () => {
  const asked = ['international', 'pricing'];
  const followUps = suggestions(asked).map(text => matchQuestion(text).id);
  assert.deepEqual(followUps.slice(0, 3), ['fees', 'revisions', 'choice']);
  assert.deepEqual(suggestions([...asked, ...followUps]), []);
});

test('typed questions match specific topics and leave unsupported requests to the team', () => {
  for (const [text, id] of [
    ['Can we work remotely?', 'international'], ['How much does hosting cost?', 'fees'],
    ['How soon can we start?', 'schedule'], ['Do you provide post-launch support?', 'support'],
    ['How many edits are included?', 'revisions'], ['Do you offer a single service?', 'single'],
    ['What should I prepare?', 'prepare'], ['How much does a website cost?', 'pricing'],
    ['Which package is right for me?', 'choice'], ['When can I pay by card?', undefined],
  ]) assert.equal(matchQuestion(text)?.id, id, text);
});
