import test from 'node:test';
import assert from 'node:assert/strict';
import { packageCategories, formatPackagePrice } from '../src/data/packages.ts';
import { createSelectorState, reduceSelectorState, getPackageColumns, getPackageRowEnd, getNextTabIndex } from '../src/lib/package-selector-state.ts';

const config = packageCategories.map((category) => ({
  id: category.id,
  packageIds: category.packages.map((offer) => offer.id),
  defaultPackageId: category.packages.find((offer) => offer.recommended).id,
}));

test('all eleven offers use the approved USD prices and complete scoped details', () => {
  const expected = {
    'launch-start': 1500,
    'launch-build': 2700,
    'launch-complete': 4700,
    'branding-essentials': 750,
    'branding-identity': 1100,
    'branding-system': 1700,
    'websites-landing': 850,
    'websites-launch': 1800,
    'websites-lead-capture': 1600,
    'websites-lead-generation': 2900,
    'websites-digital-launch': 5000,
  };
  const offers = packageCategories.flatMap((category) => category.packages);
  assert.deepEqual(Object.fromEntries(offers.map((offer) => [offer.id, offer.priceUsd])), expected);
  assert.equal(new Set(offers.map((offer) => offer.id)).size, 11);
  const recommendations = { launch: 'launch-build', branding: 'branding-identity', websites: 'websites-lead-generation' };
  for (const category of packageCategories) {
    assert.deepEqual(category.packages.filter((offer) => offer.recommended).map((offer) => offer.id), [recommendations[category.id]]);
    for (const offer of category.packages) {
      assert.ok(offer.summary && offer.keyInclusions.length && offer.details.length && offer.exclusions.length);
      assert.ok(Number.isSafeInteger(offer.priceUsd) && offer.priceUsd > 0);
      assert.equal(offer.provisional, category.id === 'branding');
    }
  }
  assert.equal(packageCategories.find((category) => category.id === 'branding').reviewStatus, 'pending-partner-review');
});

test('USD formatting includes the symbol and thousands separators', () => {
  assert.equal(formatPackagePrice(5000), '$5,000');
  assert.equal(formatPackagePrice(850), '$850');
  assert.equal(formatPackagePrice(0), '$0');
  assert.equal(formatPackagePrice(1234.5), '$1,235');
});

test('technical starting scopes retain workbook caps and Complete keeps its CRM exclusion', () => {
  const offers = Object.fromEntries(packageCategories.flatMap((category) => category.packages).map((offer) => [offer.id, offer]));
  for (const id of ['websites-lead-capture', 'websites-lead-generation', 'websites-digital-launch']) {
    const details = offers[id].details.join(' ');
    assert.match(details, /one CRM pipeline with up to 8 stages/i);
    assert.match(details, /up to 5 actions and 1 conditional branch/i);
  }
  const generation = offers['websites-lead-generation'].details.join(' ');
  const digital = offers['websites-digital-launch'].details.join(' ');
  for (const details of [generation, digital]) {
    assert.match(details, /up to 8 defined events/);
    assert.match(details, /one reporting dashboard with up to 10 widgets/i);
  }
  assert.match(generation, /90-minute handover/);
  assert.match(digital, /up to 5 standard pages/);
  assert.match(digital, /funnel with up to 3 steps/);
  assert.match(digital, /up to 3 basic workflows/i);
  assert.match(digital, /one standard integration/i);
  assert.doesNotMatch(digital, /standard workflows/);
  assert.match(offers['launch-complete'].exclusions.join(' '), /CRM configuration, workflow automation/);
});

test('each category starts with its recommended offer selected and details collapsed', () => {
  const state = createSelectorState(config);
  assert.equal(state.activeCategoryId, 'launch');
  assert.deepEqual(state.selections, {
    launch: { packageId: 'launch-build', expanded: false },
    branding: { packageId: 'branding-identity', expanded: false },
    websites: { packageId: 'websites-lead-generation', expanded: false },
  });
});

test('every card can open, toggle closed, and reopen without replacing another category selection', () => {
  let state = createSelectorState(config);
  for (const category of config) {
    for (const packageId of category.packageIds) {
      state = reduceSelectorState(state, { type: 'package', categoryId: category.id, packageId, mode: 'open' }, config);
      assert.deepEqual(state.selections[category.id], { packageId, expanded: true });
      state = reduceSelectorState(state, { type: 'package', categoryId: category.id, packageId, mode: 'toggle' }, config);
      assert.deepEqual(state.selections[category.id], { packageId, expanded: false });
      state = reduceSelectorState(state, { type: 'package', categoryId: category.id, packageId, mode: 'open' }, config);
      assert.equal(state.selections[category.id].expanded, true);
    }
  }
});

test('category switches preserve the last selected offer and its collapsed state', () => {
  let state = createSelectorState(config);
  state = reduceSelectorState(state, { type: 'package', categoryId: 'launch', packageId: 'launch-start', mode: 'open' }, config);
  state = reduceSelectorState(state, { type: 'package', categoryId: 'launch', packageId: 'launch-start', mode: 'collapse' }, config);
  state = reduceSelectorState(state, { type: 'category', categoryId: 'branding' }, config);
  assert.deepEqual(state.selections.branding, { packageId: 'branding-identity', expanded: false });
  state = reduceSelectorState(state, { type: 'package', categoryId: 'branding', packageId: 'branding-system', mode: 'open' }, config);
  state = reduceSelectorState(state, { type: 'category', categoryId: 'launch' }, config);
  assert.deepEqual(state.selections.launch, { packageId: 'launch-start', expanded: false });
  state = reduceSelectorState(state, { type: 'category', categoryId: 'branding' }, config);
  assert.deepEqual(state.selections.branding, { packageId: 'branding-system', expanded: true });
});

test('tab navigation wraps and supports Home and End', () => {
  assert.equal(getNextTabIndex(0, 'ArrowLeft', 3), 2);
  assert.equal(getNextTabIndex(2, 'ArrowRight', 3), 0);
  assert.equal(getNextTabIndex(1, 'Home', 3), 0);
  assert.equal(getNextTabIndex(1, 'End', 3), 2);
  assert.equal(getNextTabIndex(1, 'Tab', 3), undefined);
});

test('details follow the selected row at desktop/tablet and the selected card on mobile', () => {
  for (const [width, columns] of [[1440, 3], [1024, 2], [768, 1], [390, 1], [320, 1]]) {
    assert.equal(getPackageColumns(width), columns);
    for (const count of [3, 5]) {
      for (let index = 0; index < count; index++) {
        const end = getPackageRowEnd(index, count, columns);
        assert.ok(end >= index && end < count);
        assert.equal(Math.floor(end / columns), Math.floor(index / columns));
        if (columns === 1) assert.equal(end, index);
      }
    }
  }
  assert.equal(getPackageRowEnd(3, 5, 3), 4);
  assert.equal(getPackageRowEnd(2, 5, 2), 3);
});
