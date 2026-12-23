// Bundles the browser code: node tools/build-web.mjs
import { build } from 'esbuild'
await build({
  entryPoints: [new URL('../src/web/wanderer-client.js', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')],
  bundle: true, minify: true, format: 'iife', target: 'es2020', platform: 'browser',
  outfile: new URL('../assets/wanderer.js', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'),
  define: { global: 'globalThis', 'process.env.NODE_ENV': '"production"' },
  inject: [new URL('./buffer-shim.mjs', import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1')],
  logLevel: 'warning',
})
console.log('assets/wanderer.js')
