import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  ChevronDown,
  Compass,
  FunctionSquare,
  Grid2X2,
  LineChart,
  Sigma,
  TrendingUp,
} from 'lucide-react';
import type { Data, Layout } from 'plotly.js';
import { PlotlyChart } from '../components/PlotlyChart';
import { MathLatex } from '../components/MathLatex';
import { expressionToLatex, sampleCartesian, sampleParametric, samplePolar } from '../lib/mathEngine';
import { LEARNING_TOPICS } from '../data/learningContent';
import type { AppRoute, LocalUser, WorkspaceModuleId } from '../types/math';

interface LandingPageProps {
  currentUser: LocalUser | null;
  onNavigate: (route: AppRoute, mod?: WorkspaceModuleId) => void;
}

type PreviewPreset = 'harmonic' | 'lissajous' | 'polar-rose';

const TOOLS_SHOWCASE: {
  id: WorkspaceModuleId;
  num: string;
  title: string;
  desc: string;
  icon: typeof Calculator;
}[] = [
  {
    id: 'scientific',
    num: '01',
    title: 'Scientific Calculator',
    desc: 'Standard and scientific evaluation with RAD/DEG/GRAD modes, factorials, logarithms, and exact vs. numerical distinction.',
    icon: Calculator,
  },
  {
    id: 'graphing',
    num: '02',
    title: 'Graphing Calculator',
    desc: 'Multi-equation Cartesian, parametric, and polar plotting with live parameter sliders, zoom/pan, and automatic intersections.',
    icon: LineChart,
  },
  {
    id: 'equations',
    num: '03',
    title: 'Equation Solver',
    desc: 'Linear, quadratic, polynomial (up to degree 6), and 2×2–3×3 linear systems with step-by-step KaTeX derivations.',
    icon: FunctionSquare,
  },
  {
    id: 'linear-algebra',
    num: '04',
    title: 'Linear Algebra Lab',
    desc: 'Matrix arithmetic, determinants, inverses, RREF, eigenvalue decompositions, and 2D/3D vector geometry.',
    icon: Grid2X2,
  },
  {
    id: 'calculus',
    num: '05',
    title: 'Calculus Lab',
    desc: 'Symbolic derivatives, interactive tangent lines, numerical limit convergence tables, and Riemann/Simpson integration.',
    icon: Sigma,
  },
  {
    id: 'statistics',
    num: '06',
    title: 'Statistics Lab',
    desc: 'Descriptive telemetry, Normal/Binomial/Poisson distributions, histograms, and linear/quadratic/exponential regression.',
    icon: TrendingUp,
  },
];

const FAQS = [
  {
    q: 'Are calculations computed locally or sent to an external server?',
    a: 'Every computation runs 100% locally in your browser using Math.js, Plotly.js, and KaTeX. No external APIs, cloud databases, or API keys are ever required.',
  },
  {
    q: 'How does authentication and data saving work?',
    a: 'MathSphere uses local browser IndexedDB storage for demonstration authentication, sessions, calculation history, saved graphs, study collections, and notes. Your data stays on your device.',
  },
  {
    q: 'Does MathSphere distinguish exact solutions from numerical approximations?',
    a: 'Yes. Rational fractions, integer powers, and exact symbolic derivatives are explicitly labeled as Exact, while irrational roots, floating-point quadrature, and high-degree polynomial roots are clearly marked as Numerical Approximations.',
  },
  {
    q: 'What export formats are supported?',
    a: 'Interactive Plotly visualizations can be exported directly as high-resolution PNG or vector SVG files. Calculations export to formatted PDF or plain text, and full study collections import/export via validated Project JSON.',
  },
];

