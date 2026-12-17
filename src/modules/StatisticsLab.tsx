import { useMemo, useRef, useState } from 'react';
import { Download, Save } from 'lucide-react';
import type { Data, Layout } from 'plotly.js';
import { MathLatex } from '../components/MathLatex';
import { PlotlyChart, type PlotlyChartHandle } from '../components/PlotlyChart';
import {
  binomialPMF,
  computeDescriptiveStats,
  computeRegression,
  formatNumber,
  normalCDF,
  normalPDF,
  poissonPMF,
} from '../lib/mathEngine';
import type { CalculationRecord, StudyCollection } from '../types/math';

interface StatisticsLabProps {
  collections: StudyCollection[];
  onSaveCalculation: (record: Omit<CalculationRecord, 'id' | 'userId' | 'createdAt'>) => Promise<void>;
}

type StatsTab = 'descriptive' | 'distributions' | 'regression';

export function StatisticsLab({ collections, onSaveCalculation }: StatisticsLabProps) {
  const chartRef = useRef<PlotlyChartHandle>(null);
  const [tab, setTab] = useState<StatsTab>('descriptive');
  const [collectionId, setCollectionId] = useState('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  // Descriptive stats & histogram
  const [rawData, setRawData] = useState(
    '72, 75, 78, 80, 81, 82, 82, 84, 85, 87, 88, 90, 91, 93, 95, 79, 83, 86'
  );
  const [bins, setBins] = useState(6);

  // Probability distributions
  const [distType, setDistType] = useState<'normal' | 'binomial' | 'poisson' | 'uniform'>('normal');
  const [mu, setMu] = useState(0);
  const [sigma, setSigma] = useState(1);
  const [probA, setProbA] = useState(-1);
  const [probB, setProbB] = useState(1);
  const [binomN, setBinomN] = useState(12);
  const [binomP, setBinomP] = useState(0.5);
  const [lambda, setLambda] = useState(4);
  const [uniA, setUniA] = useState(0);
  const [uniB, setUniB] = useState(10);

  // Regression
  const [regPairsText, setRegPairsText] = useState('1, 2.1\n2, 3.9\n3, 6.2\n4, 7.8\n5, 10.3\n6, 12.1');
  const [regType, setRegType] = useState<'linear' | 'quadratic' | 'exponential'>('linear');

  const parsedNumbers = useMemo(() => {
    return rawData
      .split(/[\s,;]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n));
  }, [rawData]);

  const descriptive = useMemo(() => {
    try {
      return { stats: computeDescriptiveStats(parsedNumbers), error: null };
    } catch (err) {
      return { stats: null, error: err instanceof Error ? err.message : 'Invalid dataset' };
    }
  }, [parsedNumbers]);

  const parsedXY = useMemo(() => {
    const xs: number[] = [];
    const ys: number[] = [];
    regPairsText
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((line) => {
        const parts = line.split(/[,\s;]+/).map(Number);
        if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
          xs.push(parts[0]);
          ys.push(parts[1]);
        }
      });
    return { xs, ys };
  }, [regPairsText]);

  const regression = useMemo(() => {
    if (tab !== 'regression') return { result: null, error: null };
    try {
      return { result: computeRegression(parsedXY.xs, parsedXY.ys, regType), error: null };
    } catch (err) {
      return { result: null, error: err instanceof Error ? err.message : 'Regression error' };
    }
  }, [tab, parsedXY, regType]);

  const distributionAnalysis = useMemo(() => {
    if (distType === 'normal') {
      const s = Math.max(0.1, sigma);
      const lo = mu - 4 * s;
      const hi = mu + 4 * s;
      const xs: number[] = [];
      const ys: number[] = [];
      const shadeX: number[] = [];
      const shadeY: number[] = [];
      const a = Math.min(probA, probB);
      const b = Math.max(probA, probB);
      for (let i = 0; i <= 200; i++) {
        const x = lo + ((hi - lo) * i) / 200;
        const y = normalPDF(x, mu, s);
        xs.push(x);
        ys.push(y);
        if (x >= a && x <= b) {
          shadeX.push(x);
          shadeY.push(y);
        }
      }
      const prob = Math.max(0, normalCDF(b, mu, s) - normalCDF(a, mu, s));
      return {
        probLabel: `P(${a} ≤ X ≤ ${b}) ≈ ${formatNumber(prob, 5)} (${(prob * 100).toFixed(2)}%)`,
        data: [
          {
            x: shadeX,
            y: shadeY,
            type: 'scatter' as const,
            mode: 'lines' as const,
            fill: 'tozeroy' as const,
            fillcolor: 'rgba(109, 40, 217, 0.25)',
            line: { color: '#6D28D9', width: 0 },
            name: 'Interval Probability',
          },
          {
            x: xs,
            y: ys,
            type: 'scatter' as const,
            mode: 'lines' as const,
            line: { color: '#4F46E5', width: 2.5 },
            name: 'Normal PDF',
          },
        ] as Data[],
        layout: {
          xaxis: { title: { text: 'x' }, gridcolor: '#EDE9FE' },
          yaxis: { title: { text: 'Density f(x)' }, gridcolor: '#EDE9FE' },
        } as Partial<Layout>,
      };
    }

    if (distType === 'binomial') {
      const ks = Array.from({ length: binomN + 1 }, (_, k) => k);
      const pmf = ks.map((k) => binomialPMF(k, binomN, binomP));
      return {
        probLabel: `Mean μ = np = ${formatNumber(binomN * binomP, 4)} · σ = ${formatNumber(
          Math.sqrt(binomN * binomP * (1 - binomP)),
          4
        )}`,
        data: [
          {
            x: ks,
            y: pmf,
            type: 'bar',
            name: 'Binomial PMF',
            marker: { color: '#6D28D9' },
          },
        ] as Data[],
        layout: {
          xaxis: { title: { text: 'k successes' }, gridcolor: '#EDE9FE' },
          yaxis: { title: { text: 'P(X = k)' }, gridcolor: '#EDE9FE' },
        } as Partial<Layout>,
      };
    }

    if (distType === 'poisson') {
      const maxK = Math.max(15, Math.ceil(lambda + 4 * Math.sqrt(lambda)));
      const ks = Array.from({ length: maxK + 1 }, (_, k) => k);
      const pmf = ks.map((k) => poissonPMF(k, lambda));
      return {
        probLabel: `Mean μ = λ = ${formatNumber(lambda, 4)} · Variance σ² = ${formatNumber(lambda, 4)}`,
        data: [
          {
            x: ks,
            y: pmf,
            type: 'bar',
            name: 'Poisson PMF',
            marker: { color: '#4F46E5' },
          },
        ] as Data[],
        layout: {
          xaxis: { title: { text: 'k events' }, gridcolor: '#EDE9FE' },
          yaxis: { title: { text: 'P(X = k)' }, gridcolor: '#EDE9FE' },
        } as Partial<Layout>,
      };
    }

    // Uniform
    if (!Number.isFinite(uniA) || !Number.isFinite(uniB) || uniA >= uniB) {
      return {
        error: 'Lower bound a must be strictly less than upper bound b.',
        probLabel: '',
        data: [] as Data[],
        layout: {} as Partial<Layout>,
      };
    }
    const height = 1 / (uniB - uniA);
    return {
      error: null as string | null,
      probLabel: `Uniform(${uniA}, ${uniB}) · Density = ${formatNumber(height, 4)} · Mean = ${formatNumber(
        (uniA + uniB) / 2,
        4
      )}`,
      data: [
        {
          x: [uniA - 1, uniA, uniA, uniB, uniB, uniB + 1],
          y: [0, 0, height, height, 0, 0],
          type: 'scatter',
          mode: 'lines',
          fill: 'tozeroy',
          fillcolor: 'rgba(109, 40, 217, 0.15)',
          line: { color: '#6D28D9', width: 2.5 },
          name: 'Uniform PDF',
        },
      ] as Data[],
      layout: {
        xaxis: { title: { text: 'x' }, gridcolor: '#EDE9FE' },
        yaxis: { title: { text: 'f(x)' }, gridcolor: '#EDE9FE' },
      } as Partial<Layout>,
    };
  }, [distType, mu, sigma, probA, probB, binomN, binomP, lambda, uniA, uniB]);

  const chartSpec = useMemo<{ data: Data[]; layout: Partial<Layout> }>(() => {
    if (tab === 'descriptive') {
      return {
        data: [
          {
            x: parsedNumbers,
            type: 'histogram',
            nbinsx: bins,
            name: 'Frequency',
            marker: { color: '#6D28D9', line: { color: '#FFFFFF', width: 1 } },
          },
        ],
        layout: {
          xaxis: { title: { text: 'Value' }, gridcolor: '#EDE9FE' },
          yaxis: { title: { text: 'Count' }, gridcolor: '#EDE9FE' },
          bargap: 0.05,
        },
      };
    }
    if (tab === 'distributions') {
      return { data: distributionAnalysis.data, layout: distributionAnalysis.layout };
    }
    // Regression
    const traces: Data[] = [
      {
        x: parsedXY.xs,
        y: parsedXY.ys,
        type: 'scatter',
        mode: 'markers',
        name: 'Observed (x, y)',
        marker: { color: '#4F46E5', size: 9 },
      },
    ];
    if (regression.result && parsedXY.xs.length > 0) {
      const minX = Math.min(...parsedXY.xs);
      const maxX = Math.max(...parsedXY.xs);
      const fitX: number[] = [];
      const fitY: number[] = [];
      for (let i = 0; i <= 100; i++) {
        const x = minX + ((maxX - minX) * i) / 100;
        fitX.push(x);
        fitY.push(regression.result.predict(x));
      }
      traces.push({
        x: fitX,
        y: fitY,
        type: 'scatter',
        mode: 'lines',
        name: `${regType} fit`,
        line: { color: '#6D28D9', width: 2.5 },
      });
    }
    return {
      data: traces,
      layout: {
        xaxis: { title: { text: 'x' }, gridcolor: '#EDE9FE' },
        yaxis: { title: { text: 'y' }, gridcolor: '#EDE9FE' },
        legend: { orientation: 'h', y: 1.12 },
      },
    };
  }, [tab, parsedNumbers, bins, distributionAnalysis, parsedXY, regression, regType]);

  const canSave =
    tab === 'descriptive'
      ? Boolean(descriptive.stats)
      : tab === 'distributions'
      ? !('error' in distributionAnalysis && distributionAnalysis.error)
      : Boolean(regression.result);

  const chartEmptyOrError =
    tab === 'descriptive'
      ? descriptive.error
      : tab === 'distributions'
      ? ('error' in distributionAnalysis ? distributionAnalysis.error : null)
      : regression.error;

  const handleSave = async () => {
    if (!canSave) return;
    if (tab === 'descriptive' && descriptive.stats) {
      await onSaveCalculation({
        module: 'statistics',
        title: `Descriptive Statistics (n=${descriptive.stats.count})`,
        expression: rawData.slice(0, 80),
        result: `Mean=${formatNumber(descriptive.stats.mean, 5)}, Median=${formatNumber(
          descriptive.stats.median,
          5
        )}, s=${formatNumber(descriptive.stats.sampleStdDev, 5)}`,
        isExact: false,
        collectionId: collectionId || undefined,
      });
    } else if (tab === 'distributions' && !('error' in distributionAnalysis && distributionAnalysis.error)) {
      await onSaveCalculation({
        module: 'statistics',
        title: `Probability Distribution (${distType})`,
        expression: `${distType} distribution parameters`,
        result: distributionAnalysis.probLabel,
        isExact: false,
        collectionId: collectionId || undefined,
      });
    } else if (tab === 'regression' && regression.result) {
      await onSaveCalculation({
        module: 'statistics',
        title: `${regType} Regression`,
        expression: `${parsedXY.xs.length} data points`,
        latex: regression.result.equationLatex,
        result: `R² = ${formatNumber(regression.result.rSquared, 5)}`,
        isExact: false,
        collectionId: collectionId || undefined,
      });
    } else {
      return;
    }
    setSaveNotice('Statistics analysis saved to IndexedDB.');
    setTimeout(() => setSaveNotice(null), 2400);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-violet-200 bg-white p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-950">Statistics Lab</h2>
          <p className="text-xs text-slate-500">
            Descriptive statistics, histograms, probability distributions, and least-squares regression.
          </p>
        </div>

        <div className="flex flex-wrap rounded-lg bg-violet-100/70 p-1">
          {(
            [
              { id: 'descriptive', label: 'Descriptive & Histogram' },
              { id: 'distributions', label: 'Probability Distributions' },
              { id: 'regression', label: 'Regression & Scatter' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                tab === t.id ? 'bg-white text-violet-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls */}
        <div className="lg:col-span-5 rounded-xl border border-violet-200 bg-white p-5 space-y-5">
          {tab === 'descriptive' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Numeric Dataset (comma or space separated)
                </label>
                <textarea
                  rows={4}
                  value={rawData}
                  onChange={(e) => setRawData(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-violet-200 p-3 font-mono text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setRawData('72, 75, 78, 80, 81, 82, 82, 84, 85, 87, 88, 90, 91, 93, 95, 79, 83, 86')
                    }
                    className="rounded border border-violet-200 px-2 py-0.5 text-[11px] text-violet-800 hover:bg-violet-50 cursor-pointer"
                  >
                    Exam Scores
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setRawData('9.81, 9.79, 9.83, 9.80, 9.82, 9.78, 9.84, 9.81, 9.80, 9.82')
                    }
                    className="rounded border border-violet-200 px-2 py-0.5 text-[11px] text-violet-800 hover:bg-violet-50 cursor-pointer"
                  >
                    Gravity Lab (m/s²)
                  </button>
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-slate-700">
                  <span>Histogram Bins</span>
                  <span className="font-mono font-semibold text-violet-800">{bins}</span>
                </div>
                <input
                  type="range"
                  min={3}
                  max={20}
                  value={bins}
                  onChange={(e) => setBins(Number(e.target.value))}
                  className="mt-2 w-full accent-violet-700"
                />
              </div>

              {descriptive.error && (
                <div className="rounded bg-rose-50 p-2.5 text-xs text-rose-800">
                  {descriptive.error}
                </div>
              )}

              {descriptive.stats && (
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 border-t border-violet-100 pt-3 text-xs">
                  {[
                    ['Count (n)', descriptive.stats.count],
                    ['Mean (x̄)', formatNumber(descriptive.stats.mean, 6)],
                    ['Median', formatNumber(descriptive.stats.median, 6)],
                    [
                      'Mode',
                      descriptive.stats.modes.length
                        ? descriptive.stats.modes.join(', ')
                        : 'No repeat',
                    ],
                    ['Sample Variance (s²)', formatNumber(descriptive.stats.sampleVariance, 6)],
                    ['Pop. Variance (σ²)', formatNumber(descriptive.stats.populationVariance, 6)],
                    ['Sample Std Dev (s)', formatNumber(descriptive.stats.sampleStdDev, 6)],
                    ['Pop. Std Dev (σ)', formatNumber(descriptive.stats.populationStdDev, 6)],
                    ['Q1 / Q3', `${formatNumber(descriptive.stats.q1, 4)} / ${formatNumber(descriptive.stats.q3, 4)}`],
                    ['IQR / Range', `${formatNumber(descriptive.stats.iqr, 4)} / ${formatNumber(descriptive.stats.range, 4)}`],
                  ].map(([k, v]) => (
                    <div key={String(k)} className="flex justify-between border-b border-violet-50 py-1.5">
                      <span className="text-slate-500">{k}</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">{v}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === 'distributions' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Distribution Family</label>
                <select
                  value={distType}
                  onChange={(e) =>
                    setDistType(e.target.value as 'normal' | 'binomial' | 'poisson' | 'uniform')
                  }
                  className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-xs font-medium"
                >
                  <option value="normal">Normal Distribution N(μ, σ²)</option>
                  <option value="binomial">Binomial Distribution B(n, p)</option>
                  <option value="poisson">Poisson Distribution Pois(λ)</option>
                  <option value="uniform">Continuous Uniform U(a, b)</option>
                </select>
              </div>

              {distType === 'normal' && (
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs">
                      <span>Mean μ</span>
                      <span className="font-mono font-semibold">{mu}</span>
                    </div>
                    <input
                      type="range"
                      min={-5}
                      max={5}
                      step={0.25}
                      value={mu}
                      onChange={(e) => setMu(Number(e.target.value))}
                      className="w-full accent-violet-700"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs">
                      <span>Std Dev σ</span>
                      <span className="font-mono font-semibold">{sigma}</span>
                    </div>
                    <input
                      type="range"
                      min={0.3}
                      max={3}
                      step={0.1}
                      value={sigma}
                      onChange={(e) => setSigma(Number(e.target.value))}
                      className="w-full accent-violet-700"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-violet-100">
                    <div>
                      <label className="block text-[11px] text-slate-600">Lower a</label>
                      <input
                        type="number"
                        step="0.25"
                        value={probA}
                        onChange={(e) => setProbA(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-violet-200 px-2 py-1 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-600">Upper b</label>
                      <input
                        type="number"
                        step="0.25"
                        value={probB}
                        onChange={(e) => setProbB(Number(e.target.value))}
                        className="mt-1 w-full rounded border border-violet-200 px-2 py-1 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}

              {distType === 'binomial' && (
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between text-xs">
                      <span>Trials n</span>
                      <span className="font-mono font-semibold">{binomN}</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={30}
                      step={1}
                      value={binomN}
                      onChange={(e) => setBinomN(Number(e.target.value))}
                      className="w-full accent-violet-700"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs">
                      <span>Probability p</span>
                      <span className="font-mono font-semibold">{binomP.toFixed(2)}</span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={0.95}
                      step={0.05}
                      value={binomP}
                      onChange={(e) => setBinomP(Number(e.target.value))}
                      className="w-full accent-violet-700"
                    />
                  </div>
                </div>
              )}

              {distType === 'poisson' && (
                <div>
                  <div className="flex justify-between text-xs">
                    <span>Rate λ</span>
                    <span className="font-mono font-semibold">{lambda}</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={15}
                    step={0.5}
                    value={lambda}
                    onChange={(e) => setLambda(Number(e.target.value))}
                    className="w-full accent-violet-700"
                  />
                </div>
              )}

              {distType === 'uniform' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-600">Lower a</label>
                    <input
                      type="number"
                      value={uniA}
                      onChange={(e) => setUniA(Number(e.target.value))}
                      className="mt-1 w-full rounded border border-violet-200 px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600">Upper b</label>
                    <input
                      type="number"
                      value={uniB}
                      onChange={(e) => setUniB(Number(e.target.value))}
                      className="mt-1 w-full rounded border border-violet-200 px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                </div>
              )}

              {'error' in distributionAnalysis && distributionAnalysis.error ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
                  {distributionAnalysis.error}
                </div>
              ) : (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 font-mono text-xs font-semibold text-indigo-950">
                  {distributionAnalysis.probLabel}
                </div>
              )}
            </div>
          )}

          {tab === 'regression' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  (x, y) Pairs — one pair per line
                </label>
                <textarea
                  rows={5}
                  value={regPairsText}
                  onChange={(e) => setRegPairsText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-violet-200 p-3 font-mono text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setRegPairsText('1, 2.1\n2, 3.9\n3, 6.2\n4, 7.8\n5, 10.3\n6, 12.1');
                      setRegType('linear');
                    }}
                    className="rounded border border-violet-200 px-2 py-0.5 text-[11px] text-violet-800 hover:bg-violet-50 cursor-pointer"
                  >
                    Linear Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegPairsText('0, 1.2\n1, 2.8\n2, 6.9\n3, 13.5\n4, 22.8\n5, 34.4');
                      setRegType('quadratic');
                    }}
                    className="rounded border border-violet-200 px-2 py-0.5 text-[11px] text-violet-800 hover:bg-violet-50 cursor-pointer"
                  >
                    Quadratic Sample
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRegPairsText('0, 2.0\n1, 3.3\n2, 5.4\n3, 9.0\n4, 14.8\n5, 24.5');
                      setRegType('exponential');
                    }}
                    className="rounded border border-violet-200 px-2 py-0.5 text-[11px] text-violet-800 hover:bg-violet-50 cursor-pointer"
                  >
                    Exponential Sample
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Regression Model</label>
                <div className="mt-1 grid grid-cols-3 gap-1 rounded-lg bg-violet-50 p-1">
                  {(['linear', 'quadratic', 'exponential'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setRegType(m)}
                      className={`rounded-md py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                        regType === m ? 'bg-white text-violet-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {regression.error && (
                <div className="rounded bg-rose-50 p-2.5 text-xs text-rose-800">
                  {regression.error}
                </div>
              )}

              {regression.result && (
                <div className="space-y-3">
                  <div className="rounded-lg border border-violet-200 bg-violet-50/40 p-4 space-y-2">
                    <div className="overflow-x-auto text-sm text-indigo-950">
                      <MathLatex math={regression.result.equationLatex} />
                    </div>
                    <div className="font-mono text-xs font-bold text-violet-800 tabular-nums">
                      Coefficient of Determination R² = {formatNumber(regression.result.rSquared, 5)}
                    </div>
                  </div>

                  <div className="max-h-40 overflow-y-auto rounded-lg border border-violet-100">
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead className="bg-violet-50/60 text-slate-600">
                        <tr>
                          <th className="px-2.5 py-1.5">x</th>
                          <th className="px-2.5 py-1.5">y</th>
                          <th className="px-2.5 py-1.5">ŷ</th>
                          <th className="px-2.5 py-1.5 text-right">Residual</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-violet-50 text-slate-700">
                        {regression.result.residuals.map((row, idx) => (
                          <tr key={idx}>
                            <td className="px-2.5 py-1">{formatNumber(row.x, 4)}</td>
                            <td className="px-2.5 py-1">{formatNumber(row.y, 4)}</td>
                            <td className="px-2.5 py-1 text-indigo-800">{formatNumber(row.yHat, 4)}</td>
                            <td className="px-2.5 py-1 text-right">{formatNumber(row.residual, 4)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Save Bar */}
          <div className="flex items-center justify-between gap-2 border-t border-violet-100 pt-3">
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
              disabled={!canSave}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-45 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Result</span>
            </button>
          </div>
          {saveNotice && (
            <div className="text-xs font-medium text-emerald-700">{saveNotice}</div>
          )}
        </div>

        {/* Visualization */}
        <div className="lg:col-span-7 rounded-xl border border-violet-200 bg-white p-5 flex flex-col">
          <div className="flex items-center justify-between border-b border-violet-100 pb-3 mb-3">
            <h3 className="font-display text-sm font-semibold text-slate-950">
              {tab === 'descriptive'
                ? 'Frequency Histogram'
                : tab === 'distributions'
                ? 'Probability Density / Mass Function'
                : 'Scatter Plot & Fitted Curve'}
            </h3>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={Boolean(chartEmptyOrError)}
                onClick={() => void chartRef.current?.exportImage('png', `statistics-${tab}`)}
                className="inline-flex items-center gap-1 rounded border border-violet-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-violet-50 disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-violet-700" />
                <span>PNG</span>
              </button>
              <button
                type="button"
                disabled={Boolean(chartEmptyOrError)}
                onClick={() => void chartRef.current?.exportImage('svg', `statistics-${tab}`)}
                className="inline-flex items-center gap-1 rounded border border-violet-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-violet-50 disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-violet-700" />
                <span>SVG</span>
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-[420px]">
            {chartEmptyOrError ? (
              <div className="flex h-full min-h-[420px] items-center justify-center rounded-lg border border-dashed border-rose-200 bg-rose-50/40 p-6 text-center text-xs font-medium text-rose-800">
                {chartEmptyOrError}
              </div>
            ) : (
              <PlotlyChart
                ref={chartRef}
                data={chartSpec.data}
                layout={chartSpec.layout}
                className="h-full w-full min-h-[420px]"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
