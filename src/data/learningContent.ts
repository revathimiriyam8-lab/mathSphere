import type { WorkspaceModuleId } from '../types/math';

export interface LearningTopic {
  id: string;
  category: 'Algebra' | 'Trigonometry' | 'Linear Algebra' | 'Calculus' | 'Statistics';
  title: string;
  summary: string;
  readTime: string;
  explanation: string[];
  keyFormulaLatex: string;
  workedExample: {
    problem: string;
    steps: string[];
    answerLatex: string;
    tryInModule: WorkspaceModuleId;
    presetExpr?: string;
  };
  practiceProblems: {
    id: string;
    question: string;
    hint: string;
    acceptedAnswers: string[];
    solutionExplanation: string;
  }[];
  quiz: {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }[];
}

export interface FormulaReference {
  id: string;
  category: string;
  name: string;
  latex: string;
  expressionForLab?: string;
  targetModule: WorkspaceModuleId;
  notes: string;
}

export const LEARNING_TOPICS: LearningTopic[] = [
  {
    id: 'alg-quadratics',
    category: 'Algebra',
    title: 'Quadratic Equations & the Discriminant',
    summary: 'Analyze parabola intercepts, vertex symmetry, and complex conjugate roots via Δ = b² − 4ac.',
    readTime: '6 min study',
    explanation: [
      'A quadratic equation ax² + bx + c = 0 (with a ≠ 0) describes the roots of a parabola. Completing the square yields the quadratic formula, which determines both real and complex roots.',
      'The discriminant Δ = b² − 4ac acts as a geometric classifier: positive Δ gives two real x-intercepts, Δ = 0 means the vertex touches the x-axis tangentially, and negative Δ indicates complex conjugate roots.',
    ],
    keyFormulaLatex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    workedExample: {
      problem: 'Solve 2x² − 5x − 3 = 0 and locate its vertex.',
      steps: [
        'Identify coefficients: a = 2, b = -5, c = -3.',
        'Compute Δ = (-5)² - 4(2)(-3) = 25 + 24 = 49.',
        'Since √49 = 7, x = (5 ± 7) / 4, yielding x₁ = 3 and x₂ = -1/2.',
      ],
      answerLatex: 'x_1 = 3,\\quad x_2 = -\\frac{1}{2}',
      tryInModule: 'equations',
      presetExpr: '2*x^2 - 5*x - 3',
    },
    practiceProblems: [
      {
        id: 'prob-quad-1',
        question: 'Compute the discriminant Δ of x² + 6x + 9 = 0.',
        hint: 'Use Δ = b² − 4ac with a = 1, b = 6, c = 9.',
        acceptedAnswers: ['0'],
        solutionExplanation: 'Δ = 6² - 4(1)(9) = 36 - 36 = 0, so there is one repeated root at x = -3.',
      },
      {
        id: 'prob-quad-2',
        question: 'Find the positive root of x² − 5x + 6 = 0.',
        hint: 'Factor as (x − 2)(x − 3) = 0; enter the larger root.',
        acceptedAnswers: ['3'],
        solutionExplanation: 'The roots are x = 2 and x = 3; both are positive, with 3 being the larger.',
      },
    ],
    quiz: [
      {
        id: 'q-alg-1',
        prompt: 'If Δ = b² − 4ac < 0 for a real-coefficient quadratic, what is true about its graph y = ax² + bx + c?',
        options: [
          'It crosses the x-axis at two irrational points',
          'It does not intersect the real x-axis',
          'Its vertex lies on the origin (0, 0)',
          'The coefficient a must be zero',
        ],
        correctIndex: 1,
        explanation: 'When Δ < 0, the roots are non-real complex conjugates, so the parabola never crosses the real x-axis.',
      },
      {
        id: 'q-alg-2',
        prompt: 'What is the x-coordinate of the vertex of y = 3x² − 12x + 7?',
        options: ['x = -2', 'x = 2', 'x = 4', 'x = -4'],
        correctIndex: 1,
        explanation: 'The axis of symmetry is x = -b / (2a) = 12 / 6 = 2.',
      },
    ],
  },
  {
    id: 'trig-harmonics',
    category: 'Trigonometry',
    title: 'Harmonic Oscillations & Polar Curves',
    summary: 'Relate amplitude, angular frequency, phase shift, and polar rose symmetry.',
    readTime: '7 min study',
    explanation: [
      'Sinusoidal functions f(x) = A sin(ωx + φ) model periodic phenomena from acoustic waves to alternating currents. Amplitude |A| controls peak height while period T = 2π / |ω| governs cycle length.',
      'In polar coordinates r(θ) = a cos(kθ), integer frequencies k produce rose curves with k petals when k is odd and 2k petals when k is even.',
    ],
    keyFormulaLatex: 'f(x) = A\\sin(\\omega x + \\phi),\\quad T = \\frac{2\\pi}{|\\omega|}',
    workedExample: {
      problem: 'Compare f(x) = 2 cos(3x) and its polar counterpart r(θ) = 2 cos(3θ).',
      steps: [
        'In Cartesian coordinates, 2 cos(3x) has amplitude 2 and period 2π/3.',
        'In Polar coordinates, r(θ) = 2 cos(3θ) traces a 3-petaled rose of radius 2 as θ runs from 0 to π.',
      ],
      answerLatex: 'T = \\frac{2\\pi}{3},\\quad \\text{Petals} = 3',
      tryInModule: 'graphing',
      presetExpr: '2 * cos(3 * x)',
    },
    practiceProblems: [
      {
        id: 'prob-trig-1',
        question: 'Evaluate sin(30°) as an exact decimal.',
        hint: '30° corresponds to π/6 radians on the unit circle.',
        acceptedAnswers: ['0.5', '1/2'],
        solutionExplanation: 'sin(30°) = 1/2 = 0.5.',
      },
    ],
    quiz: [
      {
        id: 'q-trig-1',
        prompt: 'How many petals does the polar curve r = cos(4θ) have?',
        options: ['4 petals', '8 petals', '2 petals', '16 petals'],
        correctIndex: 1,
        explanation: 'For r = cos(kθ) with even k, the rose curve has 2k = 8 petals.',
      },
    ],
  },
  {
    id: 'linalg-eigen',
    category: 'Linear Algebra',
    title: 'Determinants, Inverses & Eigenvalues',
    summary: 'Understand matrix invertibility, area scaling, and invariant eigenvector directions.',
    readTime: '8 min study',
    explanation: [
      'A square matrix A acts as a linear transformation on space. Its determinant det(A) measures the signed scaling factor of area (2D) or volume (3D). If det(A) = 0, space collapses onto a lower dimension and no inverse A⁻¹ exists.',
      'Eigenvectors v satisfy Av = λv: they keep their direction under transformation A and are simply scaled by the eigenvalue λ, found via det(A − λI) = 0.',
    ],
    keyFormulaLatex: '\\det(A - \\lambda I) = 0 \\implies A\\mathbf{v} = \\lambda\\mathbf{v}',
    workedExample: {
      problem: 'Find the eigenvalues of A = [[4, 1], [2, 3]].',
      steps: [
        'Trace tr(A) = 4 + 3 = 7, Determinant det(A) = 12 − 2 = 10.',
        'Characteristic equation: λ² − 7λ + 10 = (λ − 5)(λ − 2) = 0.',
        'Eigenvalues are λ₁ = 5 and λ₂ = 2.',
      ],
      answerLatex: '\\lambda_1 = 5,\\quad \\lambda_2 = 2',
      tryInModule: 'linear-algebra',
    },
    practiceProblems: [
      {
        id: 'prob-la-1',
        question: 'Compute the determinant of [[5, 2], [3, 4]].',
        hint: 'Use ad − bc.',
        acceptedAnswers: ['14'],
        solutionExplanation: 'det = (5)(4) − (2)(3) = 20 − 6 = 14.',
      },
    ],
    quiz: [
      {
        id: 'q-la-1',
        prompt: 'When does a square matrix A fail to have an inverse A⁻¹?',
        options: [
          'When all entries are negative',
          'When det(A) = 0',
          'When trace(A) = 1',
          'When A is symmetric',
        ],
        correctIndex: 1,
        explanation: 'A square matrix is invertible if and only if its determinant is nonzero.',
      },
    ],
  },
  {
    id: 'calc-derivatives',
    category: 'Calculus',
    title: 'Derivatives & Tangent Line Approximations',
    summary: 'Connect instantaneous rates of change, local linearization, and critical points.',
    readTime: '7 min study',
    explanation: [
      'The derivative f′(x) measures the instantaneous slope of y = f(x) as the secant interval h approaches 0. Geometrically, it defines the tangent line y = f(x₀) + f′(x₀)(x − x₀).',
      'Where f′(x) = 0, the tangent is horizontal—marking candidate local maxima, minima, or inflection points verified by the second derivative f″(x).',
    ],
    keyFormulaLatex: "f'(x_0) = \\lim_{h\\to 0}\\frac{f(x_0+h)-f(x_0)}{h}",
    workedExample: {
      problem: 'Find the tangent line to f(x) = x³ − 3x at x₀ = 2.',
      steps: [
        'Differentiate symbolically: f′(x) = 3x² − 3.',
        'Evaluate point and slope: f(2) = 8 − 6 = 2, f′(2) = 12 − 3 = 9.',
        'Tangent line: y = 2 + 9(x − 2) = 9x − 16.',
      ],
      answerLatex: 'y = 9x - 16',
      tryInModule: 'calculus',
      presetExpr: 'x^3 - 3*x',
    },
    practiceProblems: [
      {
        id: 'prob-calc-1',
        question: 'What is the derivative of f(x) = x⁴ at x = 2?',
        hint: "f'(x) = 4x³.",
        acceptedAnswers: ['32'],
        solutionExplanation: "f'(2) = 4(2³) = 4 × 8 = 32.",
      },
    ],
    quiz: [
      {
        id: 'q-calc-1',
        prompt: 'If f′(c) = 0 and f″(c) > 0, what occurs at x = c?',
        options: [
          'A local maximum',
          'A local minimum',
          'A vertical asymptote',
          'A jump discontinuity',
        ],
        correctIndex: 1,
        explanation: 'Positive second derivative means the curve is concave upward, so a horizontal tangent marks a local minimum.',
      },
    ],
  },
  {
    id: 'calc-integrals',
    category: 'Calculus',
    title: 'Definite Integrals & Numerical Quadrature',
    summary: 'Approximate signed area using Riemann sums, Trapezoidal rule, and Simpson’s rule.',
    readTime: '8 min study',
    explanation: [
      'A definite integral ∫ₐᵇ f(x) dx accumulates signed area between a function and the x-axis. When an elementary antiderivative is unavailable or difficult, numerical quadrature divides [a, b] into n subintervals of width h = (b − a)/n.',
      'Riemann sums use constant rectangles (error O(h)), Trapezoidal rule fits linear segments (error O(h²)), and Simpson’s rule fits parabolic arcs (error O(h⁴)).',
    ],
    keyFormulaLatex: '\\int_a^b f(x)\\,dx \\approx \\frac{h}{3}\\Big[f(x_0) + 4\\sum_{\\text{odd}} f(x_i) + 2\\sum_{\\text{even}} f(x_i) + f(x_n)\\Big]',
    workedExample: {
      problem: 'Approximate ∫₀³ (x² + 1) dx using Simpson’s rule and compare to exact value 12.',
      steps: [
        'Exact antiderivative: [x³/3 + x]₀³ = 9 + 3 = 12.',
        'Because Simpson’s rule integrates polynomials up to degree 3 exactly, even n = 2 gives 12.00000.',
      ],
      answerLatex: '\\int_0^3 (x^2 + 1)\\,dx = 12',
      tryInModule: 'calculus',
      presetExpr: 'x^2 + 1',
    },
    practiceProblems: [
      {
        id: 'prob-int-1',
        question: 'Evaluate the exact integral ∫₀² 3x² dx.',
        hint: 'An antiderivative of 3x² is x³.',
        acceptedAnswers: ['8'],
        solutionExplanation: '2³ − 0³ = 8.',
      },
    ],
    quiz: [
      {
        id: 'q-int-1',
        prompt: 'Which quadrature method uses parabolic segments across pairs of subintervals?',
        options: [
          'Left Riemann Sum',
          'Midpoint Rule',
          'Trapezoidal Rule',
          "Simpson's Rule",
        ],
        correctIndex: 3,
        explanation: "Simpson's rule interpolates three consecutive points with a quadratic polynomial.",
      },
    ],
  },
  {
    id: 'stats-regression',
    category: 'Statistics',
    title: 'Distributions, Variance & Least-Squares Regression',
    summary: 'Quantify spread, probability density, and R² goodness of fit.',
    readTime: '7 min study',
    explanation: [
      'Sample variance s² divides squared deviations by n − 1 (Bessel’s correction) to remain an unbiased estimator of population variance σ². Standard deviation restores the original units.',
      'Least-squares linear regression minimizes the sum of squared residuals ∑(yᵢ − ŷᵢ)², while R² measures the proportion of variance in y explained by the model.',
    ],
    keyFormulaLatex: 's^2 = \\frac{1}{n-1}\\sum_{i=1}^n (x_i - \\bar{x})^2,\\quad R^2 = 1 - \\frac{\\text{SS}_{\\text{res}}}{\\text{SS}_{\\text{tot}}}',
    workedExample: {
      problem: 'Analyze sample dataset [12, 15, 18, 21, 24].',
      steps: [
        'Mean x̄ = (12+15+18+21+24)/5 = 18.',
        'Squared deviations: 36 + 9 + 0 + 9 + 36 = 90.',
        'Sample variance s² = 90 / 4 = 22.5, sample std dev s = √22.5 ≈ 4.7434.',
      ],
      answerLatex: '\\bar{x} = 18,\\quad s \\approx 4.7434',
      tryInModule: 'statistics',
    },
    practiceProblems: [
      {
        id: 'prob-stat-1',
        question: 'Find the median of [4, 11, 7, 19, 9].',
        hint: 'Sort the numbers in ascending order first.',
        acceptedAnswers: ['9'],
        solutionExplanation: 'Sorted: [4, 7, 9, 11, 19]. The middle value is 9.',
      },
    ],
    quiz: [
      {
        id: 'q-stat-1',
        prompt: 'Why does sample variance divide by (n − 1) instead of n?',
        options: [
          'To make the number smaller',
          'To correct bias from estimating the mean with x̄',
          'To eliminate negative residuals',
          'Only when the median equals zero',
        ],
        correctIndex: 1,
        explanation: 'Using the sample mean consumes one degree of freedom, so dividing by n − 1 yields an unbiased variance estimate.',
      },
    ],
  },
];

