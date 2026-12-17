import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Data, Layout } from 'plotly.js';
import { PlotlyChart, type PlotlyChartHandle } from '../components/PlotlyChart';
import { MathLatex } from '../components/MathLatex';
import {
  compileFunctionExpression,
  expressionToLatex,
  findCartesianIntersections,
  formatNumber,
  sampleCartesian,
  sampleParametric,
  samplePolar,
  type IntersectionPoint,
} from '../lib/mathEngine';
import type {
  GraphEquationItem,
  GraphParameterItem,
  LocalUser,
  SavedGraph,
  StudyCollection,
} from '../types/math';

interface GraphingCalculatorProps {
  user: LocalUser;
  initialGraph?: SavedGraph;
  initialExpr?: string;
  collections: StudyCollection[];
  onSaveGraph: (graph: Omit<SavedGraph, 'id' | 'userId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<void>;
}

const PALETTE = ['#6D28D9', '#4F46E5', '#0EA5E9', '#059669', '#D97706', '#DC2626'];

export function GraphingCalculator({
  user,
  initialGraph,
  initialExpr,
  collections,
  onSaveGraph,
}: GraphingCalculatorProps) {
  const chartRef = useRef<PlotlyChartHandle>(null);

  const [title, setTitle] = useState(initialGraph?.title || 'Function Exploration');
  const [editingId, setEditingId] = useState<string | undefined>(initialGraph?.id);
  const [collectionId, setCollectionId] = useState<string>(initialGraph?.collectionId || '');
  const [equations, setEquations] = useState<GraphEquationItem[]>(
    initialGraph?.equations || [
      {
        id: 'eq_1',
        type: 'cartesian',
        expression: initialExpr || 'a * sin(b * x)',
        color: '#6D28D9',
        visible: true,
        lineStyle: 'solid',
      },
      {
        id: 'eq_2',
        type: 'cartesian',
        expression: '0.5 * x',
        color: '#4F46E5',
        visible: true,
        lineStyle: 'solid',
      },
    ]
  );

  const [parameters, setParameters] = useState<GraphParameterItem[]>(
    initialGraph?.parameters || [
      { name: 'a', value: 2, min: -5, max: 5, step: 0.1 },
      { name: 'b', value: 1.5, min: 0.2, max: 6, step: 0.1 },
    ]
  );

  const [xRange, setXRange] = useState<[number, number]>(initialGraph?.xRange || [-8, 8]);
  const [yRange, setYRange] = useState<[number, number]>(initialGraph?.yRange || [-5, 5]);
  const [showGrid, setShowGrid] = useState(user.preferences.showGrid);
  const [inspectXInput, setInspectXInput] = useState<string>('1');
  const inspectX = Number.isFinite(Number(inspectXInput)) && inspectXInput.trim() !== '' ? Number(inspectXInput) : 0;
  const [hoverPoint, setHoverPoint] = useState<{ x: number; y: number; name?: string } | null>(null);
  const [animatingParam, setAnimatingParam] = useState<string | null>(null);
  const [newParamName, setNewParamName] = useState('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  useEffect(() => {
    if (initialGraph) {
      setTitle(initialGraph.title);
      setEditingId(initialGraph.id);
      setCollectionId(initialGraph.collectionId || '');
      setEquations(initialGraph.equations);
      setParameters(initialGraph.parameters);
      setXRange(initialGraph.xRange);
      setYRange(initialGraph.yRange);
    }
  }, [initialGraph]);

  useEffect(() => {
    if (initialExpr && !initialGraph) {
      setEquations([
        {
          id: 'eq_preset',
          type: 'cartesian',
          expression: initialExpr,
          color: '#6D28D9',
          visible: true,
          lineStyle: 'solid',
        },
      ]);
    }
  }, [initialExpr, initialGraph]);

  // Parameter animation timer
  useEffect(() => {
    if (!animatingParam) return;
    const timer = window.setInterval(() => {
      setParameters((prev) =>
        prev.map((p) => {
          if (p.name !== animatingParam) return p;
          let next = p.value + p.step;
          if (next > p.max) next = p.min;
          return { ...p, value: Number(next.toFixed(3)) };
        })
      );
    }, 90);
    return () => window.clearInterval(timer);
  }, [animatingParam]);

