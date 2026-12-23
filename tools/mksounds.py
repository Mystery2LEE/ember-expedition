# 효과음 만들기. CC0 녹음을 겹쳐 짧은 타격음으로 빚고 src/sounds.js 하나로 묶는다.
#   python3 tools/mksounds.py <free-sfx-library 폴더> [미리듣기 wav 폴더]
#   원본: https://github.com/Robj1925/free-sfx-library (CC0). 필요한 것: ffmpeg, numpy
import base64, os, subprocess, sys
import numpy as np
SR = 44100
LIB = sys.argv[1]; OUT = sys.argv[2] if len(sys.argv) > 2 else None
L = 'sounds/lavender-cc0-sounds/'
D = {'rpg': L + '80-CC0-RPG-SFX/{}.ogg', 'sfx': L + '100-CC0-SFX/{}.ogg', 'v2': L + '100-cc0-sfx-2/sfx100v2_{}.ogg', 'bfh': L + '75-cc0-breaking-falling-hit-sfx/bfh1_{}.ogg', 'wm': L + '100-CC0-wood-metal-SFX/{}.ogg',
     'cre': L + '80-CC0-creature-SFX/{}.ogg', 'sci': L + 'sci-fi-sounds/Audio/{}.ogg', 'imp': L + 'kenney_impactsounds/Audio/impact{}.ogg', 'kr': L + 'kenney_rpgaudio/Audio/{}.ogg', 'ui': L + 'kenney_interfacesounds/Audio/{}.ogg',
     'sw': L + 'Micro Pack - Organic Wooshes/{}.wav', 'kar': 'sounds/stargate-sample-pack/karoryfer/percussion/{}.wav', 'thu': 'sounds/stargate-sample-pack/fugue-state-audio/found-sounds/{}.wav'}
cache = {}
def load(k):
    if k not in cache:
        a, b = k.split(':'); p = os.path.join(LIB, D[a].format(b)); assert os.path.exists(p), p
        x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float)
        e = np.abs(x); on = max(0, int(np.argmax(e > e.max() * .06)) - 40); cache[k] = x[on:] / e.max()   # 앞의 빈 곳을 자른다
    return cache[k]
def filt(x, lo=0, hi=0):
    n = len(x) * 2; f = np.fft.rfftfreq(n, 1 / SR); S = np.fft.rfft(x, n)
    if lo: S *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1)) ** 4)
    if hi: S *= 1 / np.sqrt(1 + (f / hi) ** 4)
    return np.fft.irfft(S, n)[:len(x)]
# 겹 하나: s 원본, g 크기, v 빠르기(낮추면 묵직해진다), at 늦추기, t 길이, lo·hi 남길 주파수, skip 앞을 건너뜀, atk 천천히 커짐
def A(s, g=1, v=1, at=0, t=None, lo=0, hi=0, skip=0, atk=0):
    x = load(s)[int(skip * SR):]; n = int(len(x) / v); x = np.interp(np.arange(n) * v, np.arange(len(x)), x)
    if t: x = x[:int(t * SR)]
    if lo or hi: x = filt(x, lo, hi)
    f = min(len(x) // 2, int(.06 * SR if not t else t * SR * .5)); x = x.copy(); x[-f:] *= np.linspace(1, 0, f) ** 1.6
    if atk: a = min(len(x), int(atk * SR)); x[:a] *= np.linspace(0, 1, a) ** 1.5
    return x / (np.abs(x).max() + 1e-9) * g, at
# 배로 느끼는 낮은 북소리
def sub(f0=95, f1=42, t=.16, g=.9, at=0):
    n = int(t * SR); k = np.arange(n) / SR; f = f1 + (f0 - f1) * np.exp(-k / t * 7); y = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-k / t * 4.2) * np.minimum(1, k / .002); return y * g, at
