import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatNumber,
  formatComplex,
  normalizeMathExpression,
  solveLinearEquation,
  solveQuadraticEquation,
  computeDescriptiveStats,
  normalCDF,
  binomialPMF,
} from '../mathEngine';

describe('mathEngine core computations', () => {
  it('formats numbers and complex values cleanly', () => {
    assert.equal(formatNumber(3.14159265, 4), '3.142');
    assert.equal(formatComplex({ re: 2, im: -3 }), '2 - 3i');
  });

  it('normalizes math expressions', () => {
    const norm = normalizeMathExpression('2x^2 + 3');
    assert.ok(norm.length > 0);
  });

  it('solves linear and quadratic equations', () => {
    const linear = solveLinearEquation(2, 4, 0, 10); // 2x + 4 = 10 -> x = 3
    assert.ok(linear.steps.length > 0);
    assert.ok(linear.roots.some((s) => s.includes('3')));

    const quad = solveQuadraticEquation(1, -5, 6); // (x-2)(x-3) = 0
    assert.equal(quad.roots.length, 2);
  });

  it('computes descriptive stats and probability distributions', () => {
    const stats = computeDescriptiveStats([2, 4, 6, 8, 10]);
    assert.equal(stats.mean, 6);
    assert.equal(stats.median, 6);
    assert.equal(stats.min, 2);
    assert.equal(stats.max, 10);

    assert.ok(Math.abs(normalCDF(0, 0, 1) - 0.5) < 1e-4);
    assert.ok(Math.abs(binomialPMF(2, 4, 0.5) - 0.375) < 1e-6);
  });
});
