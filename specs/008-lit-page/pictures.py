"""Pictures of the whole page, and what a screen reader gets, to compare before and after a change.

`uv run python specs/008-lit-page/pictures.py FOLDER [BEFORE]`: writes to FOLDER, then names what is not the same in BEFORE. Needs Chromium and Node.
"""

import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).parents[2]
sys.path[:0] = [str(ROOT / "tests"), str(ROOT / "src")]

from page_browser import BROWSER, tour  # noqa: E402
from page_scenes import SCENES, SERVERS  # noqa: E402

VISIT = r"""
const {nodes} = await send('Accessibility.getFullAXTree'), by = new Map(nodes.map(node => [node.nodeId, node])), lines = [];
const tell = (node, deep) => {
  const role = node.role?.value, silent = node.ignored || ['generic', 'none', 'InlineTextBox', 'RootWebArea'].includes(role), text = node.name?.value || '';
  // Texts beside each other are one text: how many pieces it is made of does not matter.
  if (role === 'StaticText') { if (lines.at(-1)?.text) lines.at(-1).line += text; else lines.push({text: true, line: ' '.repeat(deep) + text}); }
  else if (!silent) lines.push({line: `${' '.repeat(deep)}${role} "${text}" ${[node.description?.value, node.value?.value, ...(node.properties || []).filter(one => one.name !== 'url').map(one => `${one.name}=${one.value.value ?? one.value.relatedNodes?.length}`)].filter(one => one !== undefined && one !== '').join(' ')}`});
  for (const child of node.childIds || []) if (by.has(child)) tell(by.get(child), deep + !silent);
};
tell(nodes[0], 0);
writeFileSync(`${more}/${scene}.txt`, lines.map(({line}) => line.replace(/\s+$/, '').replace(/(\S)\s+/g, '$1 ')).filter(line => line.trim()).join('\n') + '\n');
for (const theme of ['light', 'dark']) for (const width of [1440, 850, 390]) {
  await look(width, theme);
  await js(`await new Promise(go => requestAnimationFrame(() => requestAnimationFrame(go))); await wait(60);`);
  const {cssContentSize: {height}} = await send('Page.getLayoutMetrics');
  const {data} = await send('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true, clip: {x: 0, y: 0, width, height: Math.min(height, 6000), scale: 1}});
  writeFileSync(`${more}/${scene} ${width} ${theme}.png`, Buffer.from(data, 'base64'));
}
"""

if not BROWSER or not shutil.which("node"):
    sys.exit("This needs Chromium and Node.")
folder, before = Path(sys.argv[1]), Path(sys.argv[2]) if len(sys.argv) > 2 else None
folder.mkdir(parents=True, exist_ok=True)


def differing() -> list[str]:
    names = sorted({path.name for where in (folder, before) for path in where.iterdir()}) if before else []
    return [name for name in names if not (folder / name).exists() or not (before / name).exists() or (folder / name).read_bytes() != (before / name).read_bytes()]


_, wrong = tour(SCENES, SERVERS, VISIT, str(folder))
for _ in range(2):  # Now and then a picture is taken a moment too early: only what differs each time counts.
    if again := {scene: rest for scene, rest in SCENES.items() if any(re.fullmatch(re.escape(scene) + r"( \d+ \w+\.png|\.txt)", name) for name in differing())}:
        tour(again, SERVERS, VISIT, str(folder))
print(f"{len(SCENES)} scenes, {len(list(folder.iterdir()))} files in {folder}")
if wrong:
    print("Errors:", *wrong, sep="\n")
if before:
    print("Not the same:" if differing() else "All the same.", *differing(), sep="\n")
sys.exit(bool(wrong or differing()))
