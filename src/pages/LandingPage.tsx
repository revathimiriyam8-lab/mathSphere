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
