import {build} from 'esbuild'
import {mkdir,copyFile} from 'node:fs/promises'
await mkdir('public/vendor',{recursive:true})
await copyFile('node_modules/cytoscape/dist/cytoscape.min.js','public/vendor/cytoscape.min.js')
await copyFile('Aluminium-Terminal-Live-FA.html','public/terminal.html')
await build({
  entryPoints:{app:'src/workbench/app.tsx','recharts-metalcharts':'src/recharts-entry.tsx'},
  bundle:true,outdir:'public',minify:true,jsx:'automatic',
  // Netlify serves this file directly from public. Preserve the root URL in CSS.
  external:['/Vazirmatn.woff2'],
  define:{'process.env.NODE_ENV':'"production"'}
})
