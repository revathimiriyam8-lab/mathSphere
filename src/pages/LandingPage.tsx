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
                type="button"
                onClick={() => onNavigate('login')}
                className="hover:text-violet-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log In
              </button>
            )}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {!currentUser && (
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="md:hidden rounded-lg border border-violet-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-violet-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Log In
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate(currentUser ? 'dashboard' : 'register')}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {currentUser ? 'Open Lab' : 'Get Started'}
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section with Interactive Graph Preview */}
      <section className="relative border-b border-violet-100 bg-math-grid">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-10 px-6 py-16 lg:grid-cols-12 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-5">
            <p className="text-sm font-medium text-violet-700">
              Mathematical Exploration Lab · Local-First Computation
            </p>
            <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-slate-950 sm:text-5xl [text-wrap:balance]">
              Explore Mathematics. Visualize Every Possibility.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              An integrated scientific workspace uniting symbolic algebra, multi-curve graphing, matrix decompositions, calculus visualization, and statistical modeling—computed directly in your browser with Math.js, Plotly.js, and KaTeX.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate(currentUser ? 'workspace' : 'register')}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-6 py-3 text-sm font-semibold text-white hover:bg-violet-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{currentUser ? 'Launch Workspace' : 'Get Started Free'}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate(currentUser ? 'dashboard' : 'login')}
                className="rounded-lg border border-violet-200 bg-white px-6 py-3 text-sm font-semibold text-indigo-900 hover:bg-violet-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {currentUser ? 'Go to Dashboard' : 'Log In to Workspace'}
              </button>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-violet-200/80 pt-6">
              <div>
                <div className="font-mono text-2xl font-bold text-indigo-950 tabular-nums">6 Labs</div>
                <div className="mt-0.5 text-xs text-slate-500">Integrated math modules</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-indigo-950 tabular-nums">100%</div>
                <div className="mt-0.5 text-xs text-slate-500">Local browser execution</div>
              </div>
              <div>
                <div className="font-mono text-2xl font-bold text-indigo-950 tabular-nums">PNG/SVG</div>
                <div className="mt-0.5 text-xs text-slate-500">PDF &amp; JSON project export</div>
              </div>
            </div>
          </div>

          {/* Interactive Graph Preview Sandbox */}
          <div className="lg:col-span-7 flex flex-col rounded-xl border border-violet-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-100 pb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Interactive Graph Preview
                </h2>
                <div className="mt-1 text-xs text-slate-500">
                  Hover to inspect coordinates · Drag to pan · Scroll to zoom
                </div>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-violet-50 p-1">
                {(
                  [
                    { id: 'harmonic', label: 'Cartesian' },
                    { id: 'lissajous', label: 'Parametric' },
                    { id: 'polar-rose', label: 'Polar' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setPreset(tab.id)}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      preset === tab.id
                        ? 'bg-white text-violet-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-4 rounded-lg bg-violet-50/60 px-4 py-2.5">
              <div className="overflow-x-auto text-sm text-indigo-950">
                <MathLatex math={previewPlot.formulaLatex} />
              </div>
              <div className="font-mono text-xs text-slate-600 tabular-nums">
                {hoverCoord
                  ? `x = ${hoverCoord.x.toFixed(3)}, y = ${hoverCoord.y.toFixed(3)}`
                  : 'Move cursor over curve'}
              </div>
            </div>

            <div className="mt-3 h-[310px] w-full">
              <PlotlyChart
                data={previewPlot.data}
                layout={previewPlot.layout}
                onHoverPoint={(pt) => setHoverCoord(pt ? { x: pt.x, y: pt.y } : null)}
                className="h-full w-full"
              />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-violet-100 pt-4 sm:grid-cols-3">
              {preset === 'harmonic' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-600">
                    Expression f(x)
                  </label>
                  <input
                    type="text"
                    value={customExpr}
                    onChange={(e) => setCustomExpr(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-violet-600 focus:outline-none"
                  />
                </div>
              ) : (
                <div className="flex flex-col justify-center">
                  <span className="text-xs font-medium text-slate-600">Curve Mode</span>
                  <span className="mt-1 font-mono text-xs text-violet-800">
                    {preset === 'lissajous' ? 'Parametric (t ∈ [0, 2π])' : 'Polar (θ ∈ [0, 2π])'}
                  </span>
                </div>
              )}

              <div>
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <span>Amplitude a</span>
                  <span className="font-mono text-violet-800 tabular-nums">{paramA.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={4}
                  step={0.1}
                  value={paramA}
                  onChange={(e) => setParamA(Number(e.target.value))}
                  className="mt-2 w-full accent-violet-700"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <span>Frequency b</span>
                  <span className="font-mono text-violet-800 tabular-nums">
                    {preset === 'polar-rose' ? Math.round(paramB) : paramB.toFixed(1)}
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={7}
                  step={preset === 'polar-rose' ? 1 : 0.1}
                  value={paramB}
                  onChange={(e) => setParamB(Number(e.target.value))}
                  className="mt-2 w-full accent-indigo-600"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Mathematics Tools Showcase */}
      <section id="tools" className="mx-auto max-w-7xl px-6 py-20">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-violet-700">Mathematical Workspace</p>
          <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
            Six synchronized laboratories inside one scientific interface
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Move seamlessly between symbolic evaluation, interactive geometry, matrix transformations, calculus approximations, and statistical inference.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TOOLS_SHOWCASE.map((tool) => {
            const Icon = tool.icon;
            return (
              <div
                key={tool.num}
                className="flex flex-col justify-between rounded-xl border border-violet-200/80 bg-white p-6 transition-colors hover:border-violet-400"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono font-medium text-violet-700">{tool.num}.</span>
                    <Icon className="h-5 w-5 text-indigo-600" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-semibold text-slate-950">
                    {tool.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{tool.desc}</p>
                </div>
                <div className="mt-6 pt-4 border-t border-violet-100">
                  <button
                    type="button"
                    onClick={() => onNavigate('workspace', tool.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-700 hover:text-indigo-800 cursor-pointer"
                  >
                    <span>Open module</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Learning Modules Showcase */}
      <section id="learning" className="border-y border-violet-100 bg-violet-50/50 py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-sm font-medium text-violet-700">Guided Curriculum</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
                Structured learning modules paired with live lab experiments
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600">
                Every lesson includes clear conceptual explanations, worked KaTeX derivations, interactive practice problems with hint checks, graded quizzes, and personal study notes stored locally.
              </p>

              <div className="mt-8 overflow-hidden rounded-xl border border-violet-200 bg-white">
                {manifoldImgOk ? (
                  <img
                    src="/src/assets/images/math_geometric_manifold_1797395791395.jpg"
                    alt="Isometric rendering of hyperbolic saddle surface and parametric torus wireframe"
                    referrerPolicy="no-referrer"
                    onError={() => setManifoldImgOk(false)}
                    className="h-56 w-full object-cover"
                  />
                ) : (
                  <div className="flex h-56 items-center justify-center bg-violet-100 text-sm font-medium text-violet-800">
                    Geometric Manifold &amp; Parametric Surfaces
                  </div>
                )}
                <div className="p-4 text-xs text-slate-600">
                  Visual intuition across Algebra, Trigonometry, Linear Algebra, Calculus, and Statistics.
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-violet-200 rounded-xl border border-violet-200 bg-white">
              {LEARNING_TOPICS.slice(0, 4).map((topic) => (
                <div key={topic.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-medium text-violet-700">{topic.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{topic.readTime}</span>
                    </div>
                    <h3 className="mt-1 font-display text-base font-semibold text-slate-950">
                      {topic.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">{topic.summary}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(currentUser ? 'learn' : 'register')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Explore Topic</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features & Educational Use Cases */}
      <section id="use-cases" className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6">
            <p className="text-sm font-medium text-violet-700">Educational Use Cases</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950 [text-wrap:balance]">
              Built for classrooms, STEM degrees, and independent research
            </h2>
            <div className="mt-8 space-y-6">
              <div className="border-b border-violet-100 pb-5">
                <h3 className="font-display text-base font-semibold text-slate-950">
                  01. Secondary &amp; AP/IB Mathematics
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Verify quadratic roots step by step, switch cleanly between degrees and radians, and visualize trigonometric intersections in real time.
                </p>
              </div>
              <div className="border-b border-violet-100 pb-5">
                <h3 className="font-display text-base font-semibold text-slate-950">
                  02. University Calculus &amp; Linear Algebra
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Compare Riemann sums against Simpson’s rule, inspect numerical limits near discontinuities, and test matrix invertibility or eigenvalues.
                </p>
              </div>
              <div>
                <h3 className="font-display text-base font-semibold text-slate-950">
                  03. Lab Data &amp; Reproducible Study Projects
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Organize calculations, graphs, and notes inside Study Collections, then export vector SVGs, PDF reports, or portable JSON project bundles.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-xl border border-violet-200 bg-white">
              {fourierImgOk ? (
                <img
                  src="/src/assets/images/math_fourier_optics_1797395793182.jpg"
                  alt="Harmonic interference patterns and vector field technical diagram"
                  referrerPolicy="no-referrer"
                  onError={() => setFourierImgOk(false)}
                  className="h-80 w-full object-cover"
                />
              ) : (
                <div className="flex h-80 items-center justify-center bg-indigo-50 text-indigo-900">
                  <Compass className="h-10 w-10" />
                </div>
              )}
              <div className="grid grid-cols-2 divide-x divide-violet-100 border-t border-violet-100 bg-violet-50/40 p-5">
                <div className="pr-4">
                  <div className="text-xs font-medium text-slate-500">Precision Labeling</div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    Exact Symbolic vs. Numerical Tags
                  </div>
                </div>
                <div className="pl-4">
                  <div className="text-xs font-medium text-slate-500">Zero Cloud Dependency</div>
                  <div className="mt-1 text-sm font-semibold text-slate-900">
                    Offline-Ready IndexedDB Storage
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section id="faq" className="border-t border-violet-100 bg-violet-50/40 py-20">
        <div className="mx-auto max-w-4xl px-6">
          <div className="text-center">
            <p className="text-sm font-medium text-violet-700">Frequently Asked Questions</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-950">
              How MathSphere works
            </h2>
          </div>

          <div className="mt-10 divide-y divide-violet-200 rounded-xl border border-violet-200 bg-white">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-left cursor-pointer"
                  >
                    <span className="font-display text-base font-semibold text-slate-950">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-violet-700 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm leading-relaxed text-slate-600">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-violet-200 bg-white py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-6 md:flex-row md:items-center">
          <div>
            <div className="font-display text-lg font-bold text-indigo-950">MathSphere</div>
            <p className="mt-1 text-xs text-slate-500">
              Mathematical Exploration Lab · Local browser computation via Math.js, Plotly.js, KaTeX &amp; IndexedDB.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-sm text-slate-600">
            <a href="#tools" className="hover:text-violet-700">
              Tools
            </a>
            <a href="#learning" className="hover:text-violet-700">
              Learning
            </a>
            <a href="#faq" className="hover:text-violet-700">
              FAQ
            </a>
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="hover:text-violet-700 cursor-pointer"
            >
              Log In
            </button>
            <button
              type="button"
              onClick={() => onNavigate('register')}
              className="font-semibold text-violet-700 hover:text-indigo-800 cursor-pointer"
            >
              Get Started
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
