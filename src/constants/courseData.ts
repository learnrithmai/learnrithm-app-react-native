/**
 * Course Data
 *
 * Comprehensive mock course data for Coursera-style course pages.
 */

// Quiz status types for quiz-interleaved flow
export type QuizStatus = 'pending' | 'in_progress' | 'completed' | 'passed' | 'failed';

// Navigation step types
export type NavigationStep = 'lesson' | 'quiz' | 'completion';

export interface Instructor {
  id: string;
  name: string;
  title: string;
  bio: string;
  photo: string;
  credentials: string[];
}

export interface Review {
  id: string;
  studentName: string;
  rating: number;
  comment: string;
  date: string;
  avatar: string;
}

export interface Certificate {
  id: string;
  title: string;
  issuer: string;
  imageUrl: string;
  issuedDate?: string;
}

export interface Question {
  id: string;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation?: string;
  /** YouTube video id — played under the question on a wrong answer
   *  (attached best-effort by the backend at quiz generation time). */
  explanationVideo?: string;
}

export interface Quiz {
  id: string;
  title: string;
  description: string;
  questions: Question[];
  passingScore: number;
  duration: string;
}

// Navigation context types for quiz-interleaved flow
export interface NavigationContext {
  canGoBack?: boolean;
  backTopicId?: string;
  backLessonId?: string;
  backCourseId?: string;
  isFinalQuiz?: boolean;
}

export interface NextStepNavigation {
  nextStep: NavigationStep;
  targetId?: string; // ID of the next lesson/quiz
  navigationContext?: NavigationContext;
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  videoUrl: string;
  duration: string;
  content: string;
  keyTakeaways: string[];
  relatedResources: { title: string; url: string }[];
  completed: boolean;
  quiz?: Quiz;
  // Quiz-interleaved flow fields
  quizRequired?: boolean;
  quizStatus?: QuizStatus;
  quizPending?: boolean;
  quizScore?: number;
  // Navigation context for quiz flow
  nextStep?: NavigationStep;
  navigationContext?: NavigationContext;
}

export interface Module {
  id: string;
  title: string;
  description: string;
  lessons: Lesson[];
  duration: string;
  completed: boolean;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  videoPreview: string;
  instructor: Instructor;
  modules: Module[];
  progress: number;
  enrolledStudents: number;
  rating: number;
  reviews: Review[];
  certificate: Certificate;
  createdAt: string;
  updatedAt: string;
}

