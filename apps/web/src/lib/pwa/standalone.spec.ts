import { afterEach, describe, expect, it, vi } from 'vitest';
import { isIos, isIosStandalone, isStandalone } from './standalone';

function stubBrowser(options: {
  matching?: readonly string[];
  iosStandalone?: boolean;
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
}) {
  vi.stubGlobal('window', {
    navigator: {
      standalone: options.iosStandalone ?? false,
      userAgent: options.userAgent ?? '',
      platform: options.platform ?? 'Linux x86_64',
      maxTouchPoints: options.maxTouchPoints ?? 0,
    },
    matchMedia: (query: string) => ({
      matches: options.matching?.includes(query) ?? false,
    }),
  });
}

describe('isStandalone', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is false on the server and in a regular browser', () => {
    vi.stubGlobal('window', undefined);
    expect(isStandalone()).toBe(false);

    stubBrowser({});
    expect(isStandalone()).toBe(false);
  });

  it('detects installed display modes', () => {
    stubBrowser({ matching: ['(display-mode: standalone)'] });
    expect(isStandalone()).toBe(true);

    stubBrowser({ matching: ['(display-mode: minimal-ui)'] });
    expect(isStandalone()).toBe(true);
  });

  it('detects the iOS navigator standalone flag', () => {
    stubBrowser({ iosStandalone: true });
    expect(isStandalone()).toBe(true);
  });
});

describe('isIos', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('detects iPhones, iPads, and touch iPads but not other platforms', () => {
    vi.stubGlobal('window', undefined);
    expect(isIos()).toBe(false);

    stubBrowser({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    });
    expect(isIos()).toBe(true);

    stubBrowser({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    });
    expect(isIos()).toBe(true);

    stubBrowser({
      userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36',
    });
    expect(isIos()).toBe(false);
  });
});

describe('isIosStandalone', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is false on the server and in regular iOS Safari', () => {
    vi.stubGlobal('window', undefined);
    expect(isIosStandalone()).toBe(false);

    stubBrowser({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    });
    expect(isIosStandalone()).toBe(false);
  });

  it('detects iPhone standalone mode and touch iPads', () => {
    stubBrowser({
      matching: ['(display-mode: standalone)'],
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    });
    expect(isIosStandalone()).toBe(true);

    stubBrowser({
      matching: ['(display-mode: standalone)'],
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    });
    expect(isIosStandalone()).toBe(true);
  });
});
