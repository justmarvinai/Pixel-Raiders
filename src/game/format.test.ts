import { describe, expect, it } from 'vitest';
import { STAGES } from '@/data/stages';
import { roman, stageTitle } from './format';

describe('format', () => {
  it('writes roman numerals of any size', () => {
    expect([1, 4, 9, 10, 14, 40, 90, 99, 2026].map(roman)).toEqual(['I', 'IV', 'IX', 'X', 'XIV', 'XL', 'XC', 'XCIX', 'MMXXVI']);
  });

  it('names a stage with its cycle from the second round of themes on', () => {
    expect(stageTitle(1)).toBe('Greenreach Plains');
    expect(stageTitle(STAGES.length)).toBe(STAGES[STAGES.length - 1].name);
    expect(stageTitle(STAGES.length + 1)).toBe('Greenreach Plains II');
    expect(stageTitle(STAGES.length * 13 + 2)).toBe(`${STAGES[1].name} XIV`);
  });
});
