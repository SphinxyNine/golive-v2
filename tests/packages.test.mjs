import test from 'node:test';
import assert from 'node:assert/strict';
import { packageCategories, formatPackagePrice } from '../src/data/packages.ts';
import { createSelectorState, reduceSelectorState, getPackageColumns, getPackageRowEnd, getNextTabIndex } from '../src/lib/package-selector-state.ts';

const config = packageCategories.map((category) => ({
  id: category.id,
  packageIds: category.packages.map((offer) => offer.id),
  defaultPackageId: category.packages.find((offer) => offer.recommended).id,
}));

test('each category has the three original USD catalogue tiers in price order', () => {
  const expected = [
    [['Start', 1499], ['Build', 2999], ['Complete', 5499]],
    [['Brand Essentials', 399], ['Brand Identity', 599], ['Brand System', 999]],
    [['Web Essentials', 799], ['Business Website', 1699], ['Connected Website', 3299]],
  ];
  assert.deepEqual(packageCategories.map((category) =>
    category.packages.map((offer) => [offer.name, offer.priceUsd])), expected);
  const offers = packageCategories.flatMap((category) => category.packages);
  assert.equal(new Set(offers.map((offer) => offer.id)).size, 9);
  for (const category of packageCategories) {
    assert.deepEqual(category.packages.filter((offer) => offer.recommended), [category.packages[1]]);
    for (const offer of category.packages) {
      assert.ok(offer.summary && offer.timeline && offer.details.length);
      assert.equal(offer.keyInclusions.length, 3);
    }
  }
});

test('package categories request only the relevant inquiry follow-ups', () => {
  assert.deepEqual(Object.fromEntries(packageCategories.map(group => [group.id, group.inquiryAreas])), {
    launch: ['Branding', 'Website'],
    branding: ['Branding'],
    websites: ['Website'],
  });
});

test('USD formatting includes the symbol and thousands separators', () => {
  assert.equal(formatPackagePrice(5000), '$5,000');
  assert.equal(formatPackagePrice(850), '$850');
  assert.equal(formatPackagePrice(0), '$0');
  assert.equal(formatPackagePrice(1234.5), '$1,235');
});

test('catalogue scope keeps the launch materials, basic CRM, and website tiers distinct', () => {
  const offers = Object.fromEntries(packageCategories.flatMap((category) =>
    category.packages).map((offer) => [offer.id, offer.details.join(' ')]));
  assert.match(offers['launch-start'], /2 Standard Launch Materials/);
  assert.match(offers['launch-complete'], /up to 8 core pages and 3 standard forms/);
  assert.match(offers['launch-complete'], /Basic CRM pipeline setup.*1 standard workflow automation/);
  assert.match(offers['launch-complete'], /4 Launch Materials, including up to 2 Extended Applications/);
  assert.match(offers['branding-identity'], /2 Standard Brand Applications/);
  assert.match(offers['branding-system'], /2 Extended Brand Applications/);
  assert.match(offers['websites-essentials'], /up to 3 website pages/);
  assert.match(offers['websites-essentials'], /7 calendar days of post-launch support/);
  assert.match(offers['websites-business'], /up to 6 pages and 2 standard forms/);
  assert.match(offers['websites-connected'], /up to 8 pages and 3 standard forms/);
  assert.match(offers['websites-connected'], /1 standard workflow automation.*1 standard supported integration/);
  assert.match(offers['websites-connected'], /14 calendar days of post-launch support/);
});

test('each category starts with its recommended offer selected and details collapsed', () => {
  const state = createSelectorState(config);
  assert.equal(state.activeCategoryId, 'launch');
  assert.deepEqual(state.selections, {
    launch: { packageId: 'launch-build', expanded: false },
    branding: { packageId: 'branding-identity', expanded: false },
    websites: { packageId: 'websites-business', expanded: false },
  });
});

test('every card can open, toggle closed, and reopen without replacing another category selection', () => {
  let state = createSelectorState(config);
  for (const category of config) {
    for (const packageId of category.packageIds) {
      state = reduceSelectorState(state, { type: 'package', categoryId: category.id, packageId, mode: 'toggle' }, config);
      assert.deepEqual(state.selections[category.id], { packageId, expanded: true });
      state = reduceSelectorState(state, { type: 'package', categoryId: category.id, packageId, mode: 'toggle' }, config);
      assert.deepEqual(state.selections[category.id], { packageId, expanded: false });
      state = reduceSelectorState(state, { type: 'package', categoryId: category.id, packageId, mode: 'toggle' }, config);
      assert.equal(state.selections[category.id].expanded, true);
    }
  }
});

test('category switches preserve the last selected offer and its collapsed state', () => {
  let state = createSelectorState(config);
  state = reduceSelectorState(state, { type: 'package', categoryId: 'launch', packageId: 'launch-start', mode: 'toggle' }, config);
  state = reduceSelectorState(state, { type: 'package', categoryId: 'launch', packageId: 'launch-start', mode: 'collapse' }, config);
  state = reduceSelectorState(state, { type: 'category', categoryId: 'branding' }, config);
  assert.deepEqual(state.selections.branding, { packageId: 'branding-identity', expanded: false });
  state = reduceSelectorState(state, { type: 'package', categoryId: 'branding', packageId: 'branding-system', mode: 'toggle' }, config);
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
