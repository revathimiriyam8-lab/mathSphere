import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Save } from 'lucide-react';
import type { Data, Layout, Shape } from 'plotly.js';
import { MathLatex } from '../components/MathLatex';
import { PlotlyChart, type PlotlyChartHandle } from '../components/PlotlyChart';
import {
  analyzeDerivativeAndTangent,
  analyzeNumericalLimit,
  computeDefiniteIntegral,
  expressionToLatex,
  formatNumber,
  sampleCartesian,
} from '../lib/mathEngine';
import type { CalculationRecord, StudyCollection } from '../types/math';

interface CalculusLabProps {
  initialExpr?: string;
  collections: StudyCollection[];
  onSaveCalculation: (record: Omit<CalculationRecord, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
}

type CalcMode = 'derivatives' | 'integrals' | 'limits';

export function CalculusLab({ initialExpr, collections, onSaveCalculation }: CalculusLabProps) {
  const chartRef = useRef<PlotlyChartHandle>(null);
  const [mode, setMode] = useState<CalcMode>('derivatives');
  const [expr, setExpr] = useState(initialExpr || 'x^3 - 3*x');
  const [collectionId, setCollectionId] = useState('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Derivative & Tangent state
  const [x0, setX0] = useState(1.25);
  const [domainRange, setDomainRange] = useState<[number, number]>([-4, 4]);

  // Integral state
  const [intA, setIntA] = useState(0);
  const [intB, setIntB] = useState(2);
  const [subN, setSubN] = useState(10);
  const [quadMethod, setQuadMethod] = useState<
    'left' | 'right' | 'midpoint' | 'trapezoid' | 'simpson'
  >('midpoint');

  // Limit state
  const [limitExpr, setLimitExpr] = useState('sin(x) / x');
  const [limitC, setLimitC] = useState(0);

  useEffect(() => {
    if (initialExpr) setExpr(initialExpr);
  }, [initialExpr]);

  const derivAnalysis = useMemo(() => {
    if (mode !== 'derivatives') return { data: null, error: null };
    try {
      return {
        data: analyzeDerivativeAndTangent(expr, x0, domainRange[0], domainRange[1]),
        error: null,
      };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Derivative error' };
    }
  }, [mode, expr, x0, domainRange]);

  const integralAnalysis = useMemo(() => {
    if (mode !== 'integrals') return { data: null, error: null };
    try {
      return {
        data: computeDefiniteIntegral(expr, intA, intB, subN, quadMethod),
        error: null,
      };
    } catch (err) {
      return { data: null, error: err instanceof Error ? err.message : 'Integral error' };
    }
  }, [mode, expr, intA, intB, subN, quadMethod]);

  const limitAnalysis = useMemo(() => {
    if (mode !== 'limits') return { data: null, plot: null, error: null };
    try {
      const lim = analyzeNumericalLimit(limitExpr, limitC);
      const sampled = sampleCartesian(limitExpr, limitC - 3, limitC + 3, {}, 300);
      return { data: lim, plot: sampled, error: null };
    } catch (err) {
      return { data: null, plot: null, error: err instanceof Error ? err.message : 'Limit error' };
    }
  }, [mode, limitExpr, limitC]);

  const plotlySpec = useMemo<{ data: Data[]; layout: Partial<Layout> }>(() => {
    if (mode === 'derivatives' && derivAnalysis.data) {
      const d = derivAnalysis.data;
      return {
        data: [
          {
            x: d.xs,
            y: d.ys,
            type: 'scatter',
            mode: 'lines',
            name: 'f(x)',
            line: { color: '#6D28D9', width: 2.75 },
          },
          {
            x: d.xs,
            y: d.dys,
            type: 'scatter',
            mode: 'lines',
            name: "f'(x)",
            line: { color: '#4F46E5', width: 2, dash: 'dash' },
          },
          {
            x: d.xs,
            y: d.tangentYs,
            type: 'scatter',
            mode: 'lines',
            name: `Tangent at x₀=${x0}`,
            line: { color: '#0EA5E9', width: 2 },
          },
          {
            x: [x0],
            y: [d.fAtX0],
            type: 'scatter',
            mode: 'markers',
            name: '(x₀, f(x₀))',
            marker: { color: '#DC2626', size: 9 },
          },
        ],
        layout: {
          xaxis: { range: domainRange, gridcolor: '#EDE9FE', zerolinecolor: '#94A3B8' },
          yaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#94A3B8' },
          legend: { orientation: 'h', y: 1.12 },
        },
      };
    }

    if (mode === 'integrals' && integralAnalysis.data) {
      const res = integralAnalysis.data;
      const shapes: Partial<Shape>[] =
        quadMethod === 'left' || quadMethod === 'right' || quadMethod === 'midpoint'
          ? res.rectangles.map((rect) => ({
              type: 'rect',
              x0: rect.x0,
              x1: rect.x1,
              y0: 0,
              y1: rect.height,
              fillcolor: 'rgba(109, 40, 217, 0.14)',
              line: { color: '#6D28D9', width: 1 },
            }))
          : [];

      return {
        data: [
          {
            x: res.curveX,
            y: res.curveY,
            type: 'scatter',
            mode: 'lines',
            name: 'f(x)',
            fill: 'tozeroy',
            fillcolor: 'rgba(79, 70, 229, 0.14)',
            line: { color: '#4F46E5', width: 2.75 },
          },
        ],
        layout: {
          shapes,
          xaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#94A3B8', title: { text: 'x' } },
          yaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#94A3B8', title: { text: 'f(x)' } },
          legend: { orientation: 'h', y: 1.12 },
        },
      };
    }

    if (mode === 'limits' && limitAnalysis.data && limitAnalysis.plot) {
      const traces: Data[] = [
        {
          x: limitAnalysis.plot.x,
          y: limitAnalysis.plot.y,
          type: 'scatter',
          mode: 'lines',
          name: 'f(x)',
          line: { color: '#6D28D9', width: 2.5 },
        },
      ];
      if (limitAnalysis.data.exists && limitAnalysis.data.leftEstimate !== null) {
        traces.push({
          x: [limitC],
          y: [limitAnalysis.data.leftEstimate],
          type: 'scatter',
          mode: 'markers',
          name: 'Limit point',
          marker: { color: '#FFFFFF', size: 10, line: { color: '#DC2626', width: 2.5 } },
        });
      }
      return {
        data: traces,
        layout: {
          xaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#94A3B8' },
          yaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#94A3B8' },
          legend: { orientation: 'h', y: 1.12 },
        },
      };
    }

    return { data: [], layout: {} };
  }, [mode, derivAnalysis, integralAnalysis, limitAnalysis, x0, domainRange, quadMethod, limitC]);

  const activeError =
    mode === 'derivatives'
      ? derivAnalysis.error
      : mode === 'integrals'
      ? integralAnalysis.error
      : limitAnalysis.error;

  const canSave =
    mode === 'derivatives'
      ? Boolean(derivAnalysis.data)
      : mode === 'integrals'
      ? Boolean(integralAnalysis.data)
      : Boolean(limitAnalysis.data);

  const handleSave = async () => {
    if (!canSave) return;
    if (mode === 'derivatives' && derivAnalysis.data) {
      await onSaveCalculation({
        module: 'calculus',
        title: `Derivative & Tangent at x₀=${x0}`,
        expression: `d/dx (${expr})`,
        latex: derivAnalysis.data.derivativeLatex,
        result: `f'(${x0}) = ${formatNumber(derivAnalysis.data.slopeAtX0, 6)}`,
        isExact: false,
        collectionId: collectionId || undefined,
      });
    } else if (mode === 'integrals' && integralAnalysis.data) {
      await onSaveCalculation({
        module: 'calculus',
        title: `Definite Integral [${intA}, ${intB}]`,
        expression: `∫(${expr}) dx from ${intA} to ${intB}`,
        result: `Simpson ≈ ${formatNumber(integralAnalysis.data.simpson, 6)}`,
        isExact: false,
        collectionId: collectionId || undefined,
      });
    } else if (mode === 'limits' && limitAnalysis.data) {
      await onSaveCalculation({
        module: 'calculus',
        title: `Limit as x → ${limitC}`,
        expression: `lim(x→${limitC}) ${limitExpr}`,
        result: limitAnalysis.data.summary,
        isExact: false,
        collectionId: collectionId || undefined,
      });
    } else {
      return;
    }
    setSaveNotice('Calculus record saved to IndexedDB.');
    setTimeout(() => setSaveNotice(null), 2400);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-violet-200 bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-950">Calculus Lab</h2>
          <p className="text-xs text-slate-500">
            Symbolic derivatives, tangent lines, Riemann/Simpson integration, and numerical limit convergence.
          </p>
        </div>

        <div className="flex flex-wrap rounded-lg bg-violet-100/70 p-1">
          {(
            [
              { id: 'derivatives', label: 'Derivatives & Tangents' },
              { id: 'integrals', label: 'Integrals & Area' },
              { id: 'limits', label: 'Limits' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                mode === t.id ? 'bg-white text-violet-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="lg:col-span-5 rounded-xl border border-violet-200 bg-white p-5 space-y-5">
          {mode !== 'limits' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700">Function f(x)</label>
              <input
                type="text"
                value={expr}
                onChange={(e) => setExpr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 font-mono text-sm focus:border-violet-600 focus:outline-none"
              />
              <div className="mt-2 overflow-x-auto text-xs text-indigo-950">
                <MathLatex math={`f(x) = ${expressionToLatex(expr)}`} />
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {['x^3 - 3*x', 'sin(x) + 0.5*x', 'exp(-x^2)', 'x^2 + 1'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setExpr(preset)}
                    className="rounded border border-violet-200 px-2 py-0.5 font-mono text-[11px] text-violet-800 hover:bg-violet-50 cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700">Expression f(x)</label>
              <input
                type="text"
                value={limitExpr}
                onChange={(e) => setLimitExpr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 font-mono text-sm focus:border-violet-600 focus:outline-none"
              />
              <div className="mt-2 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setLimitExpr('sin(x) / x');
                    setLimitC(0);
                  }}
                  className="rounded border border-violet-200 px-2 py-0.5 font-mono text-[11px] text-violet-800 hover:bg-violet-50 cursor-pointer"
                >
                  sin(x)/x at 0
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLimitExpr('(x^2 - 4) / (x - 2)');
                    setLimitC(2);
                  }}
                  className="rounded border border-violet-200 px-2 py-0.5 font-mono text-[11px] text-violet-800 hover:bg-violet-50 cursor-pointer"
                >
                  (x²-4)/(x-2) at 2
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLimitExpr('1 / x');
                    setLimitC(0);
                  }}
                  className="rounded border border-violet-200 px-2 py-0.5 font-mono text-[11px] text-violet-800 hover:bg-violet-50 cursor-pointer"
                >
                  1/x at 0
                </button>
              </div>
            </div>
          )}

          {/* Derivative Controls */}
          {mode === 'derivatives' && (
            <div className="space-y-4 border-t border-violet-100 pt-4">
              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>Tangent Point x₀</span>
                  <span className="font-mono font-semibold text-violet-800 tabular-nums">
                    {x0.toFixed(2)}
                  </span>
                </div>
                <input
                  type="range"
                  min={domainRange[0]}
                  max={domainRange[1]}
                  step={0.05}
                  value={x0}
                  onChange={(e) => setX0(Number(e.target.value))}
                  className="mt-2 w-full accent-violet-700"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-600">x Min</label>
                  <input
                    type="number"
                    value={domainRange[0]}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      const minVal = Number.isFinite(raw) ? raw : -4;
                      setDomainRange([minVal, domainRange[1]]);
                      if (x0 < minVal && minVal < domainRange[1]) setX0(minVal);
                    }}
                    className="mt-1 w-full rounded border border-violet-200 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600">x Max</label>
                  <input
                    type="number"
                    value={domainRange[1]}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      const maxVal = Number.isFinite(raw) ? raw : 4;
                      setDomainRange([domainRange[0], maxVal]);
                      if (x0 > maxVal && domainRange[0] < maxVal) setX0(maxVal);
                    }}
                    className="mt-1 w-full rounded border border-violet-200 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
              </div>

              {derivAnalysis.error && (
                <div className="rounded-md bg-rose-50 p-2.5 text-xs text-rose-800">
                  {derivAnalysis.error}
                </div>
              )}

              {derivAnalysis.data && (
                <div className="space-y-2 rounded-lg bg-violet-50/50 p-4 text-xs">
                  <div>
                    <span className="font-semibold text-violet-800">Symbolic First Derivative:</span>
                    <div className="mt-1 overflow-x-auto text-sm">
                      <MathLatex math={`f'(x) = ${derivAnalysis.data.derivativeLatex}`} />
                    </div>
                  </div>
                  <div>
                    <span className="font-semibold text-indigo-800">Second Derivative:</span>
                    <div className="mt-1 overflow-x-auto text-sm">
                      <MathLatex math={`f''(x) = ${derivAnalysis.data.secondDerivativeLatex}`} />
                    </div>
                  </div>
                  <div className="border-t border-violet-200 pt-2">
                    <div className="font-mono text-slate-800">
                      f({x0.toFixed(2)}) = {formatNumber(derivAnalysis.data.fAtX0, 5)} · Slope ={' '}
                      {formatNumber(derivAnalysis.data.slopeAtX0, 5)}
                    </div>
                    <div className="mt-1 overflow-x-auto text-indigo-950">
                      <MathLatex math={`\\text{Tangent: } ${derivAnalysis.data.tangentLatex}`} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Integral Controls */}
          {mode === 'integrals' && (
            <div className="space-y-4 border-t border-violet-100 pt-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Lower bound a</label>
                  <input
                    type="number"
                    step="0.5"
                    value={intA}
                    onChange={(e) => setIntA(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-violet-200 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Upper bound b</label>
                  <input
                    type="number"
                    step="0.5"
                    value={intB}
                    onChange={(e) => setIntB(Number(e.target.value))}
                    className="mt-1 w-full rounded border border-violet-200 px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>Subintervals (n)</span>
                  <span className="font-mono font-semibold text-violet-800 tabular-nums">{subN}</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={60}
                  step={1}
                  value={subN}
                  onChange={(e) => setSubN(Number(e.target.value))}
                  className="mt-2 w-full accent-violet-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Rectangle / Quadrature Visualization
                </label>
                <select
                  value={quadMethod}
                  onChange={(e) =>
                    setQuadMethod(
                      e.target.value as 'left' | 'right' | 'midpoint' | 'trapezoid' | 'simpson'
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-xs"
                >
                  <option value="left">Left Riemann Sum</option>
                  <option value="right">Right Riemann Sum</option>
                  <option value="midpoint">Midpoint Riemann Sum</option>
                  <option value="trapezoid">Trapezoidal Rule (Area Shading)</option>
                  <option value="simpson">Simpson’s Rule (Area Shading)</option>
                </select>
              </div>

              {integralAnalysis.error && (
                <div className="rounded-md bg-rose-50 p-2.5 text-xs text-rose-800">
                  {integralAnalysis.error}
                </div>
              )}

              {integralAnalysis.data && (
                <div className="divide-y divide-violet-100 rounded-lg border border-violet-200 bg-violet-50/40 p-3 text-xs">
                  <div className="pb-1.5 font-semibold text-violet-800">
                    Numerical Quadrature Approximations
                  </div>
                  {[
                    ['Left Riemann', integralAnalysis.data.leftRiemann],
                    ['Right Riemann', integralAnalysis.data.rightRiemann],
                    ['Midpoint Rule', integralAnalysis.data.midpoint],
                    ['Trapezoidal Rule', integralAnalysis.data.trapezoidal],
                    ["Simpson's Rule", integralAnalysis.data.simpson],
                  ].map(([label, val]) => (
                    <div key={String(label)} className="flex justify-between py-1.5">
                      <span className="text-slate-600">{label}</span>
                      <span className="font-mono font-bold text-indigo-950 tabular-nums">
                        {formatNumber(Number(val), 7)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Limit Controls */}
          {mode === 'limits' && (
            <div className="space-y-4 border-t border-violet-100 pt-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Approach Point c</label>
                <input
                  type="number"
                  step="0.5"
                  value={limitC}
                  onChange={(e) => setLimitC(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 font-mono text-sm"
                />
              </div>

              {limitAnalysis.error && (
                <div className="rounded-md bg-rose-50 p-2.5 text-xs text-rose-800">
                  {limitAnalysis.error}
                </div>
              )}

              {limitAnalysis.data && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 p-3 text-xs font-semibold text-indigo-950">
                    {limitAnalysis.data.summary}
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-[11px]">
                    <div className="rounded-lg border border-violet-100 p-2.5">
                      <div className="font-semibold text-slate-700 mb-1">Left (x → c⁻)</div>
                      {limitAnalysis.data.leftApproach.map((r, i) => (
                        <div key={i} className="flex justify-between font-mono tabular-nums py-0.5">
                          <span className="text-slate-500">{r.x.toFixed(5)}</span>
                          <span className="text-violet-900 font-semibold">
                            {r.fx !== null ? formatNumber(r.fx, 6) : 'Undef'}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="rounded-lg border border-violet-100 p-2.5">
                      <div className="font-semibold text-slate-700 mb-1">Right (x → c⁺)</div>
                      {limitAnalysis.data.rightApproach.map((r, i) => (
                        <div key={i} className="flex justify-between font-mono tabular-nums py-0.5">
                          <span className="text-slate-500">{r.x.toFixed(5)}</span>
                          <span className="text-indigo-900 font-semibold">
                            {r.fx !== null ? formatNumber(r.fx, 6) : 'Undef'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Save Footer */}
          <div className="flex items-center justify-between gap-2 border-t border-violet-100 pt-3">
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
              disabled={!canSave}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Result</span>
            </button>
          </div>
          {saveNotice && (
            <div className="text-xs font-medium text-emerald-700">{saveNotice}</div>
          )}
        </div>

        {/* Visualization Canvas */}
        <div className="lg:col-span-7 rounded-xl border border-violet-200 bg-white p-5 flex flex-col">
          <div className="flex items-center justify-between border-b border-violet-100 pb-3 mb-3">
            <h3 className="font-display text-sm font-semibold text-slate-950">
              {mode === 'derivatives'
                ? 'Curve, Derivative & Tangent Line'
                : mode === 'integrals'
                ? 'Area Under Curve & Quadrature Partitions'
                : 'Behavior Near Limit Point'}
            </h3>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={Boolean(activeError)}
                onClick={() => void chartRef.current?.exportImage('png', `calculus-${mode}`)}
                className="inline-flex items-center gap-1 rounded border border-violet-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-violet-50 disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-violet-700" />
                <span>PNG</span>
              </button>
              <button
                type="button"
                disabled={Boolean(activeError)}
                onClick={() => void chartRef.current?.exportImage('svg', `calculus-${mode}`)}
                className="inline-flex items-center gap-1 rounded border border-violet-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-violet-50 disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-violet-700" />
                <span>SVG</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[430px]">
            {activeError ? (
              <div className="flex h-full min-h-[430px] items-center justify-center rounded-lg border border-dashed border-rose-200 bg-rose-50/40 p-6 text-center text-xs font-medium text-rose-800">
                {activeError}
              </div>
            ) : (
              <PlotlyChart
                ref={chartRef}
                data={plotlySpec.data}
                layout={plotlySpec.layout}
                className="h-full w-full min-h-[430px]"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
