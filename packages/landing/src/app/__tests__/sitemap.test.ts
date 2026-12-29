import { describe, expect, it } from 'vitest';
import sitemap from '../sitemap';

describe('sitemap', () => {
  it('exports the GitHub Pages landing URL', () => {
    expect(sitemap()).toEqual([
      expect.objectContaining({
        url: 'https://hieudoanm.github.io/open.pos/',
        priority: 1,
      }),
    ]);
  });
});
