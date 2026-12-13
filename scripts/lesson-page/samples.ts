/* Sample tutoring sessions (written for testing; no real students) and a
   sample finished lesson page, used by the lesson-page tests and by
   `npm run lesson:try`, which runs the real engine on these transcripts. */
import type { LessonPage } from '../../lib/lessonPage';
import type { TranscriptLine } from '../../lib/lessonPageAI';

const T = (at: number, role: 'tutor' | 'student', text: string): TranscriptLine => ({ at, role, text });

export const QUADRATICS: TranscriptLine[] = [
  T(5, 'tutor', 'hey how was your weekend all good okay let me share my screen'),
  T(40, 'tutor', 'so today we are doing quadratics on the SAT the big idea is there are three ways to solve them factoring the quadratic formula and completing the square'),
  T(62, 'student', 'I always forget which one to use'),
  T(70, 'tutor', 'right so here is the rule of thumb if it factors nicely factor first if the numbers are ugly go straight to the quadratic formula completing the square is mostly for vertex form questions'),
  T(120, 'tutor', 'let us do one x squared minus five x plus six equals zero what two numbers multiply to six and add to negative five'),
  T(140, 'student', 'negative two and negative three'),
  T(146, 'tutor', 'exactly so it is x minus two times x minus three equals zero so x is two or three'),
  T(200, 'tutor', 'now the quadratic formula x equals negative b plus or minus the square root of b squared minus four a c all over two a'),
  T(230, 'tutor', 'the part under the square root b squared minus four a c is called the discriminant and the SAT loves asking about it'),
  T(250, 'tutor', 'if the discriminant is positive you get two real solutions if it is zero you get exactly one and if it is negative there are no real solutions'),
  T(290, 'student', 'so if they ask how many times the graph crosses the x axis I just check the discriminant'),
  T(298, 'tutor', 'yes perfect that is exactly the trick'),
  T(320, 'tutor', 'try two x squared plus three x plus five how many real solutions'),
  T(345, 'student', 'nine minus forty is negative so none'),
  T(352, 'tutor', 'nice one common mistake people forget the four a c is four times a times c so with a equals two you multiply by two careful there'),
  T(400, 'tutor', 'for homework do problems twelve through twenty in the quadratic set and next time we will do vertex form'),
];

export const PHOTOSYNTHESIS: TranscriptLine[] = [
  T(10, 'tutor', 'okay biology let us review photosynthesis versus cellular respiration because they are basically opposites'),
  T(35, 'tutor', 'photosynthesis happens in the chloroplast it takes carbon dioxide water and light energy and makes glucose and oxygen'),
  T(70, 'tutor', 'cellular respiration happens in the mitochondria it takes glucose and oxygen and releases carbon dioxide water and ATP'),
  T(100, 'student', 'wait so plants do both'),
  T(106, 'tutor', 'great question yes plants do photosynthesis and respiration animals only do respiration'),
  T(150, 'tutor', 'photosynthesis has two stages the light dependent reactions in the thylakoid membranes and the Calvin cycle in the stroma'),
  T(190, 'tutor', 'light reactions make ATP and NADPH and release oxygen from splitting water then the Calvin cycle uses that ATP and NADPH to fix carbon dioxide into sugar'),
  T(240, 'student', 'so the oxygen comes from the water not the carbon dioxide'),
  T(246, 'tutor', 'exactly that is a classic test question a lot of people get it wrong'),
  T(280, 'tutor', 'a way to remember it the light reactions are the solar panels and the Calvin cycle is the factory'),
];

export const SAMPLE_PAGE: LessonPage = {
  title: 'Solving quadratic equations',
  subject: 'SAT Math',
  summary: 'Three ways to solve a quadratic, how to choose between them, and how the discriminant tells you the number of real solutions.',
  sections: [
    { id: 's1', heading: 'Three ways to solve', blocks: [
      { type: 'map', center: 'Solving a quadratic', branches: [
        { label: 'Factoring', children: ['Fastest when it factors nicely'] },
        { label: 'Quadratic formula', children: ['Always works', 'Use when numbers are ugly'] },
        { label: 'Completing the square', children: ['Mostly for vertex form'] },
      ] },
      { type: 'remember', text: 'Factor first. If it doesn’t factor in 30 seconds, switch to the formula.' },
    ] },
    { id: 's2', heading: 'Factoring', blocks: [
      { type: 'example', prompt: 'Solve x² − 5x + 6 = 0', work: ['Find two numbers that multiply to 6 and add to −5: −2 and −3', '(x − 2)(x − 3) = 0'], answer: 'x = 2 or x = 3' },
    ] },
    { id: 's3', heading: 'The discriminant', blocks: [
      { type: 'formula', expression: 'x = (−b ± √(b² − 4ac)) / 2a', meaning: 'The quadratic formula. b² − 4ac is the discriminant.' },
      { type: 'table', columns: ['Discriminant', 'Real solutions', 'Graph crosses the x-axis'], rows: [['Positive', '2', 'Twice'], ['Zero', '1', 'Touches once'], ['Negative', 'None', 'Never']] },
      { type: 'mistake', text: '4ac means 4 × a × c. With a = 2, multiply by 2 as well.' },
    ] },
    { id: 's4', heading: 'Check yourself', blocks: [
      { type: 'check', question: 'How many real solutions does 2x² + 3x + 5 = 0 have?', answer: 'None: 9 − 40 = −31, and a negative discriminant means no real solutions.' },
    ] },
  ],
  next: ['Problems 12–20 in the quadratics set', 'Next session: vertex form'],
};
