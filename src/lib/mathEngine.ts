import {
  all,
  create,
  type MathNode,
  type Complex,
} from 'mathjs';
import type { AngleMode } from '../types/math';

const math = create(all, {});

export function formatNumber(val: number, precision = 8): string {
  if (!Number.isFinite(val)) {
    if (Number.isNaN(val)) return 'Undefined (NaN)';
    return val > 0 ? '+Infinity' : '-Infinity';
  }
  if (Math.abs(val) < 1e-12) return '0';
  const rounded = Number(val.toPrecision(precision));
  return String(rounded);
}

export function formatComplex(c: { re: number; im: number }, precision = 6): string {
  const re = Math.abs(c.re) < 1e-10 ? 0 : Number(c.re.toPrecision(precision));
  const im = Math.abs(c.im) < 1e-10 ? 0 : Number(c.im.toPrecision(precision));
  if (im === 0) return String(re);
  if (re === 0) return `${im === 1 ? '' : im === -1 ? '-' : im}i`;
  const sign = im > 0 ? ' + ' : ' - ';
  const absIm = Math.abs(im);
  return `${re}${sign}${absIm === 1 ? '' : absIm}i`;
}

function createAngleScope(angleMode: AngleMode) {
  const toRad = (x: number) => {
    if (angleMode === 'DEG') return (x * Math.PI) / 180;
    if (angleMode === 'GRAD') return (x * Math.PI) / 200;
    return x;
  };
  const fromRad = (r: number) => {
    if (angleMode === 'DEG') return (r * 180) / Math.PI;
    if (angleMode === 'GRAD') return (r * 200) / Math.PI;
    return r;
  };

  return {
    sin: (x: number) => Math.sin(toRad(x)),
    cos: (x: number) => Math.cos(toRad(x)),
    tan: (x: number) => {
      const rad = toRad(x);
      if (Math.abs(Math.cos(rad)) < 1e-14) {
        throw new Error('Tangent undefined at odd multiples of 90° (π/2).');
      }
      return Math.tan(rad);
    },
    csc: (x: number) => {
      const s = Math.sin(toRad(x));
      if (Math.abs(s) < 1e-14) throw new Error('Cosecant undefined where sin(x) = 0.');
      return 1 / s;
    },
    sec: (x: number) => {
      const c = Math.cos(toRad(x));
      if (Math.abs(c) < 1e-14) throw new Error('Secant undefined where cos(x) = 0.');
      return 1 / c;
    },
    cot: (x: number) => {
      const s = Math.sin(toRad(x));
      if (Math.abs(s) < 1e-14) throw new Error('Cotangent undefined where sin(x) = 0.');
      return Math.cos(toRad(x)) / s;
    },
    asin: (x: number) => {
      if (x < -1 || x > 1) throw new Error('Domain error: asin(x) requires -1 ≤ x ≤ 1.');
      return fromRad(Math.asin(x));
    },
    acos: (x: number) => {
      if (x < -1 || x > 1) throw new Error('Domain error: acos(x) requires -1 ≤ x ≤ 1.');
      return fromRad(Math.acos(x));
    },
    atan: (x: number) => fromRad(Math.atan(x)),
    ln: (x: number) => {
      if (x <= 0) throw new Error('Domain error: ln(x) requires x > 0.');
      return Math.log(x);
    },
    log10: (x: number) => {
      if (x <= 0) throw new Error('Domain error: log10(x) requires x > 0.');
      return Math.log10(x);
    },
    log2: (x: number) => {
      if (x <= 0) throw new Error('Domain error: log2(x) requires x > 0.');
      return Math.log2(x);
    },
    nPr: (n: number, r: number) => math.permutations(n, r),
    nCr: (n: number, r: number) => math.combinations(n, r),
    phi: (1 + Math.sqrt(5)) / 2,
  };
}

export function normalizeMathExpression(raw: string): string {
  return raw
    .replace(/π/g, 'pi')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/√\(/g, 'sqrt(')
    .replace(/φ/g, 'phi')
    .trim();
}

