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
