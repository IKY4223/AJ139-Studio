import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const TMP_DIR = path.join(ROOT, '.portable-tmp');

function stubPwaRegisterPlugin() {
  const virtualId = 'virtual:pwa-register';
  const resolvedId = '\0' + virtualId;
  return {
    name: 'portable-stub-pwa-register',
    resolveId(id) {
      if (id === virtualId) return resolvedId;
      return null;
    },
    load(id) {
      if (id === resolvedId) {
        return 'export function registerSW() { return async () => {}; }\n';
      }
      return null;
    },
  };
}

function wrapBase64(b64, width = 120) {
  const lines = [];
  for (let i = 0; i < b64.length; i += width) {
    lines.push(b64.slice(i, i + width));
  }
  return lines.join('\r\n');
}

function buildWindowsBatchLauncher(htmlString) {
  const gzBuffer = zlib.gzipSync(Buffer.from(htmlString, 'utf8'), { level: 9 });
  const gzBase64 = wrapBase64(gzBuffer.toString('base64'));

  const psScript = [
    "$ErrorActionPreference = 'Stop'",
    "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
    "$raw = [System.IO.File]::ReadAllText($env:AJ139_BAT, [System.Text.Encoding]::UTF8)",
    "$markerB64 = '===AJ139_' + 'GZIP_B64==='",
    "$afterB64 = ($raw -split $markerB64, 2)[1]",
    "if (-not $afterB64) { throw 'Embedded payload not found in batch file.' }",
    "$b64 = ($afterB64 -replace '\\s+', '')",
    "$gzBytes = [System.Convert]::FromBase64String($b64)",
    "$inStream = New-Object System.IO.MemoryStream(, $gzBytes)",
    "$gzip = New-Object System.IO.Compression.GzipStream($inStream, [System.IO.Compression.CompressionMode]::Decompress)",
    "$outStream = New-Object System.IO.MemoryStream",
    "$gzip.CopyTo($outStream)",
    "$gzip.Dispose()",
    "$inStream.Dispose()",
    "$htmlBytes = $outStream.ToArray()",
    "$outStream.Dispose()",
    "",
    "$listener = $null",
    "$port = $null",
    "foreach ($candidate in 4139..4159) {",
    "  $l = New-Object System.Net.HttpListener",
    "  $l.Prefixes.Add(\"http://127.0.0.1:$candidate/\")",
    "  try {",
    "    $l.Start()",
    "    $listener = $l",
    "    $port = $candidate",
    "    break",
    "  } catch {",
    "    try { $l.Close() } catch {}",
    "  }",
    "}",
    "if (-not $listener) { throw 'Could not bind any local port 4139..4159.' }",
    "",
    "$url = \"http://127.0.0.1:$port/\"",
    "Write-Host ''",
    "Write-Host '========================================================' -ForegroundColor DarkGray",
    "Write-Host '  AJ139 V2 MC Studio (Portable Local Mode)' -ForegroundColor White",
    "Write-Host \"  URL: $url\" -ForegroundColor Cyan",
    "Write-Host '  WebHID enabled on 127.0.0.1 (Chrome / Edge / Opera / Brave)' -ForegroundColor Green",
    "Write-Host '  Keep this window open while configuring your mouse.' -ForegroundColor Yellow",
    "Write-Host '  Ne zakryvayte eto okno, poka nastraivaete mysh.' -ForegroundColor Yellow",
    "Write-Host '========================================================' -ForegroundColor DarkGray",
    "",
    "$browserCandidates = @(",
    "  \"$env:ProgramFiles\\Google\\Chrome\\Application\\chrome.exe\",",
    "  \"${env:ProgramFiles(x86)}\\Google\\Chrome\\Application\\chrome.exe\",",
    "  \"$env:LocalAppData\\Google\\Chrome\\Application\\chrome.exe\",",
    "  \"${env:ProgramFiles(x86)}\\Microsoft\\Edge\\Application\\msedge.exe\",",
    "  \"$env:ProgramFiles\\Microsoft\\Edge\\Application\\msedge.exe\"",
    ")",
    "$launched = $false",
    "foreach ($exe in $browserCandidates) {",
    "  if ($exe -and (Test-Path -LiteralPath $exe)) {",
    "    Start-Process -FilePath $exe -ArgumentList $url | Out-Null",
    "    $launched = $true",
    "    break",
    "  }",
    "}",
    "if (-not $launched) {",
    "  Start-Process $url | Out-Null",
    "}",
    "",
    "try {",
    "  while ($listener.IsListening) {",
    "    $ctx = $listener.GetContext()",
    "    try {",
    "      $reqPath = $ctx.Request.Url.AbsolutePath",
    "      $res = $ctx.Response",
    "      if ($reqPath -eq '/' -or $reqPath -eq '/index.html') {",
    "        $res.StatusCode = 200",
    "        $res.ContentType = 'text/html; charset=utf-8'",
    "        $res.Headers['Cache-Control'] = 'no-store'",
    "        $res.ContentLength64 = $htmlBytes.Length",
    "        $res.OutputStream.Write($htmlBytes, 0, $htmlBytes.Length)",
    "      } else {",
    "        $res.StatusCode = 204",
    "      }",
    "    } catch {",
    "    } finally {",
    "      try { $ctx.Response.OutputStream.Close() } catch {}",
    "      try { $ctx.Response.Close() } catch {}",
    "    }",
    "  }",
    "} finally {",
    "  try { $listener.Stop() } catch {}",
    "  try { $listener.Close() } catch {}",
    "}",
  ].join('\r\n');

  const batHeader = [
    '@echo off',
    'chcp 65001 >nul',
    'setlocal',
    'title AJ139 V2 MC Studio',
    'set "AJ139_BAT=%~f0"',
    'powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:AJ139_BAT,[Text.Encoding]::UTF8); $m1=\'===AJ139_\'+\'PS1===\'; $m2=\'===AJ139_\'+\'GZIP_B64===\'; $p=($t -split $m1,2)[1]; $ps=($p -split $m2,2)[0]; Invoke-Expression $ps"',
    'if errorlevel 1 (',
    '  echo.',
    '  echo [ERROR] Could not launch AJ139 V2 MC Studio. Ensure PowerShell is available.',
    '  pause',
    ')',
    'exit /b %ERRORLEVEL%',
    '',
    '===AJ139_PS1===',
    psScript,
    '===AJ139_GZIP_B64===',
    gzBase64,
    '',
  ].join('\r\n');

  return batHeader;
}

