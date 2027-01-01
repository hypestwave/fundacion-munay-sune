import { readFile, writeFile } from "node:fs/promises";

const pages=["index.html","fundacion.html","enfoque.html","lineas.html","proyectos.html","proyectos/algae-for-human.html"];
const links=[["Inicio","/index.html"],["Fundación","/fundacion.html"],["Enfoque","/enfoque.html"],["Líneas de trabajo","/lineas.html"],["Proyectos","/proyectos.html"],["Observatorio DDHH","/observatorio"],["Atlas Mineroenergético","/estudios/minero-energeticos"]];
const mark='<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M24 20 11 10M24 20l12-13M24 20l3 16M24 20 8 26M24 20l16 5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="24" cy="20" r="3.6" fill="#c87550" stroke="currentColor" stroke-width="1.4"/><path d="M24 3v5M7 34h34" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><text x="24" y="45" text-anchor="middle" fill="currentColor" font-family="Arial,sans-serif" font-size="8" font-weight="700">FMS</text></svg>';
for(const page of pages){
  const path=new URL("../public/"+page,import.meta.url);
  const html=await readFile(path,"utf8");
  if(!/<header\b[^>]*class="site-header"/.test(html))throw Error("Encabezado ausente: "+page);
  const header=`<header class="site-header" id="site-header"><div class="nav-wrap">
    <a class="brand" href="/index.html" aria-label="Fundación Munay Sune, inicio"><span class="brand-mark">${mark}</span><span class="brand-copy"><span class="brand-name">Fundación Munay Sune</span><span class="brand-tag">Medio Ambiente como sujeto de derecho</span></span></a>
    <button class="menu-toggle" id="menu-toggle" aria-expanded="false" aria-controls="nav-links">Explorar <span aria-hidden="true">⌄</span></button>
    <nav aria-label="Navegación principal"><ul class="nav-links" id="nav-links">${links.map(([label,href])=>`<li><a href="${href}"${href==="/"+page?' aria-current="page"':""}>${label}</a></li>`).join("")}</ul></nav>
  </div></header>`;
  const styled=html.includes("/assets/foundation-header.css")?html:html.replace("</head>",'<link rel="stylesheet" href="/assets/foundation-header.css"></head>');
  let updated=styled.replace(/<header\b[^>]*class="site-header"[\s\S]*?<\/header>/,header);
  if(!updated.includes("data-build-version")){
    updated=updated.replace(/<p class="attribution">([^<]*)<\/p>/,'<p class="attribution">$1</p><p class="deployment-meta"><span data-build-version>v1.0.0 · build</span> · <a data-deployment-url href="https://fundacion-munay-sune.vercel.app" target="_blank" rel="noreferrer">Despliegue Vercel ↗</a></p>');
  }
  await writeFile(path,updated);
}
