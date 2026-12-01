import type { ChannelName } from '../types';

export interface DailyPrompt {
  id: string;
  question: string;
  channel: ChannelName;
  hashtag: string;
}

const CAMPUS_PROMPTS: readonly DailyPrompt[] = [
  {
    id: 'unpopular-dept',
    question: 'What is one unpopular opinion you hold about your department?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'late-night-food',
    question: 'Best late-night food spot around campus after 9 PM—and why?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'course-almost-quit',
    question: 'Which course or assignment almost made you rethink your major?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'library-habit',
    question: 'Confess a harmless habit you have while studying in the library.',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'cs-myth',
    question: 'What do students in other departments assume about your major that is completely wrong?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'campus-advice',
    question: 'One piece of honest advice you wish someone told you in Level 100?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'overheard-quote',
    question: 'What is the funniest sentence you overheard on campus this week?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'group-project',
    question: 'Be honest: in group projects, are you the planner, the coder, or the presenter?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'campus-crush',
    question: 'What is the boldest way someone on campus ever shot their shot?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'midnight-thought',
    question: 'What keeps students awake at 2 AM more: deadlines, overthinking, or hostel noise?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'lecturer-quote',
    question: 'Drop a legendary one-liner one of your lecturers says every single semester.',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'exam-ritual',
    question: 'What is your weirdest pre-exam superstition or study ritual?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'campus-upgrade',
    question: 'If you could fix one small thing on campus overnight, what would it be?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
  {
    id: 'final-year',
    question: 'What is the biggest plot twist of your university journey so far?',
    channel: 'Confessions',
    hashtag: '#qotd',
  },
];

export function getTodaysPrompt(date = new Date()): DailyPrompt {
  const daysSinceEpoch = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000
  );
  const index = ((daysSinceEpoch % CAMPUS_PROMPTS.length) + CAMPUS_PROMPTS.length) % CAMPUS_PROMPTS.length;
  return CAMPUS_PROMPTS[index];
}
