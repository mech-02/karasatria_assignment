import { describe, it, expect } from 'vitest';
import { parseCsv } from '../src/csvParser.js';
import {
  parseNetWorth,
  getNetWorthTier,
  validateDataset,
  sortRecordsByColor,
  sortRecords,
} from '../src/dataValidator.js';

describe('parseCsv', () => {
  it('parses quoted currency values containing commas and trims header whitespace + BOM', () => {
    const csv =
      '\uFEFFName,Photo,Age,Country,Interest, Net Worth \r\n' +
      'Lee Siew Suan,https://example.com/019.jpg,25,CN,Writing,"$251,260.80"\r\n' +
      '"Doe, Jane",https://example.com/020.jpg,30,MY,"Reading, Hiking","$60,393.60"';

    const { headers, rows } = parseCsv(csv);
    expect(headers).toEqual([
      'Name',
      'Photo',
      'Age',
      'Country',
      'Interest',
      'Net Worth',
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0]['Net Worth']).toBe('$251,260.80');
    expect(rows[1].Name).toBe('Doe, Jane');
    expect(rows[1].Interest).toBe('Reading, Hiking');
  });
});

describe('validateDataset and Net Worth rules', () => {
  it('throws when required columns are missing', () => {
    expect(() =>
      validateDataset(['Name', 'Photo', 'Age'], [{ Name: 'A', Photo: '', Age: '20' }])
    ).toThrow(/Missing required column/);
  });

  it('does not silently turn invalid or missing net worth into zero', () => {
    const missing = parseNetWorth('');
    const invalid = parseNetWorth('N/A');
    expect(missing).toEqual({ valid: false, value: null, raw: '' });
    expect(invalid).toEqual({ valid: false, value: null, raw: 'N/A' });
    expect(getNetWorthTier(missing)).toBe('invalid');
    expect(getNetWorthTier(invalid)).toBe('invalid');
  });

  it('classifies net worth below, equal to, and above both thresholds', () => {
    expect(getNetWorthTier(parseNetWorth('$99,999.99'))).toBe('red');
    expect(getNetWorthTier(parseNetWorth('$100,000.00'))).toBe('orange');
    expect(getNetWorthTier(parseNetWorth('$150,000.00'))).toBe('orange');
    expect(getNetWorthTier(parseNetWorth('$200,000.00'))).toBe('orange');
    expect(getNetWorthTier(parseNetWorth('$200,000.01'))).toBe('green');
  });

  it('sorts records by colour tier (red -> orange -> green -> invalid) and ascending value', () => {
    const sample = [
      { id: 0, tier: 'green', netWorth: { valid: true, value: 250000 } },
      { id: 1, tier: 'red', netWorth: { valid: true, value: 50000 } },
      { id: 2, tier: 'invalid', netWorth: { valid: false, value: null } },
      { id: 3, tier: 'orange', netWorth: { valid: true, value: 150000 } },
      { id: 4, tier: 'red', netWorth: { valid: true, value: 20000 } },
    ];
    const sorted = sortRecordsByColor(sample);
    expect(sorted.map((r) => r.id)).toEqual([4, 1, 3, 0, 2]);
  });

  it('sorts records by country, name, and networth-desc', () => {
    const sample = [
      { id: 0, name: 'Zara', country: 'US', age: '30', netWorth: { valid: true, value: 100 } },
      { id: 1, name: 'Ali', country: 'MY', age: '22', netWorth: { valid: true, value: 300 } },
      { id: 2, name: 'Ben', country: 'MY', age: '28', netWorth: { valid: false, value: null } },
    ];
    expect(sortRecords(sample, 'country').map((r) => r.id)).toEqual([1, 2, 0]);
    expect(sortRecords(sample, 'name').map((r) => r.id)).toEqual([1, 2, 0]);
    expect(sortRecords(sample, 'networth-desc').map((r) => r.id)).toEqual([1, 0, 2]);
  });
});
