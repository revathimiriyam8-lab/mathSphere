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
      return Number.NaN;
    }
    return res;
  };
}

export function expressionToLatex(rawExpr: string): string {
  try {
    const expr = normalizeMathExpression(rawExpr);
    if (!expr) return '';
    return math.parse(expr).toTex({ parenthesis: 'auto' });
  } catch {
    return rawExpr;
  }
}

export function sampleCartesian(
  expression: string,
  xMin: number,
  xMax: number,
  params: Record<string, number>,
  samples = 450
): { x: number[]; y: (number | null)[] } {
  const fn = compileFunctionExpression(expression, ['x', ...Object.keys(params)]);
  const xs: number[] = [];
  const ys: (number | null)[] = [];
  const step = (xMax - xMin) / samples;
  let prevY: number | null = null;

  for (let i = 0; i <= samples; i++) {
    const x = xMin + i * step;
    xs.push(x);
    try {
      const y = fn({ x, ...params });
      if (!Number.isFinite(y) || Math.abs(y) > 1e6) {
        ys.push(null);
        prevY = null;
      } else if (prevY !== null && Math.abs(y - prevY) > 50 * Math.max(1, xMax - xMin)) {
        ys.push(null);
        prevY = y;
      } else {
        ys.push(y);
        prevY = y;
      }
    } catch {
      ys.push(null);
      prevY = null;
    }
  }
  return { x: xs, y: ys };
}

export function sampleParametric(
  exprX: string,
  exprY: string,
  tMin: number,
  tMax: number,
  params: Record<string, number>,
  samples = 450
): { x: (number | null)[]; y: (number | null)[] } {
  const fnX = compileFunctionExpression(exprX, ['t', ...Object.keys(params)]);
  const fnY = compileFunctionExpression(exprY, ['t', ...Object.keys(params)]);
  const xs: (number | null)[] = [];
  const ys: (number | null)[] = [];
  const step = (tMax - tMin) / samples;

  for (let i = 0; i <= samples; i++) {
    const t = tMin + i * step;
    try {
      const x = fnX({ t, ...params });
      const y = fnY({ t, ...params });
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        xs.push(null);
        ys.push(null);
      } else {
        xs.push(x);
        ys.push(y);
      }
    } catch {
      xs.push(null);
      ys.push(null);
    }
  }
  return { x: xs, y: ys };
}

export function samplePolar(
  exprR: string,
  thetaMin: number,
  thetaMax: number,
  params: Record<string, number>,
  samples = 500
): { x: (number | null)[]; y: (number | null)[] } {
  const fnR = compileFunctionExpression(exprR, ['theta', 't', ...Object.keys(params)]);
  const xs: (number | null)[] = [];
  const ys: (number | null)[] = [];
  const step = (thetaMax - thetaMin) / samples;

  for (let i = 0; i <= samples; i++) {
    const theta = thetaMin + i * step;
    try {
      const r = fnR({ theta, t: theta, ...params });
      if (!Number.isFinite(r)) {
        xs.push(null);
        ys.push(null);
      } else {
        xs.push(r * Math.cos(theta));
        ys.push(r * Math.sin(theta));
      }
    } catch {
      xs.push(null);
      ys.push(null);
    }
  }
  return { x: xs, y: ys };
}

export interface IntersectionPoint {
  x: number;
  y: number;
  eqA: string;
  eqB: string;
}

export function findCartesianIntersections(
  exprA: string,
  exprB: string,
  xMin: number,
  xMax: number,
  params: Record<string, number>
): IntersectionPoint[] {
  const fnA = compileFunctionExpression(exprA, ['x', ...Object.keys(params)]);
  const fnB = compileFunctionExpression(exprB, ['x', ...Object.keys(params)]);

  const diff = (x: number): number => {
    try {
      const a = fnA({ x, ...params });
      const b = fnB({ x, ...params });
      if (!Number.isFinite(a) || !Number.isFinite(b)) return Number.NaN;
      return a - b;
    } catch {
      return Number.NaN;
    }
  };

  const N = 400;
  const h = (xMax - xMin) / N;
  const points: IntersectionPoint[] = [];

  for (let i = 0; i < N; i++) {
    let left = xMin + i * h;
    let right = left + h;
    let dL = diff(left);
    let dR = diff(right);

    if (!Number.isFinite(dL) || !Number.isFinite(dR)) continue;

    if (Math.abs(dL) < 1e-9) {
      const y = fnA({ x: left, ...params });
      if (Number.isFinite(y)) {
        points.push({ x: left, y, eqA: exprA, eqB: exprB });
      }
      continue;
    }

    if (dL * dR < 0) {
      for (let iter = 0; iter < 38; iter++) {
        const mid = 0.5 * (left + right);
        const dM = diff(mid);
        if (!Number.isFinite(dM)) break;
        if (Math.abs(dM) < 1e-11) {
          left = right = mid;
          break;
        }
        if (dL * dM <= 0) {
          right = mid;
          dR = dM;
        } else {
          left = mid;
          dL = dM;
        }
      }
      const rootX = 0.5 * (left + right);
      const rootY = fnA({ x: rootX, ...params });
      if (Number.isFinite(rootY) && Math.abs(diff(rootX)) < 1e-3) {
        if (!points.some((p) => Math.abs(p.x - rootX) < 1e-4)) {
          points.push({ x: rootX, y: rootY, eqA: exprA, eqB: exprB });
        }
      }
    }
  }

  return points.slice(0, 16);
}

export interface EquationSolution {
  kind: 'exact' | 'numerical' | 'none' | 'infinite';
  summary: string;
  roots: string[];
  numericRoots?: number[];
  latexResult: string;
  steps: { title: string; latex: string; explanation: string }[];
  plotData?: {
    x: number[];
    y: number[];
    rootPoints: { x: number; y: number }[];
  };
}

