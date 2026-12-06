"""Builds film/index.html from vo/timing.json. Every number on screen comes from the engine (benchmark / app)."""
import json, re, html
T = json.load(open('vo/timing.json'))
L = {l['id']: l for l in T['lines']}
END = round(T['duration'] + 2.5, 2)
S = lambda i: L[i]['start']; E = lambda i: L[i]['end']
clips, tw = [], []
n = [0]
def clip(tag, inner='', start=0, dur=1, track=1, cls='', attrs='', style=''):
    n[0] += 1; cid = f'c{n[0]}'
    if tag == 'div' and not style: style = 'opacity:0'  # every graphic fades in on the timeline
    clips.append(f'<{tag} id="{cid}" class="clip {cls}" data-start="{start:.2f}" data-duration="{dur:.2f}" data-track-index="{track}" {attrs} style="{style}">{inner}</{tag}>' if tag not in ('video','img','audio') else f'<{tag} id="{cid}" class="clip {cls}" data-start="{start:.2f}" data-duration="{dur:.2f}" data-track-index="{track}" {attrs} style="{style}"></{tag}>')
    return cid
def fade(cid, start, dur, d=0.4, y=0):
    tw.append(f'tl.fromTo("#{cid}",{{opacity:0,y:{y}}},{{opacity:1,y:0,duration:{d},ease:"expo.out"}},{start:.2f});')
    tw.append(f'tl.to("#{cid}",{{opacity:0,duration:0.3,ease:"power2.in"}},{start+dur-0.3:.2f});')
def video(src, start, dur, mstart=0, rate=1, zoom=None):
    cid = clip('video', start=start, dur=dur, track=1, cls='full', attrs=f'src="assets/{src}" muted playsinline data-media-start="{mstart}"' + (f' data-playback-rate="{rate}"' if rate != 1 else ''))
    tw.append(f'tl.fromTo("#{cid}",{{opacity:0}},{{opacity:1,duration:0.35}},{start:.2f});')
    if zoom:
        s, ox, oy = zoom
        tw.append(f'tl.fromTo("#{cid}",{{scale:1,transformOrigin:"{ox}% {oy}%"}},{{scale:{s},duration:{dur:.2f},ease:"sine.inOut"}},{start:.2f});')
    return cid

# ---- 1. Hook: same slide, two seats -------------------------------------------------
h0, h1 = 0.0, S('s2a') - 0.1
pair = lambda when: f'''<div class="pair"><figure><img src="assets/pov-R1-C6-{when}.png"><figcaption><span>Front row</span><b>{'80' if when=='before' else '88'}%</b></figcaption></figure><figure><img src="assets/pov-R11-C3-{when}.png"><figcaption><span>Behind the pillar</span><b>{'49' if when=='before' else '65'}%</b></figcaption></figure></div>'''
hook = clip('div', pair('before'), h0, h1 - h0, 2, 'scene', style='opacity:1')
tw.append(f'tl.fromTo("#{hook} figure",{{y:16}},{{y:0,duration:0.9,stagger:0.3,ease:"expo.out"}},0);')
tw.append(f'tl.fromTo("#{hook} figure:first-child",{{scale:1}},{{scale:1.04,duration:2.2,ease:"sine.inOut"}},{S("s1b"):.2f});')
tw.append(f'tl.fromTo("#{hook} figure:last-child",{{scale:1}},{{scale:1.06,duration:2.6,ease:"sine.inOut"}},{S("s1b")+2.1:.2f});')
tw.append(f'tl.to("#{hook}",{{opacity:0,duration:0.3}},{h1-0.3:.2f});')
note = clip('div', 'Estimated share of the slide’s information reaching each seat · same room, same moment', 1.0, h1 - 1.0, 3, 'note')
fade(note, 1.0, h1 - 1.0)