async function main() {
  fs.rmSync(TMP_DIR, { recursive: true, force: true });

  await build({
    configFile: false,
    mode: 'production',
    root: ROOT,
    base: './',
    logLevel: 'warn',
    plugins: [stubPwaRegisterPlugin(), react(), tailwindcss()],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': ROOT,
      },
    },
    build: {
      outDir: TMP_DIR,
      emptyOutDir: true,
      assetsInlineLimit: 5 * 1024 * 1024,
      cssCodeSplit: false,
      rolldownOptions: {
        output: {
          format: 'iife',
          codeSplitting: false,
          name: 'AJ139StudioApp',
        },
      },
    },
  });

  const builtHtmlPath = path.join(TMP_DIR, 'index.html');
  let html = fs.readFileSync(builtHtmlPath, 'utf8');

  const assetsDir = path.join(TMP_DIR, 'assets');
  const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
  const cssFile = assetFiles.find((f) => f.endsWith('.css'));
  const jsFile = assetFiles.find((f) => f.endsWith('.js'));

  if (!cssFile || !jsFile) {
    throw new Error(`Expected single CSS and JS file in ${assetsDir}, found: ${assetFiles.join(', ')}`);
  }

  const cssContent = fs.readFileSync(path.join(assetsDir, cssFile), 'utf8').replace(/<\/style>/gi, '<\\/style>');
  const jsContent = fs.readFileSync(path.join(assetsDir, jsFile), 'utf8').replace(/<\/script/gi, '<\\/script');

  // Inline SVG icon if present
  const svgIconPath = path.join(ROOT, 'public', 'icon.svg');
  if (fs.existsSync(svgIconPath)) {
    const svgB64 = fs.readFileSync(svgIconPath).toString('base64');
    html = html.replace(/href="\/icon\.svg"/g, `href="data:image/svg+xml;base64,${svgB64}"`);
  }

  // Remove external root-relative PWA/meta/modulepreload tags that 404 or warn in portable mode
  html = html
    .replace(/\s*<link[^>]*rel="modulepreload"[^>]*>/gi, '')
    .replace(/\s*<link[^>]*href="\/favicon\.ico"[^>]*>/gi, '')
    .replace(/\s*<link[^>]*href="\/apple-touch-icon\.png"[^>]*>/gi, '')
    .replace(/\s*<meta[^>]*content="\/pwa-512x512\.png"[^>]*>/gi, '')
    .replace(/\s*<link[^>]*rel="manifest"[^>]*>/gi, '');

  // Strip the raw-source file:// fallback block since portable HTML runs standalone
  html = html.replace(/\s*<div\s+id="boot-fallback"[\s\S]*?<\/noscript>\s*<script>[\s\S]*?<\/script>/i, '');

  // Replace external CSS link with inline style (callback avoids $& / $' substitution)
  html = html.replace(
    /<link[^>]*rel="stylesheet"[^>]*href="[^"]*\.css"[^>]*>/i,
    () => `<style>${cssContent}</style>`
  );

  // Remove the head script tag and place classic IIFE bundle cleanly after <div id="root"></div>
  html = html.replace(/<script[^>]*src="[^"]*\.js"[^>]*><\/script>/i, '');
  html = html.replace(
    '<div id="root"></div>',
    () => `<div id="root"></div>\n    <script>${jsContent}</script>`
  );

  const portableHtmlPath = path.join(ROOT, 'AJ139-Studio.html');
  const portableBatPath = path.join(ROOT, 'AJ139-Studio.bat');

  fs.writeFileSync(portableHtmlPath, html, 'utf8');
  const batContent = buildWindowsBatchLauncher(html);
  fs.writeFileSync(portableBatPath, batContent, 'utf8');

  fs.rmSync(TMP_DIR, { recursive: true, force: true });

  const htmlMb = (Buffer.byteLength(html, 'utf8') / (1024 * 1024)).toFixed(2);
  const batMb = (Buffer.byteLength(batContent, 'utf8') / (1024 * 1024)).toFixed(2);
  console.log(`Built portable standalone artifacts:`);
  console.log(`  - AJ139-Studio.html (${htmlMb} MB)`);
  console.log(`  - AJ139-Studio.bat  (${batMb} MB)`);
}

main().catch((err) => {
  console.error('Portable build failed:', err);
  process.exit(1);
});
