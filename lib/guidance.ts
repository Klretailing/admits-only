import { normalizeBucket, type Extracurricular } from './scoring';

/* Short advice on the Profile page, worked out from what the student typed.

   Rules for editing this file:
   - It speaks as the site. No invented counselors, no "I've guided hundreds".
   - No statistic without a published source. General admissions advice is
     fine; "75% of admits..." is not.
   - Say one thing to do, in words a ninth grader can act on. */

export interface Advice { id: 'grades' | 'activities' | 'next'; title: string; text: string }

const LEAD = /(?:president|founder|captain|leader|chair|director|head|editor|chief)/i;

export function profileAdvice(p: { gpa: string; gpaWeighted: string; gpaScale: '4.0' | '5.0'; satMath: string; satRW: string; actScore: string; extracurriculars: Extracurricular[] }): Advice[] {
  const ecs = p.extracurriculars;
  const gpa = parseFloat(p.gpa) || 0;
  const gpa4 = p.gpaScale === '5.0' ? gpa * 0.8 : gpa;
  const hasTest = !!((parseInt(p.satMath) && parseInt(p.satRW)) || parseInt(p.actScore));
  const buckets = new Set(ecs.map((e) => normalizeBucket(e.category)));
  const lead = ecs.filter((e) => LEAD.test(e.role));
  const long = ecs.filter((e) => e.years >= 3);
  const thin = ecs.filter((e) => e.description.trim().split(/\s+/).filter(Boolean).length < 8);
  const noNumber = ecs.filter((e) => e.description.trim() && !/\d/.test(e.description));
  const deepest = ecs.length ? ecs.reduce((a, b) => (b.years * b.hoursPerWeek > a.years * a.hoursPerWeek ? b : a)) : null;

  const grades: Advice = { id: 'grades', title: 'Grades and scores', text: '' };
  if (!gpa) grades.text = 'Add your GPA to see which colleges you line up with. Test scores are optional here, and at many colleges too.';
  else if (gpa4 >= 3.7) grades.text = `A ${p.gpa} keeps most colleges open to you. From here, the classes you choose matter as much as the number: a hard class with a B often says more than an easy one with an A.${hasTest ? '' : ' If you plan to send a test score, there is room for one above.'}`;
  else if (gpa4 >= 3.0) grades.text = `A ${p.gpa} is a workable place to build from. Colleges look at the direction your grades are going, so a strong next semester counts. If something got in the way, your application has a space to explain it.`;
  else grades.text = `A ${p.gpa} narrows the list, but plenty of good colleges are still on it. An upward trend helps most, so pick the one or two classes where better grades are closest and start there.`;

  const activities: Advice = { id: 'activities', title: 'Activities', text: '' };
  if (!ecs.length) activities.text = 'Start with what you already do outside class. A job, looking after a sibling and a hobby you take seriously all count. The Common App has room for 10.';
  else if (ecs.length < 4) activities.text = `You have ${ecs.length} listed. Think about what's missing before you go looking for more: paid work, family duties, and things you taught yourself often get left off.`;
  else if (!long.length) activities.text = `You have ${ecs.length} activities, and most are fairly new. Keep the three or four you care about most and stay with them. Time spent on one thing reads better than a longer list.`;
  else if (buckets.size === 1) activities.text = `All ${ecs.length} are the same kind of activity. That shows focus. One that involves helping other people would show a second side of you.`;
  else if (deepest) activities.text = `${deepest.name} is your deepest commitment (${deepest.years} year${deepest.years === 1 ? '' : 's'}, ${deepest.hoursPerWeek} hours a week). List it first, and make sure at least one essay lets a reader see you doing it.`;

  const next: Advice = { id: 'next', title: 'Do this next', text: '' };
  if (!gpa && !ecs.length) next.text = 'Fill in your GPA and one activity. That is enough for the rest of this page to be useful.';
  else if (!ecs.length) next.text = 'Add one activity, even a small one. You can polish the wording later.';
  else if (thin.length) next.text = `${thin.length === 1 ? `“${thin[0].name}” has` : `${thin.length} activities have`} a very short description. Say what you did and what changed because of it. The Common App gives you 150 characters.`;
  else if (noNumber.length) next.text = `Add a number to “${noNumber[0].name}”: how many people, how often, how much. It makes the same sentence easier to picture.`;
  else if (!lead.length) next.text = 'None of your roles shows responsibility for other people yet. It doesn’t need a title: running one event or training a newcomer counts.';
  else next.text = 'Your list is in good shape. Pick the two activities you would most like to be asked about in an interview, and check that your essays don’t both cover the same one.';

  return [grades, activities, next];
}
