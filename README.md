# XMarket3

Persian aluminium market workstation based on kianfarnima/xmarket3. The React dashboard covers daily London and Shanghai prices, scenario analysis, supplier offers and reviewed AI responses. The classic terminal remains available at /terminal.html.

Use Node 24 and npm. Run `npm ci`, `npm run build`, then `npm run dev` and open http://localhost:3000. For managed Postgres and AI integration use a linked Netlify project with the database migration applied and `netlify dev --port 8889`. Scheduled runs require a published deployment.

The Express and WebSocket gateway runs on Netlify Server. Drizzle stores offers, snapshots and predictions. Prices come from Westmetall, Sina and ECB and may be delayed. Headlines provide scenario context. Forecasts require prospective evaluation and do not authorize trades.
