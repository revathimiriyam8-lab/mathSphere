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
                  {m}
                </button>
              ))}
            </div>

            <div className="flex rounded-lg bg-indigo-50 p-1">
              {(['RAD', 'DEG', 'GRAD'] as AngleMode[]).map((am) => (
                <button
                  key={am}
                  type="button"
                  onClick={() => setAngleMode(am)}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                    angleMode === am ? 'bg-indigo-600 text-white' : 'text-indigo-900'
                  }`}
                >
                  {am}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Formula Editor & Live KaTeX Preview */}
        <div className="rounded-xl border border-violet-200 bg-violet-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Expression Input</span>
            <span>Angle Mode: {angleMode}</span>
          </div>
          <input
            type="text"
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleEvaluate(true);
            }}
            placeholder="e.g., 2 * sin(45) + sqrt(8)"
            className="w-full rounded-lg border border-violet-200 bg-white px-4 py-3 font-mono text-base text-slate-950 focus:border-violet-600 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 min-h-[34px] px-1">
            <div className="overflow-x-auto text-sm text-indigo-950">
              <MathLatex math={latexPreview || '\\text{Enter expression}'} />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => appendToken(',')}
                className="rounded-md border border-violet-200 bg-white px-2.5 py-1 font-mono text-xs font-medium text-slate-700 hover:bg-violet-50 cursor-pointer"
                title="Insert comma for nCr(n,r), nPr(n,r), nthRoot(x,n)"
              >
                ,
              </button>
              <button
                type="button"
                onClick={() => setExpression((p) => p.slice(0, -1))}
                className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-violet-50 cursor-pointer"
              >
                <Delete className="h-3.5 w-3.5" />
                <span>Backspace</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setExpression('');
                  setResultData(null);
                  setError(null);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-violet-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>
        </div>

        {/* Output / Error Readout */}
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            {error}
          </div>
        )}

        {resultData && (
          <div className="rounded-xl border border-indigo-200 bg-white p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-indigo-700">
                  {resultData.isExact ? 'Exact Result' : 'Numerical Approximation'}
                </span>
                {resultData.note && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-500">{resultData.note}</span>
                  </>
                )}
              </div>
              <div className="mt-1 font-mono text-3xl font-bold text-slate-950 tabular-nums">
                {resultData.formatted}
              </div>
              {resultData.exactFraction && (
                <div className="mt-1 font-mono text-xs text-violet-700">
                  Exact rational form: {resultData.exactFraction}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(resultData.formatted);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-violet-50 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{copied ? 'Copied' : 'Copy Value'}</span>
            </button>
          </div>
        )}

        {/* Scientific Keypad */}
        {mode === 'scientific' && (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {SCIENTIFIC_KEYS.flat().map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => appendToken(key)}
                className="rounded-lg border border-violet-200 bg-violet-50/50 py-2 font-mono text-xs font-semibold text-indigo-950 hover:bg-violet-100 transition-colors cursor-pointer"
              >
                {key}
              </button>
            ))}
          </div>
        )}

        {/* Standard Keypad */}
        <div className="grid grid-cols-4 gap-2.5">
          {STANDARD_KEYS.flat().map((key) => {
            const isEquals = key === '=';
            return (
              <button
                key={key}
                type="button"
                onClick={() => appendToken(key)}
                className={`rounded-lg py-3 font-mono text-sm font-semibold transition-colors cursor-pointer ${
                  isEquals
                    ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                    : 'border border-slate-200 bg-white text-slate-900 hover:bg-violet-50'
                }`}
              >
                {key}
              </button>
            );
          })}
        </div>

        {/* Save Target */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-violet-100 pt-4">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600">Save to Collection:</span>
            <select
              value={collectionId}
              onChange={(e) => setCollectionId(e.target.value)}
              className="rounded-md border border-violet-200 bg-white px-2.5 py-1.5 text-xs text-slate-800"
            >
              <option value="">None (History Only)</option>
              {collections.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => void handleEvaluate(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Evaluate &amp; Log</span>
          </button>
        </div>
      </div>

      {/* Contextual Expression History */}
      <div className="lg:col-span-4 rounded-xl border border-violet-200 bg-white p-5 flex flex-col">
        <div className="flex items-center justify-between border-b border-violet-100 pb-3">
          <h3 className="font-display text-base font-semibold text-slate-950">
            Expression History ({sciHistory.length})
          </h3>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={sciHistory.length === 0}
              onClick={() => exportCalculationsAsText(sciHistory, 'Scientific Calculator History')}
              title="Export TXT"
              className="rounded-md border border-violet-200 p-1.5 text-slate-600 hover:bg-violet-50 disabled:opacity-40 cursor-pointer"
            >
              <FileText className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={sciHistory.length === 0}
              onClick={() => exportCalculationsAsPDF(sciHistory, 'Scientific Calculator History')}
              title="Export PDF"
              className="rounded-md border border-violet-200 p-1.5 text-slate-600 hover:bg-violet-50 disabled:opacity-40 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {sciHistory.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            Evaluate an expression to store it in IndexedDB history.
          </div>
        ) : (
          <div className="mt-3 divide-y divide-violet-100 overflow-y-auto max-h-[540px]">
            {sciHistory.map((item) => (
              <div key={item.id} className="py-3 flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setExpression(item.expression)}
                  className="flex-1 text-left cursor-pointer min-w-0"
                >
                  <div className="font-mono text-xs text-slate-600 truncate">{item.expression}</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-violet-800 tabular-nums">
                    = {item.result}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {item.angleMode || 'RAD'} · {item.isExact ? 'Exact' : 'Numerical Approx.'}
                  </div>
                </button>
                <button
                  type="button"
                  aria-label="Delete item"
                  onClick={() => void onDeleteCalculation(item.id)}
                  className="rounded p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
