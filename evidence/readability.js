// readability.js -- the legibility evidence test (owner review item 4).
//
// For every pilot glyph with a counter (A, B, Ы, 8, D, Я) it compares a
// captured frame against the reference raster (the same font settings, baked
// by the browser) and measures the counter's OPEN fraction: the enclosed dark
// area of the reference glyph that the frame's dots leave dark. The gate comes
// from the wasm law (particle_readability.k_read_hole_open_pct), not a literal.
//
// The frame is mapped onto the reference by WIDTH (the plate fills the window;
// the x mapping is exact, the y offset is the plate's placement). Glyphs whose
// counter is covered by more than the gate's complement FAIL.
//
// Usage: node evidence/readability.js <frame.png> [<ref.png>]
//   ref default: evidence/readability/ref-plate.png (1600x612 white on black)

const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const frame = process.argv[2]
if (!frame) {
  console.error('usage: node evidence/readability.js <frame.png> [<ref.png>]')
  process.exit(2)
}
const ref = process.argv[3] || path.join(__dirname, 'readability', 'ref-plate.png')
const wasm = fs.readFileSync(path.join(__dirname, '..', 'generated', 'particle_readability.wasm'))

WebAssembly.instantiate(wasm).then(({ instance }) => {
  const law = instance.exports
  const openPct = Number(law.k_read_hole_open_pct())
  const py = `
import sys
from PIL import Image
import numpy as np
from collections import deque

frame_png, ref_png, open_pct = sys.argv[1], sys.argv[2], int(sys.argv[3])

def enclosed_dark(ink):
    """dark px fully enclosed by ink = counters"""
    seen = np.zeros_like(ink); seen[0, 0] = True
    q = deque([(0, 0)]); h, w = ink.shape
    while q:
        y, x = q.popleft()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            ny, nx = y + dy, x + dx
            if 0 <= ny < h and 0 <= nx < w and not seen[ny, nx] and not ink[ny, nx]:
                seen[ny, nx] = True; q.append((ny, nx))
    return ~ink & ~seen

ref = np.array(Image.open(ref_png).convert('L')) > 128
RH, RW = ref.shape
im = np.array(Image.open(frame_png).convert('L'))
fh, fw = im.shape
scale = fw / RW
r = np.array(Image.open(ref_png).resize((fw, int(RH * scale))).convert('L')) > 128
lit = im > 60

# the reference's connected ink components = the letters
aset = set(zip(*[a.tolist() for a in np.nonzero(r)]))
comps = []
while aset:
    sy, sx = aset.pop()
    q = deque([(sy, sx)]); comp = []
    while q:
        y, x = q.popleft(); comp.append((y, x))
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (1, -1), (-1, 1), (-1, -1)):
            ny, nx = y + dy, x + dx
            if (ny, nx) in aset:
                aset.discard((ny, nx)); q.append((ny, nx))
    comps.append(comp)

rows = []
for comp in comps:
    yy = [p[0] for p in comp]; xx = [p[1] for p in comp]
    y0, y1, x0, x1 = min(yy), max(yy), min(xx), max(xx)
    if y1 - y0 < 30:
        continue  # speckle
    sub = np.zeros((y1 - y0 + 1, x1 - x0 + 1), dtype=bool)
    for (y, x) in comp:
        sub[y - y0, x - x0] = True
    holes = enclosed_dark(sub)
    ref_hole = int(holes.sum())
    if ref_hole < 200:
        continue  # no real counter (E, N)
    fsub = lit[max(0, y0):y1 + 1, max(0, x0):x1 + 1][:sub.shape[0], :sub.shape[1]]
    covered = int((fsub & holes).sum())
    open_frac = 1.0 - covered / ref_hole
    rows.append((x0, ref_hole, covered, round(open_frac, 3)))

rows.sort()
print('per glyph (x, ref_hole_px, covered_px, open_frac):')
for r_ in rows:
    print('  ', r_)
if not rows:
    print('no counters found -- frame empty or misaligned')
    sys.exit(1)
worst = min(r_[3] for r_ in rows)
mean = sum(r_[3] for r_ in rows) / len(rows)
print('worst open fraction: %.3f | mean: %.3f | gate: >= %.2f' % (worst, mean, open_pct / 100.0))
sys.exit(0 if worst * 100 >= open_pct else 1)
`
  try {
    execFileSync('python3', ['-c', py, frame, ref, String(openPct)], { stdio: 'inherit' })
    console.log('readability: PASS -- the letter system bakes at the readability envelope (law gate ' + openPct + '%)')
  } catch (e) {
    console.error('readability: FAIL (law gate ' + openPct + '%)')
    process.exit(1)
  }
})