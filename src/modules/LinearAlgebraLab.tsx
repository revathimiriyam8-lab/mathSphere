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
              <div className="mb-2 text-xs font-semibold text-indigo-950">Matrix B</div>
              <div
                className="grid gap-1.5"
                style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
              >
                {matB.map((row, r) =>
                  row.map((val, c) => (
                    <input
                      key={`b-${r}-${c}`}
                      type="number"
                      step="any"
                      value={val}
                      onChange={(e) => {
                        const raw = Number(e.target.value);
                        const v = Number.isFinite(raw) ? raw : 0;
                        setMatB((prev) =>
                          prev.map((rw, ri) =>
                            ri === r ? rw.map((cell, ci) => (ci === c ? v : cell)) : rw
                          )
                        );
                      }}
                      className="rounded-md border border-slate-200 px-2 py-1.5 text-center font-mono text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                    />
                  ))
                )}
              </div>
            </div>

            {/* Operations Grid */}
            <div className="space-y-2 border-t border-violet-100 pt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700">Operations</span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-slate-500">Scalar k:</span>
                  <input
                    type="number"
                    step="any"
                    value={scalar}
                    onChange={(e) => {
                      const raw = Number(e.target.value);
                      setScalar(Number.isFinite(raw) ? raw : 0);
                    }}
                    className="w-14 rounded border border-violet-200 px-1.5 py-0.5 font-mono text-xs text-center"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { op: 'add', label: 'A + B' },
                    { op: 'sub', label: 'A − B' },
                    { op: 'mul', label: 'A · B' },
                    { op: 'scaleA', label: 'k · A' },
                    { op: 'transA', label: 'Aᵀ' },
                    { op: 'detA', label: 'det(A)' },
                    { op: 'invA', label: 'A⁻¹' },
                    { op: 'traceA', label: 'tr(A)' },
                    { op: 'rankA', label: 'rank(A)' },
                    { op: 'rrefA', label: 'RREF(A)' },
                    { op: 'eigenA', label: 'Eigen(A)' },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.op}
                    type="button"
                    onClick={() => runMatrixOp(btn.op)}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-violet-200 bg-violet-50/50 py-2 font-mono text-xs font-semibold text-indigo-950 hover:bg-violet-100 cursor-pointer"
                  >
                    <Play className="h-3 w-3 text-violet-700" />
                    <span>{btn.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {matError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {matError}
              </div>
            )}
          </div>

          {/* Matrix Output & Geometric Visualization */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-xl border border-violet-200 bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100 pb-3">
                <div>
                  <div className="text-xs font-medium text-violet-700">
                    {matResult ? (matResult.isExact ? 'Exact Value' : 'Numerical Approximation') : 'Ready'}
                  </div>
                  <h3 className="font-display text-base font-bold text-slate-950">
                    {matResult?.operationLabel || 'Select an operation'}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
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
                    disabled={!matResult}
                    onClick={() => void handleSave()}
                    className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </div>

              {saveNotice && (
                <div className="rounded-md bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
                  {saveNotice}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-lg bg-violet-50/40 p-3">
                  <div className="text-[11px] font-medium text-slate-500">Input Matrix A</div>
                  <div className="mt-1 overflow-x-auto text-sm">
                    <MathLatex math={`A = ${matrixToLatex(matA)}`} />
                  </div>
                </div>
                <div className="rounded-lg bg-indigo-50/40 p-3">
                  <div className="text-[11px] font-medium text-slate-500">Computed Output</div>
                  <div className="mt-1 overflow-x-auto text-sm text-indigo-950">
                    <MathLatex math={matResult?.latex || '\\text{Run an operation}'} />
                  </div>
                </div>
              </div>

              {matResult && (
                <p className="text-xs text-slate-600">{matResult.note}</p>
              )}

              {matResult?.eigen && (
                <div className="rounded-lg border border-violet-200 p-4 space-y-2">
                  <div className="text-xs font-semibold text-violet-800">
                    Eigenvalues &amp; Corresponding Eigenvectors
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {matResult.eigen.values.map((val, i) => (
                      <div key={i} className="rounded bg-slate-50 px-3 py-2 font-mono text-xs">
                        <span className="font-bold text-indigo-900">λ{i + 1} = {val}</span>
                        <div className="mt-0.5 text-slate-600">
                          v{i + 1} = {matResult.eigen?.vectors[i]}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {matrixPlot && (
              <div className="rounded-xl border border-violet-200 bg-white p-4">
                <div className="flex justify-end gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => void chartRef.current?.exportImage('png', 'linear-transform')}
                    className="inline-flex items-center gap-1 rounded border border-violet-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-violet-50 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-violet-700" />
                    <span>PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void chartRef.current?.exportImage('svg', 'linear-transform')}
                    className="inline-flex items-center gap-1 rounded border border-violet-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-violet-50 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-violet-700" />
                    <span>SVG</span>
                  </button>
                </div>
                <div className="h-[310px] w-full">
                  <PlotlyChart
                    ref={chartRef}
                    data={matrixPlot.data}
                    layout={matrixPlot.layout}
                    className="h-full w-full"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Vector Operations */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-xl border border-violet-200 bg-white p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Vector Space</span>
              <div className="flex rounded-md bg-violet-50 p-0.5">
                {([2, 3] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setVecDim(d)}
                    className={`rounded px-2.5 py-1 font-mono text-xs font-semibold cursor-pointer ${
                      vecDim === d ? 'bg-white text-violet-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    ℝ{d === 2 ? '²' : '³'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="text-xs font-semibold text-violet-800 mb-1.5">Vector u</div>
                <div className="grid grid-cols-3 gap-2">
                  {['x', 'y', 'z'].slice(0, vecDim).map((axis, idx) => (
                    <div key={axis}>
                      <label className="block font-mono text-[11px] text-slate-500">u_{axis}</label>
                      <input
                        type="number"
                        step="any"
                        value={vecU[idx]}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          const v = Number.isFinite(raw) ? raw : 0;
                          setVecU((prev) => prev.map((x, i) => (i === idx ? v : x)));
                        }}
                        className="mt-1 w-full rounded-md border border-violet-200 px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-indigo-800 mb-1.5">Vector v</div>
                <div className="grid grid-cols-3 gap-2">
                  {['x', 'y', 'z'].slice(0, vecDim).map((axis, idx) => (
                    <div key={axis}>
                      <label className="block font-mono text-[11px] text-slate-500">v_{axis}</label>
                      <input
                        type="number"
                        step="any"
                        value={vecV[idx]}
                        onChange={(e) => {
                          const raw = Number(e.target.value);
                          const v = Number.isFinite(raw) ? raw : 0;
                          setVecV((prev) => prev.map((x, i) => (i === idx ? v : x)));
                        }}
                        className="mt-1 w-full rounded-md border border-violet-200 px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="divide-y divide-violet-100 border-t border-violet-100 pt-3 text-xs">
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Magnitude ‖u‖, ‖v‖</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatNumber(vecAnalysis.normU, 5)}, {formatNumber(vecAnalysis.normV, 5)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-600">u + v</span>
                <span className="font-mono font-semibold text-slate-900">
                  [{vecAnalysis.sum.map((x) => formatNumber(x, 4)).join(', ')}]
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Dot Product (u · v)</span>
                <span className="font-mono font-semibold text-violet-800 tabular-nums">
                  {formatNumber(vecAnalysis.dot, 6)}
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Angle θ</span>
                <span className="font-mono font-semibold text-indigo-800 tabular-nums">
                  {formatNumber(vecAnalysis.angleDeg, 4)}° ({formatNumber(vecAnalysis.angleRad, 4)} rad)
                </span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-600">Projection proj_v(u)</span>
                <span className="font-mono font-semibold text-emerald-700">
                  [{vecAnalysis.projUonV.map((x) => formatNumber(x, 4)).join(', ')}]
                </span>
              </div>
              {vecAnalysis.cross && (
                <div className="flex justify-between py-2">
                  <span className="text-slate-600">Cross Product (u × v)</span>
                  <span className="font-mono font-semibold text-rose-700">
                    [{vecAnalysis.cross.map((x) => formatNumber(x, 4)).join(', ')}]
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <select
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="rounded-md border border-violet-200 bg-white px-2 py-2 text-xs"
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
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Save Vector Analysis</span>
              </button>
            </div>
            {saveNotice && (
              <div className="rounded-md bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
                {saveNotice}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-xl border border-violet-200 bg-white p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-sm font-semibold text-slate-950">
                {vecDim === 2 ? '2D Vector Geometry' : '3D Vector Space & Cross Product'}
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void chartRef.current?.exportImage('png', 'vector-plot')}
                  className="inline-flex items-center gap-1 rounded border border-violet-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-violet-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-violet-700" />
                  <span>PNG</span>
                </button>
                <button
                  type="button"
                  onClick={() => void chartRef.current?.exportImage('svg', 'vector-plot')}
                  className="inline-flex items-center gap-1 rounded border border-violet-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-violet-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-violet-700" />
                  <span>SVG</span>
                </button>
              </div>
            </div>
            <div className="h-[420px] w-full">
              <PlotlyChart
                ref={chartRef}
                data={vectorPlot.data}
                layout={vectorPlot.layout}
                className="h-full w-full"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
