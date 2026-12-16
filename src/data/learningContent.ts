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