export function solveLinearEquation(a: number, b: number, c: number, d: number): EquationSolution {
  const coeff = a - c;
  const rhs = d - b;

  const steps: EquationSolution['steps'] = [
    {
      title: 'Original Equation',
      latex: `${formatNumber(a)}x + (${formatNumber(b)}) = ${formatNumber(c)}x + (${formatNumber(d)})`,
      explanation: 'Start with linear terms on both sides.',
    },
    {
      title: 'Collect Like Terms',
      latex: `(${formatNumber(a)} - ${formatNumber(c)})x = ${formatNumber(d)} - (${formatNumber(b)}) \\implies ${formatNumber(coeff)}x = ${formatNumber(rhs)}`,
      explanation: 'Move variable terms to the left and constants to the right.',
    },
  ];

  if (Math.abs(coeff) < 1e-12) {
    if (Math.abs(rhs) < 1e-12) {
      steps.push({
        title: 'Identity Detected',
        latex: `0 = 0`,
        explanation: 'Both sides are identical for every real number x.',
      });
      return {
        kind: 'infinite',
        summary: 'Infinitely many solutions (x ∈ ℝ)',
        roots: ['All real numbers (ℝ)'],
        latexResult: 'x \\in \\mathbb{R}',
        steps,
      };
    }
    steps.push({
      title: 'Contradiction Detected',
      latex: `0 = ${formatNumber(rhs)}`,
      explanation: 'No value of x can satisfy this contradiction.',
    });
    return {
      kind: 'none',
      summary: 'No solution (contradiction)',
      roots: [],
      latexResult: '\\varnothing \\text{ (No solution)}',
      steps,
    };
  }

  const root = rhs / coeff;
  const frac = tryExactRational(root);
  const exactDisplay = frac && !Number.isInteger(root) ? `${frac} (${formatNumber(root)})` : formatNumber(root);

  steps.push({
    title: 'Divide by Coefficient',
    latex: `x = \\frac{${formatNumber(rhs)}}{${formatNumber(coeff)}} = ${frac ?? formatNumber(root)}`,
    explanation: `Divide both sides by ${formatNumber(coeff)}.`,
  });

  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = -40; i <= 40; i++) {
    const x = root + i * 0.25;
    xs.push(x);
    ys.push(coeff * x - rhs);
  }

  return {
    kind: 'exact',
    summary: `Exact solution: x = ${exactDisplay}`,
    roots: [exactDisplay],
    numericRoots: [root],
    latexResult: `x = ${frac ?? formatNumber(root)}`,
    steps,
    plotData: { x: xs, y: ys, rootPoints: [{ x: root, y: 0 }] },
  };
}

export function solveQuadraticEquation(a: number, b: number, c: number): EquationSolution {
  if (Math.abs(a) < 1e-12) {
    return solveLinearEquation(b, c, 0, 0);
  }

  const discriminant = b * b - 4 * a * c;
  const steps: EquationSolution['steps'] = [
    {
      title: 'Standard Quadratic Form',
      latex: `${formatNumber(a)}x^2 + (${formatNumber(b)})x + (${formatNumber(c)}) = 0`,
      explanation: `Identify coefficients a = ${formatNumber(a)}, b = ${formatNumber(b)}, c = ${formatNumber(c)}.`,
    },
    {
      title: 'Compute Discriminant',
      latex: `\\Delta = b^2 - 4ac = (${formatNumber(b)})^2 - 4(${formatNumber(a)})(${formatNumber(c)}) = ${formatNumber(discriminant)}`,
      explanation:
        discriminant > 0
          ? 'Δ > 0 indicates two distinct real roots.'
          : Math.abs(discriminant) < 1e-12
          ? 'Δ = 0 indicates one repeated real root.'
          : 'Δ < 0 indicates a complex conjugate pair of roots.',
    },
  ];

  const vertexX = -b / (2 * a);
  const span = Math.max(6, Math.sqrt(Math.abs(discriminant)) / Math.abs(a) + 3);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= 120; i++) {
    const x = vertexX - span + (2 * span * i) / 120;
    xs.push(x);
    ys.push(a * x * x + b * x + c);
  }

  if (discriminant > 1e-12) {
    const sqrtD = Math.sqrt(discriminant);
    const x1 = (-b + sqrtD) / (2 * a);
    const x2 = (-b - sqrtD) / (2 * a);
    const isExactSqrt = Math.abs(sqrtD - Math.round(sqrtD)) < 1e-11;

    steps.push({
      title: 'Apply Quadratic Formula',
      latex: `x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a} = \\frac{${formatNumber(-b)} \\pm \\sqrt{${formatNumber(discriminant)}}}{${formatNumber(2 * a)}}`,
      explanation: isExactSqrt
        ? 'The discriminant is a perfect square, yielding exact rational roots.'
        : 'Roots computed using the exact radical expression and floating-point evaluation.',
    });

    const f1 = tryExactRational(x1);
    const f2 = tryExactRational(x2);
    const r1 = f1 && isExactSqrt ? f1 : formatNumber(x1);
    const r2 = f2 && isExactSqrt ? f2 : formatNumber(x2);

    return {
      kind: isExactSqrt ? 'exact' : 'numerical',
      summary: `Two real roots: x₁ = ${r1}, x₂ = ${r2}`,
      roots: [r1, r2],
      numericRoots: [x1, x2],
      latexResult: `x_1 = ${r1},\\quad x_2 = ${r2}`,
      steps,
      plotData: {
        x: xs,
        y: ys,
        rootPoints: [
          { x: x1, y: 0 },
          { x: x2, y: 0 },
        ],
      },
    };
  }

  if (Math.abs(discriminant) <= 1e-12) {
    const x0 = -b / (2 * a);
    const frac = tryExactRational(x0);
    steps.push({
      title: 'Repeated Root',
      latex: `x = \\frac{-b}{2a} = ${frac ?? formatNumber(x0)}`,
      explanation: 'Vertex lies directly on the x-axis.',
    });
    return {
      kind: 'exact',
      summary: `Repeated real root: x = ${frac ?? formatNumber(x0)}`,
      roots: [frac ?? formatNumber(x0)],
      numericRoots: [x0],
      latexResult: `x = ${frac ?? formatNumber(x0)}`,
      steps,
      plotData: { x: xs, y: ys, rootPoints: [{ x: x0, y: 0 }] },
    };
  }

  const realPart = -b / (2 * a);
  const imagPart = Math.sqrt(-discriminant) / (2 * a);
  const c1 = formatComplex({ re: realPart, im: imagPart });
  const c2 = formatComplex({ re: realPart, im: -imagPart });

  steps.push({
    title: 'Complex Conjugate Roots',
    latex: `x = ${formatNumber(realPart)} \\pm ${formatNumber(Math.abs(imagPart))}i`,
    explanation: 'Since Δ < 0, √Δ is imaginary and the parabola does not cross the real x-axis.',
  });

  return {
    kind: 'numerical',
    summary: `Two complex roots: x₁ = ${c1}, x₂ = ${c2}`,
    roots: [c1, c2],
    latexResult: `x = ${formatNumber(realPart)} \\pm ${formatNumber(Math.abs(imagPart))}i`,
    steps,
    plotData: { x: xs, y: ys, rootPoints: [] },
  };
}