# ---- 2. Idea ------------------------------------------------------------------------
i0 = S('s2a')
w1 = clip('div', 'Websites adapt to your screen.', i0, S('s2b') - i0, 2, 'big')
fade(w1, i0, S('s2b') - i0, y=20)
w2 = clip('div', 'Rooms don’t adapt to your seat.', i0 + 2.0, S('s2b') - i0 - 2.0, 3, 'big second')
fade(w2, i0 + 2.0, S('s2b') - i0 - 2.0, y=20)
t0 = S('s2b')
title = clip('div', '<h1>Percept</h1><p>Every seat deserves the full story.</p>', t0, 3.0, 2, 'titlecard')
fade(title, t0, 3.0, d=0.6)
after = clip('div', pair('after') + '<p class="tag">Compiled for this room</p>', t0 + 3.0, E('s2b') - t0 - 3.0 + 0.7, 2, 'scene')
fade(after, t0 + 3.0, E('s2b') - t0 - 3.0 + 0.7)

# ---- 3. Measure ---------------------------------------------------------------------
m0 = S('s3a') - 0.2
video('measure.mp4', m0, S('s3b') + 2.2 - m0, zoom=(1.05, 30, 50))
p0 = S('s3b') + 2.2
video('pov.mp4', p0, S('s4a') - p0, mstart=0.5, zoom=(1.6, 80, 42))
words3 = {w['text'].strip('.,').lower(): w['start'] for w in L['s3b']['words']}
chips = [('angle', 'Visual angle at the eye'), ('pillar', 'Sightlines past pillars & heads'), ('glare', 'Contrast & sun glare'), ('voice', 'Speech intelligibility (STI)')]
for k, (key, label) in enumerate(chips):
    st = words3.get(key, S('s3b') + k * 2)
    cid = clip('div', label, st, E('s3b') - st + 0.6, 4, f'chip chip{k}')
    fade(cid, st, E('s3b') - st + 0.6, d=0.35, y=12)

# ---- 4. Break the room --------------------------------------------------------------
b0 = S('s4a') - 0.2
video('break.mp4', b0, S('s5a') - b0, mstart=0.8, zoom=(1.12, 25, 55))
lat = clip('div', 'Every seat re-measured in ~20 ms', S('s4b'), E('s4b') - S('s4b') + 0.6, 4, 'chip chipR')
fade(lat, S('s4b'), E('s4b') - S('s4b') + 0.6)

# ---- 5. Compile ---------------------------------------------------------------------
c0 = S('s5a') - 0.2
video('compile.mp4', c0, S('s5b') - c0, mstart=1.0, zoom=(1.08, 50, 40))
nd = clip('div', 'Moves · enlarges · splits · re-themes · captions — nothing deleted', S('s5a') + 4, E('s5a') - S('s5a') - 3.4, 4, 'chip chipR')
fade(nd, S('s5a') + 4, E('s5a') - S('s5a') - 3.4)

# ---- 6. Fairness (numbers from npm run bench, pillar hall + totals) ------------------
f0 = S('s5b')
cols = [('Original', '38', '—', ''), ('Share slides + captions', '30', '80', 'bad'), ('Maximise average', '33', '9', 'bad'), ('Percept', '48', '0', 'good')]
colhtml = ''.join(f'<div class="col {c}"><h3>{n}</h3><dl><dt>Worst seat</dt><dd>{w}%</dd><dt>Seats made worse</dt><dd class="harm">{h}</dd></dl></div>' for n, w, h, c in cols)
fair = clip('div', f'<h2>The pillar hall</h2><div class="cols">{colhtml}</div>', f0, S('s5d') - f0, 2, 'fair')
tw.append(f'tl.fromTo("#{fair}",{{opacity:0}},{{opacity:1,duration:0.4}},{f0:.2f});')
tw.append(f'tl.fromTo("#{fair} .col",{{opacity:0,y:40}},{{opacity:1,y:0,duration:0.6,stagger:0.25,ease:"expo.out"}},{f0+0.3:.2f});')
avg_at = next(w['start'] for w in L['s5b']['words'] if w['text'].startswith('nine'))
tw.append(f'tl.fromTo("#{fair} .col:nth-child(3)",{{boxShadow:"0 0 0 0 rgba(255,107,91,0)"}},{{boxShadow:"0 0 0 4px rgba(255,107,91,1)",duration:0.4}},{avg_at:.2f});')
tw.append(f'tl.fromTo("#{fair} .col:nth-child(4)",{{boxShadow:"0 0 0 0 rgba(94,234,212,0)"}},{{boxShadow:"0 0 0 4px rgba(94,234,212,1)",duration:0.4}},{S("s5c"):.2f});')
tw.append(f'tl.to("#{fair}",{{opacity:0,duration:0.3}},{S("s5d")-0.3:.2f});')
tot = clip('div', '<div class="tot"><span>Seats made worse across five rooms</span><div class="nums"><div><b class="bad">16</b><em>maximise average</em></div><div><b class="good">0</b><em>Percept</em></div></div></div>', S('s5d'), S('s6a') - S('s5d'), 2, 'fair')
fade(tot, S('s5d'), S('s6a') - S('s5d'), d=0.5)

