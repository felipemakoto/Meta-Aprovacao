import "server-only";
import { createAdminClient } from "../supabase/admin";
import type { SimulationResult } from "../quiz/simulation-contract";
export async function simulationRpc(name:string,args:Record<string,unknown>){
 const {data,error}=await createAdminClient().rpc(name,args);
 if(error)throw new Error(["login_required","premium_required","attempt_unavailable","simulation_unavailable","already_submitted","invalid_answers","rate_limited","daily_simulation_limit"].includes(error.message)?error.message:"simulation_error");return data;
}

export async function withFirstSimulationOffer(user: string, result: SimulationResult): Promise<SimulationResult> {
 if (result.timed) return result;
 try {
  const { data, error } = await createAdminClient().rpc("is_first_simulation_offer", {p_user_id:user,p_id:result.id})
   .abortSignal(AbortSignal.timeout(2500));
  if (!error && data === true) return {...result,firstSimOffer:true};
 } catch { /* Eligibility is optional and never blocks correction. */ }
 return result;
}
