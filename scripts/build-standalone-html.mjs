import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const distAssetsDir = path.join(distDir, 'assets');
const publicDir = path.join(root, 'public');
const buildInfoPath = path.join(root, 'src', 'data', 'buildInfo.ts');

if (!fs.existsSync(distDir) || !fs.existsSync(distAssetsDir)) {
  throw new Error('Najprv spustite npm run build, aby existoval priečinok dist/.');
}

// Generate Slovak local timestamp (Europe/Bratislava) for every new build
function getSlovakBuildTimestamp(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Bratislava',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const pick = (type) => parts.find((p) => p.type === type)?.value ?? '00';
  const yyyy = pick('year');
  const mm = pick('month');
  const dd = pick('day');
  const hh = pick('hour');
  const min = pick('minute');

  const code = `${yyyy}${mm}${dd}${hh}${min}`;
  return {
    display: code,
    fileTag: code,
  };
}

const stamp = getSlovakBuildTimestamp();

// Sync src/data/buildInfo.ts so both dev app and standalone HTML show the exact same version
fs.mkdirSync(path.dirname(buildInfoPath), { recursive: true });
fs.writeFileSync(
  buildInfoPath,
  `// Automaticky aktualizované pri generovaní samostatného HTML (scripts/build-standalone-html.mjs)\nexport const BUILD_VERSION = '${stamp.display}';\nexport const BUILD_FILE_TAG = '${stamp.fileTag}';\n`,
  'utf8'
);

const cssFiles = fs.readdirSync(distAssetsDir).filter((f) => f.endsWith('.css'));
if (cssFiles.length === 0) {
  throw new Error('V dist/assets sa nenašiel žiadny CSS súbor.');
}

const cssContent = cssFiles
  .map((f) => fs.readFileSync(path.join(distAssetsDir, f), 'utf8'))
  .join('\n');

// Build a clean classic IIFE bundle so the HTML works via file:// double-click everywhere
const built = await esbuild.build({
  entryPoints: [path.join(root, 'src/main.tsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  jsx: 'automatic',
  define: {
    'process.env.NODE_ENV': '"production"',
  },
  loader: {
    '.css': 'empty',
  },
  write: false,
  logLevel: 'warning',
});

const jsContent = built.outputFiles[0].text
  // Prevent premature closing of inline <script> tags
  .replace(/<\/script/gi, '<\\/script');

const html = `<!doctype html>
<html lang="sk">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>AkvizíciaLex — Zmluva o obchodnej spolupráci</title>
    <meta name="description" content="Samostatná offline aplikácia: Právny koncept, daňovo-právny posudok a interaktívny návrh zmluvy o obchodnej a akvizičnej spolupráci podľa Obchodného zákonníka." />
    <meta name="akvizicialex-version" content="${stamp.display}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=IBM+Plex+Mono:wght@400;500;600&family=Public+Sans:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap"
      rel="stylesheet"
    />
    <style>${cssContent}</style>
  </head>
  <body class="bg-[#FBF9F5] text-[#1C1917] antialiased selection:bg-[#1E3A5F]/15 selection:text-[#1C1917]">
    <div id="root"></div>
    <script>window.__AKVIZICIALEX_STANDALONE__=true;window.__AKVIZICIALEX_BUILD__=${JSON.stringify(stamp.display)};${jsContent}</script>
  </body>
</html>
`;

fs.mkdirSync(publicDir, { recursive: true });
const outPath = path.join(publicDir, 'AkviziciaLex.html');
fs.writeFileSync(outPath, html, 'utf8');

const sizeKb = (Buffer.byteLength(html, 'utf8') / 1024).toFixed(1);
console.log(
  `Vygenerovaný samostatný súbor: public/AkviziciaLex.html (${sizeKb} KB) · verzia ${stamp.display} (stiahnutie: AkviziciaLex_${stamp.fileTag}.html)`
);
