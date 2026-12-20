import { boolean, integer, jsonb, pgTable, primaryKey, serial, text, timestamp } from "drizzle-orm/pg-core";

export const studyAttempts = pgTable("study_attempts", {
  id: serial("id").primaryKey(),
  learnerId: text("learner_id").notNull(),
  itemId: text("item_id").notNull(),
  kind: text("kind").notNull(),
  correct: boolean("correct").notNull(),
  skipped: boolean("skipped").notNull().default(false),
  seconds: integer("seconds").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const savedWords = pgTable(
  "saved_words",
  {
    learnerId: text("learner_id").notNull(),
    wordId: text("word_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.learnerId, table.wordId] })],
);

export const learnerPreferences = pgTable("learner_preferences", {
  learnerId: text("learner_id").primaryKey(),
  dailyGoal: integer("daily_goal").notNull().default(10),
  settings: jsonb("settings").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
