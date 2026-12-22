import { faqs } from './faqs.ts';

const questions = [
  {
    id: 'international',
    question: 'Do you work with international clients?',
    answer: 'Yes. Our catalogue lists prices in USD. If a call would help, our team will suggest times by email.',
  },
  ...faqs,
] as const;

type Topic = typeof questions[number]['id'];

const topics: Record<Topic, { match: RegExp; related: Topic[] }> = {
  international: { match: /\b(international\w*|worldwide|overseas|abroad|global\w*|remote\w*|time zones?|outside (the )?philippines)\b/, related: ['pricing', 'schedule', 'prepare'] },
  single: { match: /\b(single|individual|standalone|just one|one service|only one|one off)\b/, related: ['choice', 'pricing', 'schedule'] },
  revisions: { match: /\b(revisions?|edits?|changes?|feedback)\b/, related: ['pricing', 'support', 'prepare'] },
  fees: { match: /\b(domains?|hosting|software|third party|extra fees?)\b/, related: ['pricing', 'support', 'single'] },
  support: { match: /\b(support|maintenance|after launch|post launch|after delivery)\b/, related: ['fees', 'revisions', 'single'] },
  prepare: { match: /\b(prepar\w*|materials|files|assets|need from (me|us)|need to provide|what (should|do) (i|we) bring)\b/, related: ['schedule', 'revisions', 'choice'] },
  schedule: { match: /\b(how soon|how quick\w*|how long|start|started|timelines?|deadlines?|availability|schedule|turnaround|when are you available)\b/, related: ['prepare', 'pricing', 'international'] },
  pricing: { match: /\b(prices?|pricing|costs?|how much|quotes?|quotations?|rates?|budget|fees?)\b/, related: ['fees', 'revisions', 'choice'] },
  choice: { match: /\b(choose|choosing|which (package|service)|recommend\w*|not sure|unsure|help me decide)\b/, related: ['single', 'pricing', 'prepare'] },
};

export function matchQuestion(text: string) {
  const normalize = (value: string) => value.toLowerCase().replace(/[-?]/g, ' ').trim();
  const query = normalize(text);
  const exact = questions.find(item => normalize(item.question) === query);
  if (exact) return exact;
  const topic = (Object.keys(topics) as Topic[]).find(id => topics[id].match.test(query));
  return questions.find(item => item.id === topic);
}

export function suggestions(asked: (Topic | undefined)[]) {
  const last = asked.at(-1);
  const first: Topic[] = last ? topics[last].related : ['international', 'pricing', 'schedule'];
  const order = new Set([...first, ...questions.map(item => item.id)]);
  return [...order].filter(id => !asked.includes(id)).map(id => questions.find(item => item.id === id)!.question);
}
