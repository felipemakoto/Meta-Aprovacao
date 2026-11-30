export type StudyRoutine = {
  answeredToday: number;
  streak: number;
  bestStreak: number;
  rewardUntil: string | null;
};

export function isRewardDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}