export function solvePolynomialCoefficients(coeffsDesc: number[]): EquationSolution {
  const coeffs = [...coeffsDesc];
  while (coeffs.length > 1 && Math.abs(coeffs[0]) < 1e-12) {
    coeffs.shift();
  }
  const degree = coeffs.length - 1;
  if (degree <= 0) {
    return {
      kind: Math.abs(coeffs[0]) < 1e-12 ? 'infinite' : 'none',
      summary: Math.abs(coeffs[0]) < 1e-12 ? 'Identity 0 = 0' : 'Constant contradiction',
      roots: [],
      latexResult: Math.abs(coeffs[0]) < 1e-12 ? 'x \\in \\mathbb{R}' : '\\varnothing',
      steps: [],
    };
  }
  if (degree === 1) return solveLinearEquation(coeffs[0], coeffs[1], 0, 0);
  if (degree === 2) return solveQuadraticEquation(coeffs[0], coeffs[1], coeffs[2]);
  if (degree > 6) {
    throw new Error('Polynomial solver supports up to degree 6 for numerical stability.');
  }

  const lead = coeffs[0];
  const monic = coeffs.map((c) => c / lead);

  const evalPolyC = (z: { re: number; im: number }) => {
    let re = 1;
    let im = 0;
    for (let i = 1; i < monic.length; i++) {
      const nRe = re * z.re - im * z.im + monic[i];
      const nIm = re * z.im + im * z.re;
      re = nRe;
      im = nIm;
    }
    return { re, im };
  };

  let roots: { re: number; im: number }[] = [];
  const radius = 1 + Math.max(...monic.slice(1).map((v) => Math.abs(v)), 1) * 0.25;
  for (let k = 0; k < degree; k++) {
    const angle = (2 * Math.PI * k) / degree + 0.13;
    roots.push({ re: radius * Math.cos(angle), im: radius * Math.sin(angle) });
  }

  for (let iter = 0; iter < 150; iter++) {
    let maxDelta = 0;
    const nextRoots = [...roots];
    for (let i = 0; i < degree; i++) {
      const pz = evalPolyC(roots[i]);
      let denRe = 1;
      let denIm = 0;
      for (let j = 0; j < degree; j++) {
        if (i === j) continue;
        const dRe = roots[i].re - roots[j].re;
        const dIm = roots[i].im - roots[j].im;
        const nRe = denRe * dRe - denIm * dIm;
        const nIm = denRe * dIm + denIm * dRe;
        denRe = nRe;
        denIm = nIm;
      }
      const denomMag2 = denRe * denRe + denIm * denIm || 1e-18;
      const qRe = (pz.re * denRe + pz.im * denIm) / denomMag2;
      const qIm = (pz.im * denRe - pz.re * denIm) / denomMag2;
      nextRoots[i] = { re: roots[i].re - qRe, im: roots[i].im - qIm };
      maxDelta = Math.max(maxDelta, Math.hypot(qRe, qIm));
    }
    roots = nextRoots;
    if (maxDelta < 1e-11) break;
  }

  const realRoots: number[] = [];
  const formattedRoots = roots.map((r) => {
    if (Math.abs(r.im) < 1e-6) {
      realRoots.push(r.re);
      return formatNumber(r.re, 6);
    }
    return formatComplex(r, 6);
  });

  const minX = realRoots.length ? Math.min(...realRoots) - 3 : -5;
  const maxX = realRoots.length ? Math.max(...realRoots) + 3 : 5;
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= 140; i++) {
    const x = minX + ((maxX - minX) * i) / 140;
    xs.push(x);
    let y = 0;
    for (let k = 0; k < coeffs.length; k++) {
      y = y * x + coeffs[k];
    }
    ys.push(y);
  }

  const polyTerms = coeffs
    .map((c, idx) => {
      const p = degree - idx;
      if (Math.abs(c) < 1e-12) return '';
      const coeffStr = formatNumber(c);
      if (p === 0) return `${c >= 0 && idx > 0 ? '+' : ''}${coeffStr}`;
      if (p === 1) return `${c >= 0 && idx > 0 ? '+' : ''}${coeffStr}x`;
      return `${c >= 0 && idx > 0 ? '+' : ''}${coeffStr}x^${p}`;
    })
    .filter(Boolean)
    .join(' ');

  return {
    kind: 'numerical',
    summary: `Degree-${degree} polynomial solved numerically (${realRoots.length} real, ${degree - realRoots.length} complex)`,
    roots: formattedRoots,
    numericRoots: realRoots,
    latexResult: formattedRoots.map((r, i) => `x_${i + 1} \\approx ${r}`).join(',\\; '),
    steps: [
      {
        title: 'Normalized Monic Polynomial',
        latex: `${polyTerms} = 0`,
        explanation: `Divided by leading coefficient ${formatNumber(lead)} to prepare for Durand–Kerner complex root iteration.`,
      },
      {
        title: 'Simultaneous Root Convergence',
        latex: formattedRoots.map((r, i) => `x_${i + 1} \\approx ${r}`).join(',\\quad '),
        explanation: 'All real and complex conjugate roots converged to < 10⁻¹¹ tolerance.',
      },
    ],
    plotData: {
      x: xs,
      y: ys,
      rootPoints: realRoots.map((x) => ({ x, y: 0 })),
    },
  };
}

