export type LoopbackFilter={where:Record<string,unknown>;limit:number;skip:number;order:unknown};

const number=(value:unknown,fallback:number,max:number)=>{
  const parsed=Number(value);
  return Number.isInteger(parsed)&&parsed>=0?Math.min(parsed,max):fallback;
};
const parseValue=(value:string):unknown=>{
  try{return JSON.parse(value)}catch{return value}
};

/** Reads LoopBack 3/4 JSON filters and their URL-encoded bracket form. */
export function parseLoopbackFilter(params:URLSearchParams,defaults:{limit?:number;maxLimit?:number}={}):LoopbackFilter{
  const parsed=params.get("filter");
  let value:Record<string,unknown>={};
  if(parsed){try{const candidate=JSON.parse(parsed);if(candidate&&typeof candidate==="object"&&!Array.isArray(candidate))value=candidate}catch{}}
  const explicitWhere=params.get("filter[where]");
  if(explicitWhere){try{const candidate=JSON.parse(explicitWhere);if(candidate&&typeof candidate==="object"&&!Array.isArray(candidate))value={...value,where:candidate}}catch{}}
  const where={...(value.where&&typeof value.where==="object"&&!Array.isArray(value.where)?value.where as Record<string,unknown>:{} )};
  for(const [key,raw] of params.entries()){
    const match=key.match(/^filter\[where\]\[([^\]]+)\](?:\[([^\]]+)\])?$/);
    if(match){const [,field,operator]=match;if(operator){const existing=where[field]&&typeof where[field]==="object"&&!Array.isArray(where[field])?where[field] as Record<string,unknown>:{};where[field]={...existing,[operator]:parseValue(raw)}}else where[field]=parseValue(raw)}
  }
  const get=(name:string,alias?:string)=>params.get(`filter[${name}]`)??(alias?params.get(`filter[${alias}]`):null);
  const limitRaw=get("limit"),skipRaw=get("skip","offset"),orderRaw=get("order");
  const candidateLimit=number(limitRaw??value.limit,defaults.limit??50,defaults.maxLimit??100);
  const limit=candidateLimit>0?candidateLimit:(defaults.limit??50);
  const skip=number(skipRaw??value.skip??value.offset,0,1_000_000);
  let order:unknown=orderRaw??value.order;
  if(typeof order==="string"&&order.trim().startsWith("[")){try{order=JSON.parse(order)}catch{}}
  return{where,limit,skip,order};
}

const operators:Record<string,string>={eq:"=",neq:"<>",gt:">",gte:">=",lt:"<",lte:"<=",like:"LIKE",nlike:"NOT LIKE"};
export function compileLoopbackWhere(where:Record<string,unknown>,fields:Record<string,string>):{sql:string;args:unknown[]} {
  const args:unknown[]=[];
  const compile=(input:Record<string,unknown>,depth:number):string=>{
    if(depth>6)throw Error("FILTER_DEPTH");
    const clauses:string[]=[];
    for(const [key,value] of Object.entries(input)){
      const logical=key.toLowerCase();
      if(logical==="and"||logical==="or"){
        if(!Array.isArray(value)||value.length>50)throw Error("FILTER_LOGIC");
        const parts=value.filter(x=>x&&typeof x==="object"&&!Array.isArray(x)).map(x=>compile(x as Record<string,unknown>,depth+1));
        if(parts.length)clauses.push(`(${parts.join(logical==="and"?" AND ":" OR ")})`);
        continue;
      }
      const column=fields[key];if(!column)continue;
      if(value===null){clauses.push(`${column} IS NULL`);continue;}
      if(Array.isArray(value)){if(value.length>200)throw Error("FILTER_VALUES");clauses.push(value.length?`${column} IN (${value.map(()=>"?").join(",")})`:"1=0");args.push(...value);continue;}
      if(value&&typeof value==="object"){
        for(const [op,operand] of Object.entries(value as Record<string,unknown>)){
          const name=op.toLowerCase();
          if(operand===null&&(name==="eq"||name==="neq")){clauses.push(`${column} IS ${name==="neq"?"NOT ":""}NULL`);continue;}
          if(name==="inq"||name==="nin"){
            if(!Array.isArray(operand)||operand.length>200)throw Error("FILTER_VALUES");
            clauses.push(operand.length?`${column} ${name==="nin"?"NOT IN":"IN"} (${operand.map(()=>"?").join(",")})`:name==="inq"?"1=0":"1=1");args.push(...operand);continue;
          }
          if(name==="between"){
            if(!Array.isArray(operand)||operand.length!==2)throw Error("FILTER_BETWEEN");
            clauses.push(`${column} BETWEEN ? AND ?`);args.push(operand[0],operand[1]);continue;
          }
          if(name==="is"){
            clauses.push(operand===null?`${column} IS NULL`:`${column} IS ?`);if(operand!==null)args.push(operand);continue;
          }
          const sql=operators[name];if(!sql)continue;
          clauses.push(`${column} ${sql} ?`);args.push(operand);
        }
        continue;
      }
      clauses.push(`${column}=?`);args.push(value);
    }
    return clauses.join(" AND ");
  };
  const sql=compile(where,0);return{sql,args};
}

export function compileLoopbackOrder(order:unknown,fields:Record<string,string>,fallback:string){
  const items=(Array.isArray(order)?order:typeof order==="string"?order.split(","):[]).flatMap(x=>typeof x==="string"?x.split(","):[]);
  const clauses:string[]=[];
  for(const item of items){const match=item.trim().match(/^([\w.]+)(?:\s+(ASC|DESC))?$/i);if(!match)continue;const column=fields[match[1]];if(column)clauses.push(`${column} ${(match[2]||"ASC").toUpperCase()}`);}
  return clauses.length?clauses.join(", "):fallback;
}