  const paramMap = useMemo(() => {
    const m: Record<string, number> = {};
    parameters.forEach((p) => {
      m[p.name] = p.value;
    });
    return m;
  }, [parameters]);

  const { traces, errors, intersections, inspectedValues } = useMemo(() => {
    const plotTraces: Data[] = [];
    const eqErrors: Record<string, string> = {};
    const activeCartesian: GraphEquationItem[] = [];

    equations.forEach((eq) => {
      if (!eq.visible) return;
      try {
        if (eq.type === 'cartesian') {
          const { x, y } = sampleCartesian(eq.expression, xRange[0], xRange[1], paramMap, 480);
          activeCartesian.push(eq);
          plotTraces.push({
            x,
            y,
            type: 'scatter',
            mode: 'lines',
            name: `y = ${eq.expression}`,
            line: { color: eq.color, width: 2.5, dash: eq.lineStyle },
          });
        } else if (eq.type === 'parametric') {
          const tMin = eq.tMin ?? 0;
          const tMax = eq.tMax ?? 2 * Math.PI;
          if (!Number.isFinite(tMin) || !Number.isFinite(tMax) || tMin >= tMax) {
            throw new Error('Parameter domain t Min must be strictly less than t Max.');
          }
          const { x, y } = sampleParametric(
            eq.expression,
            eq.expressionY || 'sin(t)',
            tMin,
            tMax,
            paramMap,
            480
          );
          plotTraces.push({
            x,
            y,
            type: 'scatter',
            mode: 'lines',
            name: `(${eq.expression}, ${eq.expressionY || 'sin(t)'})`,
            line: { color: eq.color, width: 2.5, dash: eq.lineStyle },
          });
        } else {
          const thMin = eq.tMin ?? 0;
          const thMax = eq.tMax ?? 2 * Math.PI;
          if (!Number.isFinite(thMin) || !Number.isFinite(thMax) || thMin >= thMax) {
            throw new Error('Angle domain θ Min must be strictly less than θ Max.');
          }
          const { x, y } = samplePolar(eq.expression, thMin, thMax, paramMap, 500);
          plotTraces.push({
            x,
            y,
            type: 'scatter',
            mode: 'lines',
            name: `r = ${eq.expression}`,
            line: { color: eq.color, width: 2.5, dash: eq.lineStyle },
          });
        }
      } catch (err) {
        eqErrors[eq.id] = err instanceof Error ? err.message : 'Invalid equation';
      }
    });

    // Compute intersections between pairs of active Cartesian functions
    const foundIntersections: IntersectionPoint[] = [];
    for (let i = 0; i < activeCartesian.length; i++) {
      for (let j = i + 1; j < activeCartesian.length; j++) {
        try {
          const pts = findCartesianIntersections(
            activeCartesian[i].expression,
            activeCartesian[j].expression,
            xRange[0],
            xRange[1],
            paramMap
          );
          foundIntersections.push(...pts);
        } catch {
          // ignore pair if invalid
        }
      }
    }

    if (foundIntersections.length > 0) {
      plotTraces.push({
        x: foundIntersections.map((p) => p.x),
        y: foundIntersections.map((p) => p.y),
        type: 'scatter',
        mode: 'markers',
        name: 'Intersections',
        marker: { color: '#DC2626', size: 9, line: { color: '#FFFFFF', width: 2 } },
      });
    }

    // Coordinate inspection marker at inspectX
    const inspected: { expr: string; y: number | null; color: string }[] = [];
    const inspectMarkerX: number[] = [];
    const inspectMarkerY: number[] = [];
    activeCartesian.forEach((eq) => {
      try {
        const fn = compileFunctionExpression(eq.expression, ['x', ...Object.keys(paramMap)]);
        const val = fn({ x: inspectX, ...paramMap });
        if (Number.isFinite(val)) {
          inspected.push({ expr: eq.expression, y: val, color: eq.color });
          inspectMarkerX.push(inspectX);
          inspectMarkerY.push(val);
        } else {
          inspected.push({ expr: eq.expression, y: null, color: eq.color });
        }
      } catch {
        inspected.push({ expr: eq.expression, y: null, color: eq.color });
      }
    });

    if (inspectMarkerX.length > 0) {
      plotTraces.push({
        x: inspectMarkerX,
        y: inspectMarkerY,
        type: 'scatter',
        mode: 'markers',
        name: `Inspect x=${inspectX}`,
        marker: { color: '#0EA5E9', size: 8, symbol: 'diamond', line: { color: '#FFFFFF', width: 1.5 } },
      });
    }

    return {
      traces: plotTraces,
      errors: eqErrors,
      intersections: foundIntersections,
      inspectedValues: inspected,
    };
  }, [equations, xRange, paramMap, inspectX]);

