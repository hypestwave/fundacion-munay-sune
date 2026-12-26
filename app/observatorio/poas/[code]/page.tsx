import {PoaDetail} from "./detail";
export default async function Page({params}:{params:Promise<{code:string}>}){const{code}=await params;return <PoaDetail code={decodeURIComponent(code)}/>}
