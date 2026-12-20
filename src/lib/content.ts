import "server-only";
import vocabularyData from "@/data/vocabulary.json";
import wordformData from "@/data/wordforms.json";
import rewriteData from "@/data/rewrites.json";
import bankData from "@/data/bank2011.json";
import type { ContentItem, StudyItem, VocabularyItem, ViewName } from "./types";

export const vocabulary = vocabularyData as unknown as VocabularyItem[];
export const wordforms = wordformData as unknown as StudyItem[];
export const rewrites = rewriteData as unknown as StudyItem[];
export const bank2011 = bankData as unknown as StudyItem[];

const collections: Record<ViewName, ContentItem[]> = {
  vocabulary,
  wordform: wordforms,
  rewrite: rewrites,
  bank: bank2011,
};

export const viewCounts: Record<ViewName, number> = {
  vocabulary: vocabulary.length,
  wordform: wordforms.length,
  rewrite: rewrites.length,
  bank: bank2011.length,
};

export function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

function searchable(item: ContentItem) {
  if ("phrase" in item) return `${item.phrase} ${item.meaning} ${item.meaningVi} ${item.example} ${item.source}`;
  return `${item.prompt} ${item.answer} ${item.explanation} ${item.topic} ${item.category ?? ""} ${item.keyword ?? ""} ${item.base ?? ""}`;
}

export function filterContent(view: ViewName, params: URLSearchParams) {
  const query = normalizeSearch(params.get("q") ?? "");
  const source = params.get("source") ?? "";
  const type = params.get("type") ?? "";
  const category = params.get("category") ?? "";
  const topic = params.get("topic") ?? "";
  const part = Number(params.get("part") ?? 0);
  const excluded = new Set((params.get("exclude") ?? "").split(",").filter(Boolean));

  return collections[view].filter((item) => {
    if (excluded.has(item.id)) return false;
    if (item.sourceId !== source && source) return false;
    if ("phrase" in item) {
      if (type && item.type !== type) return false;
      if (part && item.part !== part) return false;
    } else {
      if (category && item.category !== category) return false;
      if (topic && item.topic !== topic) return false;
    }
    return !query || normalizeSearch(searchable(item)).includes(query);
  });
}

export function getFacets(view: ViewName) {
  const items = collections[view];
  const sources = Object.fromEntries(
    [...new Set(items.map((item) => item.sourceId))].map((source) => [source, items.filter((item) => item.sourceId === source).length]),
  );
  if (view === "vocabulary") {
    const words = items as VocabularyItem[];
    return {
      sources,
      types: Object.fromEntries(["Idiom", "Phrasal verb"].map((type) => [type, words.filter((item) => item.type === type).length])),
    };
  }
  const studies = items as StudyItem[];
  return {
    sources,
    categories: Object.fromEntries(
      [...new Set(studies.map((item) => item.category).filter(Boolean))].map((category) => [
        category,
        studies.filter((item) => item.category === category).length,
      ]),
    ),
    topics: [...new Set(studies.map((item) => item.topic))].sort(),
  };
}

export function getItemById(view: ViewName, id: string) {
  return collections[view].find((item) => item.id === id);
}