# ---- 7. Honest report ---------------------------------------------------------------
r0 = S('s6a') - 0.2
video('report.mp4', r0, S('s7a') - r0, mstart=0.3, zoom=(1.18, 50, 45))

# ---- 8. Your deck ---------------------------------------------------------------------
d0 = S('s7a') - 0.2
video('deck.mp4', d0, S('s8a') - d0, mstart=0.5, rate=1.3)
priv = clip('div', 'Runs in your browser · nothing uploaded', S('s7a') + 4.5, E('s7a') - S('s7a') - 3.8, 4, 'chip chipR')
fade(priv, S('s7a') + 4.5, E('s7a') - S('s7a') - 3.8)

# ---- 9. Close -------------------------------------------------------------------------
e0 = S('s8a')
endc = clip('div', '<p class="l1">We don’t ask people to find a better seat.</p><p class="l2">We make every seat better.</p><h1>Percept</h1><p class="url">faazkhn.github.io/percept</p>', e0, END - e0, 2, 'endcard')
tw.append(f'tl.fromTo("#{endc}",{{opacity:0}},{{opacity:1,duration:0.4}},{e0:.2f});')
tw.append(f'tl.fromTo("#{endc} .l2",{{opacity:0,y:20}},{{opacity:1,y:0,duration:0.6,ease:"expo.out"}},{e0+2.2:.2f});')
tw.append(f'tl.fromTo("#{endc} h1, #{endc} .url",{{opacity:0,y:20}},{{opacity:1,y:0,duration:0.7,stagger:0.2,ease:"expo.out"}},{E("s8a")-0.4:.2f});')

# ---- captions (script words, whisper-aligned times) ----------------------------------
caps = []
for ln in T['lines']:
    if ln['scene'] == 'close': continue
    g = []
    for k, w in enumerate(ln['words']):
        g.append(w)
        nxt = ln['words'][k + 1] if k + 1 < len(ln['words']) else None
        if len(g) >= 6 or re.search(r'[.?!:]$', w['text']) or (len(g) >= 3 and w['text'].endswith(',')) or nxt is None or (nxt['start'] - w['end'] > 0.25):
            caps.append(g); g = []
capdivs = []
for k, g in enumerate(caps):
    st = g[0]['start'] - 0.05; en = g[-1]['end'] + 0.12
    if k + 1 < len(caps): en = min(en, caps[k + 1][0]['start'] - 0.02)
    txt = html.escape(' '.join(w['text'] for w in g))
    n[0] += 1; cid = f'cap{k}'
    capdivs.append(f'<div id="{cid}" class="clip cap" data-start="{st:.2f}" data-duration="{en-st:.2f}" data-track-index="9"><span>{txt}</span></div>')

