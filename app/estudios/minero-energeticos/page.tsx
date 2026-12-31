import type { Metadata } from "next";
import { EnergyAtlas } from "./atlas";
export const metadata:Metadata = {title:"Observatorio minero-energético | Fundación Munay Sune",description:"Atlas histórico de la operación eléctrica de Colombia y seguimiento técnico ambiental."};
export default function Page(){return <EnergyAtlas/>}
