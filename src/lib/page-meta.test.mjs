// Run: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { site } from '../data/site.ts';
import { detailTitle, pageTitle, homeTitle } from './page-meta.ts';

test('pageTitle suffixes the owner name', () => {
	assert.equal(pageTitle('Uses'), 'Uses · ' + site.name);
});

test('homeTitle prefixes the owner name', () => {
	assert.equal(homeTitle('X'), site.name + ' · X');
});

test('detailTitle adds the role', () => {
	assert.equal(
		detailTitle({ name: 'Harness', role: 'Senior Frontend Engineer' }),
		'Harness — Senior Frontend Engineer · ' + site.name,
	);
	assert.equal(detailTitle({ name: 'Clinical follow-up platform' }), 'Clinical follow-up platform · ' + site.name);
});