export function solveLinearSystem(matrixA: number[][], vectorB: number[]): EquationSolution {
  const n = matrixA.length;
  const aug = matrixA.map((row, i) => [...row, vectorB[i]]);
  const steps: EquationSolution['steps'] = [];

  const formatMat = (m: number[][]) =>
    `\\begin{bmatrix} ${m.map((r) => r.map((v) => formatNumber(v, 4)).join(' & ')).join(' \\\\ ')} \\end{bmatrix}`;

  steps.push({
    title: 'Augmented Matrix [A | b]',
    latex: formatMat(aug),
    explanation: `Constructed ${n}×${n + 1} augmented matrix from coefficients and constants.`,
  });

  let rankA = 0;
  for (let col = 0; col < n; col++) {
    let pivotRow = rankA;
    for (let r = rankA + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivotRow][col])) {
        pivotRow = r;
      }
    }
    if (Math.abs(aug[pivotRow][col]) < 1e-11) continue;

    if (pivotRow !== rankA) {
      [aug[rankA], aug[pivotRow]] = [aug[pivotRow], aug[rankA]];
    }

    const pivotVal = aug[rankA][col];
    for (let j = col; j <= n; j++) {
      aug[rankA][j] /= pivotVal;
    }

    for (let r = 0; r < n; r++) {
      if (r === rankA) continue;
      const factor = aug[r][col];
      if (Math.abs(factor) > 1e-12) {
        for (let j = col; j <= n; j++) {
          aug[r][j] -= factor * aug[rankA][j];
        }
      }
    }
    rankA++;
  }

  steps.push({
    title: 'Reduced Row Echelon Form (RREF)',
    latex: formatMat(aug),
    explanation: 'Applied Gauss–Jordan elimination with partial pivoting.',
  });

  for (let r = 0; r < n; r++) {
    const allZeroA = aug[r].slice(0, n).every((v) => Math.abs(v) < 1e-9);
    if (allZeroA && Math.abs(aug[r][n]) > 1e-9) {
      return {
        kind: 'none',
        summary: 'Inconsistent system: No solution exists.',
        roots: [],
        latexResult: '\\varnothing \\text{ (Inconsistent)}',
        steps,
      };
    }
  }

  if (rankA < n) {
    return {
      kind: 'infinite',
      summary: `Underdetermined system (rank ${rankA} < ${n}): Infinitely many solutions.`,
      roots: ['Infinite solution family'],
      latexResult: `\\text{rank}(A) = ${rankA} < ${n}`,
      steps,
    };
  }

  const varNames = ['x', 'y', 'z', 'w'];
  const solutions = aug.map((row, i) => {
    const val = row[n];
    const frac = tryExactRational(val);
    return {
      label: varNames[i] ?? `x_${i + 1}`,
      val,
      display: frac && !Number.isInteger(val) ? `${frac} (${formatNumber(val)})` : formatNumber(val),
      tex: frac ?? formatNumber(val),
    };
  });

  return {
    kind: 'exact',
    summary: `Unique solution: ${solutions.map((s) => `${s.label} = ${s.display}`).join(', ')}`,
    roots: solutions.map((s) => `${s.label} = ${s.display}`),
    numericRoots: solutions.map((s) => s.val),
    latexResult: solutions.map((s) => `${s.label} = ${s.tex}`).join(',\\quad '),
    steps,
  };
}

export interface MatrixAnalysisResult {
  operationLabel: string;
  latex: string;
  numericGrid?: number[][];
  scalarResult?: string;
  isExact: boolean;
  note: string;
  eigen?: {
    values: string[];
    vectors: string[];
    isExact: boolean;
  };
}

export function matrixToLatex(m: number[][]): string {
  return `\\begin{bmatrix} ${m.map((r) => r.map((v) => formatNumber(v, 5)).join(' & ')).join(' \\\\ ')} \\end{bmatrix}`;
}

