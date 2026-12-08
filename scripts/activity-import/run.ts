/* Activity import regression test: npm run test:import
   Each sample document must parse into exactly these activities. */
import { parseActivities, sameActivity } from '../../lib/activityImport';
import { SAMPLES } from './samples';

const now = new Date('2026-12-08T12:00:00Z');
type Exp = [name: string, role: string, category: string, years: number, hours: number];
const EXPECT: Record<string, { acts: Exp[]; honors?: number; skills?: number; school?: string; gradYear?: string }> = {
  resume: { acts: [
    ['FIRST Robotics Team 4159', 'Team Captain', 'Research', 4, 6],
    ['Debate Club', 'Varsity Member', 'Clubs', 3, 4],
    ['Food Bank of Contra Costa', 'Shift Lead', 'Volunteering', 4, 3],
    ['Safeway', 'Cashier', 'Internship', 1, 20],
  ], honors: 2, skills: 3, school: 'Lincoln High School', gradYear: '2027' },
  commonApp: { acts: [
    ['FIRST Robotics Team 4159', 'Team Captain', 'Research', 4, 6],
    ['Food Bank of Contra Costa', 'Shift Lead', 'Volunteering', 2, 3],
    ['Lincoln HS Cross Country', 'Varsity Runner, Captain (12)', 'Sport', 4, 8],
  ] },
  table: { acts: [
    ['Model United Nations', 'Secretary-General', 'Clubs', 3, 5],
    ['Jazz Band', 'Lead Trumpet', 'Recreational Programs', 4, 4],
    ['Reading Partners', 'Volunteer Tutor', 'Volunteering', 2, 2],
  ] },
  pasted: { acts: [
    ['Varsity Soccer', '', 'Sport', 3, 10],
    ['Piano lessons', '', 'Recreational Programs', 11, 0],
    ['Reading Partners', 'Volunteer tutor', 'Volunteering', 0, 2],
    ['Safeway', 'Part-time cashier', 'Internship', 1, 0],
  ] },
  datesLine: { acts: [
    ['Student Council', 'Treasurer', 'Clubs', 2, 0],
    ['Yearbook', 'Photo Editor', 'Clubs', 2, 0],
  ] },
  list: { acts: [
    ['Varsity Soccer', '', 'Sport', 3, 10],
    ['Piano lessons', '', 'Recreational Programs', 11, 0],
    ['Reading Partners', 'Volunteer tutor', 'Volunteering', 0, 2],
    ['Safeway', 'Part-time cashier', 'Internship', 1, 0],
    ['Science Olympiad', 'Member', 'Research', 3, 0],
  ] },
};

let fails = 0;
const check = (ok: boolean, msg: string) => { if (!ok) { fails++; console.log(`  ✗ ${msg}`); } };
for (const [k, exp] of Object.entries(EXPECT)) {
  const r = parseActivities(SAMPLES[k], { now });
  check(r.activities.length === exp.acts.length, `${k}: ${r.activities.length} activities, expected ${exp.acts.length}`);
  exp.acts.forEach(([name, role, cat, years, hours], i) => {
    const a = r.activities[i];
    if (!a) return;
    check(a.name === name, `${k}[${i}] name "${a.name}" ≠ "${name}"`);
    check(a.role === role, `${k}[${i}] role "${a.role}" ≠ "${role}"`);
    check(a.category === cat, `${k}[${i}] category ${a.category} ≠ ${cat}`);
    check(a.years === years, `${k}[${i}] years ${a.years} ≠ ${years}`);
    check(a.hoursPerWeek === hours, `${k}[${i}] hours ${a.hoursPerWeek} ≠ ${hours}`);
    check(!/\s[.,;]|\b(about|around)\s*\.$/i.test(a.description), `${k}[${i}] description has leftovers: "${a.description}"`);
  });
  if (exp.honors != null) check(r.honors.length === exp.honors, `${k}: ${r.honors.length} honors, expected ${exp.honors}`);
  if (exp.skills != null) check(r.skills.length === exp.skills, `${k}: ${r.skills.length} skills, expected ${exp.skills}`);
  if (exp.school) check(r.education.school === exp.school, `${k}: school "${r.education.school}"`);
  if (exp.gradYear) check(r.education.gradYear === exp.gradYear, `${k}: gradYear "${r.education.gradYear}"`);
  console.log(`${fails ? '·' : '✓'} ${k}: ${r.activities.length} activities`);
}
// edge cases
check(parseActivities('').activities.length === 0, 'empty input gives nothing');
check(parseActivities('   \n\n  ').activities.length === 0, 'blank input gives nothing');
check(sameActivity({ name: 'FIRST Robotics, Team 4159' }, { name: 'first robotics team 4159' }), 'duplicate names match');
const big = parseActivities('Chess Club — President\n'.repeat(500));
check(big.activities.length === 500, 'handles a long document');
console.log(fails ? `\n${fails} check(s) failed` : '\nAll activity-import checks passed.');
process.exit(fails ? 1 : 0);
