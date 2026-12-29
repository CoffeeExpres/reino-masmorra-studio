// Gera release/index.html com todo o código dentro: não há como publicar versões misturadas.
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = await build({ entryPoints: ['dist/main.js'], bundle: true, format: 'iife', write: false });
const code = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const tag = '<script type="module" src="dist/main.js"></script>';
const html = readFileSync('index.html', 'utf8');
if (!html.includes(tag)) throw new Error('marcador do script não encontrado');
mkdirSync('release', { recursive: true });
writeFileSync('release/index.html', html.replace(tag, () => `<script>addEventListener('DOMContentLoaded', () => {\n${code}});</script>`));
