export type ViewName = "vocabulary" | "wordform" | "rewrite" | "bank";

export type VocabularyItem = {
  id: string;
  phrase: string;
  type: "Idiom" | "Phrasal verb";
  meaning: string;
  meaningVi: string;
  example: string;
  sourceId: "idiom" | "phrasal";
  source: string;
  sourceNumber: number;
  part: number | null;
  level: string;
};

export type StudyItem = {
  id: string;
  kind: "wordform" | "rewrite" | "bank2011";
  sourceId: string;
  sourceNumber: number;
  category?: string;
  topic: string;
  difficulty: string;
  prompt: string;
  original?: string;
  base?: string;
  keyword?: string;
  starter?: string;
  context?: string;
  passageTitle?: string;
  groupStart?: number;
  groupEnd?: number;
  mode?: "mcq" | "text";
  options?: string[];
  answerIndex?: number | null;
  answer: string;
  answers: string[];
  explanation: string;
  meaning?: string;
  meaningSource?: string;
  formation?: string;
  translation?: string;
  family?: string;
};

export type ContentItem = VocabularyItem | StudyItem;

export type AttemptPayload = {
  learnerId: string;
  itemId: string;
  kind: string;
  correct: boolean;
  skipped?: boolean;
  seconds?: number;
};
