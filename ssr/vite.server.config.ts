import { defineConfig } from 'vite';

// The Node.js service: one ESM file per entry, React and the SDK bundled in so the deployed service needs
// no node_modules (only Node.js >= 22).
export default defineConfig({
  esbuild: { jsx: 'automatic' },
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: true,
    outDir: 'dist',
    emptyOutDir: false,
    target: 'node22',
    sourcemap: false,
    rollupOptions: {
      input: { server: 'src/server.ts', lib: 'src/lib.ts', apicache: 'src/apicache.ts', webhook: 'src/webhook.ts', selfsign: 'src/selfsign.ts', loadmore: 'src/explayouts/loadmore-markup.ts', render: 'src/render.ts', components: 'src/explayouts/component-lib.ts' },
      output: { format: 'esm', entryFileNames: '[name].js', chunkFileNames: 'chunks/[name]-[hash].js' },
    },
  },
});
