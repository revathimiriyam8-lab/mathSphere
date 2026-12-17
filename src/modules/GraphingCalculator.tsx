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
