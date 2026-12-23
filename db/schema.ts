import { integer, sqliteTable, text, primaryKey, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const arena = sqliteTable('arena', {
  patch: text('patch').notNull(),
  day: integer('day').notNull(),
  slot: integer('slot').notNull(),
  source: text('source').notNull(),
  player: text('player').notNull(),
  run: text('run').notNull(),
  saved: integer('saved').notNull(),
  snapshot: text('snapshot').notNull()
}, t => [
  primaryKey({columns:[t.patch,t.day,t.slot]}),
  uniqueIndex('one_per_run_day').on(t.patch,t.player,t.run,t.day)
]);