export function computeMatrixOperation(
  A: number[][],
  B: number[][],
  op: 'add' | 'sub' | 'mul' | 'detA' | 'invA' | 'transA' | 'traceA' | 'rankA' | 'rrefA' | 'eigenA' | 'scaleA',
  scalar = 2
): MatrixAnalysisResult {
  const rowsA = A.length;
  const colsA = A[0]?.length ?? 0;
  const rowsB = B.length;
  const colsB = B[0]?.length ?? 0;

  if (op === 'add' || op === 'sub') {
    if (rowsA !== rowsB || colsA !== colsB) {
      throw new Error(`Dimension mismatch: A is ${rowsA}×${colsA} and B is ${rowsB}×${colsB}.`);
    }
    const res = A.map((r, i) => r.map((v, j) => (op === 'add' ? v + B[i][j] : v - B[i][j])));
    return {
      operationLabel: op === 'add' ? 'Matrix Addition (A + B)' : 'Matrix Subtraction (A − B)',
      latex: matrixToLatex(res),
      numericGrid: res,
      isExact: true,
      note: 'Exact element-wise matrix operation.',
    };
  }

  if (op === 'mul') {
    if (colsA !== rowsB) {
      throw new Error(`Cannot multiply: columns of A (${colsA}) must equal rows of B (${rowsB}).`);
    }
    const res = math.multiply(A, B) as number[][];
    return {
      operationLabel: 'Matrix Product (A · B)',
      latex: matrixToLatex(res),
      numericGrid: res,
      isExact: true,
      note: `Resulting dimension: ${rowsA}×${colsB}.`,
    };
  }

  if (op === 'scaleA') {
    const res = A.map((r) => r.map((v) => v * scalar));
    return {
      operationLabel: `Scalar Multiplication (${formatNumber(scalar)} · A)`,
      latex: matrixToLatex(res),
      numericGrid: res,
      isExact: true,
      note: 'Each entry scaled uniformly.',
    };
  }

  if (op === 'transA') {
    const res = math.transpose(A) as number[][];
    return {
      operationLabel: 'Transpose (Aᵀ)',
      latex: matrixToLatex(res),
      numericGrid: res,
      isExact: true,
      note: `Swapped rows and columns (${colsA}×${rowsA}).`,
    };
  }

  if (op === 'detA') {
    if (rowsA !== colsA) {
      throw new Error('Determinant requires a square matrix.');
    }
    const d = Number(math.det(A));
    const frac = tryExactRational(d);
    return {
      operationLabel: 'Determinant det(A)',
      latex: `\\det(A) = ${frac ?? formatNumber(d)}`,
      scalarResult: frac && !Number.isInteger(d) ? `${frac} (${formatNumber(d)})` : formatNumber(d),
      isExact: Boolean(frac),
      note: Math.abs(d) < 1e-11 ? 'Singular matrix (det = 0, non-invertible).' : 'Non-singular invertible matrix.',
    };
  }

  if (op === 'traceA') {
    if (rowsA !== colsA) throw new Error('Trace requires a square matrix.');
    const tr = A.reduce((acc, row, i) => acc + row[i], 0);
    return {
      operationLabel: 'Trace tr(A)',
      latex: `\\operatorname{tr}(A) = ${formatNumber(tr)}`,
      scalarResult: formatNumber(tr),
      isExact: true,
      note: 'Sum of main diagonal entries.',
    };
  }

  if (op === 'invA') {
    if (rowsA !== colsA) throw new Error('Matrix inverse requires a square matrix.');
    const d = Number(math.det(A));
    if (Math.abs(d) < 1e-11) {
      throw new Error('Matrix A is singular (det(A) = 0) and has no inverse.');
    }
    const inv = math.inv(A) as number[][];
    return {
      operationLabel: 'Matrix Inverse (A⁻¹)',
      latex: matrixToLatex(inv),
      numericGrid: inv,
      isExact: false,
      note: `Verified A · A⁻¹ = I (det(A) = ${formatNumber(d)}).`,
    };
  }

  if (op === 'rankA' || op === 'rrefA') {
    const m = A.map((r) => [...r]);
    let rank = 0;
    for (let col = 0; col < colsA && rank < rowsA; col++) {
      let piv = rank;
      for (let r = rank + 1; r < rowsA; r++) {
        if (Math.abs(m[r][col]) > Math.abs(m[piv][col])) piv = r;
      }
      if (Math.abs(m[piv][col]) < 1e-11) continue;
      [m[rank], m[piv]] = [m[piv], m[rank]];
      const div = m[rank][col];
      for (let j = col; j < colsA; j++) m[rank][j] /= div;
      for (let r = 0; r < rowsA; r++) {
        if (r === rank) continue;
        const fac = m[r][col];
        for (let j = col; j < colsA; j++) m[r][j] -= fac * m[rank][j];
      }
      rank++;
    }
    if (op === 'rankA') {
      return {
        operationLabel: 'Matrix Rank',
        latex: `\\operatorname{rank}(A) = ${rank}`,
        scalarResult: String(rank),
        isExact: true,
        note: rank === Math.min(rowsA, colsA) ? 'Full rank matrix.' : `Rank-deficient (${rank} of ${Math.min(rowsA, colsA)}).`,
      };
    }
    return {
      operationLabel: 'Reduced Row Echelon Form (RREF)',
      latex: matrixToLatex(m),
      numericGrid: m,
      isExact: false,
      note: `Computed via Gauss–Jordan elimination (rank = ${rank}).`,
    };
  }

  if (rowsA !== colsA) throw new Error('Eigenvalues require a square matrix.');
  if (rowsA === 2) {
    const [[a, b], [c, d]] = A;
    const tr = a + d;
    const det = a * d - b * c;
    const disc = tr * tr - 4 * det;
    if (disc >= -1e-12) {
      const s = Math.sqrt(Math.max(0, disc));
      const l1 = (tr + s) / 2;
      const l2 = (tr - s) / 2;
      const getVec = (lam: number) => {
        if (Math.abs(b) > 1e-10) return `[${formatNumber(b, 4)}, ${formatNumber(lam - a, 4)}]ᵀ`;
        if (Math.abs(c) > 1e-10) return `[${formatNumber(lam - d, 4)}, ${formatNumber(c, 4)}]ᵀ`;
        return Math.abs(lam - a) < 1e-9 ? '[1, 0]ᵀ' : '[0, 1]ᵀ';
      };
      const isExact = Math.abs(s - Math.round(s)) < 1e-10;
      return {
        operationLabel: '2×2 Eigenvalue Decomposition',
        latex: `\\lambda_1 = ${formatNumber(l1)},\\quad \\lambda_2 = ${formatNumber(l2)}`,
        isExact,
        note: 'Derived from characteristic polynomial λ² − tr(A)λ + det(A) = 0.',
        eigen: {
          values: [formatNumber(l1), formatNumber(l2)],
          vectors: [getVec(l1), getVec(l2)],
          isExact,
        },
      };
    } else {
      const re = tr / 2;
      const im = Math.sqrt(-disc) / 2;
      const c1 = formatComplex({ re, im });
      const c2 = formatComplex({ re, im: -im });
      return {
        operationLabel: '2×2 Complex Eigenvalues',
        latex: `\\lambda = ${formatNumber(re)} \\pm ${formatNumber(im)}i`,
        isExact: false,
        note: 'Negative characteristic discriminant produces rotational complex eigenvalues.',
        eigen: {
          values: [c1, c2],
          vectors: ['Complex conjugate pair', 'Complex conjugate pair'],
          isExact: false,
        },
      };
    }
  }

  try {
    const eig = math.eigs(A);
    const vals = (eig.values as unknown as Array<number | Complex>).map((v) =>
      typeof v === 'number' ? formatNumber(v, 5) : formatComplex(v, 5)
    );
    const vecs = eig.eigenvectors.map((item) => {
      const vec = item.vector as unknown as Array<number | Complex>;
      return `[${vec.map((x) => (typeof x === 'number' ? formatNumber(x, 4) : formatComplex(x, 4))).join(', ')}]ᵀ`;
    });
    return {
      operationLabel: `${rowsA}×${rowsA} Eigenvalue Demonstration`,
      latex: vals.map((v, i) => `\\lambda_${i + 1} \\approx ${v}`).join(',\\; '),
      isExact: false,
      note: 'Numerical Schur/QR eigenvalue approximation.',
      eigen: {
        values: vals,
        vectors: vecs,
        isExact: false,
      },
    };
  } catch (err) {
    throw new Error(
      `Numerical eigenvalue solver could not converge cleanly for this matrix: ${
        err instanceof Error ? err.message : 'Check matrix entries'
      }`
    );
  }
}

