import {
  canonicalizeCity,
  canonicalizeTownship,
  defaultLocation,
} from './locations.js';

describe('Myanmar locations', () => {
  it('canonicalizes known cities and townships case-insensitively', () => {
    expect(canonicalizeCity('mandalay')).toBe('Mandalay');
    expect(canonicalizeTownship('Mandalay', 'chanayethazan')).toBe(
      'Chanayethazan',
    );
    expect(canonicalizeTownship('Mandalay', 'Sanchaung')).toBeNull();
  });

  it('defaults blank locations to Yangon', () => {
    expect(defaultLocation('')).toBe('Yangon');
    expect(defaultLocation('  ')).toBe('Yangon');
    expect(canonicalizeCity('NotACity')).toBeNull();
  });
});
