/* Short excerpts from the essay library, published at /essay-examples/<slug>.
   The owner gave permission to publish short excerpts on 2026-12-26.

   Choosing one:
   - Quote exactly. "[…]" marks a cut. The build fails if a quote isn't word
     for word in the essay, or runs past the limits below.
   - Leave out anything that could point to the writer: names, home towns,
     area codes, employers, their own clubs or nonprofits, awards, grades,
     and anything about health or money at home.
   - The owner confirmed on 2026-12-26 that these are all essays that worked,
     by students who were admitted. Say that much. The library doesn't record
     results, and several students wrote for many colleges, so don't say a
     given essay got someone into the college named beside it. */

export interface Excerpt {
  id: string;       // the essay's id in data/sampleEssays.json
  title: string;    // our name for it, not the student's
  label: string;    // what kind of question it answers
  prompt: string;
  quote: string;    // blank line = new paragraph, […] = a cut
  does: string;     // what the writing is doing
  tryIt: string;    // something to do with your own draft
}

export interface ExcerptPage {
  slug: string;
  name: string;         // short name, for links
  title: string;
  search: string;       // title in search results
  description: string;
  updated: string;      // YYYY-MM-DD
  answer: string;
  /** Which essays in the library this page stands for. */
  match: (schoolSlug: string) => boolean;
  libraryName: string;  // "UC answers", as in "117 UC answers"
  excerpts: Excerpt[];
  lessons: { h: string; points: string[] };
  faqs: { q: string; a: string }[];
  sources?: [string, string][];
}

export const MAX_WORDS = 70;
export const MAX_SHARE = 1 / 3;

const NOT_A_GUARANTEE = {
  q: 'Did these essays get the students in?',
  a: 'They were written by students who were admitted. No essay does it alone, though: colleges read it next to grades, classes and activities. Some students applied to several colleges, so a college’s name here tells you who asked the question. Read these for how they’re written, not as a formula.',
};
const DONT_COPY = {
  q: 'Can I borrow a line or an idea?',
  a: 'Not a line. Colleges check for copied writing, and these are now public. Borrowing a move is fine: opening on a sound, coming back to your first image, naming the exact thing. The details have to be yours.',
};

