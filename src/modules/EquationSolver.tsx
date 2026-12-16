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
