from pathlib import Path
import re
from base64 import b64encode


folder = Path(__file__).resolve().parents[1]
sources = folder / 'src'
read = lambda file: (sources / file).read_text(encoding='utf-8-sig')
css, app = map(read, ['board.css', 'board.js'])
logo = b64encode(read('diretta-logo.svg').encode('utf-8')).decode('ascii')
css += '\n.brand-logo{display:block;height:3.65cqw;width:auto}\n'
original_title = "  title.append(make('h1', '', 'Risultati in diretta'), mode);"
assert original_title in app
app = app.replace(original_title, f"""  const heading = make('h1');
  const brand = make('img', 'brand-logo');
  brand.alt = 'Diretta.it';
  brand.src = 'data:image/svg+xml;base64,{logo}';
  heading.append(brand);
  title.append(heading, mode);""")

css = css.replace('width:min(100%,177.7778vh);aspect-ratio:16/9;container-type:inline-size;',
                  'width:calc(100 * var(--screen-unit));')
css = re.sub(r'(-?(?:\d+(?:\.\d+)?|\.\d+))cqw', r'calc(\1 * var(--screen-unit))', css)
css = css.replace('.logo:has(img:not([hidden])) span', '.logo.loaded span')
css = css.replace('.frame{width:', '.frame{align-items:center;justify-items:center;width:')
app = app.replace("+ 'cqw'", "+ ' * var(--screen-unit))'")
app = app.replace("unit + ' * var(--screen-unit))'", "'calc(' + unit + ' * var(--screen-unit))'")
app = app.replace("text +", "'calc(' + text +")
app = app.replace("        image.src = url.href;", "        image.addEventListener('load', () => logo.classList.add('loaded'), {once: true});\n        image.src = url.href;")
app = app.replace("matches.replaceChildren(chunk);", "matches.textContent = '';\n    matches.appendChild(chunk);")
app = app.replace("chunk.replaceChildren(make", "chunk.appendChild(make").replace("if (!rows.length) chunk.appendChild(make", "if (!rows.length) { chunk.textContent = ''; chunk.appendChild(make")
app = app.replace("'Nessun incontro presente nel DOM'));", "'Nessun incontro presente nel DOM')); }")

app = app.replace("root.host : document.documentElement", "(root.host || document.documentElement) : document.documentElement")
app = app.replace("  function refresh() {\n    const current = readLive();", """  let fetching = false;
  async function refresh() {
    if (fetching) return;
    fetching = true;
    let current = null;
    try {
      current = await readLive();
    } catch {
      // Il server locale o la sorgente potrebbero essere momentaneamente indisponibili.
    } finally {
      fetching = false;
    }""")
app = app.replace("'DOM IN DIRETTA'", "'DIRETTA.IT · LIVE'").replace("'FONTE NON DISPONIBILE'", "'IN ATTESA DI DIRETTA.IT'")
app = app.replace("'· Ultimi dati conservati'", "lastSnapshot ? '· Ultimi dati conservati' : '· Controlla la finestra sorgente di Diretta.it'")
app = app.replace("'Nessun incontro presente nel DOM'", "'Nessun incontro da mostrare'")
app = app.replace("'· Ultima variazione rilevata '", "'· Ultima variazione ricevuta '")
assert 'await readLive()' in app
(folder / 'index.html').write_text(f'''<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tabellone risultati TV</title>
<style>
html,body{{width:100%;height:100%;margin:0;overflow:hidden}}
{css}
</style>
</head>
<body>
<script>
{app}
function scaleBoard() {{
  const width = Math.min(window.innerWidth, window.innerHeight * 16 / 9);
  document.documentElement.style.setProperty('--screen-unit', (width / 100) + 'px');
}}
scaleBoard();
window.addEventListener('resize', scaleBoard);
document.addEventListener('fullscreenchange', scaleBoard);
mountBoard(document.body, [], async () => {{
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {{
    const response = await fetch('/api/incontri', {{cache: 'no-store', signal: controller.signal}});
    if (!response.ok) return null;
    const message = await response.json();
    return message.active && Array.isArray(message.rows) ? message.rows : null;
  }} finally {{
    clearTimeout(timeout);
  }}
}});
</script>
</body>
</html>
''', encoding='utf-8')