export const FORMULA_LIBRARY: FormulaReference[] = [
  {
    id: 'f-quad',
    category: 'Algebra',
    name: 'Quadratic Formula',
    latex: 'x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}',
    targetModule: 'equations',
    notes: 'Exact roots of ax² + bx + c = 0 over ℂ.',
  },
  {
    id: 'f-euler',
    category: 'Trigonometry',
    name: 'Euler’s Identity & Complex Phase',
    latex: 'e^{i\\theta} = \\cos\\theta + i\\sin\\theta',
    expressionForLab: 'cos(x)',
    targetModule: 'graphing',
    notes: 'Bridges exponential growth and trigonometric oscillation.',
  },
  {
    id: 'f-pyth-trig',
    category: 'Trigonometry',
    name: 'Pythagorean Trigonometric Identity',
    latex: '\\sin^2\\theta + \\cos^2\\theta = 1',
    expressionForLab: 'sin(x)^2 + cos(x)^2',
    targetModule: 'scientific',
    notes: 'Holds identically for all real and complex θ.',
  },
  {
    id: 'f-det2',
    category: 'Linear Algebra',
    name: '2×2 Matrix Determinant & Inverse',
    latex: 'A^{-1} = \\frac{1}{ad - bc}\\begin{bmatrix} d & -b \\\\ -c & a \\end{bmatrix}',
    targetModule: 'linear-algebra',
    notes: 'Valid whenever ad − bc ≠ 0.',
  },
  {
    id: 'f-dot',
    category: 'Linear Algebra',
    name: 'Vector Dot Product & Angle',
    latex: '\\mathbf{u}\\cdot\\mathbf{v} = \\|\\mathbf{u}\\|\\|\\mathbf{v}\\|\\cos\\theta',
    targetModule: 'linear-algebra',
    notes: 'Measures projection alignment between two vectors.',
  },
  {
    id: 'f-ftc',
    category: 'Calculus',
    name: 'Fundamental Theorem of Calculus',
    latex: '\\int_a^b f(x)\\,dx = F(b) - F(a)',
    expressionForLab: 'x^2 * sin(x)',
    targetModule: 'calculus',
    notes: 'Connects antiderivatives with signed area.',
  },
  {
    id: 'f-taylor',
    category: 'Calculus',
    name: 'Taylor Series Expansion',
    latex: 'f(x) = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!}(x - a)^n',
    expressionForLab: '1 + x + x^2/2 + x^3/6',
    targetModule: 'graphing',
    notes: 'Polynomial approximation around x = a.',
  },
  {
    id: 'f-normal',
    category: 'Statistics',
    name: 'Gaussian Normal Density',
    latex: 'f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}}\\exp\\!\\left(-\\frac{(x-\\mu)^2}{2\\sigma^2}\\right)',
    expressionForLab: 'exp(-0.5 * x^2) / sqrt(2 * pi)',
    targetModule: 'statistics',
    notes: 'Bell curve parameterized by mean μ and standard deviation σ.',
  },
  {
    id: 'f-bayes',
    category: 'Statistics',
    name: 'Bayes’ Theorem',
    latex: 'P(A\\mid B) = \\frac{P(B\\mid A)\\,P(A)}{P(B)}',
    targetModule: 'statistics',
    notes: 'Updates posterior probability given new evidence.',
  },
];
