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
