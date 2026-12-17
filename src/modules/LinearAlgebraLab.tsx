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
