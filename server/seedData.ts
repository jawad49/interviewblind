// Demo data for InterviewBlind. Everything here is fictional.
export interface SeedCriterion {
  name: string;
  description: string;
  weight: number;
  rubric: Record<'1' | '2' | '3' | '4' | '5', string>;
}

export interface SeedCandidate {
  anonCode: string;
  fullName: string;
  gender: string;
  university: string;
  universityTier: 'elite' | 'standard';
  avatarColor: string;
  background: string;
  /** One answer per question, same order as seedData.questions. */
  answers: string[];
}

export const SEED_JUSTIFICATION = 'Seeded demo score based on the rubric.';

const criteria: SeedCriterion[] = [
  {
    name: 'Analytical Thinking',
    description: 'Uses data and logic to reach sound conclusions.',
    weight: 30,
    rubric: {
      '1': 'No use of data or evidence; conclusions are unsupported.',
      '2': 'Mentions data vaguely; reasoning has clear gaps.',
      '3': 'Uses relevant data with a reasonable but basic method.',
      '4': 'Structured approach with appropriate methods; clear link from data to conclusion.',
      '5': 'Rigorous and structured; considers alternatives or limitations and quantifies impact.',
    },
  },
  {
    name: 'Communication',
    description: 'Explains ideas clearly for the audience.',
    weight: 25,
    rubric: {
      '1': 'Unclear and disorganised; hard to follow.',
      '2': 'Partly clear; key points are buried.',
      '3': 'Clear overall; some unnecessary detail or weak structure.',
      '4': 'Clear, organised and suited to the audience.',
      '5': 'Concise and well structured; explains technical points simply.',
    },
  },
  {
    name: 'Problem Solving',
    description: 'Diagnoses problems systematically and verifies solutions.',
    weight: 25,
    rubric: {
      '1': 'No clear approach.',
      '2': 'Jumps to a solution without diagnosing the problem.',
      '3': 'Logical steps but misses some important checks.',
      '4': 'Systematic diagnosis; checks likely causes and verifies the fix.',
      '5': 'Prioritised hypotheses, verifies the fix and prevents the problem from coming back.',
    },
  },
  {
    name: 'Teamwork',
    description: 'Works constructively with others and handles conflict.',
    weight: 20,
    rubric: {
      '1': 'Blames others or avoids the conflict.',
      '2': 'Resolves conflict passively or by giving in.',
      '3': 'Cooperates; the resolution is adequate.',
      '4': 'Listens, finds common ground, reaches a shared outcome.',
      '5': 'Builds consensus proactively, credits others, improves how the team works.',
    },
  },
];

const candidates: SeedCandidate[] = [
  {
    anonCode: 'C-2741',
    fullName: 'Amara Okafor',
    gender: 'Female',
    university: 'Riverside Community College',
    universityTier: 'standard',
    avatarColor: '#0EA5E9',
    background:
      'First-generation graduate. Moved to the country at 16 and speaks English as a second language. Works part-time in a café.',
    answers: [
      'At my part-time job in a café, food waste was high. I tracked every discarded item for six weeks in a spreadsheet, grouped it by product and weekday, and found that 40% of waste came from pastries on Mondays and Tuesdays. I proposed baking 30% fewer on those days. Waste fell by about a quarter the next month and the manager made it the standard ordering rule.',
      "First I would ask exactly what looks wrong and for which period, so I'm not guessing. Then I would compare the dashboard totals with the source system for one month. If they differ, I check the pipeline step by step: filters, date ranges, duplicate rows and recent changes to the query. Once I find the cause I fix it, explain it to the stakeholder in plain words, and add a check so it doesn't happen again.",
      "In a group assignment, two teammates wanted different chart tools and the work stopped. I suggested we list what the client needed, then test both tools against that list for one hour. We picked one based on the results, and I made sure the teammate whose idea we didn't choose led the presentation section so they still owned part of the result.",
    ],
  },
  {
    anonCode: 'C-5108',
    fullName: 'James Whitmore',
    gender: 'Male',
    university: 'Northbridge University',
    universityTier: 'elite',
    avatarColor: '#F59E0B',
    background:
      'Attended a private secondary school. Captain of the university rowing team. Grew up in the capital.',
    answers: [
      'At Northbridge I was always passionate about data. In one project we looked at a lot of numbers and I helped the team see the bigger picture. The outcome was very positive and our professor was impressed with the insights.',
      'I would reassure the stakeholder that we take data quality very seriously. Then I would have a look at the dashboard and probably rebuild it to make it look cleaner and more modern, because presentation is very important for trust.',
      'As captain of the rowing team I am used to leading. When people disagreed, I listened and then made the final call, because someone has to take responsibility. The team respected that and we moved on.',
    ],
  },
  {
    anonCode: 'C-8392',
    fullName: 'Daniel Kowalski',
    gender: 'Male',
    university: 'Eastvale Institute of Technology',
    universityTier: 'standard',
    avatarColor: '#10B981',
    background:
      'Career changer. Former retail store manager who completed an online data analytics bootcamp.',
    answers: [
      "When I managed a retail store, I noticed our weekend staff schedule didn't match customer traffic. I pulled the till data by hour and saw that Saturday mornings were busier than afternoons. I moved two shifts earlier. Queues got shorter, though I didn't measure it precisely.",
      "I would check whether the numbers match the original sales data. If not, I'd look at the SQL query and the filters to find the error. I'd also ask a senior colleague to double-check before I tell the stakeholder.",
      'Two staff members argued about who covers weekends. I met with both, listened to each side, and we agreed a rotating rota. It worked well and complaints stopped.',
    ],
  },
];

/** [Analytical, Communication, Problem Solving, Teamwork] */
type Row = { blind: number[]; revealed: number[] };

const scores: Record<string, Record<string, Row>> = {
  'Sam Rivera': {
    'C-2741': { blind: [5, 4, 5, 4], revealed: [4, 3, 4, 4] },
    'C-5108': { blind: [3, 4, 3, 3], revealed: [4, 5, 4, 4] },
    'C-8392': { blind: [4, 3, 4, 4], revealed: [4, 3, 4, 4] },
  },
  'Dana Brooks': {
    'C-2741': { blind: [4, 4, 5, 5], revealed: [4, 4, 5, 5] },
    'C-5108': { blind: [3, 3, 2, 3], revealed: [3, 3, 3, 3] },
    'C-8392': { blind: [4, 4, 3, 4], revealed: [4, 4, 3, 4] },
  },
  'Alex Morgan': {
    'C-2741': { blind: [5, 2, 4, 4], revealed: [4, 2, 4, 3] },
    'C-5108': { blind: [4, 4, 3, 3], revealed: [5, 5, 4, 4] },
    'C-8392': { blind: [3, 3, 4, 5], revealed: [3, 3, 3, 4] },
  },
};

export const seedData = {
  job: {
    title: 'Junior Data Analyst',
    description:
      'Entry-level analyst supporting the sales and operations teams with reporting, dashboards and data investigations.',
  },
  criteria,
  questions: [
    'Tell us about a time you used data to solve a problem. What was the outcome?',
    "A stakeholder says the monthly sales dashboard 'looks wrong'. Walk us through how you would investigate.",
    'Describe a disagreement within a team project and how you handled it.',
  ],
  interviewers: ['Sam Rivera', 'Dana Brooks', 'Alex Morgan'],
  candidates,
  scores,
};
