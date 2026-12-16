/* Sample tutoring sessions (written for testing; no real students) and a
   sample finished lesson page, used by the lesson-page tests and by
   `npm run lesson:compare`, which runs the real engine on these transcripts. */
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

/* A longer session (about 14 minutes) for comparing models. Written to be
   realistic speech-recognition output: no punctuation, a misheard word
   ("malls" for "moles"), a slip the tutor corrects, and some small talk
   that should stay off the page. */
export const STOICHIOMETRY: TranscriptLine[] = [
  T(4, 'tutor', 'hi can you hear me okay great did you get a chance to look at the worksheet'),
  T(15, 'student', 'kind of I got stuck on the limiting reactant ones'),
  T(22, 'tutor', 'perfect that is exactly what we will do today stoichiometry and limiting reactants but first a quick warm up on moles'),
  T(48, 'tutor', 'a mole is just a counting number like a dozen it is six point zero two times ten to the twenty third particles that is avogadros number'),
  T(75, 'student', 'so one mole of anything has that many particles'),
  T(80, 'tutor', 'exactly atoms molecules whatever you are counting and the molar mass tells you how many grams one mole weighs you read it off the periodic table'),
  T(110, 'tutor', 'so water H2O is two hydrogens at about one gram each plus oxygen at sixteen so eighteen grams per mole'),
  T(140, 'tutor', 'the whole game in stoichiometry is grams to malls to malls to grams you never go grams to grams directly'),
  T(165, 'student', 'why can you not just go grams to grams'),
  T(172, 'tutor', 'because the balanced equation talks in moles not grams the coefficients are mole ratios so you always have to pass through moles'),
  T(215, 'tutor', 'let us do an example two H2 plus O2 makes two H2O if I have four grams of hydrogen how many grams of water can I make'),
  T(240, 'student', 'okay four grams of H2 divided by two grams per mole is two moles'),
  T(252, 'tutor', 'good now the ratio from the equation H2 to H2O is two to two so one to one'),
  T(265, 'student', 'so two moles of water'),
  T(270, 'tutor', 'and two moles times eighteen grams per mole is thirty six grams of water'),
  T(300, 'tutor', 'so the steps are one balance the equation two convert grams to moles three use the mole ratio four convert back to grams'),
  T(330, 'student', 'okay that makes sense when there is only one thing given'),
  T(338, 'tutor', 'right and that is where limiting reactant comes in when they give you amounts of two reactants one of them runs out first'),
  T(365, 'tutor', 'think of making sandwiches if you have ten slices of bread and three slices of cheese and each sandwich needs two bread and one cheese the cheese runs out first after three sandwiches the cheese is the limiting reactant'),
  T(400, 'student', 'and the bread is left over'),
  T(404, 'tutor', 'yes the bread is the excess reactant you have four slices left'),
  T(430, 'tutor', 'so same reaction two H2 plus O2 makes two H2O now I give you four grams of hydrogen and sixteen grams of oxygen which one limits'),
  T(470, 'student', 'hydrogen is two moles and oxygen sixteen divided by sixteen is one mole'),
  T(480, 'tutor', 'careful what is the molar mass of O2 not O'),
  T(488, 'student', 'oh thirty two so half a mole'),
  T(495, 'tutor', 'yes that is the classic mistake people use the atomic mass of oxygen instead of the molar mass of the O2 molecule'),
  T(520, 'tutor', 'now for each reactant figure out how much product it could make hydrogen two moles makes two moles of water oxygen half a mole makes'),
  T(540, 'student', 'the ratio is one O2 to two water so one mole of water'),
  T(548, 'tutor', 'right so hydrogen is the limiting reactant and the answer is one mole of water which is eighteen grams'),
  T(575, 'tutor', 'wait let me fix that I said hydrogen limits that is wrong it is oxygen because oxygen makes the smaller amount of product the one that makes less product always limits'),
  T(610, 'student', 'so whichever makes less product is the limiting reactant even if you have more grams of it'),
  T(618, 'tutor', 'exactly grams can fool you always compare in moles of product'),
  T(650, 'tutor', 'quick side note are you still doing robotics on thursdays'),
  T(656, 'student', 'yeah we have a competition next month'),
  T(662, 'tutor', 'nice good luck okay back to chemistry'),
  T(690, 'tutor', 'one more idea percent yield the amount you calculate is the theoretical yield what you actually get in the lab is the actual yield'),
  T(715, 'tutor', 'percent yield is actual over theoretical times one hundred so if we expected eighteen grams of water and got fifteen point three'),
  T(740, 'student', 'fifteen point three over eighteen is point eight five so eighty five percent'),
  T(750, 'tutor', 'perfect percent yield can never be more than one hundred percent in a real reaction if you get more something went wrong like the product was still wet'),
  T(790, 'tutor', 'for homework do the limiting reactant problems one through eight on the worksheet and show the moles of product for each reactant'),
  T(812, 'tutor', 'next week we will do gas stoichiometry'),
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