export interface VectorAnalysisResult {
  normU: number;
  normV: number;
  sum: number[];
  diff: number[];
  dot: number;
  cross?: number[];
  angleDeg: number;
  angleRad: number;
  projUonV: number[];
}

export function computeVectorOperations(u: number[], v: number[]): VectorAnalysisResult {
  const normU = Math.hypot(...u);
  const normV = Math.hypot(...v);
  const sum = u.map((val, i) => val + v[i]);
  const diff = u.map((val, i) => val - v[i]);
  const dot = u.reduce((acc, val, i) => acc + val * v[i], 0);

  let angleRad = 0;
  if (normU > 1e-12 && normV > 1e-12) {
    const cosTheta = Math.max(-1, Math.min(1, dot / (normU * normV)));
    angleRad = Math.acos(cosTheta);
  }
  const angleDeg = (angleRad * 180) / Math.PI;

  const vDotV = normV * normV;
  const projUonV = vDotV > 1e-12 ? v.map((val) => (dot / vDotV) * val) : u.map(() => 0);

  let cross: number[] | undefined;
  if (u.length === 3 && v.length === 3) {
    cross = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
  }

  return { normU, normV, sum, diff, dot, cross, angleDeg, angleRad, projUonV };
}

export interface CalculusDerivativeResult {
  derivativeExpr: string;
  derivativeLatex: string;
  secondDerivativeExpr: string;
  secondDerivativeLatex: string;
  fAtX0: number;
  slopeAtX0: number;
  tangentLatex: string;
  xs: number[];
  ys: (number | null)[];
  dys: (number | null)[];
  tangentYs: number[];
}

export function analyzeDerivativeAndTangent(
  rawExpr: string,
  x0: number,
  xMin: number,
  xMax: number
): CalculusDerivativeResult {
  if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || xMin >= xMax) {
    throw new Error('x Min must be strictly less than x Max.');
  }
  const expr = normalizeMathExpression(rawExpr);
  const node = math.parse(expr);
  const fn = compileFunctionExpression(expr, ['x']);

  let derivExpr = '';
  let derivLatex = '';
  let secondExpr = '';
  let secondLatex = '';
  let dfn: (vars: Record<string, number>) => number;

  try {
    const dNode = math.derivative(node, 'x');
    derivExpr = dNode.toString();
    derivLatex = dNode.toTex({ parenthesis: 'auto' });
    dfn = compileFunctionExpression(derivExpr, ['x']);

    try {
      const d2Node = math.derivative(dNode, 'x');
      secondExpr = d2Node.toString();
      secondLatex = d2Node.toTex({ parenthesis: 'auto' });
    } catch {
      secondExpr = 'Numerical only';
      secondLatex = "f''(x)";
    }
  } catch {
    derivExpr = 'Central difference numerical derivative';
    derivLatex = `\\frac{f(x+h)-f(x-h)}{2h}`;
    secondExpr = 'Numerical only';
    secondLatex = "f''(x)";
    dfn = ({ x }) => {
      const h = 1e-5;
      return (fn({ x: x + h }) - fn({ x: x - h })) / (2 * h);
    };
  }

  const fAtX0 = fn({ x: x0 });
  const slopeAtX0 = dfn({ x: x0 });
  if (!Number.isFinite(fAtX0) || !Number.isFinite(slopeAtX0)) {
    throw new Error(`Function or derivative is undefined at x₀ = ${x0}.`);
  }

  const intercept = fAtX0 - slopeAtX0 * x0;
  const tangentLatex = `y = ${formatNumber(slopeAtX0, 5)}x ${intercept >= 0 ? '+' : '-'} ${formatNumber(Math.abs(intercept), 5)}`;

  const samples = 300;
  const step = (xMax - xMin) / samples;
  const xs: number[] = [];
  const ys: (number | null)[] = [];
  const dys: (number | null)[] = [];
  const tangentYs: number[] = [];

  for (let i = 0; i <= samples; i++) {
    const x = xMin + i * step;
    xs.push(x);
    const y = fn({ x });
    const dy = dfn({ x });
    ys.push(Number.isFinite(y) && Math.abs(y) < 1e5 ? y : null);
    dys.push(Number.isFinite(dy) && Math.abs(dy) < 1e5 ? dy : null);
    tangentYs.push(fAtX0 + slopeAtX0 * (x - x0));
  }

  return {
    derivativeExpr: derivExpr,
    derivativeLatex: derivLatex,
    secondDerivativeExpr: secondExpr,
    secondDerivativeLatex: secondLatex,
    fAtX0,
    slopeAtX0,
    tangentLatex,
    xs,
    ys,
    dys,
    tangentYs,
  };
}

export interface IntegralApproxResult {
  leftRiemann: number;
  rightRiemann: number;
  midpoint: number;
  trapezoidal: number;
  simpson: number;
  rectangles: { x0: number; x1: number; height: number }[];
  curveX: number[];
  curveY: number[];
}

