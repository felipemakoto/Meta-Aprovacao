import { notFound } from "next/navigation";
import History from "../history";
export const dynamic="force-dynamic";
export default async function Preview({searchParams}:{searchParams:Promise<{kind?:string}>}){
 if(process.env.NODE_ENV!=="development")notFound();
 const {kind}=await searchParams;
 return <History preview initialKind={kind==="practice"||kind==="simulations"?kind:"tests"}/>;
}

