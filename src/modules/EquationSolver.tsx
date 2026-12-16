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