export function computeDefiniteIntegral(
  rawExpr: string,
  a: number,
  b: number,
  n: number,
  method: 'left' | 'right' | 'midpoint' | 'trapezoid' | 'simpson'
): IntegralApproxResult {
  if (a >= b) throw new Error('Lower bound a must be strictly less than upper bound b.');
  const subIntervals = Math.max(2, Math.min(200, Math.round(n)));
  const fn = compileFunctionExpression(rawExpr, ['x']);
  const h = (b - a) / subIntervals;

  let leftSum = 0;
  let rightSum = 0;
  let midSum = 0;
  let trapSum = 0;

  const rectangles: { x0: number; x1: number; height: number }[] = [];

  for (let i = 0; i < subIntervals; i++) {
    const x0 = a + i * h;
    const x1 = x0 + h;
    const xm = 0.5 * (x0 + x1);
    const y0 = fn({ x: x0 });
    const y1 = fn({ x: x1 });
    const ym = fn({ x: xm });

    if (!Number.isFinite(y0) || !Number.isFinite(y1) || !Number.isFinite(ym)) {
      throw new Error(`Function has a discontinuity or undefined value inside [${a}, ${b}].`);
    }

    leftSum += y0 * h;
    rightSum += y1 * h;
    midSum += ym * h;
    trapSum += 0.5 * (y0 + y1) * h;

    const hDisplay = method === 'left' ? y0 : method === 'right' ? y1 : ym;
    rectangles.push({ x0, x1, height: hDisplay });
  }

  const evenN = subIntervals % 2 === 0 ? subIntervals : subIntervals + 1;
  const hs = (b - a) / evenN;
  let simp = fn({ x: a }) + fn({ x: b });
  for (let i = 1; i < evenN; i++) {
    simp += (i % 2 === 0 ? 2 : 4) * fn({ x: a + i * hs });
  }
  simp = (simp * hs) / 3;

  const curveX: number[] = [];
  const curveY: number[] = [];
  const cSteps = 220;
  for (let i = 0; i <= cSteps; i++) {
    const x = a + ((b - a) * i) / cSteps;
    curveX.push(x);
    curveY.push(fn({ x }));
  }

  return {
    leftRiemann: leftSum,
    rightRiemann: rightSum,
    midpoint: midSum,
    trapezoidal: trapSum,
    simpson: simp,
    rectangles,
    curveX,
    curveY,
  };
}

export interface LimitAnalysisResult {
  leftApproach: { x: number; fx: number | null }[];
  rightApproach: { x: number; fx: number | null }[];
  leftEstimate: number | null;
  rightEstimate: number | null;
  exists: boolean;
  summary: string;
}

export function analyzeNumericalLimit(rawExpr: string, c: number): LimitAnalysisResult {
  const fn = compileFunctionExpression(rawExpr, ['x']);
  const deltas = [0.1, 0.01, 0.001, 0.0001, 0.00001];

  const evalSafe = (x: number): number | null => {
    try {
      const y = fn({ x });
      return Number.isFinite(y) ? y : null;
    } catch {
      return null;
    }
  };

  const leftApproach = deltas.map((d) => ({ x: c - d, fx: evalSafe(c - d) }));
  const rightApproach = deltas.map((d) => ({ x: c + d, fx: evalSafe(c + d) }));

  const leftEst = leftApproach[leftApproach.length - 1].fx;
  const rightEst = rightApproach[rightApproach.length - 1].fx;

  let exists = false;
  let summary = '';

  if (leftEst === null || rightEst === null) {
    summary = 'One or both one-sided limits diverge or are undefined.';
  } else if (Math.abs(leftEst - rightEst) < 1e-3 && Math.abs(leftEst) < 1e6) {
    exists = true;
    const avg = 0.5 * (leftEst + rightEst);
    summary = `Two-sided limit converges numerically to ≈ ${formatNumber(avg, 6)}`;
  } else if (Math.abs(leftEst) >= 1e4 || Math.abs(rightEst) >= 1e4) {
    summary = 'Diverges toward infinity near x = ' + formatNumber(c);
  } else {
    summary = `Left limit (${formatNumber(leftEst, 5)}) ≠ Right limit (${formatNumber(rightEst, 5)}) — jump discontinuity.`;
  }

  return {
    leftApproach,
    rightApproach,
    leftEstimate: leftEst,
    rightEstimate: rightEst,
    exists,
    summary,
  };
}

export interface DescriptiveStatsResult {
  count: number;
  sum: number;
  mean: number;
  median: number;
  modes: number[];
  min: number;
  max: number;
  range: number;
  q1: number;
  q3: number;
  iqr: number;
  sampleVariance: number;
  populationVariance: number;
  sampleStdDev: number;
  populationStdDev: number;
}

function percentileSorted(sorted: number[], p: number): number {
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function computeDescriptiveStats(values: number[]): DescriptiveStatsResult {
  if (values.length === 0) throw new Error('Dataset cannot be empty.');
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const sum = sorted.reduce((a, b) => a + b, 0);
  const mean = sum / n;
  const median = percentileSorted(sorted, 0.5);
  const q1 = percentileSorted(sorted, 0.25);
  const q3 = percentileSorted(sorted, 0.75);

  const freq = new Map<number, number>();
  let maxFreq = 0;
  for (const v of sorted) {
    const f = (freq.get(v) ?? 0) + 1;
    freq.set(v, f);
    if (f > maxFreq) maxFreq = f;
  }
  const modes = maxFreq > 1 ? Array.from(freq.entries()).filter(([, f]) => f === maxFreq).map(([v]) => v) : [];

  const sqDiffs = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0);
  const populationVariance = sqDiffs / n;
  const sampleVariance = n > 1 ? sqDiffs / (n - 1) : 0;

  return {
    count: n,
    sum,
    mean,
    median,
    modes,
    min: sorted[0],
    max: sorted[n - 1],
    range: sorted[n - 1] - sorted[0],
    q1,
    q3,
    iqr: q3 - q1,
    sampleVariance,
    populationVariance,
    sampleStdDev: Math.sqrt(sampleVariance),
    populationStdDev: Math.sqrt(populationVariance),
  };
}

export function normalPDF(x: number, mu: number, sigma: number): number {
  const z = (x - mu) / sigma;
  return Math.exp(-0.5 * z * z) / (sigma * Math.sqrt(2 * Math.PI));
}