  const layout = useMemo<Partial<Layout>>(
    () => ({
      dragmode: 'pan',
      xaxis: {
        range: xRange,
        showgrid: showGrid,
        gridcolor: '#EDE9FE',
        zerolinecolor: '#94A3B8',
        zerolinewidth: 1.5,
      },
      yaxis: {
        range: yRange,
        showgrid: showGrid,
        gridcolor: '#EDE9FE',
        zerolinecolor: '#94A3B8',
        zerolinewidth: 1.5,
      },
      legend: { orientation: 'h', y: 1.1 },
    }),
    [xRange, yRange, showGrid]
  );

  const zoomBy = (factor: number) => {
    const cx = 0.5 * (xRange[0] + xRange[1]);
    const cy = 0.5 * (yRange[0] + yRange[1]);
    const hx = 0.5 * (xRange[1] - xRange[0]) * factor;
    const hy = 0.5 * (yRange[1] - yRange[0]) * factor;
    setXRange([Number((cx - hx).toFixed(3)), Number((cx + hx).toFixed(3))]);
    setYRange([Number((cy - hy).toFixed(3)), Number((cy + hy).toFixed(3))]);
  };

  const addEquation = (type: GraphEquationItem['type']) => {
    const color = PALETTE[equations.length % PALETTE.length];
    const item: GraphEquationItem =
      type === 'cartesian'
        ? { id: `eq_${Date.now()}`, type, expression: 'cos(x)', color, visible: true, lineStyle: 'solid' }
        : type === 'parametric'
        ? {
            id: `eq_${Date.now()}`,
            type,
            expression: '3 * cos(t)',
            expressionY: '3 * sin(2 * t)',
            color,
            visible: true,
            lineStyle: 'solid',
            tMin: 0,
            tMax: 6.283,
          }
        : {
            id: `eq_${Date.now()}`,
            type,
            expression: '2 * sin(4 * theta)',
            color,
            visible: true,
            lineStyle: 'solid',
            tMin: 0,
            tMax: 6.283,
          };
    setEquations((prev) => [...prev, item]);
  };

  const addParameter = () => {
    const clean = newParamName.trim().replace(/[^a-zA-Z]/g, '').slice(0, 4);
    if (!clean || clean === 'x' || clean === 't' || parameters.some((p) => p.name === clean)) {
      return;
    }
    setParameters((prev) => [...prev, { name: clean, value: 1, min: -5, max: 5, step: 0.1 }]);
    setNewParamName('');
  };

  const resetToNewGraph = () => {
    setEditingId(undefined);
    setTitle('New Function Exploration');
    setCollectionId('');
    setEquations([
      {
        id: `eq_${Date.now()}`,
        type: 'cartesian',
        expression: 'sin(x)',
        color: '#6D28D9',
        visible: true,
        lineStyle: 'solid',
      },
    ]);
    setXRange([-8, 8]);
    setYRange([-5, 5]);
    setSaveNotice(null);
  };

