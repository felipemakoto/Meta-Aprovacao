import "server-only";
import { createAdminClient } from "../supabase/admin";
import { parseStatistics,type Period } from "../quiz/statistics-contract";
import { isRewardDate, type StudyRoutine } from "../quiz/study-routine";
export async function readStatistics(user:string,period:Period){const {data,error}=await createAdminClient().rpc("read_study_statistics",{p_user_id:user,p_period:period});if(error)throw Error("statistics_unavailable");return data;}
export async function statistics(user:string,period:Period){return parseStatistics(await readStatistics(user,period),period);}

export async function readStudyRoutine(user: string): Promise<StudyRoutine> {
  const { data, error } = await createAdminClient().rpc("read_study_routine", { p_user_id: user }).abortSignal(AbortSignal.timeout(5000));
  if (error || !data || !Number.isSafeInteger(data.answeredToday) || data.answeredToday < 0 ||
      !Number.isSafeInteger(data.streak) || data.streak < 0 ||
      !Number.isSafeInteger(data.bestStreak) || data.bestStreak < data.streak ||
      (data.rewardUntil !== null && !isRewardDate(data.rewardUntil))) throw Error("study_routine_unavailable");
  return { answeredToday: data.answeredToday, streak: data.streak, bestStreak: data.bestStreak, rewardUntil: data.rewardUntil };
}
