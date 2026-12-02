import { describe, expect, it } from 'vitest';
import { swSource, toUrl } from '../integrations/service-worker';

describe('service worker', () => {
  it('maps built files to URLs', () => {
    expect(toUrl('index.html')).toBe('/');
    expect(toUrl('lessons/7/index.html')).toBe('/lessons/7/');
    expect(toUrl('_astro/x.js')).toBe('/_astro/x.js');
  });
  it('embeds the version and the URLs, and never caches the sync function', () => {
    const src = swSource('abc', ['/', '/drill/']);
    expect(src).toContain("const CACHE = 'theoria-abc'");
    expect(src).toContain('["/","/drill/"]');
    expect(src).toContain("url.pathname.startsWith('/.netlify/')");
  });
});