  const handleSave = async (asNew = false) => {
    await onSaveGraph({
      id: asNew ? undefined : editingId,
      title: asNew ? `${title.trim() || 'Untitled Graph'} (Copy)` : title.trim() || 'Untitled Graph',
      equations,
      parameters,
      xRange,
      yRange,
      collectionId: collectionId || undefined,
    });
    setSaveNotice(asNew ? 'Saved as a new graph in IndexedDB.' : 'Graph saved to IndexedDB.');
    setTimeout(() => setSaveNotice(null), 2500);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Equation & Parameter Dock */}
      <div className="lg:col-span-4 space-y-5">
        <div className="rounded-xl border border-violet-200 bg-white p-5 space-y-4">
          <div className="flex items-end justify-between gap-2">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-medium text-slate-600">Graph Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-violet-200 px-3 py-2 text-sm font-semibold text-slate-900 focus:border-violet-600 focus:outline-none"
              />
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetToNewGraph}
                className="rounded-lg border border-violet-200 px-2.5 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                New Blank
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => addEquation('cartesian')}
              className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>y = f(x)</span>
            </button>
            <button
              type="button"
              onClick={() => addEquation('parametric')}
              className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Parametric</span>
            </button>
            <button
              type="button"
              onClick={() => addEquation('polar')}
              className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-100 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Polar r(θ)</span>
            </button>
          </div>

          {/* Equations List */}
          <div className="space-y-3">
            {equations.map((eq, idx) => (
              <div key={eq.id} className="rounded-lg border border-violet-200 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={eq.color}
                      onChange={(e) =>
                        setEquations((prev) =>
                          prev.map((item) =>
                            item.id === eq.id ? { ...item, color: e.target.value } : item
                          )
                        )
                      }
                      className="h-5 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                    <span className="text-[11px] font-semibold text-slate-600 uppercase">
                      {eq.type} #{idx + 1}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <select
                      value={eq.lineStyle}
                      onChange={(e) =>
                        setEquations((prev) =>
                          prev.map((item) =>
                            item.id === eq.id
                              ? { ...item, lineStyle: e.target.value as GraphEquationItem['lineStyle'] }
                              : item
                          )
                        )
                      }
                      className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px]"
                    >
                      <option value="solid">Solid</option>
                      <option value="dash">Dash</option>
                      <option value="dot">Dot</option>
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        setEquations((prev) =>
                          prev.map((item) =>
                            item.id === eq.id ? { ...item, visible: !item.visible } : item
                          )
                        )
                      }
                      className="p-1 text-slate-500 hover:text-violet-700 cursor-pointer"
                    >
                      {eq.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEquations((prev) => prev.filter((item) => item.id !== eq.id))}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-slate-500 shrink-0">
                    {eq.type === 'cartesian' ? 'y =' : eq.type === 'parametric' ? 'x(t) =' : 'r(θ) ='}
                  </span>
                  <input
                    type="text"
                    value={eq.expression}
                    onChange={(e) =>
                      setEquations((prev) =>
                        prev.map((item) =>
                          item.id === eq.id ? { ...item, expression: e.target.value } : item
                        )
                      )
                    }
                    className="w-full rounded border border-violet-200 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  />
                </div>

                {eq.type === 'parametric' && (
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-500 shrink-0">
                      y(t) =
                    </span>
                    <input
                      type="text"
                      value={eq.expressionY || ''}
                      onChange={(e) =>
                        setEquations((prev) =>
                          prev.map((item) =>
                            item.id === eq.id ? { ...item, expressionY: e.target.value } : item
                          )
                        )
                      }
                      className="w-full rounded border border-violet-200 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  </div>
                )}

                {(eq.type === 'parametric' || eq.type === 'polar') && (
                  <div className="grid grid-cols-2 gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-slate-500 shrink-0">
                        {eq.type === 'polar' ? 'θ min' : 't min'}
                      </span>
                      <input
                        type="number"
                        step="0.5"
                        value={eq.tMin ?? 0}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setEquations((prev) =>
                            prev.map((item) =>
                              item.id === eq.id ? { ...item, tMin: Number.isFinite(v) ? v : 0 } : item
                            )
                          );
                        }}
                        className="w-full rounded border border-violet-200 px-2 py-1 font-mono text-[11px]"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] text-slate-500 shrink-0">
                        {eq.type === 'polar' ? 'θ max' : 't max'}
                      </span>
                      <input
                        type="number"
                        step="0.5"
                        value={eq.tMax ?? 6.283}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setEquations((prev) =>
                            prev.map((item) =>
                              item.id === eq.id
                                ? { ...item, tMax: Number.isFinite(v) ? v : 6.283 }
                                : item
                            )
                          );
                        }}
                        className="w-full rounded border border-violet-200 px-2 py-1 font-mono text-[11px]"
                      />
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto text-xs text-slate-500">
                  {eq.type === 'parametric' ? (
                    <MathLatex
                      math={`(${expressionToLatex(eq.expression)},\\; ${expressionToLatex(
                        eq.expressionY || ''
                      )})`}
                    />
                  ) : (
                    <MathLatex math={expressionToLatex(eq.expression)} />
                  )}
                </div>

                {errors[eq.id] && (
                  <div className="text-[11px] font-medium text-rose-700">{errors[eq.id]}</div>
                )}
              </div>
            ))}

            {equations.length === 0 && (
              <div className="rounded-lg border border-dashed border-violet-200 py-5 text-center text-xs text-slate-500">
                No equations added. Use the buttons above to add a Cartesian, parametric, or polar curve.
              </div>
            )}
          </div>
        </div>

        {/* Dynamic Parameter Sliders */}
        <div className="rounded-xl border border-violet-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-semibold text-slate-950">
              Parameter Sliders
            </h3>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                placeholder="var"
                value={newParamName}
                onChange={(e) => setNewParamName(e.target.value)}
                className="w-14 rounded border border-violet-200 px-2 py-1 font-mono text-xs"
              />
              <button
                type="button"
                onClick={addParameter}
                className="rounded bg-violet-100 px-2 py-1 text-xs font-semibold text-violet-900 hover:bg-violet-200 cursor-pointer"
              >
                Add
              </button>
            </div>
          </div>

          {parameters.length === 0 ? (
            <p className="text-xs text-slate-500">
              Add a parameter variable (e.g., <span className="font-mono">k</span>) to control curves dynamically.
            </p>
          ) : (
            parameters.map((p) => (
              <div key={p.name} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setAnimatingParam((curr) => (curr === p.name ? null : p.name))
                      }
                      className="rounded border border-violet-200 p-1 text-violet-700 hover:bg-violet-50 cursor-pointer"
                    >
                      {animatingParam === p.name ? (
                        <Pause className="h-3 w-3" />
                      ) : (
                        <Play className="h-3 w-3" />
                      )}
                    </button>
                    <span className="font-mono font-semibold text-slate-900">{p.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-violet-800 tabular-nums">
                      {p.value.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove parameter ${p.name}`}
                      onClick={() => {
                        if (animatingParam === p.name) setAnimatingParam(null);
                        setParameters((prev) => prev.filter((item) => item.name !== p.name));
                      }}
                      className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <input
                  type="range"
                  min={p.min}
                  max={p.max}
                  step={p.step}
                  value={p.value}
                  onChange={(e) =>
                    setParameters((prev) =>
                      prev.map((item) =>
                        item.name === p.name ? { ...item, value: Number(e.target.value) } : item
                      )
                    )
                  }
                  className="w-full accent-violet-700"
                />
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Visualization Canvas & Contextual Inspection */}
      <div className="lg:col-span-8 space-y-5">
        <div className="rounded-xl border border-violet-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => zoomBy(0.75)}
                className="inline-flex items-center gap-1 rounded-md border border-violet-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-violet-50 cursor-pointer"
              >
                <ZoomIn className="h-3.5 w-3.5" />
                <span>Zoom In</span>
              </button>
              <button
                type="button"
                onClick={() => zoomBy(1.35)}
                className="inline-flex items-center gap-1 rounded-md border border-violet-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-violet-50 cursor-pointer"
              >
                <ZoomOut className="h-3.5 w-3.5" />
                <span>Zoom Out</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setXRange([-8, 8]);
                  setYRange([-5, 5]);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-violet-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-violet-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset View</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                className="rounded-md border border-violet-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-violet-50 cursor-pointer"
              >
                {showGrid ? 'Grid: On' : 'Grid: Off'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void chartRef.current?.exportImage('png', title)}
                className="inline-flex items-center gap-1 rounded-md border border-violet-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-violet-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-violet-700" />
                <span>PNG</span>
              </button>
              <button
                type="button"
                onClick={() => void chartRef.current?.exportImage('svg', title)}
                className="inline-flex items-center gap-1 rounded-md border border-violet-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-violet-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-violet-700" />
                <span>SVG</span>
              </button>
              <select
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="rounded-md border border-violet-200 bg-white px-2 py-1.5 text-xs text-slate-700"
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
                onClick={() => void handleSave(false)}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{editingId ? 'Update' : 'Save Graph'}</span>
              </button>
              {editingId && (
                <button
                  type="button"
                  onClick={() => void handleSave(true)}
                  className="rounded-md border border-violet-200 px-2.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-50 cursor-pointer"
                >
                  Save Copy
                </button>
              )}
            </div>
          </div>

          {saveNotice && (
            <div className="mt-2 rounded-md bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
              {saveNotice}
            </div>
          )}

          <div className="mt-3 h-[430px] w-full">
            <PlotlyChart
              ref={chartRef}
              data={traces}
              layout={layout}
              onHoverPoint={(pt) => setHoverPoint(pt)}
              onRelayout={(ev) => {
                const x0 = ev['xaxis.range[0]'];
                const x1 = ev['xaxis.range[1]'];
                const y0 = ev['yaxis.range[0]'];
                const y1 = ev['yaxis.range[1]'];
                if (typeof x0 === 'number' && typeof x1 === 'number' && x0 < x1) {
                  setXRange([x0, x1]);
                }
                if (typeof y0 === 'number' && typeof y1 === 'number' && y0 < y1) {
                  setYRange([y0, y1]);
                }
              }}
              className="h-full w-full"
            />
          </div>

          {traces.length === 0 && (
            <div className="mt-2 rounded-md border border-violet-100 bg-violet-50/40 px-3 py-2 text-xs text-slate-600">
              No active valid curves are currently visible on the canvas.
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-4 border-t border-violet-100 pt-3 text-xs text-slate-600">
            <div className="font-mono tabular-nums">
              {hoverPoint
                ? `Cursor: (${hoverPoint.x.toFixed(4)}, ${hoverPoint.y.toFixed(4)}) ${
                    hoverPoint.name ? `· ${hoverPoint.name}` : ''
                  }`
                : 'Hover any plotted curve to inspect exact cursor coordinates'}
            </div>
            <div className="font-mono tabular-nums text-slate-500">
              Domain [{xRange[0].toFixed(2)}, {xRange[1].toFixed(2)}] × [{yRange[0].toFixed(2)},{' '}
              {yRange[1].toFixed(2)}]
            </div>
          </div>
        </div>

        {/* Coordinate Inspector & Automatic Intersections */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-xl border border-violet-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-semibold text-slate-950">
                Point Inspector f(x₀)
              </h3>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs text-slate-500">x₀ =</span>
                <input
                  type="number"
                  step="0.25"
                  value={inspectXInput}
                  onChange={(e) => setInspectXInput(e.target.value)}
                  className="w-20 rounded border border-violet-200 px-2 py-1 font-mono text-xs text-slate-900"
                />
              </div>
            </div>
            <div className="mt-3 divide-y divide-violet-50 text-xs">
              {inspectedValues.length === 0 ? (
                <div className="py-3 text-slate-500">Add an active Cartesian function to inspect points.</div>
              ) : (
                inspectedValues.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between py-2">
                    <span className="font-mono text-slate-700 truncate max-w-[180px]">{item.expr}</span>
                    <span className="font-mono font-semibold text-indigo-900 tabular-nums">
                      {item.y !== null ? `f(${inspectX}) = ${formatNumber(item.y, 6)}` : 'Undefined'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-xl border border-violet-200 bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-slate-950">
              Detected Intersections ({intersections.length})
            </h3>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Numerical bisection refinement across visible Cartesian pairs
            </p>
            <div className="mt-3 divide-y divide-violet-50 text-xs max-h-36 overflow-y-auto">
              {intersections.length === 0 ? (
                <div className="py-3 text-slate-500">
                  No intersections found in [{xRange[0].toFixed(1)}, {xRange[1].toFixed(1)}].
                </div>
              ) : (
                intersections.map((pt, idx) => (
                  <div key={idx} className="flex items-center justify-between py-2">
                    <span className="text-slate-600 truncate max-w-[160px]">
                      {pt.eqA} ∩ {pt.eqB}
                    </span>
                    <span className="font-mono font-semibold text-rose-700 tabular-nums">
                      ({formatNumber(pt.x, 5)}, {formatNumber(pt.y, 5)})
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