out = f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1920, height=1080" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
:root {{ --ground:#0b0d10; --ink:#e8eaed; --muted:#8a919b; --accent:#5eead4; --bad:#ff6b5b; --font-display: Inter; }}
* {{ margin:0; padding:0; box-sizing:border-box; }}
html, body {{ width:1920px; height:1080px; overflow:hidden; background:var(--ground); }}
#root {{ position:relative; width:1920px; height:1080px; background:var(--ground); font-family:Inter, sans-serif; color:var(--ink); }}
.full {{ position:absolute; left:0; top:0; width:1920px; height:1080px; object-fit:cover; }}
.scene {{ position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:28px; }}
.pair {{ display:flex; gap:48px; }}
.pair figure {{ width:820px; background:#14181e; border:1px solid #232932; border-radius:20px; padding:18px; }}
.pair img {{ width:100%; display:block; border-radius:12px; }}
.pair figcaption {{ display:flex; justify-content:space-between; align-items:baseline; margin-top:16px; font-size:34px; color:#b4bac3; }}
.pair figcaption b {{ font-size:72px; font-weight:900; color:var(--ink); letter-spacing:-0.03em; }}
.tag {{ font-size:28px; color:var(--accent); font-weight:700; }}
.note {{ position:absolute; left:0; right:0; top:110px; text-align:center; font-size:30px; color:var(--muted); }}
.big {{ position:absolute; left:0; right:0; top:380px; text-align:center; font-size:96px; font-weight:900; letter-spacing:-0.04em; }}
.big.second {{ top:520px; color:var(--accent); }}
.titlecard {{ position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:20px; }}
.titlecard h1, .endcard h1 {{ font-size:180px; font-weight:900; letter-spacing:-0.05em; }}
.titlecard p {{ font-size:48px; color:#b4bac3; }}
.chip {{ position:absolute; left:120px; padding:16px 26px; border-radius:14px; background:rgba(11,13,16,0.86); border:1px solid #2e3540; font-size:34px; font-weight:700; }}
.chip0 {{ top:150px; }} .chip1 {{ top:240px; }} .chip2 {{ top:330px; }} .chip3 {{ top:420px; }}
.chipR {{ left:auto; right:120px; top:140px; color:var(--accent); }}
.fair {{ position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:44px; background:var(--ground); }}
.fair h2 {{ font-size:44px; color:var(--muted); font-weight:700; }}
.cols {{ display:flex; gap:28px; }}
.col {{ width:380px; background:#14181e; border:1px solid #232932; border-radius:20px; padding:32px; }}
.col h3 {{ font-size:32px; min-height:84px; }}
.col.good h3 {{ color:var(--accent); }}
.col dt {{ font-size:30px; color:var(--muted); margin-top:18px; }}
.col dd {{ font-size:80px; font-weight:900; letter-spacing:-0.03em; }}
.col.bad dd.harm {{ color:var(--bad); }} .col.good dd.harm {{ color:var(--accent); }}
.tot {{ text-align:center; }}
.tot span {{ font-size:44px; color:#b4bac3; }}
.tot .nums {{ display:flex; gap:180px; justify-content:center; margin-top:30px; }}
.tot b {{ display:block; font-size:260px; font-weight:900; letter-spacing:-0.05em; line-height:1; }}
.tot b.bad {{ color:var(--bad); }} .tot b.good {{ color:var(--accent); }}
.tot em {{ font-style:normal; font-size:40px; color:#b4bac3; }}
.endcard {{ position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:18px; background:var(--ground); }}
.endcard .l1 {{ font-size:56px; color:#b4bac3; font-weight:700; }}
.endcard .l2 {{ font-size:72px; font-weight:900; letter-spacing:-0.03em; margin-bottom:40px; }}
.endcard .url {{ font-size:40px; color:var(--accent); }}
.cap {{ position:absolute; left:0; right:0; bottom:84px; text-align:center; overflow:visible; }}
.cap span {{ display:inline-block; padding:10px 22px; border-radius:12px; background:rgba(0,0,0,0.72); font-size:46px; font-weight:700; color:#fff; letter-spacing:-0.01em; }}
</style></head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{END}" data-width="1920" data-height="1080">
{chr(10).join(clips)}
{chr(10).join(capdivs)}
<audio id="vo" class="clip" src="assets/vo.wav" data-start="0" data-duration="{T['duration']:.2f}" data-track-index="20" data-volume="1"></audio>
<audio id="pad" class="clip" src="assets/pad.wav" data-start="0" data-duration="{END}" data-track-index="21" data-volume="0.35" data-fade-out="2"></audio>
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
{chr(10).join(tw)}
tl.set({{}}, {{}}, {END});
window.__timelines["main"] = tl;
tl.seek(0);
</script>
</body></html>'''
open('film/index.html', 'w').write(out)
print('end', END, 'clips', len(clips), 'captions', len(capdivs))
