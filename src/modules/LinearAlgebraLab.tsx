import { useMemo, useRef, useState } from 'react';
import { Download, Play, Save } from 'lucide-react';
import type { Data, Layout } from 'plotly.js';
import { MathLatex } from '../components/MathLatex';
import { PlotlyChart, type PlotlyChartHandle } from '../components/PlotlyChart';
import {
  computeMatrixOperation,
  computeVectorOperations,
  formatNumber,
  matrixToLatex,
  type MatrixAnalysisResult,
} from '../lib/mathEngine';
import type { CalculationRecord, StudyCollection } from '../types/math';

interface LinearAlgebraLabProps {
  collections: StudyCollection[];
  onSaveCalculation: (record: Omit<CalculationRecord, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
}

function resizeMatrix(mat: number[][], newSize: number): number[][] {
  return Array.from({ length: newSize }, (_, r) =>
    Array.from({ length: newSize }, (__, c) => mat[r]?.[c] ?? (r === c ? 1 : 0))
  );
}

export function LinearAlgebraLab({ collections, onSaveCalculation }: LinearAlgebraLabProps) {
  const chartRef = useRef<PlotlyChartHandle>(null);
  const [subTab, setSubTab] = useState<'matrices' | 'vectors'>('matrices');

  // Matrix state
  const [size, setSize] = useState<2 | 3 | 4>(2);
  const [matA, setMatA] = useState<number[][]>([
    [4, 1],
    [2, 3],
  ]);
  const [matB, setMatB] = useState<number[][]>([
    [1, 2],
    [0, 1],
  ]);
  const [scalar, setScalar] = useState<number>(2);
  const [matResult, setMatResult] = useState<MatrixAnalysisResult | null>(() =>
    computeMatrixOperation(
      [
        [4, 1],
        [2, 3],
      ],
      [
        [1, 2],
        [0, 1],
      ],
      'eigenA'
    )
  );
  const [matError, setMatError] = useState<string | null>(null);

  // Vector state
  const [vecDim, setVecDim] = useState<2 | 3>(2);
  const [vecU, setVecU] = useState<number[]>([3, 2, 1]);
  const [vecV, setVecV] = useState<number[]>([1, 4, 2]);
  const [collectionId, setCollectionId] = useState('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const handleSizeChange = (newSize: 2 | 3 | 4) => {
    setSize(newSize);
    setMatA((prev) => resizeMatrix(prev, newSize));
    setMatB((prev) => resizeMatrix(prev, newSize));
    setMatResult(null);
    setMatError(null);
  };

  const runMatrixOp = (
    op:
      | 'add'
      | 'sub'
      | 'mul'
      | 'detA'
      | 'invA'
      | 'transA'
      | 'traceA'
      | 'rankA'
      | 'rrefA'
      | 'eigenA'
      | 'scaleA'
  ) => {
    setMatError(null);
    try {
      const res = computeMatrixOperation(matA, matB, op, scalar);
      setMatResult(res);
    } catch (err) {
      setMatResult(null);
      setMatError(err instanceof Error ? err.message : 'Matrix operation error.');
    }
  };

  const vecAnalysis = useMemo(() => {
    return computeVectorOperations(vecU.slice(0, vecDim), vecV.slice(0, vecDim));
  }, [vecU, vecV, vecDim]);

  // 2x2 Transformation visualization for Matrices
  const matrixPlot = useMemo<{ data: Data[]; layout: Partial<Layout> } | null>(() => {
    if (size !== 2) return null;
    const [[a, b], [c, d]] = matA;
    // Unit square corners: (0,0), (1,0), (1,1), (0,1), (0,0)
    const unitX = [0, 1, 1, 0, 0];
    const unitY = [0, 0, 1, 1, 0];
    const transX = unitX.map((x, i) => a * x + b * unitY[i]);
    const transY = unitX.map((x, i) => c * x + d * unitY[i]);

    return {
      data: [
        {
          x: unitX,
          y: unitY,
          type: 'scatter',
          mode: 'lines+markers',
          name: 'Unit Square',
          line: { color: '#94A3B8', width: 2, dash: 'dash' },
          fill: 'toself',
          fillcolor: 'rgba(148, 163, 184, 0.12)',
        },
        {
          x: transX,
          y: transY,
          type: 'scatter',
          mode: 'lines+markers',
          name: 'Transformed by A',
          line: { color: '#6D28D9', width: 2.5 },
          fill: 'toself',
          fillcolor: 'rgba(109, 40, 217, 0.16)',
        },
        {
          x: [0, a],
          y: [0, c],
          type: 'scatter',
          mode: 'lines+markers',
          name: 'A·e₁',
          line: { color: '#4F46E5', width: 3 },
        },
        {
          x: [0, b],
          y: [0, d],
          type: 'scatter',
          mode: 'lines+markers',
          name: 'A·e₂',
          line: { color: '#0EA5E9', width: 3 },
        },
      ],
      layout: {
        title: { text: '2D Linear Transformation of Unit Square under Matrix A', font: { size: 13 } },
        xaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#64748B', scaleanchor: 'y' },
        yaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#64748B' },
        legend: { orientation: 'h', y: -0.15 },
      },
    };
  }, [matA, size]);

  // Vector plot (2D or 3D)
  const vectorPlot = useMemo<{ data: Data[]; layout: Partial<Layout> }>(() => {
    const u = vecU.slice(0, vecDim);
    const v = vecV.slice(0, vecDim);
    const sum = vecAnalysis.sum;

    if (vecDim === 2) {
      return {
        data: [
          {
            x: [0, u[0]],
            y: [0, u[1]],
            type: 'scatter',
            mode: 'lines+markers',
            name: 'u',
            line: { color: '#6D28D9', width: 3 },
          },
          {
            x: [0, v[0]],
            y: [0, v[1]],
            type: 'scatter',
            mode: 'lines+markers',
            name: 'v',
            line: { color: '#4F46E5', width: 3 },
          },
          {
            x: [0, sum[0]],
            y: [0, sum[1]],
            type: 'scatter',
            mode: 'lines+markers',
            name: 'u + v',
            line: { color: '#0EA5E9', width: 2.5, dash: 'dash' },
          },
          {
            x: [0, vecAnalysis.projUonV[0]],
            y: [0, vecAnalysis.projUonV[1]],
            type: 'scatter',
            mode: 'lines+markers',
            name: 'proj_v(u)',
            line: { color: '#059669', width: 2.5, dash: 'dot' },
          },
        ],
        layout: {
          xaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#64748B', scaleanchor: 'y' },
          yaxis: { gridcolor: '#EDE9FE', zerolinecolor: '#64748B' },
          legend: { orientation: 'h', y: 1.12 },
        },
      };
    }

    const cross = vecAnalysis.cross || [0, 0, 0];
    return {
      data: [
        {
          x: [0, u[0]],
          y: [0, u[1]],
          z: [0, u[2]],
          type: 'scatter3d',
          mode: 'lines+markers',
          name: 'u',
          line: { color: '#6D28D9', width: 6 },
          marker: { size: 4 },
        },
        {
          x: [0, v[0]],
          y: [0, v[1]],
          z: [0, v[2]],
          type: 'scatter3d',
          mode: 'lines+markers',
          name: 'v',
          line: { color: '#4F46E5', width: 6 },
          marker: { size: 4 },
        },
        {
          x: [0, cross[0]],
          y: [0, cross[1]],
          z: [0, cross[2]],
          type: 'scatter3d',
          mode: 'lines+markers',
          name: 'u × v',
          line: { color: '#DC2626', width: 5 },
          marker: { size: 4 },
        },
      ],
      layout: {
        margin: { l: 0, r: 0, t: 20, b: 0 },
        legend: { orientation: 'h', y: 1.05 },
      },
    };
  }, [vecU, vecV, vecDim, vecAnalysis]);

  const handleSave = async () => {
    if (subTab === 'matrices' && matResult) {
      await onSaveCalculation({
        module: 'linear-algebra',
        title: matResult.operationLabel,
        expression: `${size}×${size} Matrix A`,
        latex: matResult.latex,
        result: matResult.scalarResult || (matResult.eigen ? matResult.eigen.values.join(', ') : 'Matrix computed'),
        isExact: matResult.isExact,
        collectionId: collectionId || undefined,
      });
    } else if (subTab === 'vectors') {
      await onSaveCalculation({
        module: 'linear-algebra',
        title: `${vecDim}D Vector Analysis`,
        expression: `u=[${vecU.slice(0, vecDim).join(',')}], v=[${vecV.slice(0, vecDim).join(',')}]`,
        result: `u·v = ${formatNumber(vecAnalysis.dot)}, θ = ${formatNumber(vecAnalysis.angleDeg, 4)}°`,
        isExact: false,
        collectionId: collectionId || undefined,
      });
    }
    setSaveNotice('Saved to IndexedDB history.');
    setTimeout(() => setSaveNotice(null), 2400);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-violet-200 bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-950">Linear Algebra Lab</h2>
          <p className="text-xs text-slate-500">
            Matrix arithmetic, determinants, inverses, RREF, eigenvalues, and 2D/3D vector geometry.
          </p>
        </div>

        <div className="flex flex-wrap rounded-lg bg-violet-100/70 p-1">
          <button
            type="button"
            onClick={() => setSubTab('matrices')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              subTab === 'matrices' ? 'bg-white text-violet-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Matrices &amp; Eigenvalues
          </button>
          <button
            type="button"
            onClick={() => setSubTab('vectors')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
              subTab === 'vectors' ? 'bg-white text-violet-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            Vector Operations
          </button>
        </div>
      </div>

      {subTab === 'matrices' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Matrix Inputs & Controls */}
          <div className="lg:col-span-5 rounded-xl border border-violet-200 bg-white p-5 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Matrix Dimension</span>
              <div className="flex rounded-md bg-violet-50 p-0.5">
                {([2, 3, 4] as const).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => handleSizeChange(sz)}
                    className={`rounded px-2.5 py-1 font-mono text-xs font-semibold cursor-pointer ${
                      size === sz ? 'bg-white text-violet-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {sz}×{sz}
                  </button>
                ))}
              </div>
            </div>

            {/* Matrix A */}
            <div>
              <div className="mb-2 flex items-center justify-between text-xs font-semibold text-indigo-950">
                <span>Matrix A</span>
                <button
                  type="button"
                  onClick={() =>
                    setMatA(
                      Array.from({ length: size }, (_, r) =>
                        Array.from({ length: size }, (__, c) => (r === c ? 1 : 0))
                      )
                    )
                  }
                  className="text-[11px] font-medium text-violet-700 hover:underline cursor-pointer"
                >
                  Set Identity
                </button>
              </div>
              <div
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
              >
                {matA.map((row, r) =>
                  row.map((val, c) => (
                    <input
                      key={`a-${r}-${c}`}
                      type="number"
                      step="any"
                      value={val}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        const v = Number.isFinite(raw) ? raw : 0;
                        setMatA((prev) =>
                          prev.map((rw, ri) =>
                            ri === r ? rw.map((cell, ci) => (ci === c ? v : cell)) : rw
                          )
                        );
                      }}
                      className="rounded-md border border-violet-200 px-2 py-1.5 text-center font-mono text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  ))
                )}
              </div>
            </div>

            {/* Matrix B */}
            <div>
