"use client";
import { useState } from "react";
import { energySources } from "@/src/data/energy-sources";
import type { PlantKind } from "./atlas-icons";
import styles from "./atlas.module.css";

export function SourceExplorer({onMap}:{onMap:(kind:PlantKind)=>void}){
  const [selected,setSelected]=useState("agua");
  const groups=[...new Set(energySources.map(s=>s.group))];
  const source=energySources.find(s=>s.id===selected)!;
  return <div className={styles.sourceExplorer}>
    <p>Explora tecnologías, recursos y vectores con sus variables de seguimiento ambiental y técnico.</p>
    <label className={styles.sourceSelect}>Recurso o tecnología
      <select value={selected} onChange={e=>setSelected(e.target.value)}>
        {groups.map(g=><optgroup key={g} label={g}>{energySources.filter(s=>s.group===g).map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</optgroup>)}
      </select>
    </label>
    <article className={styles.sourceCard}>
      <small>{source.group}</small><h3>{source.name}</h3><p>{source.description}</p>
      <h4>Variables técnicas</h4><ul>{source.variables.map(v=><li key={v}>{v}</li>)}</ul>
      <h4>Aspectos ambientales</h4><ul>{source.impacts.map(v=><li key={v}>{v}</li>)}</ul>
      <p>{source.note}</p>
      {source.mapKind&&<button onClick={()=>onMap(source.mapKind!)}>Ver categoría en el mapa</button>}
      <a href={source.reference} target="_blank" rel="noreferrer">Consultar referencia UPME ↗</a>
    </article>
  </div>;
}