# 작은 스피커에서도 들리도록 낮은 소리가 low 보다 많으면 중음을 끌어올린다
def mix(layers, drive=1.6, dur=None, loud=.2, low=.5):
    n = max(int(at * SR) + len(x) for x, at in layers); y = np.zeros(n)
    for x, at in layers: i = int(at * SR); y[i:i + len(x)] += x
    if dur: y = y[:int(dur * SR)]
    y = filt(y, 28); f = np.fft.rfftfreq(len(y), 1 / SR); hp = filt(y, 320)
    for _ in range(24):
        P2 = np.abs(np.fft.rfft(y)) ** 2
        if P2[f < 150].sum() <= low * P2.sum(): break
        y = y + .35 * hp
    y = np.tanh(y / np.abs(y).max() * drive); f = min(len(y) // 3, int(.05 * SR)); y[-f:] *= np.linspace(1, 0, f)
    h = int(.05 * SR); r = max(np.sqrt((y[i:i + h] ** 2).mean()) for i in range(0, max(1, len(y) - h), h // 2)); y *= loud / r   # 가장 센 50ms 의 크기를 맞춘다
    return y * min(1, .97 / np.abs(y).max())
i3 = lambda s, n: [f'{s}_{q:03d}' for q in range(n)]
P = i3('imp:Punch_medium', 5); PH = i3('imp:Punch_heavy', 5); SH = i3('imp:Soft_heavy', 5); PL = i3('imp:Plate_heavy', 5); MI = i3('imp:Mining', 5); MM = i3('imp:Metal_medium', 5); MH = i3('imp:Metal_heavy', 5); BE = i3('imp:Bell_heavy', 5); PM = i3('imp:Plate_medium', 5)
Z = {}
def S(name, *v): Z[name] = v
# ── 휘두르기와 타격 ──
S('swing', *[mix([A(f'sw:Swish {q}', 1, r, atk=.01, lo=180)], 1.3, .28, .13) for q, r in ((1, 1.1), (3, 1.15), (6, 1.05), (2, 1.2))])
S('swing2', *[mix([A(f'sw:{q}', 1, .62, lo=90), A('v2:air_03', .28, .75)], 1.5, .42, .17) for q in ('Classic Swish 1', 'Classic Swish 3', 'Swish 5')])
S('hit', *[mix([A(P[q], 1), A(c, .5, cv, t=.12, lo=900), sub(120, 55, .1, .55)], 2.2, .24, .24) for q, c, cv in ((0, 'kr:chop', 1), (1, 'bfh:hit_04', 1), (2, 'sfx:hit_01', .9), (3, 'bfh:hit_08', 1.1), (4, 'wm:wood_cracking_04', 1))])
S('hit2', *[mix([A(PH[q], 1, .9), A(c, .55, .85, t=.2, lo=500), sub(105, 42, .18, .9)], 2.4, .36, .28) for q, c in ((0, 'bfh:breaking_02'), (1, 'sfx:slam_01'), (2, 'bfh:hit_06'), (3, 'bfh:breaking_03'))])
S('crit', *[mix([A(PH[q], 1), A(m, .6, .9, t=.3, lo=300), A(c, .6, 1, t=.16, lo=1500), sub(130, 40, .22, 1)], 2.8, .42, .3) for q, m, c in ((0, 'bfh:metal_hit_03', 'bfh:rock_hit_01'), (2, 'bfh:metal_hit_04', 'wm:wood_cracking_02'), (4, 'wm:metal_hit_01', 'bfh:hit_12'))])
S('bone', *[mix([A(b, .8, bv, t=.3, lo=300), A(k, .6, 1, t=.4), A(PH[q], .7), sub(100, 45, .14, .5)], 2, .5, .24) for q, b, bv, k in ((0, 'wm:wood_breaking_01', 1, 'kar:bones_down'), (1, 'bfh:wood_breaking_04', .9, 'kar:bones_up'), (2, 'bfh:rock_falling_02', 1, 'kar:bones_down'), (3, 'bfh:wood_breaking_03', 1, 'kar:bones_up'))])
S('hurt', *[mix([A(SH[q], 1), A(PH[q], .8, .85), A('v2:hit_01', .4, .8, hi=2500), sub(90, 38, .2, .8)], 2.4, .4, .28) for q in (0, 1, 2)])
S('block', *[mix([A(PL[q], 1), A(m, .6, 1, t=.35, lo=500), A(SH[q], .5)], 2, .45, .25) for q, m in ((0, 'bfh:metal_hit_02'), (2, 'wm:metal_hit_03'), (3, 'bfh:metal_hit_06'))])
S('cut', *[mix([A(k, .8, r, t=.22, lo=700), A(f'sw:Swish {w}', .7, 1.3, t=.12), A(P[q], .55)], 1.9, .26, .19) for q, k, r, w in ((0, 'kr:knifeSlice2', 1.5, 1), (1, 'rpg:blade_02', 1, 3), (2, 'kr:drawKnife1', 1.5, 6))])
S('throw', *[mix([A(f'sw:{q}', 1, 1.25), A(b, .35, 1.2, lo=900)], 1.4, .24, .13) for q, b in (('Swish 6', 'rpg:blade_01'), ('Classic Swish 2', 'rpg:blade_03'))])
S('duo', mix([A(PH[1], 1), A('wm:metal_hit_03', .5, 1.1), A('bfh:glass_breaking_05', .35, 1), sub(110, 45, .2, .8)], 2.3, .5, .27))
# ── 큰 충격 ──
S('slam', *[mix([A(e, .8, .95, t=.6), A(MI[q], .9), A(r, .5, .85, t=.8), sub(85, 30, .42, 1.2)], 2.6, .95, .33) for q, e, r in ((0, 'sci:explosionCrunch_000', 'bfh:rock_breaking_01'), (1, 'sci:lowFrequency_explosion_001', 'bfh:rock_falling_01'), (2, 'sci:explosionCrunch_000', 'bfh:rock_falling_03'))])
S('boom', *[mix([A(e, 1, .9, t=1.1), A('rpg:' + f, .5, .9, t=.7), A(PH[q], .8, .8), sub(90, 28, .5, 1.1)], 2.7, 1.15, .33) for q, e, f in ((0, 'sci:explosionCrunch_003', 'spell_fire_06'), (1, 'sci:explosionCrunch_001', 'spell_fire_02'), (3, 'sci:explosionCrunch_000', 'spell_fire_01'))])
S('fireb', *[mix([A('rpg:' + f, 1, .85, t=.75), A('sci:explosionCrunch_000', .6, 1.1, t=.5), A(PH[q], .6), sub(100, 40, .24, .7)], 2.2, .8, .27) for q, f in ((0, 'spell_fire_02'), (1, 'spell_fire_06'), (2, 'spell_fire_07'))])
S('dashb', mix([A('sw:Classic Swish 1', 1, .5), A('sci:lowFrequency_explosion_001', .8), A('bfh:rock_falling_03', .35)], 2, .7, .27))
S('sword', mix([A('wm:metal_slam_01', .8, .85), A(BE[1], .4, .8, t=.9), A('sci:explosionCrunch_000', .7), A(MI[1], .8), sub(90, 32, .4, 1.1)], 2.5, 1, .32))
S('ult', mix([A('sw:Twirl Smol 5', .5, .8, t=.5), A('sci:explosionCrunch_004', 1, 1, at=.12, t=1.3), A(PH[0], .9, .8, at=.12), A(BE[1], .35, .6, at=.12), sub(80, 28, .7, 1.2, .12)], 2.6, 1.5, .33))
# ── 원소 ──
S('ice', *[mix([A('bfh:glass_breaking_' + g, .8, .8), A('bfh:glass_falling_' + h, .4, .9), A(PH[q], .6), sub(110, 48, .16, .6)], 1.9, .75, .23) for q, g, h in ((0, '03', '01'), (1, '04', '02'), (2, '01', '03'))])
S('zap', *[mix([A('sfx:shot_01', .8, r), A('bfh:hit_12', .7, 1), A('wm:wood_cracking_01', .6, .8), A('v2:thunder_01', .7, 1.5, t=.5, skip=.15), sub(110, 40, .2, .7)], 2.6, .55, .27) for r in (1, .82, .68)])
S('dark', *[mix([A('rpg:creature_die_01', .8, .9, t=.7), A('rpg:spell_01', .55, .6, t=.7, hi=2500), A('sci:lowFrequency_explosion_001', .8, 1), A('v2:air_03', .3, .6)], 2.1, .8, .26), mix([A('cre:monster_04', .8, 1.3, t=.7, skip=.15), A('rpg:spell_01', .5, .5, t=.8, hi=2000), A('sci:lowFrequency_explosion_001', .8, .9)], 2.1, .8, .26)])
S('cast', *[mix([A('rpg:' + f, .8, 1.3, t=.35, lo=200), A(f'sw:Swish {w}', .6, .9)], 1.5, .34, .13) for f, w in (('spell_fire_01', 1), ('spell_fire_06', 3), ('spell_01', 6))])
S('blink', mix([A('v2:air_03', .6, .8), A('sw:Classic Swish 2', 1, .6), A('sci:lowFrequency_explosion_001', .5, 1.4, t=.3)], 1.6, .45, .19))
S('shootE', *[mix([A('rpg:spell_fire_07', .8, 1.4, t=.25), A('sw:Whistle 2', .5, .8), A(P[q], .4)], 1.6, .26, .14) for q in (0, 1)])
S('brk', *[mix([A(b, .9, .95, lo=200), A(P[q], .8), sub(100, 50, .1, .4)], 1.9, .5, .21) for q, b in ((0, 'wm:wood_breaking_01'), (1, 'bfh:breaking_01'), (2, 'wm:wood_slam_02'))])
# ── 몸과 목소리 ──
S('dash', *[mix([A(c, .5, 1.3, t=.25), A(f'sw:{w}', 1, .85)], 1.4, .3, .15) for c, w in (('kr:cloth2', 'Swish 3'), ('kr:cloth4', 'Swish 1'))])
S('roar', *[mix([A(r, 1, .6), A('cre:monster_07', .8, .75), A('sci:explosionCrunch_004', .5, .9, t=1.1), sub(70, 34, .8, .5)], 2.4, 1.5, .3) for r in ('rpg:creature_roar_02', 'rpg:creature_roar_03')])
S('cry', mix([A('cre:troll_02', .7, .75), A(BE[1], .6, .7), A(PL[1], .8), A('sci:lowFrequency_explosion_001', .8), sub(90, 40, .3, .6)], 2.1, .9, .27))
S('spawn', *[mix([A('bfh:rock_falling_' + q, .8, .8, t=.5), A('sci:lowFrequency_explosion_001', .4, 1.2, t=.4)], 1.5, .55, .12) for q in ('03', '01')])
S('down', mix([A('sfx:gong_02', .9, .55), A(SH[1], 1, .8), A('sci:lowFrequency_explosion_000', .6, .9), sub(70, 32, .6, .8)], 2, 1.6, .28))
# ── 알림과 화면 ──
bell = lambda v, at=0, g=.5: A(BE[0], g, v, at, lo=250)
S('heal', mix([A('rpg:item_gem_03', .5, .8), bell(1.5, 0, .35), bell(2.25, .09, .3), A('v2:air_03', .15, .6)], 1.1, .9, .12))
S('revive', mix([bell(1, 0, .5), bell(1.5, .12, .5), bell(2, .24, .45), A('rpg:spell_fire_05', .4, .9), sub(80, 40, .4, .5)], 1.4, 1.3, .18))
S('ready', mix([A(MM[0], .5, 1.1), bell(1.5, .02, .45)], 1.2, .8, .12)); S('pick', mix([A('kr:bookPlace1', .7), A('kr:metalLatch', .5, .9), bell(1.12, .04, .5), bell(1.68, .1, .4), sub(100, 60, .12, .4)], 1.4, 1, .17))
S('clear', mix([A('sfx:gong_01', .8, .7), bell(.75, .02, .5), sub(80, 40, .5, .7), A(PL[1], .5)], 1.7, 1.6, .22)); S('win', mix([A('sfx:gong_01', .7, .7), bell(.75, 0, .5), bell(1.125, .22, .5), bell(1.5, .44, .55), A('sfx:gong_01', .6, .9, .44), sub(80, 36, .6, .8), sub(80, 36, .6, .8, .44)], 1.6, 2.2, .22))
S('coin', *[mix([A('rpg:item_coins_0' + q, 1)], 1.2, .4, .09) for q in '123']); S('ui', mix([A('kr:metalClick', .8), A('kr:bookPlace2', .6, 1.2, t=.12)], 1.2, .16, .1)); S('no', mix([A('wm:wood_hit_02', 1, .8), A(P[0], .5)], 1.4, .22, .13))
# ── 음악의 북 ──
S('kick', mix([A(SH[0], .8, .9), A(MI[0], .5, .8, t=.3), sub(100, 38, .3, 1.1)], 2, .42, .3, .85)); S('taiko', mix([A('v2:wood_hit_01', .6, .8), A(PH[1], .8, .7), sub(120, 55, .28, .8)], 1.8, .45, .26)); S('hat', mix([A('kr:clothBelt2', .5, 1.6, t=.07, lo=4000), A('rpg:item_stone_02', .6, 1.3, t=.05)], 1, .08, .08))

os.makedirs(OUT or '/tmp/snd/out', exist_ok=True); O = OUT or '/tmp/snd/out'; js = []; tot = 0; secs = 0
for n, v in Z.items():
    q = []
    for i, y in enumerate(v):
        w = f'{O}/{n}{i}.wav'; m = w[:-3] + 'mp3'; secs += len(y) / SR
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', w], input=y.astype('<f4').tobytes(), check=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', w, '-c:a', 'libmp3lame', '-b:a', '80k', '-map_metadata', '-1', m], check=True)
        b = open(m, 'rb').read(); tot += len(b); q.append("'" + base64.b64encode(b).decode() + "'")
    js.append(f'{n}:[{",".join(q)}]')
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'sounds.js')
open(here, 'w').write('// tools/mksounds.py 가 만든 파일. 직접 고치지 않는다. CC0 녹음을 겹쳐 만든 효과음(mp3)\nexport const SND={' + ',\n'.join(js) + '};\n'); print(len(Z), '종', sum(map(len, Z.values())), '개', round(secs, 1), '초', tot // 1024, 'KB')
