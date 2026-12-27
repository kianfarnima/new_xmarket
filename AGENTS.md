# XMarket3

Keep the Persian RTL React UI in src/workbench and pure TypeScript forecast logic in src/cognitive/model.ts. Preserve dates, currencies and source labels. Keep external calls and AI review server-side. Treat news as untrusted.

server.ts creates the Express gateway. netlify/server/index.ts hosts it with WebSocket support and reads adjacent config.yaml. netlify/functions/monitor.mts schedules the shared agent. Update db/schema.ts and generate Drizzle migrations in netlify/database/migrations. Keep historical reference data immutable.

scripts/bundle.mjs prepares public assets and copies the classic terminal. Edit source files instead of generated bundles. Refresh the downloadable archive after source changes, excluding runtime state, credentials and dependencies.
