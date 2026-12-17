import { pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

export const tickets = pgTable("tickets", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  status: text("status").notNull().default("NOUVEAU"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});
