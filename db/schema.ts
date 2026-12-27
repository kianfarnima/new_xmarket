import { pgTable, serial, text, timestamp, jsonb, doublePrecision, integer, primaryKey } from 'drizzle-orm/pg-core'

export const runs = pgTable('agent_runs', {
  id: serial().primaryKey(),
  made: timestamp({ withTimezone:true }).notNull().defaultNow(),
  trigger: text().notNull(),
  snapshot: jsonb().notNull(),
  memo: text(),
})

export const predictions = pgTable('predictions', {
  symbol: text().notNull(), origin: text().notNull(), horizon: integer().notNull(),
  issued: timestamp({ withTimezone:true }).notNull().defaultNow(),
  estimate: doublePrecision().notNull(), low: doublePrecision().notNull(), high: doublePrecision().notNull(),
  spot: doublePrecision().notNull(), realized: doublePrecision(), settled: text(),
}, t => [primaryKey({columns:[t.symbol,t.origin,t.horizon]})])

export const offers = pgTable('supplier_offers', {
  id: serial().primaryKey(), supplier: text().notNull(),
  fob: doublePrecision().notNull(), freight: doublePrecision().notNull(),
  quantity: doublePrecision().notNull(), expiry:text().notNull(),
  created: timestamp({withTimezone:true}).defaultNow().notNull(),
})