export const EXCERPT_PAGES: ExcerptPage[] = [
  {
    slug: 'uc-personal-insight-questions',
    name: 'UC personal insight questions',
    title: 'UC essays that worked: one for each of the eight questions',
    search: 'UC PIQ Examples That Worked: All 8 Questions',
    description: 'Excerpts by admitted students for all eight UC personal insight questions, each with a note on what it does and how to try it yourself.',
    updated: '2026-12-26',
    answer: 'You answer four of the eight questions, in up to 350 words each, and all eight count the same. UC readers look at what you say more than how prettily you say it, so choose the four where you have something specific to tell them.',
    match: (s) => s === 'university-of-california',
    libraryName: 'UC essays',
    excerpts: [
      {
        id: 'se0157', title: 'The family translator', label: 'Question 1: leadership',
        prompt: 'Describe an example of your leadership experience in which you have positively influenced others, helped resolve disputes or contributed to group efforts over time.',
        quote: 'I\'m the translator for my family. Whenever we go out, whether it\'s shopping, ordering food, running errands, or talking to neighbors, I\'m the one who helps my parents and relatives understand what\'s going on.',
        does: 'There’s no title and no team here. The student noticed that people already count on them, and called it what it is. UC says leadership doesn’t need a position.',
        tryIt: 'Finish this sentence three ways: “People come to me when…”',
      },
      {
        id: 'se0111', title: 'Cardboard and hot glue', label: 'Question 2: creative side',
        prompt: 'Every person has a creative side, and it can be expressed in many ways: problem solving, original and innovative thinking, and artistically, to name a few. Describe how you express your creative side.',
        quote: 'Cardboard and hot glue – that\'s all I needed to express my creative side. […] To my surprise, after leaving it on the deck outside with some bird food, I had a few visitors stop by.',
        does: 'It answers the question in the first sentence, using two things you can picture. The “it” is a bird feeder, and the birds turning up is a small, true reward.',
        tryIt: 'Name the materials. What would be on the table if someone walked in on you making something?',
      },
      {
        id: 'se0144', title: 'One more bowl', label: 'Question 3: talent or skill',
        prompt: 'What would you say is your greatest talent or skill? How have you developed and demonstrated that talent over time?',
        quote: '"One more bowl please".\n\nThat line never gets old. […] there were far too many times where the food ejected straight onto the stovetop when the angle or wrist maneuver was off.',
        does: 'Somebody else says the student can cook, which is easier to believe than saying it yourself. Then the student admits to the mess behind it.',
        tryIt: 'Write down what someone has said to you because of this skill. Then write down the time it went wrong.',
      },
      {
        id: 'se0119', title: 'The gates of preschool', label: 'Question 4: educational opportunity or barrier',
        prompt: 'Describe how you have taken advantage of a significant educational opportunity or worked to overcome an educational barrier you have faced.',
        quote: '“You need to let go.” My mother said, trying to shake my arm off as I violently cried into her coat. We were at the gates of hell. In thick bold lettering presented my doom. “Preschool.”',
        does: 'The drama is a joke, and the last word lets you in on it. It also sets up the real subject, which is asking for help in English class years later.',
        tryIt: 'Find the earliest time you did the thing your answer is about. Could it be your first three sentences?',
      },
      {
        id: 'se0203', title: 'The missed penalty', label: 'Question 5: significant challenge',
        prompt: 'Describe the most significant challenge you have faced and the steps you have taken to overcome this challenge. How has this challenge affected your academic achievement?',
        quote: 'Silence. Not a word out of anyone\'s mouth, it was like taking a penalty in the World Cup final – and missing. […] Now, when I stand in front of a crowd, I don\'t see it as a penalty kick that I might miss. I see it as a chance to share a story worth hearing.',
        does: 'These are the first and last lines. The same picture comes back with a new meaning, so you can see what changed without being told.',
        tryIt: 'Reread your opening image. Write one last sentence that uses it again and means something different.',
      },
      {
        id: 'se0106', title: 'The birthday candle', label: 'Question 6: academic subject',
        prompt: 'Think about an academic subject that inspires you. Describe how you have furthered this interest inside and/or outside of the classroom.',
        quote: 'Fire has always terrified me. I never understood how flames could move so unpredictably, consuming everything in their path. The faint voices singing “Happy Birthday” to me were drowned out by the hypnotizing flame on the candle of my cake that seemed to be alive.',
        does: 'An essay about loving chemistry that starts with being scared of it. You want to know how one turned into the other. Later the student grows crystals at home, which answers the “outside the classroom” part.',
        tryIt: 'What did you think of this subject before you liked it?',
      },
      {
        id: 'se0173', title: 'Cleaning the library', label: 'Question 7: school or community',
        prompt: 'What have you done to make your school or your community a better place?',
        quote: 'There was a rule about eating in the library: "if you eat in the library, you must clean up after yourself", but some students tend to ignore it. […] The job was easy but important. It was to wipe down tables, clean shelves, reorganize them alphabetically, and pick up any trash.',
        does: 'It’s a small job, described at its real size. You know exactly what the student did with their hands, and that’s worth more than a big claim.',
        tryIt: 'List what you did as verbs: wiped, sorted, called, carried. If you can’t, the answer is still too vague.',
      },
      {
        id: 'se0215', title: 'Zugzwang', label: 'Question 8: strong candidate',
        prompt: 'Beyond what has already been shared in your application, what do you believe makes you a strong candidate for admissions to the University of California?',
        quote: 'As I watched more games, I learned about "zugzwang," a position where you must move even though any move will worsen your situation. I\'ve encountered this in life, as Math 3 became my greatest zugzwang […]',
        does: 'One odd word from chess explains being stuck in math. The rest of the answer stays with chess, so the reader has one clear idea to remember.',
        tryIt: 'What word do people in your hobby use that nobody else knows? See if it explains something outside the hobby.',
      },
    ],
    lessons: { h: 'What to take from these', points: [
      '**They answer the question early.** With 350 words there’s no room for a long windup.',
      '**They pick small things.** A bird feeder, a library table, a birthday candle.',
      '**They leave the résumé alone.** Your activities list already covers it.',
      '**The four should cover four sides of you.** If two of your answers are about the same club, swap one.',
    ] },
    faqs: [
      { q: 'Which four questions should I choose?', a: 'The four where you can give a specific example. UC says all eight get equal consideration, so choosing one over another gives you no advantage.' },
      { q: 'How long should each answer be?', a: 'Up to 350 words. That’s a limit, not a target. Use what you need to give one example and say what it meant.' },
      { q: 'Do UC answers need a creative opening?', a: 'No. UC says its readers aren’t judging style or structure. A clear first sentence that answers the question is a good opening.' },
      { q: 'Can I reuse my Common App essay?', a: 'You can reuse the story, but not the essay. It’s too long, and each UC question asks for something narrower.' },
      NOT_A_GUARANTEE, DONT_COPY,
    ],
    sources: [
      ['University of California: personal insight questions', 'https://admission.universityofcalifornia.edu/how-to-apply/applying-as-a-first-year/personal-insight-questions.html'],
      ['UC guide for first-year applicants (PDF)', 'https://admission.universityofcalifornia.edu/_blocks/how-to-apply/first-year-applicants/new-ada-fy-piq.pdf'],
    ],
  },
  {
    slug: 'common-app',
    name: 'Common App essays',
    title: 'Common App essays that worked, and what each one is doing',
    search: 'Common App Essays That Worked, With Notes',
    description: 'Common App essay examples by admitted students: openings, a turning point and a line of dialogue, each with a note on why it works.',
    updated: '2026-12-26',
    answer: 'The essays people remember are rarely about big events. These are about a second-grade book, a knock on the door, a dead plant, a few lines of code and some sneakers. What they share is detail only that student could have written.',
    match: (s) => s === 'common-application',
    libraryName: 'Common App essays',
    excerpts: [
      {
        id: 'se0025', title: 'Five. Pages.', label: 'An opening with a voice',
        prompt: 'Prompt 5: Discuss an accomplishment, event, or realization that sparked a period of personal growth and a new understanding of yourself or others.',
        quote: 'I wrote my first book in the second grade. […] To save you the trouble of reading it, although it\'s completely illegible, my main character Suzy was able to fight off the dragon and reach her happy ending in a matter of five pages. Five. Pages.',
        does: 'You can hear someone talking. The student laughs at their younger self, and the two one-word sentences do what an exclamation mark can’t.',
        tryIt: 'Tell the story out loud to a friend and record it. Keep the sentence that made them laugh.',
      },
      {
        id: 'se0032', title: 'The serial door-knocker', label: 'An opening with sound',
        prompt: 'Prompt 1: Some students have a background, identity, interest, or talent that is so meaningful they believe their application would be incomplete without it. If this sounds like you, then please share your story.',
        quote: 'Knock, knock.\n\n“Can my friend come out?” “Can my other friend come outside?”\n\nThat was me, every day for five years in what I call my serial-door-knocker phase.',
        does: 'It starts with a noise, then a voice, then the explanation. The made-up name, “serial-door-knocker phase”, is something no other applicant has.',
        tryIt: 'Give your habit or phase a name, the way your family would.',
      },
      {
        id: 'se0033', title: 'The overwatered plant', label: 'The part that went wrong',
        prompt: 'An essay on a topic of the student’s choice.',
        quote: 'How often was I supposed to water it? Once a day? Once a week? Maybe every two weeks? […] A month later, my first plant died—overwatered, something I learned only after I attempted to take it off the top of my shelf, when a flood of excess water spilled down my shirt.',
        does: 'The lesson is patience, but the student lets the water down the shirt say it first. Failure this ordinary is easy to believe.',
        tryIt: 'Find the sentence where you state your lesson. Put the moment that taught it right before.',
      },
      {
        id: 'se0037', title: 'Add another loop', label: 'One line of dialogue',
        prompt: 'Prompt 6: Describe a topic, idea, or concept you find so engaging that it makes you lose all track of time.',
        quote: 'I tapped on his shoulder and quietly presented my for-loop code. His reaction was reserved, and he said, “Next time, add another loop,” but I knew deep inside he was brimming with pride.',
        does: 'Five words from a parent tell you about the whole relationship. An essay about coding turns out to have a person in it.',
        tryIt: 'Add one thing somebody really said to you. Keep it short, and don’t improve it.',
      },
      {
        id: 'se0028', title: 'Gone by 7:01', label: 'A saying, turned around',
        prompt: 'An essay on a topic of the student’s choice.',
        quote: 'You may not be able to judge a book by its cover, but you can learn a lot about someone from their shoes. At 12 years old, I bought and resold shoes. At 7:00 am sharp, I\'d rush to "cop" a coveted sneaker and by 7:01 they\'d be sold out.',
        does: 'Opening on a well-known saying is risky, because everyone has heard it. This one gets away with it by arguing back, then moving straight to an exact minute.',
        tryIt: 'If your draft opens with a saying or a quotation, delete it and see if the next sentence is a better start.',
      },
    ],
    lessons: { h: 'What to take from these', points: [
      '**Start small.** None of these openings tries to sound important.',
      '**Be exact.** Five pages, 7:01, five years. Numbers and names make a story sound true.',
      '**Let something go wrong.** Readers trust a writer who admits it.',
      '**Then say what it means to you now.** An excerpt can’t show this part, and it’s the part most drafts skip.',
    ] },
    faqs: [
      { q: 'How long is a Common App essay?', a: 'Between 250 and 650 words. The five here run from 631 to 649.' },
      { q: 'Does the prompt I pick matter?', a: 'Not to the reader. Write the essay first, then choose the prompt it fits. The last prompt lets you write about anything.' },
      { q: 'Is my topic too ordinary?', a: 'Probably not. These are about houseplants, sneakers and knocking on doors. An ordinary topic with your own details beats a dramatic one anyone could have written.' },
      NOT_A_GUARANTEE, DONT_COPY,
    ],
    sources: [
      ['Common App: 2026–27 essay prompts', 'https://www.commonapp.org/blog/announcing-2026-2027-common-app-essay-prompts'],
    ],
  },
  {
    slug: 'supplemental-essays',
    name: 'Supplemental essays',
    title: 'Supplemental essays that worked, by type of question',
    search: 'Supplemental Essays That Worked, by Question',
    description: 'Supplemental essay examples by admitted students: why this college, community, roommate letters, activities and the odd short ones, with notes.',
    updated: '2026-12-26',
    answer: 'Most supplements come down to a handful of questions: why us, your community, an activity, an idea you love, a letter, or something odd. Learn what each is really asking and you can reuse your thinking, though never the same essay, across your list.',
    match: (s) => s !== 'university-of-california' && s !== 'common-application',
    libraryName: 'supplemental essays',
    excerpts: [
      {
        id: 'se0219', title: 'Hogwarts, then homework', label: 'Why this college',
        prompt: 'University of Chicago: How does the University of Chicago, as you know it now, satisfy your desire for a particular kind of learning, community, and future?',
        quote: 'Hogwarts. That is all I could think of when I first laid eyes upon UChicago’s Harper Library. […] I daydreamed about the campus and wondered if UChicago could turn me into a wizard of medicine.',
        does: 'The comparison is fun but common. What earns it is the next paragraph, which moves to a scientist who worked there and why the student looked him up.',
        tryIt: 'Swap in another college’s name. If your paragraph still makes sense, it isn’t finished.',
      },
      {
        id: 'se0062', title: 'The almond croissant', label: 'Why this place',
        prompt: 'Northwestern University: What aspects of our location are most compelling to you, and why?',
        quote: 'I can\'t wait to do my work at Patisserie Coralie, a French bakery nearby. While I\'m not a coffee addict, this shop has one of my favorite drinks, a French Soda, and my go-to almond croissant.',
        does: 'Many answers would mention the lake or the skyline. This one names a bakery and an order, so you can picture the student living there.',
        tryIt: 'Plan one ordinary Tuesday at this college. Where would you be at 4 p.m.?',
      },
      {
        id: 'se0232', title: 'Anagrams at 11 p.m.', label: 'A community you belong to',
        prompt: 'University of Michigan: Choose one of the communities to which you belong, and describe that community and your place within it.',
        quote: 'I remember conversations on pendulums and leap seconds going to discussions about people who are born in leap years, I remember working on anagrams at 11 P.M. with light music playing and storytelling. […] We’d laugh about physics and cry about codebusters, but it was always perfect.',
        does: 'It’s a science team, and there isn’t a trophy in sight. You learn what being in the room was like, which is what the question asks.',
        tryIt: 'What does your group talk about when nobody is working?',
      },
      {
        id: 'se0221', title: 'Double the stench', label: 'An activity or responsibility',
        prompt: 'University of Florida: Please provide more details on your most meaningful commitment outside of the classroom while in high school and explain why it was meaningful.',
        quote: 'Taking out the trash. Vacuuming the car. Mowing the lawn. These were the chores I dreaded most in high school. […] I learned accountability the week I skipped taking out the trash, only to be greeted impolitely with more than double the stench the next time around.',
        does: 'Chores count. The student doesn’t pretend to have loved them, and “accountability” arrives with a smell attached.',
        tryIt: 'Circle every big word like “leadership” or “accountability”. Put the moment that taught it in the same sentence.',
      },
      {
        id: 'se0083', title: 'Awake at 2 a.m.', label: 'An idea that excites you',
        prompt: 'Stanford University: Reflect on an idea or experience that makes you genuinely excited about learning.',
        quote: 'It\'s 2:00 a.m., I should be sleeping, but I\'m still wide awake, cruising the world through Google street view. […] This explains why a shop serving sizzling takoyaki can be right next to a single-family home […]',
        does: 'The subject is zoning law, which sounds dull until there’s takoyaki in it. You see what the student does when nobody has set homework.',
        tryIt: 'What did you last look up at midnight? Follow it three searches deep and write down where you ended up.',
      },
      {
        id: 'se0087', title: 'The alarm clock', label: 'A letter to a roommate',
        prompt: 'Stanford University: Write a note to your future roommate that reveals something about you or that will help your roommate—and us—get to know you better.',
        quote: 'I hate my alarm clock.\n\nBut every morning, like a broken record, I let it ring […] if we can deal with my alarm clock, I think we\'ll be able to deal with anything as roommates.',
        does: 'It’s a note you might really send. A small flaw, owned up to early, is friendlier than a list of good qualities.',
        tryIt: 'What should someone sharing a room with you know by the second morning?',
      },
      {
        id: 'se0070', title: 'Socks with sandals', label: 'Something playful',
        prompt: 'Pomona College: Imagine having a 1 a.m. debate/discussion with your peers in college about an issue you care about. What is that issue, and what is the discussion?',
        quote: 'I support socks with sandals in public, but only if they are funky socks matched with Birkenstocks or Crocs, because if you\'re going to reveal your socks you might as well make them fun to look at.',
        does: 'A silly subject, argued properly, with a condition and a reason. It shows how the student thinks and what they’d be like at one in the morning.',
        tryIt: 'Pick a harmless opinion you’d defend for an hour. Write the other side’s best point too.',
      },
      {
        id: 'se0066', title: 'Ten more minutes', label: 'A quirk',
        prompt: 'Occidental College: Quirks, idiosyncrasies, peculiarities. They help differentiate us. What is one of yours?',
        quote: 'Whenever I decide to paint my nails, it takes me at least ten minutes just to decide what I want to do, and then sometimes it takes me another ten minutes to decide if that\'s what I honestly, genuinely want to do.',
        does: 'The sentence takes as long to make up its mind as the student does. That’s the quirk, shown on the page.',
        tryIt: 'Ask a sibling or a friend for your most annoying harmless habit. Use their words.',
      },
      {
        id: 'se0095', title: 'Einstein’s greatest accomplishment', label: 'The 50-word answer',
        prompt: 'Stanford University: What historical moment or event do you wish you could have witnessed?',
        quote: 'Albert Einstein\'s greatest accomplishment. No, not when he discovered the theory of general relativity.',
        does: 'The answer turns out to be how much he slept. With 50 words, one surprise is enough, and there’s no space to explain the joke.',
        tryIt: 'Write your honest first answer before the impressive one. The first is often better.',
      },
    ],
    lessons: { h: 'What to take from these', points: [
      '**Find the real question.** “Why us” means “what would you do here?” “Community” means “who are you with other people?”',
      '**Name things.** A bakery, a game, a chore. Praise for a college’s “rigorous academics” could be about anywhere.',
      '**Match the size.** A 50-word answer gets one idea. A 250-word answer gets one story.',
      '**Read your supplements together.** They should add up to more than your main essay already said.',
    ] },
    faqs: [
      { q: 'Are these this year’s questions?', a: 'They’re the questions each student was asked in the year they applied. Colleges change them, so check the current ones in your application before you write.' },
      { q: 'Can I reuse a supplement for another college?', a: 'You can reuse the story when two colleges ask the same thing. Rewrite it for each one, and check twice that the right college’s name is in it.' },
      { q: 'How do I write a “why us” essay?', a: 'Find two or three things you’d use at that college, such as a class, a club or a place, and say what you’d do with each. Then connect them to something you already do.' },
      NOT_A_GUARANTEE, DONT_COPY,
    ],
  },
];

export const excerptPage = (slug: string) => EXCERPT_PAGES.find((p) => p.slug === slug);

const words = (s: string) => s.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const flat = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Stops the build if a quote isn't exactly what the student wrote, or is
    longer than we said we would publish. */
export function checkExcerpt(x: Excerpt, essay: string | undefined) {
  if (!essay) throw new Error(`Excerpt ${x.id}: no such essay`);
  const source = flat(essay);
  const parts = x.quote.split('[…]').map(flat).filter(Boolean);
  for (const p of parts) if (!source.includes(p)) throw new Error(`Excerpt ${x.id} isn't word for word: "${p}"`);
  const n = words(parts.join(' ')), of = words(source);
  if (n > MAX_WORDS || n / of > MAX_SHARE) throw new Error(`Excerpt ${x.id} is too long: ${n} of ${of} words`);
}
