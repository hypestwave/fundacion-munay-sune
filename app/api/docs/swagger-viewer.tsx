"use client";
import dynamic from "next/dynamic";
import "swagger-ui-react/swagger-ui.css";

const SwaggerUI=dynamic(()=>import("swagger-ui-react"),{ssr:false,loading:()=> <div style={{padding:24,color:"#52645a"}}>Cargando Swagger UI…</div>});
export function SwaggerViewer(){return <div className="munay-swagger"><SwaggerUI url="/openapi.json" docExpansion="list" defaultModelsExpandDepth={2} displayRequestDuration filter tryItOutEnabled/></div>}