export function LandingPage({ currentUser, onNavigate }: LandingPageProps) {
  const [preset, setPreset] = useState<PreviewPreset>('harmonic');
  const [paramA, setParamA] = useState<number>(2.0);
  const [paramB, setParamB] = useState<number>(3.0);
  const [customExpr, setCustomExpr] = useState<string>('a * sin(b * x) * exp(-0.08 * x^2)');
  const [hoverCoord, setHoverCoord] = useState<{ x: number; y: number } | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [manifoldImgOk, setManifoldImgOk] = useState(true);
  const [fourierImgOk, setFourierImgOk] = useState(true);

  const previewPlot = useMemo<{ data: Data[]; layout: Partial<Layout>; formulaLatex: string }>(() => {
    const params = { a: paramA, b: paramB };
    if (preset === 'harmonic') {
      try {
        const sampled = sampleCartesian(customExpr, -8, 8, params, 360);
        const envelope = sampleCartesian('a * exp(-0.08 * x^2)', -8, 8, params, 240);
        const texExpr = expressionToLatex(customExpr);
        return {
          formulaLatex: `y = ${texExpr} \\quad (a=${paramA.toFixed(1)},\\; b=${paramB.toFixed(1)})`,
          data: [
            {
              x: sampled.x,
              y: sampled.y,
              type: 'scatter',
              mode: 'lines',
              name: 'f(x)',
              line: { color: '#6D28D9', width: 2.75 },
            },
            {
              x: envelope.x,
              y: envelope.y,
              type: 'scatter',
              mode: 'lines',
              name: 'Envelope',
              line: { color: '#818CF8', width: 1.5, dash: 'dash' },
            },
          ],
          layout: {
            xaxis: { range: [-8, 8], gridcolor: '#EDE9FE', zerolinecolor: '#CBD5E1', title: { text: 'x' } },
            yaxis: { range: [-4.5, 4.5], gridcolor: '#EDE9FE', zerolinecolor: '#CBD5E1', title: { text: 'y' } },
            showlegend: true,
            legend: { orientation: 'h', y: 1.12 },
          },
        };
      } catch {
        return {
          formulaLatex: '\\text{Invalid expression — check syntax (e.g. a * sin(b * x))}',
          data: [],
          layout: {
            xaxis: { range: [-8, 8], gridcolor: '#EDE9FE', zerolinecolor: '#CBD5E1' },
            yaxis: { range: [-4.5, 4.5], gridcolor: '#EDE9FE', zerolinecolor: '#CBD5E1' },
          },
        };
      }
    }

    if (preset === 'lissajous') {
      const sampled = sampleParametric('a * sin(b * t)', 'a * sin(2 * t)', 0, 2 * Math.PI, params, 480);
      return {
        formulaLatex: `x(t) = ${paramA.toFixed(1)}\\sin(${paramB.toFixed(1)}t),\\; y(t) = ${paramA.toFixed(1)}\\sin(2t)`,
        data: [
          {
            x: sampled.x,
            y: sampled.y,
            type: 'scatter',
            mode: 'lines',
            name: 'Lissajous',
            line: { color: '#4F46E5', width: 2.5 },
          },
        ],
        layout: {
          xaxis: { range: [-4.5, 4.5], gridcolor: '#EDE9FE', zerolinecolor: '#CBD5E1', scaleanchor: 'y' },
          yaxis: { range: [-4.5, 4.5], gridcolor: '#EDE9FE', zerolinecolor: '#CBD5E1' },
          showlegend: false,
        },
      };
    }

    const polar = samplePolar('a * cos(b * theta)', 0, 2 * Math.PI, { a: paramA, b: Math.round(paramB) }, 500);
    return {
      formulaLatex: `r(\\theta) = ${paramA.toFixed(1)}\\cos(${Math.round(paramB)}\\theta)`,
      data: [
        {
          x: polar.x,
          y: polar.y,
          type: 'scatter',
          mode: 'lines',
          name: 'Polar Rose',
          line: { color: '#7C3AED', width: 2.5 },
          fill: 'toself',
          fillcolor: 'rgba(124, 58, 237, 0.08)',
        },
      ],
      layout: {
        xaxis: { range: [-4.5, 4.5], gridcolor: '#EDE9FE', zerolinecolor: '#CBD5E1', scaleanchor: 'y' },
        yaxis: { range: [-4.5, 4.5], gridcolor: '#EDE9FE', zerolinecolor: '#CBD5E1' },
        showlegend: false,
      },
    };
  }, [preset, paramA, paramB, customExpr]);

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top Bar Contract: [Brand title, one line] — [4–5 nav links] — [1 primary action] */}
      <header className="sticky top-0 z-40 border-b border-violet-100 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="font-display text-xl font-bold tracking-tight text-indigo-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            MathSphere
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#tools" className="hover:text-violet-700 transition-colors whitespace-nowrap shrink-0">
              Tools
            </a>
            <a href="#learning" className="hover:text-violet-700 transition-colors whitespace-nowrap shrink-0">
              Learning
            </a>
            <a href="#use-cases" className="hover:text-violet-700 transition-colors whitespace-nowrap shrink-0">
              Use Cases
            </a>
            <a href="#faq" className="hover:text-violet-700 transition-colors whitespace-nowrap shrink-0">
              FAQ
            </a>
            {!currentUser && (
              <button