// Sample Course Data
export const sampleCourse: Course = {
  id: '1',
  title: 'Advanced Mathematics: Calculus & Beyond',
  description: 'Master calculus concepts from derivatives to integrals. This comprehensive course covers limits, continuity, differentiation, integration, and their applications in real-world scenarios. Perfect for students preparing for advanced mathematics exams or professionals seeking to refresh their mathematical knowledge.',
  thumbnail: 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=800&h=450&fit=crop',
  videoPreview: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  instructor: {
    id: 'instructor-1',
    name: 'Dr. Sarah Johnson',
    title: 'Professor of Mathematics',
    bio: 'Dr. Sarah Johnson has over 20 years of teaching experience in advanced mathematics. She earned her Ph.D. from MIT and has published numerous research papers in mathematical analysis. Her teaching style focuses on making complex concepts accessible through real-world examples.',
    photo: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&h=200&fit=crop&crop=faces',
    credentials: ['Ph.D. MIT', 'Published Researcher', 'Award-Winning Educator'],
  },
  modules: [
    {
      id: 'module-1',
      title: 'Module 1: Introduction to Calculus',
      description: 'Foundational concepts and definitions of calculus, including limits and continuity.',
      duration: '2 hours',
      completed: true,
      lessons: [
        {
          id: 'lesson-1-1',
          title: 'Lesson 1: What is Calculus?',
          description: 'Understanding the foundations and applications of calculus.',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          duration: '15:00',
          content: `# What is Calculus?

Calculus is the mathematical study of continuous change. It has two major branches:

- **Differential Calculus**: Concerned with instantaneous rates of change and slopes of curves
- **Integral Calculus**: Concerned with accumulation of quantities and areas under curves

## Why Study Calculus?

Calculus is fundamental to many fields including:
- Physics and Engineering
- Economics and Finance
- Computer Science
- Biology and Medicine

## Historical Context

Calculus was independently developed by Isaac Newton and Gottfried Wilhelm Leibniz in the 17th century. Their work revolutionized mathematics and science.`,
          keyTakeaways: [
            'Calculus studies continuous change',
            'Two main branches: differential and integral',
            'Essential for science and engineering',
            'Developed by Newton and Leibniz',
          ],
          relatedResources: [
            { title: 'Calculus Textbook', url: 'https://example.com/textbook' },
            { title: 'Interactive Calculus', url: 'https://example.com/interactive' },
          ],
          completed: true,
          quiz: {
            id: 'quiz-1-1',
            title: 'Introduction Quiz',
            description: 'Test your understanding of calculus basics',
            questions: [
              {
                id: 'q1',
                question: 'What are the two main branches of calculus?',
                options: [
                  'Addition and Subtraction',
                  'Differential and Integral',
                  'Geometry and Algebra',
                  'Trigonometry and Statistics',
                ],
                correctAnswer: 1,
                explanation: 'Calculus has two main branches: differential calculus (rates of change) and integral calculus (accumulation).',
              },
              {
                id: 'q2',
                question: 'Who independently developed calculus in the 17th century?',
                options: [
                  'Einstein and Hawking',
                  'Newton and Leibniz',
                  'Pythagoras and Euclid',
                  'Fibonacci and Pascal',
                ],
                correctAnswer: 1,
                explanation: 'Isaac Newton and Gottfried Wilhelm Leibniz independently developed calculus around the same time.',
              },
            ],
            passingScore: 70,
            duration: '5 minutes',
          },
        },
        {
          id: 'lesson-1-2',
          title: 'Lesson 2: Limits and Continuity',
          description: 'Understanding limits and the concept of continuity.',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          duration: '20:00',
          content: `# Limits and Continuity

## What is a Limit?

A limit describes the behavior of a function as its input approaches a particular value.

### Formal Definition
\`\`\`math
lim(x→a) f(x) = L
\`\`\`

This means that as x gets arbitrarily close to a (but not equal to a), f(x) gets arbitrarily close to L.

## Continuity

A function is continuous at a point if:
1. The function is defined at that point
2. The limit exists at that point
3. The limit equals the function value

### Types of Discontinuities
- Removable discontinuity
- Jump discontinuity
- Infinite discontinuity`,
          keyTakeaways: [
            'Limits describe function behavior near a point',
            'Continuity requires function value equals limit',
            'Three types of discontinuities exist',
            'Essential foundation for differentiation',
          ],
          relatedResources: [
            { title: 'Limit Calculator', url: 'https://example.com/limits' },
          ],
          completed: false,
          quiz: {
            id: 'quiz-1-2',
            title: 'Limits Quiz',
            description: 'Test your understanding of limits and continuity',
            questions: [
              {
                id: 'q1',
                question: 'What does a limit describe?',
                options: [
                  'The exact value of a function',
                  'The behavior of a function as input approaches a value',
                  'The slope of a tangent line',
                  'The area under a curve',
                ],
                correctAnswer: 1,
                explanation: 'A limit describes the behavior of a function as its input approaches a particular value.',
              },
              {
                id: 'q2',
                question: 'Which of the following is NOT a type of discontinuity?',
                options: [
                  'Removable discontinuity',
                  'Jump discontinuity',
                  'Infinite discontinuity',
                  'Continuous discontinuity',
                ],
                correctAnswer: 3,
                explanation: 'Continuous discontinuity is not a real type. The three main types are removable, jump, and infinite.',
              },
            ],
            passingScore: 70,
            duration: '5 minutes',
          },
        },
        {
          id: 'lesson-1-3',
          title: 'Lesson 3: Practical Applications',
          description: 'Real-world applications of limits and continuity.',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          duration: '18:00',
          content: `# Practical Applications

## Physics Applications
- Velocity as limit of average velocity
- Acceleration as limit of average acceleration
- Work as limit of Riemann sums

## Economics Applications
- Marginal cost as derivative
- Marginal revenue as derivative
- Consumer surplus as integral

## Engineering Applications
- Stress calculations
- Heat transfer rates
- Fluid dynamics`,
          keyTakeaways: [
            'Velocity and acceleration use limits',
            'Marginal analysis uses derivatives',
            'Integration calculates totals and areas',
            'Applied in all STEM fields',
          ],
          relatedResources: [
            { title: 'Case Studies', url: 'https://example.com/cases' },
          ],
          completed: false,
          quiz: {
            id: 'quiz-1-3',
            title: 'Applications Quiz',
            description: 'Test your knowledge of practical applications',
            questions: [
              {
                id: 'q1',
                question: 'In physics, what does velocity represent?',
                options: [
                  'The limit of average velocity',
                  'The total distance traveled',
                  'The rate of change of position',
                  'Both A and C',
                ],
                correctAnswer: 3,
                explanation: 'Velocity is the instantaneous rate of change of position, which is the limit of average velocity as the time interval approaches zero.',
              },
            ],
            passingScore: 70,
            duration: '3 minutes',
          },
        },
      ],
    },
    {
      id: 'module-2',
      title: 'Module 2: Differentiation',
      description: 'Learn the rules and applications of derivatives.',
      duration: '3 hours',
      completed: false,
      lessons: [
        {
          id: 'lesson-2-1',
          title: 'Lesson 1: The Derivative',
          description: 'Understanding derivatives as rates of change.',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          duration: '22:00',
          content: `# The Derivative

## Definition

The derivative of a function f(x) at point a is:
\`\`\`math
f'(a) = lim(h→0) [f(a+h) - f(a)]/h
\`\`\`

## Geometric Interpretation

The derivative represents the slope of the tangent line to the curve at a point.

## Physical Meaning

- Position → Velocity (derivative)
- Velocity → Acceleration (derivative)`,
          keyTakeaways: [
            'Derivative measures instantaneous rate of change',
            'Geometrically: slope of tangent line',
            'Physically: velocity from position',
            'Foundation for optimization problems',
          ],
          relatedResources: [],
          completed: false,
          quiz: {
            id: 'quiz-2-1',
            title: 'Derivative Quiz',
            description: 'Test your understanding of derivatives',
            questions: [
              {
                id: 'q1',
                question: 'What does the derivative represent geometrically?',
                options: [
                  'Area under curve',
                  'Slope of tangent line',
                  'Volume of solid',
                  'Length of curve',
                ],
                correctAnswer: 1,
                explanation: 'The derivative represents the slope of the tangent line to the curve at a point.',
              },
              {
                id: 'q2',
                question: 'What is the physical meaning of the second derivative?',
                options: [
                  'Position',
                  'Velocity',
                  'Acceleration',
                  'Jerk',
                ],
                correctAnswer: 2,
                explanation: 'The second derivative represents acceleration, which is the rate of change of velocity.',
              },
            ],
            passingScore: 70,
            duration: '8 minutes',
          },
        },
        {
          id: 'lesson-2-2',
          title: 'Lesson 2: Derivative Rules',
          description: 'Learn basic differentiation rules.',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          duration: '25:00',
          content: `# Derivative Rules

## Basic Rules

### Power Rule
\`\`\`math
d/dx(x^n) = nx^(n-1)
\`\`\`

### Sum Rule
\`\`\`math
d/dx[f(x) + g(x)] = f'(x) + g'(x)
\`\`\`

### Product Rule
\`\`\`math
d/dx[f(x) * g(x)] = f'(x)g(x) + f(x)g'(x)
\`\`\`

### Quotient Rule
\`\`\`math
d/dx[f(x)/g(x)] = [f'(x)g(x) - f(x)g'(x)]/g(x)^2
\`\`\``,
          keyTakeaways: [
            'Power rule for x^n',
            'Sum/difference rules',
            'Product rule for multiplication',
            'Quotient rule for division',
          ],
          relatedResources: [],
          completed: false,
        },
        {
          id: 'lesson-2-3',
          title: 'Lesson 3: Chain Rule',
          description: 'Master the chain rule for composite functions.',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          duration: '20:00',
          content: `# Chain Rule

## Definition

For composite function f(g(x)):
\`\`\`math
d/dx[f(g(x))] = f'(g(x)) * g'(x)
\`\`\`

## Example

Find derivative of f(x) = (x² + 1)³
- Outer function: u³, derivative: 3u²
- Inner function: x² + 1, derivative: 2x
- Chain rule: 3(x² + 1)² * 2x = 6x(x² + 1)²`,
          keyTakeaways: [
            'Chain rule for composite functions',
            'Identify outer and inner functions',
            'Multiply outer derivative by inner derivative',
            'Essential for complex functions',
          ],
          relatedResources: [],
          completed: false,
        },
      ],
    },
    {
      id: 'module-3',
      title: 'Module 3: Integration',
      description: 'Learn integration techniques and applications.',
      duration: '2.5 hours',
      completed: false,
      lessons: [
        {
          id: 'lesson-3-1',
          title: 'Lesson 1: Antiderivatives',
          description: 'Understanding antiderivatives and indefinite integrals.',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          duration: '18:00',
          content: `# Antiderivatives

## Definition

An antiderivative of f(x) is a function F(x) such that:
\`\`\`math
F'(x) = f(x)
\`\`\`

## Indefinite Integral

The indefinite integral represents all antiderivatives:
\`\`\`math
∫f(x)dx = F(x) + C
\`\`\`

Where C is the constant of integration.`,
          keyTakeaways: [
            'Antiderivative reverses differentiation',
            '+C represents all possible constants',
            'Multiple functions can have same derivative',
            'Foundation for definite integrals',
          ],
          relatedResources: [],
          completed: false,
        },
        {
          id: 'lesson-3-2',
          title: 'Lesson 2: Definite Integrals',
          description: 'Understanding area under curves.',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          duration: '22:00',
          content: `# Definite Integrals

## Definition

\`\`\`math
∫[a to b] f(x)dx = F(b) - F(a)
\`\`\`

## Fundamental Theorem of Calculus

Connects differentiation and integration.

## Area Under Curve

Definite integral calculates signed area between curve and x-axis.`,
          keyTakeaways: [
            'Calculates signed area under curve',
            'Fundamental Theorem connects calculus',
            'Negative area below x-axis',
            'Applications in physics and economics',
          ],
          relatedResources: [],
          completed: false,
        },
      ],
    },
    {
      id: 'module-4',
      title: 'Module 4: Applications',
      description: 'Real-world applications of calculus.',
      duration: '2 hours',
      completed: false,
      lessons: [
        {
          id: 'lesson-4-1',
          title: 'Lesson 1: Optimization Problems',
          description: 'Finding maximums and minimums.',
          videoUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
          duration: '20:00',
          content: `# Optimization Problems

## Finding Extrema

1. Find critical points: f'(x) = 0
2. Use second derivative test:
   - f''(x) > 0: local minimum
   - f''(x) < 0: local maximum

## Applications
- Business: maximize profit
- Engineering: minimize material
- Physics: optimize trajectory`,
          keyTakeaways: [
            'Critical points where derivative is zero',
            'Second derivative test for classification',
            'Optimization in real-world problems',
            'Constraints and boundary conditions',
          ],
          relatedResources: [],
          completed: false,
        },
      ],
    },
  ],
  progress: 25,
  enrolledStudents: 12543,
  rating: 4.8,
  reviews: [
    {
      id: 'review-1',
      studentName: 'Alex Chen',
      rating: 5,
      comment: 'Excellent course! Dr. Johnson explains complex concepts clearly. The examples are very helpful.',
      date: '2 weeks ago',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=50&h=50&fit=crop&crop=faces',
    },
    {
      id: 'review-2',
      studentName: 'Maria Garcia',
      rating: 5,
      comment: 'Best calculus course I have taken. The video lessons are engaging and the quizzes really help reinforce learning.',
      date: '1 month ago',
      avatar: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=50&h=50&fit=crop&crop=faces',
    },
    {
      id: 'review-3',
      studentName: 'James Wilson',
      rating: 4,
      comment: 'Great content and explanations. Would love more practice problems and additional examples.',
      date: '3 weeks ago',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=50&h=50&fit=crop&crop=faces',
    },
  ],
  certificate: {
    id: 'cert-1',
    title: 'Certificate of Completion',
    issuer: 'Learnrithm AI',
    imageUrl: 'https://images.unsplash.com/photo-1586281380349-632531db7ed4?w=600&h=400&fit=crop',
  },
  createdAt: '2024-01-15',
  updatedAt: '2024-01-20',
};

// Helper function to get course data
export function getCourseData(courseId: string): Course {
  // In a real app, this would fetch from an API
  return sampleCourse;
}

// Helper function to get lesson
export function getLesson(courseId: string, lessonId: string): Lesson | undefined {
  const course = getCourseData(courseId);
  for (const module of course.modules) {
    const lesson = module.lessons.find((l) => l.id === lessonId);
    if (lesson) return lesson;
  }
  return undefined;
}

// Helper function to get quiz
export function getQuiz(quizId: string): Quiz | undefined {
  const course = sampleCourse;
  for (const module of course.modules) {
    for (const lesson of module.lessons) {
      if (lesson.quiz && lesson.quiz.id === quizId) {
        return lesson.quiz;
      }
    }
  }
  return undefined;
}
