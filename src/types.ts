export type Habit = {
  id: number;
  name: string;
  quota: number;
  color: string | null;
  createdAt: string;
  archivedAt: string | null;
  checkedDays: string[];
  streak: number;
};

export type HabitsResponse = {
  today: string;
  weekStart: string;
  days: string[];
  habits: Habit[];
};

export type HabitDetail = Habit & {
  today: string;
  createdDay: string;
  bestStreak: number;
};
