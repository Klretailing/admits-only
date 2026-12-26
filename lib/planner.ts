/* The public college planner (/college-planner): what to do in each season
   of high school. Advice only, no statistics. Task ids are saved in the
   visitor's own browser, so never reuse or renumber one. */
import type { Tone } from '../components/icons';

export interface PlannerYear {
  grade: '9' | '10' | '11' | '12';
  label: string; tone: Tone; goal: string;
  seasons: { name: string; tasks: [id: string, text: string][] }[];
}

export const PLANNER: PlannerYear[] = [
  { grade: '9', label: 'Freshman', tone: 'mint', goal: 'Settle in, find what you like, and keep a record of it.', seasons: [
    { name: 'Fall', tasks: [
      ['9f1', 'Meet your school counselor and learn which classes you need to graduate.'],
      ['9f2', 'Join two or three clubs, teams or groups. Drop what you don’t like by winter.'],
      ['9f3', 'Start a list of activities, with hours. You will not remember them in three years.'],
    ] },
    { name: 'Winter', tasks: [
      ['9w1', 'Look at your first-semester grades and pick one class to get help in.'],
      ['9w2', 'Choose tenth-grade classes that stretch you without burying you.'],
    ] },
    { name: 'Spring and summer', tasks: [
      ['9s1', 'Ask a parent to try one college’s net price calculator, to see how it works.'],
      ['9s2', 'Plan one useful thing for summer: a job, a class, a project or volunteering.'],
      ['9s3', 'Read for fun. It helps with every test and essay later.'],
    ] },
  ] },
  { grade: '10', label: 'Sophomore', tone: 'sky', goal: 'Go deeper in a couple of things, and get curious about careers.', seasons: [
    { name: 'Fall', tasks: [
      ['10f1', 'Pick one or two activities to take more seriously.'],
      ['10f2', 'Take the PSAT if your school offers it. Treat it as practice.'],
      ['10f3', 'Look up three majors and what people do with them.'],
    ] },
    { name: 'Winter', tasks: [
      ['10w1', 'Choose junior-year classes with your counselor. They matter most to colleges.'],
      ['10w2', 'Get to know a teacher you like. You may ask for a letter next year.'],
    ] },
    { name: 'Spring and summer', tasks: [
      ['10s1', 'Visit one nearby college, just to see what a campus feels like.'],
      ['10s2', 'Talk with a parent about what your family can spend on college.'],
      ['10s3', 'Take a full practice SAT and a full practice ACT. See which suits you.'],
    ] },
  ] },
  { grade: '11', label: 'Junior', tone: 'lavender', goal: 'Your most important year of grades, and the start of your list.', seasons: [
    { name: 'Fall', tasks: [
      ['11f1', 'Take the PSAT in October. For juniors it also counts for National Merit.'],
      ['11f2', 'Book a meeting with your counselor about colleges.'],
      ['11f3', 'Write down what you want in a college: size, place, cost, subjects.'],
    ] },
    { name: 'Winter', tasks: [
      ['11w1', 'Register for a spring SAT or ACT, and study a little each week.'],
      ['11w2', 'Start a long list of 15 to 20 colleges. Check the net price of each with a parent.'],
    ] },
    { name: 'Spring', tasks: [
      ['11s1', 'Take the SAT or ACT.'],
      ['11s2', 'Ask two teachers for recommendations before school ends.'],
      ['11s3', 'Visit a few colleges, or join their online sessions.'],
    ] },
    { name: 'Summer', tasks: [
      ['11u1', 'Cut the list to between six and ten, with at least two safeties.'],
      ['11u2', 'Draft your main essay before August ends.'],
      ['11u3', 'Fill in your activities list while it is fresh.'],
    ] },
  ] },
  { grade: '12', label: 'Senior', tone: 'butter', goal: 'Send good applications on time, then choose well.', seasons: [
    { name: 'August to October', tasks: [
      ['12a1', 'Finish your main essay and the common parts of the application.'],
      ['12a2', 'Decide whether to apply early, and where.'],
      ['12a3', 'File the FAFSA, and the CSS Profile if your colleges ask for it.'],
    ] },
    { name: 'November and December', tasks: [
      ['12n1', 'Submit early applications a few days ahead of time.'],
      ['12n2', 'Finish the essays for your other colleges before early answers arrive.'],
      ['12n3', 'Check every college’s portal for missing pieces.'],
    ] },
    { name: 'January to March', tasks: [
      ['12j1', 'Send your remaining applications. Confirm each date on the college’s site.'],
      ['12j2', 'Ask your counselor to send mid-year grades.'],
      ['12j3', 'Apply for local scholarships.'],
    ] },
    { name: 'April to June', tasks: [
      ['12p1', 'Compare offers by what you would really pay after grants.'],
      ['12p2', 'Accept one college by its reply date, usually May 1, and tell the others no.'],
      ['12p3', 'Thank everyone who helped you. Send your final transcript.'],
    ] },
  ] },
];
