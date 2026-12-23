import { describe, expect, it } from 'vitest';
import pkg from '../../package.json';
import { CHANGELOG, isNewer, releasesSince } from './changelog';

describe('список изменений', () => {
  it('описывает текущую версию', () => {
    expect(CHANGELOG[0]!.version).toBe(pkg.version);
  });
  it('показывает только новое', () => {
    expect(isNewer('0.10.0', '0.9.1')).toBe(true);
    expect(releasesSince(pkg.version)).toEqual([]);
    expect(releasesSince(undefined)).toHaveLength(1);
  });
});