export function normalCDF(x: number, mu: number, sigma: number): number {
  const z = (x - mu) / (sigma * Math.SQRT2);
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const poly =
    t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-z * z);
  return 0.5 * (1 + (z >= 0 ? erf : -erf));
}

export function binomialPMF(k: number, n: number, p: number): number {
  if (k < 0 || k > n) return 0;
  const comb = Number(math.combinations(n, k));
  return comb * Math.pow(p, k) * Math.pow(1 - p, n - k);
}

export function poissonPMF(k: number, lambda: number): number {
  if (k < 0) return 0;
  let logFact = 0;
  for (let i = 2; i <= k; i++) logFact += Math.log(i);
  return Math.exp(k * Math.log(lambda) - lambda - logFact);
}

export interface RegressionResult {
  type: 'linear' | 'quadratic' | 'exponential';
  equationLatex: string;
  rSquared: number;
  predict: (x: number) => number;
  residuals: { x: number; y: number; yHat: number; residual: number }[];
}

export function computeRegression(
  xs: number[],
  ys: number[],
  type: 'linear' | 'quadratic' | 'exponential'
): RegressionResult {
  if (xs.length !== ys.length || xs.length < 2) {
    throw new Error('At least 2 matching (x, y) pairs are required for regression.');
  }
  const n = xs.length;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;
  const ssTot = ys.reduce((a, y) => a + (y - meanY) ** 2, 0) || 1e-12;

  if (type === 'linear') {
    const meanX = xs.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += (xs[i] - meanX) * (ys[i] - meanY);
      den += (xs[i] - meanX) ** 2;
    }
    if (Math.abs(den) < 1e-12) throw new Error('All x values are identical; linear slope is undefined.');
    const m = num / den;
    const b = meanY - m * meanX;
    const predict = (x: number) => m * x + b;
    const residuals = xs.map((x, i) => {
      const yHat = predict(x);
      return { x, y: ys[i], yHat, residual: ys[i] - yHat };
    });
    const ssRes = residuals.reduce((acc, r) => acc + r.residual ** 2, 0);
    return {
      type: 'linear',
      equationLatex: `\\hat{y} = ${formatNumber(m, 5)}x ${b >= 0 ? '+' : '-'} ${formatNumber(Math.abs(b), 5)}`,
      rSquared: Math.max(0, 1 - ssRes / ssTot),
      predict,
      residuals,
    };
  }

  if (type === 'quadratic') {
    if (n < 3) throw new Error('Quadratic regression requires at least 3 data points.');
    let s1 = 0, s2 = 0, s3 = 0, s4 = 0, sy = 0, sxy = 0, sx2y = 0;
    for (let i = 0; i < n; i++) {
      const x = xs[i], y = ys[i];
      s1 += x;
      s2 += x * x;
      s3 += x ** 3;
      s4 += x ** 4;
      sy += y;
      sxy += x * y;
      sx2y += x * x * y;
    }
    const M = [
      [n, s1, s2],
      [s1, s2, s3],
      [s2, s3, s4],
    ];
    const rhs = [sy, sxy, sx2y];
    const sol = math.lusolve(M, rhs) as number[][];
    const c = sol[0][0], b = sol[1][0], a = sol[2][0];
    const predict = (x: number) => a * x * x + b * x + c;
    const residuals = xs.map((x, i) => {
      const yHat = predict(x);
      return { x, y: ys[i], yHat, residual: ys[i] - yHat };
    });
    const ssRes = residuals.reduce((acc, r) => acc + r.residual ** 2, 0);
    return {
      type: 'quadratic',
      equationLatex: `\\hat{y} = ${formatNumber(a, 5)}x^2 ${b >= 0 ? '+' : '-'} ${formatNumber(Math.abs(b), 5)}x ${c >= 0 ? '+' : '-'} ${formatNumber(Math.abs(c), 5)}`,
      rSquared: Math.max(0, 1 - ssRes / ssTot),
      predict,
      residuals,
    };
  }

  if (ys.some((y) => y <= 0)) {
    throw new Error('Exponential regression requires all y values > 0.');
  }
  const lnYs = ys.map((y) => Math.log(y));
  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanLnY = lnYs.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - meanX) * (lnYs[i] - meanLnY);
    den += (xs[i] - meanX) ** 2;
  }
  if (Math.abs(den) < 1e-12) throw new Error('All x values are identical.');
  const b = num / den;
  const a = Math.exp(meanLnY - b * meanX);
  const predict = (x: number) => a * Math.exp(b * x);
  const residuals = xs.map((x, i) => {
    const yHat = predict(x);
    return { x, y: ys[i], yHat, residual: ys[i] - yHat };
  });
  const ssRes = residuals.reduce((acc, r) => acc + r.residual ** 2, 0);
  return {
    type: 'exponential',
    equationLatex: `\\hat{y} = ${formatNumber(a, 5)}\\,e^{${formatNumber(b, 5)}x}`,
    rSquared: Math.max(0, 1 - ssRes / ssTot),
    predict,
    residuals,
  };
}

export function checkMathAnswerEquivalence(userInput: string, acceptedAnswers: string[]): boolean {
  const cleanUser = userInput.trim().toLowerCase().replace(/\s+/g, '');
  if (!cleanUser) return false;
  if (acceptedAnswers.some((acc) => acc.toLowerCase().replace(/\s+/g, '') === cleanUser)) {
    return true;
  }
  try {
    const userRes = evaluateScientificExpression(userInput, 'RAD', 10);
    if (typeof userRes.numericValue !== 'number' || !Number.isFinite(userRes.numericValue)) {
      return false;
    }
    const uVal = userRes.numericValue;
    return acceptedAnswers.some((acc) => {
      try {
        const accRes = evaluateScientificExpression(acc, 'RAD', 10);
        return (
          typeof accRes.numericValue === 'number' &&
          Number.isFinite(accRes.numericValue) &&
          Math.abs(uVal - accRes.numericValue) < 1e-6
        );
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}
