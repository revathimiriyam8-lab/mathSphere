import { useEffect, useState } from 'react';
import { Download, FileText, Play, Save } from 'lucide-react';
import type { Data, Layout } from 'plotly.js';
import { MathLatex } from '../components/MathLatex';
import { PlotlyChart } from '../components/PlotlyChart';
import {
  solveLinearEquation,
  solveLinearSystem,
  solvePolynomialCoefficients,
  solveQuadraticEquation,
  type EquationSolution,
} from '../lib/mathEngine';
import { exportCalculationsAsPDF, exportCalculationsAsText } from '../lib/exportUtils';
import type { CalculationRecord, StudyCollection } from '../types/math';

interface EquationSolverProps {
  initialExpr?: string;
  collections: StudyCollection[];
  onSaveCalculation: (record: Omit<CalculationRecord, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
}

type SolverMode = 'linear' | 'quadratic' | 'polynomial' | 'system';

export function EquationSolver({
  initialExpr,
  collections,
  onSaveCalculation,
}: EquationSolverProps) {
  const [mode, setMode] = useState<SolverMode>('quadratic');

  // Linear: ax + b = cx + d
  const [linA, setLinA] = useState(3);
  const [linB, setLinB] = useState(-7);
  const [linC, setLinC] = useState(1);
  const [linD, setLinD] = useState(5);

  // Quadratic: ax^2 + bx + c = 0
  const [quadA, setQuadA] = useState(2);
  const [quadB, setQuadB] = useState(-5);
  const [quadC, setQuadC] = useState(-3);

  // Polynomial coefficients highest degree -> constant
  const [polyInput, setPolyInput] = useState('1, -6, 11, -6');

  // Linear system (2x2 or 3x3)
  const [sysSize, setSysSize] = useState<2 | 3>(2);
  const [sysA, setSysA] = useState<number[][]>([
    [2, 1, 0],
    [1, -1, 0],
    [1, 1, 1],
  ]);
  const [sysB, setSysB] = useState<number[]>([5, 1, 6]);

  const [solution, setSolution] = useState<EquationSolution | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [collectionId, setCollectionId] = useState('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!initialExpr) return;
    const polyMatch = initialExpr.match(/^Poly\s*\[([^\]]+)\]/i);
    if (polyMatch) {
      setMode('polynomial');
      setPolyInput(polyMatch[1]);
      try {
        const coeffs = polyMatch[1]
          .split(',')
          .map((s) => s.trim())
          .map(Number);
        if (coeffs.length >= 2 && coeffs.every(Number.isFinite)) {
          setError(null);
          setSolution(solvePolynomialCoefficients(coeffs));
        }
      } catch {
        // leave error for solve click
      }
      return;
    }

    const linMatch = initialExpr.match(
      /^\s*([+-]?\d+(?:\.\d+)?)\s*\*?\s*x\s*\+\s*\(([+-]?\d+(?:\.\d+)?)\)\s*=\s*([+-]?\d+(?:\.\d+)?)\s*\*?\s*x\s*\+\s*\(([+-]?\d+(?:\.\d+)?)\)/i
    );
    if (linMatch) {
      const a = Number(linMatch[1]);
      const b = Number(linMatch[2]);
      const c = Number(linMatch[3]);
      const d = Number(linMatch[4]);
      if ([a, b, c, d].every(Number.isFinite)) {
        setMode('linear');
        setLinA(a);
        setLinB(b);
        setLinC(c);
        setLinD(d);
        setError(null);
        setSolution(solveLinearEquation(a, b, c, d));
        return;
      }
    }

    if (initialExpr.includes('x^2')) {
      setMode('quadratic');
      const compact = initialExpr.replace(/\s+/g, '').replace(/=0$/, '');
      const quadMatch = compact.match(
        /^([+-]?\d*(?:\.\d+)?)?\*?x\^2([+-]\(?\d+(?:\.\d+)?\)?)\*?x([+-]\(?\d+(?:\.\d+)?\)?)?$/i
      );
      if (quadMatch) {
        const rawA = quadMatch[1] || '1';
        const a = rawA === '+' || rawA === '' ? 1 : rawA === '-' ? -1 : Number(rawA);
        const b = Number((quadMatch[2] || '0').replace(/[()]/g, ''));
        const c = Number((quadMatch[3] || '0').replace(/[()]/g, ''));
        if ([a, b, c].every(Number.isFinite)) {
          setQuadA(a);
          setQuadB(b);
          setQuadC(c);
          setError(null);
          setSolution(solveQuadraticEquation(a, b, c));
        }
      }
    }
  }, [initialExpr]);

  const runSolver = () => {
    setError(null);
    try {
      if (mode === 'linear') {
        setSolution(solveLinearEquation(linA, linB, linC, linD));
      } else if (mode === 'quadratic') {
        setSolution(solveQuadraticEquation(quadA, quadB, quadC));
      } else if (mode === 'polynomial') {
        const rawTokens = polyInput.split(',').map((s) => s.trim());
        if (rawTokens.some((t) => t === '')) {
          throw new Error('Remove empty entries between commas in the polynomial coefficients.');
        }
        const coeffs = rawTokens.map((t) => Number(t));
        if (coeffs.some((n) => !Number.isFinite(n))) {
          throw new Error('Every polynomial coefficient must be a valid finite number.');
        }
        if (coeffs.length < 2) {
          throw new Error('Enter at least two comma-separated coefficients.');
        }
        setSolution(solvePolynomialCoefficients(coeffs));
      } else {
        const A = sysA.slice(0, sysSize).map((row) => row.slice(0, sysSize));
        const b = sysB.slice(0, sysSize);
        setSolution(solveLinearSystem(A, b));
      }
    } catch (err) {
      setSolution(null);
      setError(err instanceof Error ? err.message : 'Solver error');
    }
  };

  useEffect(() => {
    runSolver();
  }, [mode]);

  const buildExpressionLabel = () => {
    if (mode === 'linear') return `${linA}x + (${linB}) = ${linC}x + (${linD})`;
    if (mode === 'quadratic') return `${quadA}x^2 + (${quadB})x + (${quadC}) = 0`;
    if (mode === 'polynomial') return `Poly [${polyInput}] = 0`;
    return `${sysSize}x${sysSize} Linear System`;
  };

  const handleSave = async () => {
    if (!solution) return;
    await onSaveCalculation({
      module: 'equations',
      title: `Equation Solver (${mode})`,
      expression: buildExpressionLabel(),
      latex: solution.latexResult,
      result: solution.summary,
      isExact: solution.kind === 'exact',
      steps: solution.steps.map((s) => `${s.title}: ${s.explanation}`),
      collectionId: collectionId || undefined,
    });
    setSaveNotice('Solution saved to calculation history.');
    setTimeout(() => setSaveNotice(null), 2500);
  };

  const plotConfig = (() => {
    if (!solution) return null;
    if (mode === 'system' && sysSize === 2) {
      // Plot both 2x2 lines
      const xs = [-10, 10];
      const traces: Data[] = [];
      for (let i = 0; i < 2; i++) {
        const a = sysA[i][0];
        const b = sysA[i][1];
        const c = sysB[i];
        if (Math.abs(b) > 1e-9) {
          traces.push({
            x: xs,
            y: xs.map((x) => (c - a * x) / b),
            type: 'scatter',
            mode: 'lines',
            name: `${a}x + ${b}y = ${c}`,
            line: { width: 2.5, color: i === 0 ? '#6D28D9' : '#4F46E5' },
          });
        }
      }
      if (solution.numericRoots && solution.numericRoots.length === 2) {
        const [xVal, yVal] = solution.numericRoots;
        if (Number.isFinite(xVal) && Number.isFinite(yVal)) {
          traces.push({
            x: [xVal],
            y: [yVal],
            type: 'scatter',
            mode: 'markers',
            name: 'Solution',
            marker: { color: '#DC2626', size: 10 },
          });
        }
      }
      return traces;
    }

    if (solution.plotData) {
      const traces: Data[] = [
        {
          x: solution.plotData.x,
          y: solution.plotData.y,
          type: 'scatter',
          mode: 'lines',
          name: 'f(x)',
          line: { color: '#6D28D9', width: 2.5 },
        },
      ];
      if (solution.plotData.rootPoints.length > 0) {
        traces.push({
          x: solution.plotData.rootPoints.map((p) => p.x),
          y: solution.plotData.rootPoints.map((p) => p.y),
          type: 'scatter',
          mode: 'markers',
          name: 'Real Roots',
          marker: { color: '#DC2626', size: 10 },
        });
      }
      return traces;
    }
    return null;
  })();

  const plotLayout: Partial<Layout> = {
    xaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#94A3B8', zerolinewidth: 1.5 },
    yaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#94A3B8', zerolinewidth: 1.5 },
    legend: { orientation: 'h', y: 1.12 },
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Input Controls */}
      <div className="lg:col-span-5 rounded-xl border border-violet-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-950">Equation Solver</h2>
          <p className="text-xs text-slate-500">
            Compute exact symbolic roots, complex conjugates, or Gaussian elimination steps.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-violet-50 p-1">
          {(
            [
              { id: 'linear', label: 'Linear' },
              { id: 'quadratic', label: 'Quadratic' },
              { id: 'polynomial', label: 'Polynomial' },
              { id: 'system', label: 'Systems' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`rounded-md py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                mode === tab.id ? 'bg-white text-violet-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mode === 'linear' && (
          <div className="space-y-4">
            <div className="text-xs font-medium text-slate-600">
              Form: <span className="font-mono">a·x + b = c·x + d</span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'a', val: linA, set: setLinA },
                { label: 'b', val: linB, set: setLinB },
                { label: 'c', val: linC, set: setLinC },
                { label: 'd', val: linD, set: setLinD },
              ].map((f) => (
                <div key={f.label}>
                  <label className="block font-mono text-xs text-slate-600">{f.label}</label>
                  <input
                    type="number"
                    step="any"
                    value={f.val}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      f.set(Number.isFinite(v) ? v : 0);
                    }}
                    className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {mode === 'quadratic' && (
          <div className="space-y-4">
            <div className="text-xs font-medium text-slate-600">
              Form: <span className="font-mono">a·x² + b·x + c = 0</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: 'a', val: quadA, set: setQuadA },
                { label: 'b', val: quadB, set: setQuadB },
                { label: 'c', val: quadC, set: setQuadC },
              ].map((f) => (
                <div key={f.label}>
                  <label className="block font-mono text-xs text-slate-600">{f.label}</label>
                  <input
                    type="number"
                    step="any"
                    value={f.val}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      f.set(Number.isFinite(v) ? v : 0);
                    }}
                    className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 font-mono text-sm"
                  />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setQuadA(1);
                  setQuadB(-5);
                  setQuadC(6);
                  setError(null);
                  setSolution(solveQuadraticEquation(1, -5, 6));
                }}
                className="rounded border border-violet-200 px-2.5 py-1 text-[11px] font-medium text-violet-800 hover:bg-violet-50 cursor-pointer"
              >
                Real Roots (x²−5x+6)
              </button>
              <button
                type="button"
                onClick={() => {
                  setQuadA(1);
                  setQuadB(2);
                  setQuadC(5);
                  setError(null);
                  setSolution(solveQuadraticEquation(1, 2, 5));
                }}
                className="rounded border border-violet-200 px-2.5 py-1 text-[11px] font-medium text-violet-800 hover:bg-violet-50 cursor-pointer"
              >
                Complex Roots (x²+2x+5)
              </button>
            </div>
          </div>
        )}

        {mode === 'polynomial' && (
          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-700">
              Coefficients (highest power to constant, up to degree 6)
            </label>
            <input
              type="text"
              value={polyInput}
              onChange={(e) => setPolyInput(e.target.value)}
              placeholder="e.g., 1, -6, 11, -6 for x³ - 6x² + 11x - 6"
              className="w-full rounded-lg border border-violet-200 px-3 py-2 font-mono text-sm"
            />
            <p className="text-[11px] text-slate-500">
              Example: <span className="font-mono">1, 0, -5, 0, 4</span> represents x⁴ − 5x² + 4 = 0.
            </p>
          </div>
        )}

        {mode === 'system' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">System Size</span>
              <div className="flex rounded-md bg-violet-50 p-0.5">
                {([2, 3] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => setSysSize(sz)}
                    className={`rounded px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      sysSize === sz ? 'bg-white text-violet-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 overflow-x-auto pb-1">
              {Array.from({ length: sysSize }).map((_, r) => (
                <div key={r} className="flex items-center gap-1.5 min-w-max">
                  {Array.from({ length: sysSize }).map((__, c) => (
                    <div key={c} className="flex items-center gap-1">
                      <input
                        type="number"
                        step="any"
                        value={sysA[r][c]}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          const v = Number.isFinite(raw) ? raw : 0;
                          setSysA((prev) =>
                            prev.map((row, ri) =>
                              ri === r ? row.map((cell, ci) => (ci === c ? v : cell)) : row
                            )
                          );
                        }}
                        className="w-14 rounded border border-violet-200 px-2 py-1.5 font-mono text-xs text-center"
                      />
                      <span className="font-mono text-xs text-slate-500">
                        {['x', 'y', 'z'][c]}
                        {c < sysSize - 1 ? '+' : '='}
                      </span>
                    </div>
                  ))}
                  <input
                    type="number"
                    step="any"
                    value={sysB[r]}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      const v = Number.isFinite(raw) ? raw : 0;
                      setSysB((prev) => prev.map((val, ri) => (ri === r ? v : val)));
                    }}
                    className="w-16 rounded border border-indigo-200 bg-indigo-50/40 px-2 py-1.5 font-mono text-xs text-center"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={runSolver}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
        >
          <Play className="h-3.5 w-3.5" />
          <span>Solve Equation</span>
        </button>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}
      </div>

      {/* Step-by-step & Graph Results */}
      <div className="lg:col-span-7 space-y-5">
        {solution && (
          <div className="rounded-xl border border-violet-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-violet-100 pb-4">
              <div>
                <div className="text-xs font-semibold text-violet-700">
                  {solution.kind === 'exact'
                    ? 'Exact Symbolic / Rational Solution'
                    : solution.kind === 'numerical'
                    ? 'Numerical Approximation'
                    : 'Special Solution Case'}
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-slate-950">
                  {solution.summary}
                </h3>
                <div className="mt-2 overflow-x-auto text-sm text-indigo-950">
                  <MathLatex math={solution.latexResult} />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={collectionId}
                  onChange={(e) => setCollectionId(e.target.value)}
                  className="rounded-md border border-violet-200 bg-white px-2 py-1.5 text-xs"
                >
                  <option value="">No collection</option>
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void handleSave()}
                  className="inline-flex items-center gap-1 rounded-md bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportCalculationsAsText([
                      {
                        id: 'tmp',
                        userId: '',
                        module: 'equations',
                        title: `Equation (${mode})`,
                        expression: buildExpressionLabel(),
                        result: solution.summary,
                        isExact: solution.kind === 'exact',
                        steps: solution.steps.map((s) => `${s.title}: ${s.explanation}`),
                        createdAt: new Date().toISOString(),
                      },
                    ])
                  }
                  className="rounded-md border border-violet-200 p-1.5 text-slate-600 hover:bg-violet-50 cursor-pointer"
                  title="Export TXT"
                >
                  <FileText className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportCalculationsAsPDF([
                      {
                        id: 'tmp',
                        userId: '',
                        module: 'equations',
                        title: `Equation (${mode})`,
                        expression: buildExpressionLabel(),
                        result: solution.summary,
                        isExact: solution.kind === 'exact',
                        steps: solution.steps.map((s) => `${s.title}: ${s.explanation}`),
                        createdAt: new Date().toISOString(),
                      },
                    ])
                  }
                  className="rounded-md border border-violet-200 p-1.5 text-slate-600 hover:bg-violet-50 cursor-pointer"
                  title="Export PDF"
                >
                  <Download className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {saveNotice && (
              <div className="rounded-md bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
                {saveNotice}
              </div>
            )}

            {/* Step-by-Step Explanations */}
            {solution.steps.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-display text-sm font-semibold text-slate-900">
                  Step-by-Step Derivation
                </h4>
                <div className="divide-y divide-violet-100 rounded-lg border border-violet-100 bg-violet-50/30">
                  {solution.steps.map((step, i) => (
                    <div key={i} className="p-3.5">
                      <div className="text-xs font-semibold text-violet-800">
                        {i + 1}. {step.title}
                      </div>
                      <div className="mt-1.5 overflow-x-auto text-sm text-slate-950">
                        <MathLatex math={step.latex} />
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{step.explanation}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Root Plot */}
            {plotConfig && plotConfig.length > 0 && (
              <div className="h-[280px] w-full border-t border-violet-100 pt-4">
                <PlotlyChart data={plotConfig} layout={plotLayout} className="h-full w-full" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
