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
