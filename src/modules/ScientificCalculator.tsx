import { useEffect, useState } from 'react';
import { Copy, Delete, Download, FileText, RotateCcw, Save, Trash2 } from 'lucide-react';
import { MathLatex } from '../components/MathLatex';
import { evaluateScientificExpression, expressionToLatex } from '../lib/mathEngine';
import { exportCalculationsAsPDF, exportCalculationsAsText } from '../lib/exportUtils';
import type { AngleMode, CalculationRecord, LocalUser, StudyCollection } from '../types/math';

interface ScientificCalculatorProps {
  user: LocalUser;
  initialExpr?: string;
  history: CalculationRecord[];
  collections: StudyCollection[];
  onSaveCalculation: (record: Omit<CalculationRecord, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
  onDeleteCalculation: (id: string) => Promise<void>;
}

const STANDARD_KEYS = [
  ['(', ')', '%', '÷'],
  ['7', '8', '9', '×'],
  ['4', '5', '6', '−'],
  ['1', '2', '3', '+'],
  ['0', '.', 'pi', '='],
];

const SCIENTIFIC_KEYS = [
  ['sin(', 'cos(', 'tan(', 'asin(', 'acos(', 'atan('],
  ['ln(', 'log10(', 'log2(', 'exp(', 'sqrt(', 'cbrt('],
  ['^2', '^', '!', 'abs(', 'nCr(', 'nPr('],
  ['pi', 'e', 'phi', 'nthRoot(', 'sinh(', 'cosh('],
];

export function ScientificCalculator({
  user,
  initialExpr,
  history,
  collections,
  onSaveCalculation,
  onDeleteCalculation,
}: ScientificCalculatorProps) {
  const [mode, setMode] = useState<'standard' | 'scientific'>('scientific');
  const [angleMode, setAngleMode] = useState<AngleMode>(user.preferences.angleMode);
  const [expression, setExpression] = useState(initialExpr || 'sin(pi / 6) + sqrt(2)');
  const [resultData, setResultData] = useState<{
    formatted: string;
    exactFraction?: string;
    isExact: boolean;
    latex: string;
    note?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [collectionId, setCollectionId] = useState('');
  const [copied, setCopied] = useState(false);

  const evaluateExpr = async (exprText: string, saveToHistory = true) => {
    setError(null);
    try {
      const res = evaluateScientificExpression(exprText, angleMode, user.preferences.precision);
      setResultData(res);
      if (saveToHistory) {
        await onSaveCalculation({
          module: 'scientific',
          title: `Scientific (${angleMode})`,
          expression: exprText,
          latex: res.latex,
          result: res.exactFraction ? `${res.exactFraction} (${res.formatted})` : res.formatted,
          isExact: res.isExact,
          angleMode,
          collectionId: collectionId || undefined,
        });
      }
    } catch (err) {
      setResultData(null);
      setError(err instanceof Error ? err.message : 'Invalid expression');
    }
  };

  useEffect(() => {
    setAngleMode(user.preferences.angleMode);
  }, [user.preferences.angleMode]);

  useEffect(() => {
    if (initialExpr) {
      setExpression(initialExpr);
      void evaluateExpr(initialExpr, false);
    }
  }, [initialExpr]);

  const latexPreview = expressionToLatex(expression);
  const sciHistory = history.filter((h) => h.module === 'scientific');

  const handleEvaluate = async (saveToHistory = true) => {
    await evaluateExpr(expression, saveToHistory);
  };

  const appendToken = (token: string) => {
    if (token === '=') {
      void handleEvaluate(true);
      return;
    }
    setExpression((prev) => prev + token);
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Main Calculator Panel */}
      <div className="lg:col-span-8 rounded-xl border border-violet-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100 pb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950">
              Scientific Calculator
            </h2>
            <p className="text-xs text-slate-500">
              Supports trigonometry, logarithms, roots, factorials, and exact rational verification.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-violet-50 p-1">
              {(['standard', 'scientific'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition-colors cursor-pointer ${
                    mode === m ? 'bg-white text-violet-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
