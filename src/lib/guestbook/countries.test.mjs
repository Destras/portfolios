// Run: npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countryCodes, countryName, countryOptions } from './countries.ts';

test('has the 249 ISO codes, once each', () => {
	assert.equal(countryCodes.length, 249);
	assert.equal(new Set(countryCodes).size, 249);
});
test('every code has a name in both languages', () => {
	for (const locale of ['es', 'en']) for (const code of countryCodes) assert.notEqual(countryName(code, locale), code);
	assert.equal(countryName('ES', 'es'), 'España');
	assert.equal(countryName('ES', 'en'), 'Spain');
});
test('options are sorted by name, accents included', () => {
	const names = countryOptions('es').map((o) => o.name);
	assert.ok(names.indexOf('Eslovenia') < names.indexOf('España'));
	assert.ok(names.indexOf('España') < names.indexOf('Estados Unidos'));
	// A plain .sort() would put Å after Z.
	const english = countryOptions('en').map((o) => o.name);
	assert.ok(english.indexOf('Åland Islands') < english.indexOf('Albania'));
});
