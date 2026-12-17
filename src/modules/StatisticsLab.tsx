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
