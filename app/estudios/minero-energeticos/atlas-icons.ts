export const kindLabels={agua:"Hidráulica",termica:"Térmica",solar:"Solar",eolica:"Eólica",cogeneracion:"Cogeneración",otra:"Otra"};
export type PlantKind=keyof typeof kindLabels;
export const kindColors:Record<PlantKind,string>={agua:"#397aff",termica:"#ff841c",solar:"#e9b828",eolica:"#24b86a",cogeneracion:"#b6bac5",otra:"#8d929d"};
export function plantIllustration(kind:PlantKind) {
  const color=kindColors[kind];
  const base='<path d="M4 31 25 20 47 30 26 42Z" fill="#43544a" stroke="#9aa99a" stroke-width="1.2"/><path d="M4 31 26 42 47 30 47 34 26 46 4 35Z" fill="#263a32"/>';
  let art="";
  if(kind==="agua") art='<path d="M9 25 26 16 43 24 26 33Z" fill="#8cafff"/><path d="M9 25 26 33 43 24 43 31 26 39 9 32Z" fill="#2862dd"/><path d="M17 17 28 11 38 16 27 22Z" fill="#cbd6dd"/><path d="M17 17 27 22 27 32 17 27Z" fill="#83949e"/><path d="M27 22 38 16 38 26 27 32Z" fill="#536c86"/>';
  else if(kind==="termica"||kind==="cogeneracion") art='<path d="M11 24 26 16 39 22 24 31Z" fill="#dce0df"/><path d="M11 24 24 31 24 37 11 30Z" fill="#85939b"/><path d="M24 31 39 22 39 29 24 37Z" fill="#63747c"/><path d="M15 23 17 8 22 10 23 27Z M27 19 29 5 34 7 35 23Z" fill="#d9dfe1"/><path d="M17 8 22 10 22 14 16 12Z M29 5 34 7 34 11 28 9Z" fill="#f38b35"/>';
  else if(kind==="solar") art='<path d="M7 24 25 14 43 22 25 33Z" fill="#255da8" stroke="#a7c9ff" stroke-width="1.5"/><path d="M13 21 31 29 M19 17 37 26 M14 27 32 17 M20 30 38 20" stroke="#90baff" stroke-width="1.2"/>';
  else if(kind==="eolica") art='<path d="M23 34 26 10 29 34Z" fill="#d5dce2"/><path d="M26 11 25 1 29 9 39 16 29 14 18 22 23 13Z" fill="#f1f3ed"/><circle cx="27" cy="12" r="3" fill="#889aa6"/>';
  else art='<path d="M15 22 26 16 37 22 26 28Z" fill="#d8dcdf"/><path d="M15 22 26 28 26 35 15 29Z" fill="#7d8a93"/><path d="M26 28 37 22 37 29 26 35Z" fill="#5d717a"/>';
  return '<svg viewBox="0 0 52 48" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><ellipse cx="26" cy="42" rx="22" ry="4" fill="'+color+'" opacity=".5"/>'+base+art+'</svg>';
}
