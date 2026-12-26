/* The public guides at /guides. Plain words, no invented numbers: every
   figure has a source listed at the bottom of its guide. When a fact changes
   (dates, prompts, prices), edit it here and move `updated` to that day.

   In text, **bold** and [link](/path) work. */

export type Block =
  | string
  | { list: string[] }
  | { avoid: string[] }
  | { steps: [string, string][] }
  | { table: { head: string[]; rows: string[][] } }
  | { note: string };

export interface Guide {
  slug: string;
  title: string;          // the page's headline
  search: string;         // the title in search results (under ~60 characters)
  description: string;    // the line under it (under ~155 characters)
  short: string;          // the card on /guides
  topic: 'Getting help' | 'Applying' | 'Essays' | 'Paying for it';
  updated: string;        // YYYY-MM-DD
  answer: string;         // the short answer, first thing on the page
  sections: { h: string; body: Block[] }[];
  faqs: { q: string; a: string }[];
  sources?: [string, string][];
  next: { text: string; label: string; href: string };
  related: string[];
}

export const GUIDES: Guide[] = [
  {
    slug: 'college-advising',
    title: 'College advising: who can help, what it costs, and how to start',
    search: 'College Advising: Who Can Help and What It Costs',
    description: 'School counselors, free advising programs and private consultants, compared. What each one does, what it costs, and how to get the most from the help you have.',
    short: 'School counselors, free programs and private consultants, side by side.',
    topic: 'Getting help',
    updated: '2026-12-26',
    answer: 'Start with your school counselor, because they are free and they write part of your application. If you need more time than they can give, look at free advising programs next, then at a private consultant for the parts where you want one person to work with you closely.',
    sections: [
      { h: 'What a college advisor does', body: [
        'A college advisor helps with five decisions: which classes to take, which activities to spend time on, where to apply, what to write about, and how to pay. No advisor can get you in. The good ones help you make better choices earlier and keep you from missing things.',
        'The title varies. School counselors, college advisors, college consultants and independent educational consultants all do some of this work. What differs is who pays them and how much time they have for you.',
      ] },
      { h: 'Your four options', body: [
        { table: { head: ['Who', 'Cost', 'Good for', 'Watch for'], rows: [
          ['School counselor', 'Free', 'Transcripts, recommendations, knowing your school', 'Limited time with each student'],
          ['Free advising programs', 'Free', 'One-on-one help if you qualify', 'Income or grade rules, and early sign-up'],
          ['Private consultant', 'Paid', 'Regular meetings, essays, a full plan', 'Anyone who promises admission'],
          ['Tools and guides', 'Free or low cost', 'Keeping track, first drafts, deadlines', 'No one is checking on you'],
        ] } },
        'Most students use two or three of these together.',
      ] },
      { h: 'Getting more from your school counselor', body: [
        'Counselors are stretched. Across the country there were about 370 students for every school counselor in 2024–25, and the American School Counselor Association recommends 250. Come prepared and you will get far more out of the time you have.',
        { list: [
          'Book a meeting in the fall of junior year, before the rush.',
          'Bring one page: your classes, grades, activities, and three questions.',
          'Ask which teachers write strong recommendations and when to ask them.',
          'Give at least three weeks’ notice for anything they need to send.',
          'Send a short thank-you afterwards. They remember the students who do.',
        ] },
      ] },
      { h: 'Free advising programs', body: [
        'Several nonprofits give free one-on-one advising, often to students from lower-income families or those who will be first in their family to attend college. Matriculate pairs high school students with trained college mentors online. College Advising Corps places recent graduates inside some high schools. ScholarMatch and Let’s Get Ready are worth a look too.',
        'Rules change every year, and many programs take sign-ups in junior year. Check each program’s own site for who qualifies.',
      ] },
      { h: 'When a private consultant makes sense', body: [
        'It can be worth paying when your counselor has little time, when a student needs someone outside the family to keep them on track, or when the situation is less usual: a school transfer, a big change in grades, a portfolio, or applying from abroad.',
        'If your counselor already knows you well and you mostly need reminders, spend the money elsewhere. Our guide on [choosing a college consultant](/guides/choosing-a-college-consultant) lists what to ask before you sign anything.',
      ] },
    ],
    faqs: [
      { q: 'When should I start college advising?', a: 'Ninth and tenth grade are for classes, activities and good habits. Most students start talking about specific colleges in the middle of junior year. Starting as a senior still works; you just have less room to change course.' },
      { q: 'Is college advising the same as college consulting?', a: 'Mostly. “Advising” is the word schools and nonprofits use for free help. “Consulting” usually means a private service that a family pays for.' },
      { q: 'Can a college advisor guarantee admission?', a: 'No. Colleges make their own decisions, and nobody outside the college can promise one. Treat any guarantee as a reason to walk away.' },
    ],
    sources: [
      ['American School Counselor Association: student-to-counselor ratios, 2024–25', 'https://www.schoolcounselor.org/getmedia/62807f33-a020-4c4f-ac6f-bf284803fd97/pr_ratios-24-25.pdf'],
      ['K-12 Dive: more students have access to school counselors', 'https://www.k12dive.com/news/more-students-have-access-to-school-counselors/812609/'],
    ],
    next: { text: 'Want to talk it through with a person? The first call is free and lasts 30 minutes.', label: 'Book a free call', href: '/contact' },
    related: ['choosing-a-college-consultant', 'college-list', 'behind-on-applications'],
  },
  {
    slug: 'choosing-a-college-consultant',
    title: 'How to choose a college consultant',
    search: 'How to Choose a College Consultant',
    description: 'What a college consultant does, what families typically pay, ten questions to ask on the first call, and the warning signs that should end it.',
    short: 'Ten questions for the first call, and the signs to walk away.',
    topic: 'Getting help',
    updated: '2026-12-26',
    answer: 'Pick someone who asks about the student before they talk about results, tells you exactly what is included, and will not write the essays. Ask for the total price in writing. Never hire anyone who promises admission.',
    sections: [
      { h: 'What you are paying for', body: [
        'A college consultant spends time a school counselor usually cannot: regular meetings, a plan for the year, a list of colleges that suits this student, and patient feedback on essays. Some also cover test prep, interviews or financial aid.',
        'Help comes in two shapes. **Hourly** suits a single job, such as reviewing a college list or one essay. A **package** covers months or years of work and costs far more, so be sure you will use it.',
      ] },
      { h: 'What it usually costs', body: [
        'Prices vary a lot by region and by how much is included. In a 2022 survey of its members, the Independent Educational Consultants Association reported an average of $230 an hour, and $6,450 for a comprehensive package. Expect current prices to be higher in many places, and treat a much higher quote as something to ask about.',
      ] },
      { h: 'Ten questions for the first call', body: [
        { steps: [
          ['Who will work with my student?', 'You want the name of the person, not only the company.'],
          ['What did you do before this?', 'Listen for time spent with students, in schools or in admissions.'],
          ['How many students do you take each year?', 'It tells you how much attention is realistic.'],
          ['What is included, and what costs extra?', 'Essays, test prep and extra meetings are common add-ons.'],
          ['How do you help with essays?', 'The right answer is questions and feedback. The student writes every word.'],
          ['How do you build a college list?', 'It should include schools the student can afford and is likely to get into.'],
          ['How do you handle money questions?', 'Ask whether they look at net price and financial aid deadlines.'],
          ['How will we hear about progress?', 'Settle how often, and who gets the updates.'],
          ['What happens if it isn’t working?', 'Read the refund and cancellation terms before paying.'],
          ['Do you accept payment from any college?', 'The answer should be no.'],
        ] },
      ] },
      { h: 'Warning signs', body: [
        { avoid: [
          'A promise of admission, or a “success rate” with no explanation of how it is counted.',
          'An offer to write or heavily rewrite essays.',
          'Claims of inside influence at a college.',
          'Pressure to sign today.',
          'A price you only hear after sharing your income.',
        ] },
      ] },
      { h: 'Try the free help first', body: [
        'Before you pay anyone, use what is free: your counselor, a [grade-by-grade college planner](/college-planner), and an [essay checker](/essay-checker). You will know better what you still need, and you may need less than you thought. Our guide to [college advising](/guides/college-advising) compares the options.',
      ] },
    ],
    faqs: [
      { q: 'Is a college consultant worth it?', a: 'It depends on what is missing. A consultant is worth it when a student needs time, structure or an outside voice that school can’t provide. It is not worth it as a way to buy an advantage, because colleges judge the student’s own record and writing.' },
      { q: 'When should we hire one?', a: 'Many families begin in sophomore or junior year. For seniors, a few hours on the college list and main essay can still help. Avoid starting a large package a few weeks before deadlines.' },
      { q: 'Do colleges know if you used a consultant?', a: 'Applications generally don’t ask. Colleges do notice essays that don’t sound like a teenager, which is another reason the student should do the writing.' },
    ],
    sources: [
      ['Independent Educational Consultants Association: State of the Profession, December 2022', 'https://www.iecaonline.com/wp-content/uploads/2017/10/IECA-State-of-the-Profession-December-2022.pdf'],
    ],
    next: { text: 'We’re college consultants too. Bring these ten questions to a free 30-minute call.', label: 'See how we work', href: '/consulting' },
    related: ['college-advising', 'college-list', 'common-app-essay'],
  },
  {
    slug: 'college-application-checklist',
    title: 'College application checklist for seniors, month by month',
    search: 'College Application Checklist for Seniors (2026–27)',
    description: 'What to finish each month of senior year, from August essays to the May 1 reply date. A plain college application checklist for the 2026–27 year.',
    short: 'August to May of senior year, one month at a time.',
    topic: 'Applying',
    updated: '2026-12-26',
    answer: 'Finish your main essay by the end of September, send early applications by November 1, file the FAFSA as soon as you can, send the rest by the first days of January, and choose a college by May 1.',
    sections: [
      { h: 'August and September: build the base', body: [
        { list: [
          'Open your Common App account and fill in the parts that never change.',
          'Settle your college list. See [how to build a college list](/guides/college-list).',
          'Draft your main essay and get it to a version you like.',
          'Ask two teachers for recommendations, in person if you can.',
          'Register for a last SAT or ACT if you want one.',
        ] },
      ] },
      { h: 'October: money and early applications', body: [
        { list: [
          'File the FAFSA. The 2027–28 form opened on September 23, 2026.',
          'Check whether your colleges also need the CSS Profile, which opened October 1.',
          'Decide whether you are applying early, and read [how early decision works](/guides/early-decision-early-action) before you sign anything.',
          'Write the supplements for your early colleges.',
        ] },
      ] },
      { h: 'November: the first big deadlines', body: [
        { list: [
          'November 1 and November 15 are the most common early deadlines.',
          'University of California applications close on November 30.',
          'Submit a few days ahead. Sites slow down on deadline night.',
          'Check each college’s portal a week later to be sure nothing is missing.',
        ] },
      ] },
      { h: 'December and January: regular decision', body: [
        { list: [
          'Early answers start arriving in mid-December. Have your other applications ready either way.',
          'Most regular deadlines fall between January 1 and February 1. Check each one on the college’s own site, because they move from year to year.',
          'Ask your counselor to send mid-year grades where a college wants them.',
          'If a college defers you, send one short, honest update.',
        ] },
      ] },
      { h: 'February to April: compare', body: [
        { list: [
          'Finish any financial aid forms a college has asked for.',
          'Apply for local scholarships. Fewer people apply for them.',
          'When offers arrive, compare what you would really pay after grants, not the sticker price.',
          'Visit, or join an online session, for your top two or three.',
        ] },
      ] },
      { h: 'May 1: choose', body: [
        'May 1 is the usual date to accept an offer and pay a deposit. Tell the other colleges no, so someone on their waitlist hears sooner. Then thank the teachers who wrote for you.',
      ] },
    ],
    faqs: [
      { q: 'How many colleges should I apply to?', a: 'Enough that you would be glad to attend several of them and can afford at least two. For many students that is six to ten. More than that, and the essays start to suffer.' },
      { q: 'What if I am starting in December?', a: 'You still have time for regular decision and for colleges with rolling admission. Read our guide for students who are behind and start with the shortest list you’d be happy with.' },
    ],
    sources: [
      ['NASFAA: the 2027–28 FAFSA', 'https://www.nasfaa.org/news-item/39879'],
    ],
    next: { text: 'Keep every college, date and essay on one page. It’s free.', label: 'Open the college planner', href: '/college-planner' },
    related: ['behind-on-applications', 'early-decision-early-action', 'fafsa-css-profile'],
  },
  {
    slug: 'college-list',
    title: 'How to build a college list you’ll be happy with',
    search: 'How to Build a College List: Reach, Match and Safety',
    description: 'A simple way to build a college list: what you want, what you can pay, and an honest mix of reach, match and safety schools, with rules for telling them apart.',
    short: 'Reach, match and safety, with honest rules for telling them apart.',
    topic: 'Applying',
    updated: '2026-12-26',
    answer: 'Start with what you want and what your family can pay. Then choose about two safety schools, three or four matches and two or three reaches, and make sure you would be happy to attend every one of them.',
    sections: [
      { h: 'Step one: what matters to you', body: [
        'Write down five things before you look at a single ranking. For example: how far from home, how big, what you might study, what you want to do on a Saturday, and what your family can pay each year.',
        'You will change some of these after a visit or two. That’s the point of writing them down.',
      ] },
      { h: 'Step two: the money', body: [
        'Every college that takes federal aid has a net price calculator on its website. It asks about your family’s finances and estimates what you would pay after grants. Run it for every school on your list, with a parent, before you fall for one.',
        'A college with a high sticker price can cost less than a public university once grants are counted. Sometimes the opposite is true. You only find out by checking.',
      ] },
      { h: 'Step three: reach, match, safety', body: [
        { table: { head: ['Type', 'Your grades and scores', 'How many they admit', 'How many to choose'], rows: [
          ['Safety', 'Above most admitted students', 'About half or more', '2'],
          ['Match', 'In the middle of admitted students', 'Roughly 20% to 50%', '3 or 4'],
          ['Reach', 'Below the middle, or anyone at all below 20%', 'Under 20%', '2 or 3'],
        ] } },
        'The last row matters most. A college that turns away more than four in five applicants is a reach for everyone, even with perfect grades.',
        { note: 'A safety school only counts if you can afford it and would be glad to go there.' },
      ] },
      { h: 'Step four: check the list', body: [
        { list: [
          'Can your family afford at least two of them without a lucky scholarship?',
          'Does each one teach what you might want to study, plus a second choice?',
          'Do you know one real reason for each, beyond its name?',
          'Can you finish all the essays? Count them now.',
        ] },
      ] },
    ],
    faqs: [
      { q: 'What do colleges look at most?', a: 'Grades and the classes you took. In a fall 2023 survey by the National Association for College Admission Counseling, about 77% of four-year colleges gave considerable importance to grades in college prep courses, and about 64% to the strength of the curriculum.' },
      { q: 'How many safety schools do I need?', a: 'Two is a good number: one you’re confident about, and one more so that you still have a choice in the spring.' },
    ],
    sources: [
      ['NACAC: factors in the admission decision', 'https://www.nacacnet.org/factors-in-the-admission-decision/'],
    ],
    next: { text: 'Our College Map puts 170 colleges into reach, match and safety using your own grades.', label: 'Try it with a free account', href: '/auth/register?next=/dashboard/college-heatmap' },
    related: ['early-decision-early-action', 'fafsa-css-profile', 'college-application-checklist'],
  },
  {
    slug: 'early-decision-early-action',
    title: 'Early decision, early action and regular decision, explained',
    search: 'Early Decision vs Early Action vs Regular Decision',
    description: 'What each application round means, which one is binding, how early decision affects financial aid, and how to choose the right round for you.',
    short: 'Which rounds bind you, and how to pick one.',
    topic: 'Applying',
    updated: '2026-12-26',
    answer: 'Early decision is a promise: if they admit you, you go. Early action gives you an early answer with no promise. Regular decision has later deadlines and lets you compare every offer in the spring.',
    sections: [
      { h: 'The rounds side by side', body: [
        { table: { head: ['Round', 'Usual deadline', 'You hear back', 'Binding?'], rows: [
          ['Early decision (ED)', 'November 1 to 15', 'Mid-December', 'Yes'],
          ['Early decision II (ED II)', 'Early to mid-January', 'Mid-February', 'Yes'],
          ['Early action (EA)', 'November 1 to 15', 'December to February', 'No'],
          ['Restrictive early action (REA)', 'November 1', 'Mid-December', 'No, but it limits where else you apply early'],
          ['Regular decision (RD)', 'January 1 to February 1', 'March to early April', 'No'],
          ['Rolling', 'Open for months', 'A few weeks after you apply', 'No'],
        ] } },
        'These are the usual dates. Every college sets its own, and they shift from year to year, so check the college’s site.',
      ] },
      { h: 'What “binding” means', body: [
        'With early decision, you, a parent and your counselor sign an agreement. If you’re admitted, you withdraw your other applications and enroll. You can only apply early decision to one college at a time.',
        'The main way out is money. If the aid offer makes it impossible to attend, families can ask to be released. Don’t count on that. Run the college’s net price calculator before you apply.',
      ] },
      { h: 'Should you apply early decision?', body: [
        { list: [
          '**Yes, if** one college is clearly your first choice, you’ve visited or researched it well, and your family has checked the cost.',
          '**No, if** you want to compare aid offers, you’re still unsure, or your first-semester senior grades will help you.',
        ] },
        'Colleges often admit a larger share of early decision applicants. Part of that is who applies early, such as recruited athletes, so it doesn’t mean the bar is lower for everyone.',
      ] },
      { h: 'Early action is the easy yes', body: [
        'If a college offers early action and your application is ready, there’s little reason to wait. You hear sooner, and you keep every option. Don’t rush a weak essay to make the date, though. A better application in January beats a hurried one in November.',
      ] },
    ],
    faqs: [
      { q: 'Can I apply early decision and early action?', a: 'Usually yes: one early decision college plus early action at others. Read the rules first. Restrictive early action colleges limit what else you can do early.' },
      { q: 'What happens if I’m deferred?', a: 'Your application moves to the regular round and is read again. Send your mid-year grades and one short update if the college accepts them.' },
      { q: 'Does early decision hurt financial aid?', a: 'The college uses the same method to work out your need. What you lose is the chance to compare its offer with others.' },
    ],
    next: { text: 'Keep each college’s round and date in one place, with the tasks that go with it.', label: 'Start a free account', href: '/auth/register?next=/dashboard/progress' },
    related: ['college-list', 'college-application-checklist', 'fafsa-css-profile'],
  },
  {
    slug: 'fafsa-css-profile',
    title: 'FAFSA and CSS Profile for 2027–28: what to file and when',
    search: 'FAFSA and CSS Profile 2027–28: Dates and Steps',
    description: 'Dates and steps for the 2027–28 FAFSA and CSS Profile: when they opened, which deadlines matter, what you need on hand, and how to compare aid offers.',
    short: 'Dates, documents and how to compare aid offers.',
    topic: 'Paying for it',
    updated: '2026-12-26',
    answer: 'File the FAFSA now. The 2027–28 form has been open since September 23, 2026. Your real deadline is the earliest one set by your colleges or your state, which can be months before the federal deadline of June 30, 2028.',
    sections: [
      { h: 'The dates', body: [
        { table: { head: ['Form', 'Opened', 'Deadline'], rows: [
          ['2027–28 FAFSA', 'September 23, 2026', 'June 30, 2028 (federal). States and colleges are much earlier.'],
          ['CSS Profile', 'October 1, 2026', 'Set by each college, often close to its application deadline'],
        ] } },
        'For example, California’s date for state grants is March 2, 2027. Look up your state’s date, then each college’s aid page, and put the earliest one on your calendar.',
      ] },
      { h: 'Which forms you need', body: [
        '**Everyone** who wants federal grants, loans or work-study files the FAFSA. Most states and colleges use it as well.',
        '**Some colleges**, mostly private ones, also ask for the CSS Profile. It goes into more detail and has a fee, which is waived for many families. The College Board lists the colleges that use it.',
      ] },
      { h: 'What to have ready', body: [
        { list: [
          'A StudentAid.gov account for the student, and one for each parent who has to sign. Make these first, because they can take a few days to verify.',
          'Social Security numbers, if you have them.',
          'Tax information. Most of it comes over from the IRS once everyone gives consent.',
          'Current balances of bank accounts and investments.',
          'The list of colleges that should get the results.',
        ] },
      ] },
      { h: 'After you file', body: [
        { list: [
          'Read the summary and fix mistakes right away.',
          'Check each college’s portal for extra documents.',
          'If your family’s income has dropped, ask the aid office about a **professional judgment** review.',
        ] },
      ] },
      { h: 'Comparing offers', body: [
        'Offers mix money you keep with money you repay. For each college, start with the full yearly cost and subtract only **grants and scholarships**. What’s left is what your family has to cover with savings, income, work or loans. Compare those numbers and nothing else.',
        { note: 'Work-study is a job, not a discount. A Parent PLUS loan is debt in the parent’s name.' },
      ] },
    ],
    faqs: [
      { q: 'Should I file if my family earns too much?', a: 'Usually yes. Some colleges want a FAFSA on file before they give merit money, and it’s the only way to get a federal student loan.' },
      { q: 'Does it cost money to file the FAFSA?', a: 'No. The FAFSA is always free. File it at StudentAid.gov, and be careful with sites that charge.' },
      { q: 'My parents are divorced. Who fills it out?', a: 'For the FAFSA, it is usually the parent who gave the student more financial support in the last 12 months. The CSS Profile may ask for both parents.' },
    ],
    sources: [
      ['NASFAA: the 2027–28 FAFSA', 'https://www.nasfaa.org/news-item/39879'],
      ['NerdWallet: FAFSA deadlines', 'https://www.nerdwallet.com/student-loans/learn/fafsa-deadline'],
    ],
    next: { text: 'Parents get a free cost page that compares what each college would leave you to pay.', label: 'Create a parent account', href: '/auth/register?role=parent' },
    related: ['college-list', 'early-decision-early-action', 'college-application-checklist'],
  },
  {
    slug: 'common-app-essay',
    title: 'How to write your Common App essay',
    search: 'How to Write the Common App Essay (2026–27 Prompts)',
    description: 'A calm, step-by-step way to write the Common App personal statement: finding a topic, a first draft in an hour, what to cut, and when to stop.',
    short: 'Find a topic, draft in an hour, and know when to stop.',
    topic: 'Essays',
    updated: '2026-12-26',
    answer: 'Pick a small, true moment that shows how you think, write it in your own voice, and spend at least a third of the essay on what you made of it. You have 250 to 650 words, and any of the seven prompts is fine.',
    sections: [
      { h: 'The rules', body: [
        'You write one main essay, between 250 and 650 words, for all your Common App colleges. The seven prompts for 2026–27 are the same as last year, and the last one lets you write about anything. About 28% of applicants chose that open prompt, according to the Common App.',
        'Readers don’t prefer one prompt over another. Write the essay first, then choose the prompt it fits.',
      ] },
      { h: 'Find a topic in 20 minutes', body: [
        { steps: [
          ['List ten small moments', 'A conversation, a mistake, something you fixed, a habit your friends tease you about. Skip the awards.'],
          ['Cross out what anyone could write', 'If another student at your school could sign it, drop it.'],
          ['Ask “so what?” about the rest', 'Keep the moments where the answer says something about you today.'],
          ['Tell one out loud', 'The one you enjoy telling is usually the one to write.'],
        ] },
        'Reading a few [Common App essays that worked](/essay-examples/common-app) can show you how different good ones look. Read them before you draft, then put them away.',
        'Stuck? Our guided [Story Builder](/auth/register?next=/dashboard/story-builder) asks you questions until a story turns up.',
      ] },
      { h: 'A shape that works', body: [
        { list: [
          '**Open in the moment.** One scene, one or two specific details, no famous quotation.',
          '**Give just enough background** for a stranger to follow.',
          '**Show what you did,** especially the part that didn’t go to plan.',
          '**Say what you made of it.** This is the part readers remember, and the part most drafts leave for the last line.',
          '**End forward,** on something you still do or wonder about.',
        ] },
      ] },
      { h: 'Editing without losing your voice', body: [
        { list: [
          'Read it aloud. Rewrite any sentence you wouldn’t say.',
          'Swap showy words for plain ones: “use”, not “utilize”.',
          'Cut the first paragraph and see if the essay starts better without it. It often does.',
          'Ask two people what they learned about you. If they can’t say, the reflection needs work.',
          'Stop after a few rounds. Ten editors will sand the person out of it.',
        ] },
        'The [free essay checker](/essay-checker) marks showy words, flat stretches and missing reflection as you type. Your essay stays in your browser.',
      ] },
      { h: 'Topics that need extra care', body: [
        'The big game, the service trip, the grandparent and the immigrant parent can all make fine essays. They’re harder because readers see many of them. If you choose one, make sure the essay ends up about you, with details nobody else would have.',
      ] },
    ],
    faqs: [
      { q: 'Can I use AI to write my college essay?', a: 'No. The Common App treats submitting AI-written work as your own as fraud, and it tends to sound like nobody. Using a tool for feedback on your own draft is different: you decide what to change, and every word is still yours.' },
      { q: 'How long should the essay be?', a: 'Up to 650 words. Most strong essays land between 500 and 650. If yours says what it needs to in 520, leave it.' },
      { q: 'Should I write about something traumatic?', a: 'Only if you want to and feel steady writing about it. You don’t owe a college your hardest day. If you do write it, spend most of the words on what came after.' },
    ],
    sources: [
      ['Common App: 2026–27 essay prompts', 'https://www.commonapp.org/blog/announcing-2026-2027-common-app-essay-prompts'],
    ],
    next: { text: 'Paste your draft and see what to fix first. No account needed.', label: 'Check my essay', href: '/essay-checker' },
    related: ['college-application-checklist', 'behind-on-applications', 'choosing-a-college-consultant'],
  },
  {
    slug: 'behind-on-applications',
    title: 'Behind on college applications? Start here',
    search: 'College Help: Behind on Applications? Start Here',
    description: 'College help for students who are starting late. A short plan for this week, which colleges still take applications, and who to ask for help today.',
    short: 'A one-week plan for students who are starting late.',
    topic: 'Getting help',
    updated: '2026-12-26',
    answer: 'You have more time than it feels like. Many colleges take applications into January, February and later, and some all spring. Pick four to six you’d be glad to attend, write one main essay, and send the easiest application first.',
    sections: [
      { h: 'This week, in order', body: [
        { steps: [
          ['Day 1: tell someone', 'Email your counselor: “I’m starting my applications now. Can we meet this week?” They have helped students in your position before.'],
          ['Day 2: make a short list', 'Four to six colleges: two you’re likely to get into and can afford, two or three matches, one reach. Our [college list guide](/guides/college-list) shows how.'],
          ['Day 3: ask for recommendations', 'Ask a teacher who knows you. Give them the date, a few sentences about what you did in their class, and a real thank-you.'],
          ['Day 4: draft the main essay', 'Set a timer for an hour and write badly. Fix it tomorrow. See [how to write the Common App essay](/guides/common-app-essay).'],
          ['Day 5: fill in the forms', 'The Common App covers most of your colleges at once. Do all the parts that need no writing.'],
          ['Day 6: file the FAFSA', 'It’s free, and it doesn’t wait for your applications.'],
          ['Day 7: send one', 'Submit the simplest application. The rest feel easier after the first.'],
        ] },
      ] },
      { h: 'Where you can still apply', body: [
        { list: [
          '**Rolling admission.** These colleges read applications as they come in, often for months. Many state universities work this way.',
          '**Later regular deadlines.** January 15 and February 1 are both very common.',
          '**Community college.** Open to almost everyone, much cheaper, and a well-used route into a four-year university.',
          '**After May 1.** The National Association for College Admission Counseling publishes a list each spring of colleges that still have places.',
        ] },
        { note: 'Always check the date on the college’s own website. Lists online, ours included, can be out of date.' },
      ] },
      { h: 'If the essay is the problem', body: [
        'Most stuck students are trying to write a perfect opening line. Start in the middle instead, with the moment you remember best. Or talk: record yourself telling the story to a friend, then type it up.',
      ] },
      { h: 'If money is the problem', body: [
        'Ask for fee waivers. The Common App has one built in, and your counselor can confirm that you qualify. Many colleges have no application fee at all.',
      ] },
      { h: 'If it all feels like too much', body: [
        'Say so to someone you trust. A parent, a teacher and a counselor would all rather hear it now. If you’re really struggling, you can call or text 988 at any hour, in the US, and talk to someone.',
      ] },
    ],
    faqs: [
      { q: 'Is January too late to apply to college?', a: 'No. Many deadlines fall on January 15 or February 1, and colleges with rolling admission keep going into spring. Your choices are narrower than in November, not gone.' },
      { q: 'Should I take a gap year instead?', a: 'It can be a good choice if you have a plan for it. It’s worth applying now anyway: many colleges will let you defer for a year once you’re admitted.' },
    ],
    next: { text: 'Put your colleges, dates and essays in one place today. It’s free.', label: 'Start my list', href: '/auth/register' },
    related: ['college-application-checklist', 'common-app-essay', 'college-advising'],
  },
];

export const guideBySlug = (slug: string): Guide | undefined => GUIDES.find((g) => g.slug === slug);
export const prettyDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
/** Rough reading time, at 220 words a minute. */
export function minutesToRead(g: Guide): number {
  const text = JSON.stringify([g.answer, g.sections, g.faqs]);
  return Math.max(2, Math.round(text.split(/\s+/).length / 220));
}
