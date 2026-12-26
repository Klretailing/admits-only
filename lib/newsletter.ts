/* The newsletter form's menus. The page shows them and pages/api/subscribe.ts
   checks against them. The values are what Beehiiv already has on file for
   earlier subscribers, so keep them as they are. */

type Option = [value: string, label: string];

export const REGIONS: Option[] = [['bay_area', 'Bay Area'], ['sacramento_central_valley', 'Sacramento / Central Valley'], ['other', 'Somewhere else']];

export const GRADES: { label: string; options: Option[] }[] = [
  { label: 'Elementary', options: [['K', 'Kindergarten'], ['1', '1st grade'], ['2', '2nd grade'], ['3', '3rd grade'], ['4', '4th grade'], ['5', '5th grade']] },
  { label: 'Middle school', options: [['6', '6th grade'], ['7', '7th grade'], ['8', '8th grade']] },
  { label: 'High school', options: [['9', '9th grade'], ['10', '10th grade'], ['11', '11th grade'], ['12', '12th grade']] },
  { label: 'More than one', options: [['multiple', 'Several children']] },
];

export const DISTRICTS: Record<string, Option[]> = {
  bay_area: [
    ['SFUSD', 'San Francisco USD'], ['OUSD', 'Oakland USD'], ['PAUSD', 'Palo Alto USD'], ['SJUSD', 'San Jose USD'], ['WCCUSD', 'West Contra Costa USD'],
    ['FUSD', 'Fremont USD'], ['MVWSD', 'Mountain View USD'], ['other_bay_area', 'Another Bay Area district'],
  ],
  sacramento_central_valley: [
    ['SCUSD', 'Sacramento City USD'], ['EGUSD', 'Elk Grove USD'], ['SJUSD_SJ', 'San Juan USD'], ['TRUSD', 'Twin Rivers USD'], ['NUSD', 'Natomas USD'],
    ['WUSD', 'Woodland Joint USD'], ['DJUSD', 'Davis Joint USD'], ['LUSD', 'Lodi USD'], ['SUSD', 'Stockton USD'], ['MUSD', 'Modesto City Schools'],
    ['other_sac_cv', 'Another Sacramento or Central Valley district'],
  ],
};

export const INTERESTS: Option[] = [
  ['academics', 'Tutoring and grades'], ['college', 'College planning'], ['enrichment', 'Clubs and activities'], ['internships', 'Internships'], ['all', 'All of it'],
];

export const has = (options: Option[], value: unknown): value is string => options.some(([v]) => v === value);
export const isGrade = (value: unknown): value is string => GRADES.some((g) => has(g.options, value));
