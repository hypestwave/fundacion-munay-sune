import fs from "node:fs";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { apiError } from "@/src/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type IndexedDocument = { id: string; title: string; kind: string; region: string; people: string | null; topics: string[]; localUrl: string; sourceUrl: string | null; pageCount: number; searchablePages: number };
type SearchIndex = { version: number; generatedAt: string; documents: IndexedDocument[]; termPages: Record<string, Record<string, number[]>> };

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export async function GET(request: NextRequest) {
  try {
    const query = (request.nextUrl.searchParams.get("q") || "").trim().slice(0, 160);
    const terms = [...new Set(normalize(query).match(/[a-z0-9]{3,}/g) || [])];
    const raw = fs.readFileSync(path.join(process.cwd(), "public", "documentos", "biblioteca", "indice-local.json"), "utf8");
    const index = JSON.parse(raw) as SearchIndex;
    const results = index.documents.map((document) => {
      const matches = terms.flatMap((term) => {
        const pages = index.termPages[term]?.[document.id];
        return pages ? [{ term, pages }] : [];
      });
      const metadata = normalize([document.title, document.kind, document.region, document.people || "", ...document.topics].join(" "));
      const metadataMatches = terms.filter((term) => metadata.includes(term));
      const pages = [...new Set(matches.flatMap((match) => match.pages))].sort((a, b) => a - b);
      const matched = new Set([...matches.map((match) => match.term), ...metadataMatches]);
      const complete = terms.length > 0 && terms.every((term) => matched.has(term));
      return { ...document, matches, pages, score: matches.length + metadataMatches.length * 2, complete };
    }).filter((document) => terms.length === 0 || document.complete).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title, "es"));
    return NextResponse.json({ query, indexedAt: index.generatedAt, total: results.length, results }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=1800" } });
  } catch (error) {
    return apiError(error);
  }
}
