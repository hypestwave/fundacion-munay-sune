import { z } from "zod";

const coordinate=z.tuple([z.number().min(-90).max(90),z.number().min(-180).max(180)]);
const series=z.array(z.number().nonnegative().finite()).length(24);
const networkSchema=z.object({
  date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  source:z.string().min(3).max(300),
  baseMva:z.number().positive().finite(),
  slackNodeId:z.string().min(1),
  nodes:z.array(z.object({id:z.string().min(1),position:coordinate,generationMw:series,demandMw:series})).min(2).max(300),
  lines:z.array(z.object({id:z.string().min(1),from:z.string(),to:z.string(),reactancePu:z.number().positive().finite(),
    voltageKv:z.number().positive().finite(),path:z.array(coordinate).min(2).optional()})).min(1).max(1500)
});
export type DcNetwork=z.infer<typeof networkSchema>;
export type DcLineFlow={id:string;path:[number,number][];mw:number;voltageKv:number;straight:boolean;from:string;to:string};

export function parseDcNetwork(raw:unknown):DcNetwork {
  const net=networkSchema.parse(raw);
  const ids=new Set(net.nodes.map(n=>n.id));
  if(ids.size!==net.nodes.length||!ids.has(net.slackNodeId)||new Set(net.lines.map(l=>l.id)).size!==net.lines.length)
    throw Error("Los identificadores de nodos y líneas deben ser únicos y debe existir un nodo de referencia.");
  if(net.lines.some(l=>!ids.has(l.from)||!ids.has(l.to)||l.from===l.to))throw Error("Una línea referencia nodos inválidos.");
  return net;
}

export function solveDcFlow(net:DcNetwork,hour:number):{lines:DcLineFlow[];slackAdjustmentMw:number} {
  const n=net.nodes.length, index=new Map(net.nodes.map((v,i)=>[v.id,i])),slack=index.get(net.slackNodeId)!;
  const connected=new Set([slack]);
  for(let changed=true;changed;){changed=false;for(const l of net.lines){
    const a=index.get(l.from)!,b=index.get(l.to)!;
    if(connected.has(a)&&!connected.has(b)){connected.add(b);changed=true;}
    if(connected.has(b)&&!connected.has(a)){connected.add(a);changed=true;}
  }}
  if(connected.size!==n)throw Error("La red contiene islas. Calcula cada isla con su propio nodo de referencia.");
  const matrix=Array.from({length:n},()=>Array<number>(n).fill(0));
  for(const line of net.lines){const a=index.get(line.from)!,b=index.get(line.to)!,s=1/line.reactancePu;
    matrix[a][a]+=s;matrix[b][b]+=s;matrix[a][b]-=s;matrix[b][a]-=s;}
  const injection=net.nodes.map(v=>v.generationMw[hour]-v.demandMw[hour]);
  const slackAdjustmentMw=-injection.reduce((a,b)=>a+b,0);
  const keep=Array.from({length:n},(_,i)=>i).filter(i=>i!==slack);
  const a=keep.map(i=>[...keep.map(j=>matrix[i][j]),injection[i]/net.baseMva]);
  for(let col=0;col<keep.length;col++){
    let pivot=col;for(let r=col+1;r<keep.length;r++)if(Math.abs(a[r][col])>Math.abs(a[pivot][col]))pivot=r;
    if(Math.abs(a[pivot][col])<1e-12)throw Error("La matriz de la red no es resoluble.");
    [a[col],a[pivot]]=[a[pivot],a[col]];
    for(let r=col+1;r<keep.length;r++){const f=a[r][col]/a[col][col];for(let c=col;c<=keep.length;c++)a[r][c]-=f*a[col][c];}
  }
  const reduced=Array<number>(keep.length).fill(0);
  for(let r=keep.length-1;r>=0;r--){let v=a[r][keep.length];for(let c=r+1;c<keep.length;c++)v-=a[r][c]*reduced[c];reduced[r]=v/a[r][r];}
  const theta=Array<number>(n).fill(0);keep.forEach((i,j)=>theta[i]=reduced[j]);
  return {slackAdjustmentMw,lines:net.lines.map(l=>{
    const from=index.get(l.from)!,to=index.get(l.to)!;
    return {id:l.id,from:l.from,to:l.to,voltageKv:l.voltageKv,mw:(theta[from]-theta[to])/l.reactancePu*net.baseMva,
      path:l.path||[net.nodes[from].position,net.nodes[to].position],straight:!l.path};
  })};
}
