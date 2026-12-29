import { describe, expect, it } from 'vitest';

import { integrations, modules, reportFamilies, workflow } from './content';
import { BASE } from './paths';

describe('landing content', () => {
  it('covers the restaurant POS feature landscape', () => {
    expect(modules.length).toBeGreaterThanOrEqual(8);
    expect(modules.map((item) => item.title).join(' ')).toContain('Kitchen');
    expect(modules.map((item) => item.title).join(' ')).toContain('Inventory');
    expect(modules.every((item) => item.points.length >= 3)).toBe(true);
  });

  it('describes an end-to-end service workflow', () => {
    expect(workflow.map((item) => item.title)).toEqual([
      'Order',
      'Route',
      'Prepare',
      'Close and learn',
    ]);
  });

  it('lists integrations and report families', () => {
    expect(integrations).toHaveLength(6);
    expect(reportFamilies).toContain('Shift reconciliation');
  });

  it('uses the GitHub Pages base path', () => {
    expect(BASE).toBe('/open.pos');
  });
});
