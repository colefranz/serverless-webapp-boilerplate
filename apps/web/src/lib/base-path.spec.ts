import { describe, expect, it } from 'vitest';
import { normalizeBasePath, stripBasePath, withBasePath } from './base-path';

describe('normalizeBasePath', () => {
  it('returns an empty string for empty or root values', () => {
    expect(normalizeBasePath(undefined)).toBe('');
    expect(normalizeBasePath('')).toBe('');
    expect(normalizeBasePath('   ')).toBe('');
    expect(normalizeBasePath('/')).toBe('');
    expect(normalizeBasePath('///')).toBe('');
  });

  it('trims whitespace and trailing slashes', () => {
    expect(normalizeBasePath(' /repo/ ')).toBe('/repo');
    expect(normalizeBasePath('/repo///')).toBe('/repo');
    expect(normalizeBasePath('/repo/nested/')).toBe('/repo/nested');
  });

  it('guarantees a leading slash', () => {
    expect(normalizeBasePath('repo')).toBe('/repo');
    expect(normalizeBasePath('repo/')).toBe('/repo');
  });
});

describe('withBasePath', () => {
  it('prefixes absolute paths', () => {
    expect(withBasePath('/favicon.svg', '')).toBe('/favicon.svg');
    expect(withBasePath('/favicon.svg', '/repo')).toBe('/repo/favicon.svg');
  });

  it('adds a leading slash to relative paths', () => {
    expect(withBasePath('icons/icon.png', '/repo')).toBe(
      '/repo/icons/icon.png',
    );
  });
});

describe('stripBasePath', () => {
  it('leaves paths unchanged without a base path', () => {
    expect(stripBasePath('/home', '')).toBe('/home');
  });

  it('maps the base path itself to the root', () => {
    expect(stripBasePath('/repo', '/repo')).toBe('/');
  });

  it('removes a matching base path prefix', () => {
    expect(stripBasePath('/repo/home', '/repo')).toBe('/home');
    expect(stripBasePath('/repo/account/', '/repo')).toBe('/account/');
  });

  it('leaves paths outside the base path unchanged', () => {
    expect(stripBasePath('/home', '/repo')).toBe('/home');
    expect(stripBasePath('/repository/home', '/repo')).toBe('/repository/home');
  });

  it('is idempotent', () => {
    const once = stripBasePath('/repo/home', '/repo');
    expect(stripBasePath(once, '/repo')).toBe(once);
  });
});