export interface ScientificEvalResult {
  formatted: string;
  exactFraction?: string;
  isExact: boolean;
  latex: string;
  numericValue?: number;
  note?: string;
}

function tryExactRational(val: number): string | undefined {
  if (!Number.isFinite(val) || Math.abs(val) > 1e7) return undefined;
  if (Math.abs(val - Math.round(val)) < 1e-12) {
    return String(Math.round(val));
  }
  try {
    const frac = math.fraction(val);
    const reconstructed = Number(frac.s) * (Number(frac.n) / Number(frac.d));
    if (Math.abs(reconstructed - val) < 1e-12 && Number(frac.d) <= 10000) {
      return `${Number(frac.s) < 0 ? '-' : ''}${frac.n}/${frac.d}`;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function evaluateScientificExpression(
  rawExpr: string,
  angleMode: AngleMode = 'RAD',
  precision = 8
): ScientificEvalResult {
  const expr = normalizeMathExpression(rawExpr);
  if (!expr) {
    throw new Error('Please enter a mathematical expression.');
  }

  let node: MathNode;
  try {
    node = math.parse(expr);
  } catch (err) {
    throw new Error(`Syntax error: ${err instanceof Error ? err.message : 'Invalid expression'}`);
  }

  const latex = node.toTex({ parenthesis: 'auto' });
  const scope = createAngleScope(angleMode);

  let rawResult: unknown;
  try {
    rawResult = node.compile().evaluate(scope);
  } catch (err) {
    throw new Error(err instanceof Error ? err.message : 'Evaluation failed.');
  }

  if (typeof rawResult === 'number') {
    if (!Number.isFinite(rawResult)) {
      if (Number.isNaN(rawResult)) {
        throw new Error('Result is undefined (NaN). Check for 0/0 or invalid domain.');
      }
      throw new Error('Division by zero or overflow to Infinity detected.');
    }

    const exactFraction = tryExactRational(rawResult);
    const hasIrrationalSymbol = /\b(pi|e|phi|sqrt|cbrt|sin|cos|tan|asin|acos|atan|ln|log|exp)\b/i.test(expr);
    const isInteger = Math.abs(rawResult - Math.round(rawResult)) < 1e-12;
    const isExact = isInteger || (!hasIrrationalSymbol && Boolean(exactFraction));

    return {
      formatted: formatNumber(rawResult, precision),
      exactFraction: exactFraction && !isInteger ? exactFraction : undefined,
      isExact,
      latex,
      numericValue: rawResult,
      note: isExact
        ? 'Exact value'
        : exactFraction && !isInteger
        ? `Decimal representation (rational match: ${exactFraction})`
        : 'Numerical floating-point approximation',
    };
  }

  if (rawResult && typeof rawResult === 'object' && 're' in rawResult && 'im' in rawResult) {
    const c = rawResult as Complex;
    return {
      formatted: formatComplex(c, precision),
      isExact: false,
      latex,
      note: 'Complex numerical value',
    };
  }

  if (typeof rawResult === 'bigint') {
    return {
      formatted: rawResult.toString(),
      isExact: true,
      latex,
      note: 'Exact integer',
    };
  }

  return {
    formatted: math.format(rawResult, { precision }),
    isExact: false,
    latex,
  };
}

export function compileFunctionExpression(rawExpr: string, allowedVars: string[]) {
  const expr = normalizeMathExpression(rawExpr);
  if (!expr) throw new Error('Expression cannot be empty.');
  const node = math.parse(expr);
  const compiled = node.compile();
  const baseScope = createAngleScope('RAD');

  return (vars: Record<string, number>): number => {
    const scope: Record<string, unknown> = { ...baseScope };
    for (const k of allowedVars) {
      if (k in vars) scope[k] = vars[k];
    }
    for (const [k, v] of Object.entries(vars)) {
      scope[k] = v;
    }
    const res = compiled.evaluate(scope);
    if (typeof res !== 'number' || !Number.isFinite(res)) {
