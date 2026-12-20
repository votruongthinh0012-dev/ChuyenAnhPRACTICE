import { NextRequest, NextResponse } from "next/server";
import { filterContent, getFacets, viewCounts } from "@/lib/content";
import type { ViewName } from "@/lib/types";

const views = new Set<ViewName>(["vocabulary", "wordform", "rewrite", "bank"]);

export function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const view = (params.get("view") ?? "vocabulary") as ViewName;
  if (!views.has(view)) return NextResponse.json({ error: "Chế độ không hợp lệ." }, { status: 400 });

  let items = filterContent(view, params);
  const ids = (params.get("ids") ?? "").split(",").filter(Boolean);
  if (ids.length) items = items.filter((item) => ids.includes(item.id));
  const filteredTotal = items.length;
  const facets = getFacets(view);

  if (params.get("random") === "1") {
    if (!items.length && params.get("exclude")) {
      const retry = new URLSearchParams(params);
      retry.delete("exclude");
      items = filterContent(view, retry);
    }
    if (!items.length) return NextResponse.json({ error: "Không có câu phù hợp bộ lọc này.", item: null, total: 0, facets }, { status: 404 });
    const index = Math.floor(Math.random() * items.length);
    return NextResponse.json(
      { item: items[index], total: filteredTotal, facets },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const page = Math.max(1, Number(params.get("page") ?? 1) || 1);
  const limit = Math.min(48, Math.max(1, Number(params.get("limit") ?? 24) || 24));
  const totalPages = Math.max(1, Math.ceil(filteredTotal / limit));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * limit;
  return NextResponse.json({
    items: items.slice(start, start + limit),
    total: filteredTotal,
    overall: viewCounts[view],
    page: safePage,
    totalPages,
    facets,
  });
}
