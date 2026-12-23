# 효과음과 음악 만들기. 게임용으로 공개된 CC0 원본을 그대로 쓴다: 자르기, 크기 맞추기, 끝을 줄이기만 하고 일그러뜨리거나 음을 바꾸지 않는다.
#   python3 tools/mksounds.py <원본 폴더> <free-sfx-library 폴더> [미리듣기 wav 폴더]
#   원본 폴더: github.com/zuujis-cc0 의 opengameart-sound-effect(-N), opengameart-music-N 에서 아래 꾸러미를 받아 둔 곳. 필요한 것: ffmpeg, numpy
import base64, glob, os, subprocess, sys
import numpy as np
SR = 44100; OGA, LIB = sys.argv[1], sys.argv[2]; OUT = sys.argv[3] if len(sys.argv) > 3 else '/tmp/snd/out2'; L = LIB + '/sounds/lavender-cc0-sounds/'; HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src')
C150 = OGA + '/r*/150-combat-sound-effects/150gameeffectsounds/*/'; RPG = OGA + '/r*/rpg-sound-pack/rpg_sound_pack/RPG Sound Pack/*/'
D = {'h': OGA + '/r*/37-hitspunches/*/hits/hit{}.mp3.flac', 'c': C150 + '{}*.wav', 'r': RPG + '{}.wav', 'npc': RPG + '*/{}.wav', 'sw': OGA + '/r*/battle-sound-effects/*/*/{}.wav', 'sh': OGA + '/r*/10-impactshield-blocks/*/impact.{}.ogg', 'cl': OGA + '/r*/20-sword-sound-effects-attacks-and-clashes/sword_clash*/sword_clash.{}.ogg',
     'db': OGA + '/r*/deep-bone-crackbreak-sfx/*/Deep Break {}.wav', 'wb': OGA + '/r*/fleshy-bone-breaksnap-sfx/*/Wet Break {}.wav', 'ic': OGA + '/r*/5-break-crunch-impacts/**/impactcrunch0{}.mp3.flac', 'dk': OGA + '/r*/3-dark-magic-spells/*/*/fout-0{}.flac', 'win': OGA + '/r*/victory-6/{}.mp3', 'mr': OGA + '/r*/cc0-deep-monster-roar/{}.wav',
     'fs': OGA + '/r*/fire-staff-sound-effects/*/*/Wavs/LEGIT_FIR_Fire_Staff {}-Audio.wav', 'is': OGA + '/r*/ice-spells/icespells/{}.wav',
     'mus': OGA + '/mus/{}', 'kr': L + 'kenney_rpgaudio/Audio/{}.ogg', 'imp': L + 'kenney_impactsounds/Audio/impact{}.ogg', 'wm': L + '100-CC0-wood-metal-SFX/{}.ogg', 'bfh': L + '75-cc0-breaking-falling-hit-sfx/bfh1_{}.ogg', 'rp': L + '80-CC0-RPG-SFX/{}.ogg'}
def load(k, ch=1):
    a, b = k.split(':'); p = sorted(glob.glob(D[a].replace('{}', glob.escape(b)), recursive=True)) or sorted(glob.glob(D[a].format(b))); assert p, k
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', p[0], '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, '<f4').astype(float); return x.reshape(-1, ch) if ch > 1 else x
def env(x, n=220): return np.convolve(np.abs(x), np.ones(n) / n, 'same')
# pre: 가장 센 순간보다 이만큼 앞에서 시작한다(누르자마자 맞는 느낌). None 이면 소리가 시작하는 곳부터
def cut(k, t, pre=None, g=1, at=0, skip=0):
    x = load(k)[int(skip * SR):]; e = env(x); on = int(np.argmax(e > e.max() * .08))
    s = max(0, on - 60) if pre is None else max(0, int(np.argmax(e)) - int(pre * SR)); x = x[s:s + int(t * SR)].copy(); a = min(len(x), 90); x[:a] *= np.linspace(0, 1, a); f = int(len(x) * .45); x[-f:] *= np.linspace(1, 0, f) ** 1.5
    return x / np.abs(x).max() * g, at
def join(loud, *v):
    n = max(int(at * SR) + len(x) for x, at in v); y = np.zeros(n)
    for x, at in v: i = int(at * SR); y[i:i + len(x)] += x
    S = np.fft.rfft(y, len(y) * 2); f = np.fft.rfftfreq(len(y) * 2, 1 / SR); y = np.fft.irfft(S / np.sqrt(1 + (45 / np.maximum(f, 1)) ** 4))[:len(y)]
    # 귀에 들리는 크기로 맞춘다: 낮은 소리는 덜 들리므로 덜 센다
    F = np.fft.rfft(y); q = np.fft.rfftfreq(len(y), 1 / SR); w = np.fft.irfft(F * np.clip(q / 500, .12, 1), len(y)); h = min(len(y) // 2, int(.08 * SR)); r = max(np.sqrt((w[i:i + h] ** 2).mean()) for i in range(0, len(y) - h, h // 3)); y = y * loud / r
    return y * min(1, .95 / np.abs(y).max())
Z = {}
def S(n, loud, *v): Z[n] = [join(loud, *(a if isinstance(a, list) else [a])) for a in v]
c = cut
# ── 기본 타격 세트: 살과 갑옷을 치는 소리에 날 소리를 살짝 ──
S('swing', .09, c('r:swing', .22), c('r:swing2', .16), c('r:swing3', .16), c('sw:swish_2', .24, .05))
S('swing2', .13, c('sw:swish_3', .42), c('sw:swish_4', .34, .06), c('sw:swish_2', .34, .06))
S('hit', .2, *[c(f'h:{q}', .3, .012) for q in ('13', '14', '17', '23', '12', '10')])
S('hit2', .24, *[c(f'h:{q}', .42, .015) for q in ('31', '30', '37', '32')])
S('crit', .29, *[[c(f'h:{q}', .5, .015), c(f'kr:{k}', .32, .03, .55)] for q, k in (('25', 'knifeSlice'), ('31', 'knifeSlice2'), ('34', 'knifeSlice'))])
S('cut', .17, *[[c(f'kr:{k}', .24, .02), c(f'h:{q}', .22, .01, .7)] for k, q in (('knifeSlice', '17'), ('knifeSlice2', '14'), ('knifeSlice', '32'))])
# ── 세트 2 묵직한 주먹(Kenney), 세트 3 쇳소리 칼날 ──
i3 = lambda s, n: [f'imp:{s}_{q:03d}' for q in range(n)]
S('hit_2', .2, *[c(q, .34) for q in i3('Punch_medium', 5)]); S('hit2_2', .25, *[c(q, .45) for q in i3('Punch_heavy', 4)]); S('crit_2', .29, *[[c(a, .5), c(b, .3, None, .7)] for a, b in zip(i3('Punch_heavy', 3), i3('Punch_medium', 3))]); S('cut_2', .17, *[c(q, .26) for q in i3('Punch_medium', 3)])
S('hit_3', .17, *[c(k, .3, .015) for k in ('kr:knifeSlice', 'kr:knifeSlice2', 'kr:chop')]); S('hit2_3', .21, *[[c(f'sh:{q}', .4, .012), c('kr:chop', .3, .015, .6)] for q in (2, 7, 3)]); S('crit_3', .26, *[[c(f'cl:{q}', .6, .012, .6), c(f'h:{p}', .4, .012)] for q, p in ((4, '31'), (8, '25'), (2, '36'))]); S('cut_3', .16, c('kr:knifeSlice', .3, .02), c('kr:knifeSlice2', .3, .02), c('kr:drawKnife3', .3, .05))
# ── 마법사: 마법탄을 쏘고 맞히는 소리. 1 불꽃(지팡이 불 마법), 2 비전, 3 얼음 ──
S('mshot', .1, c('rp:spell_fire_01', .4), c('rp:spell_fire_06', .4), c('rp:spell_fire_04', .4)); S('mhit', .2, *[c(f'fs:{q}', .5, .03) for q in (8, 11, 20, 7)]); S('mcrit', .28, *[c(f'fs:{q}', .95, .05) for q in (1, 3)])
S('mshot_2', .09, c('rp:spell_02', .3), c('r:magic1', .4)); S('mhit_2', .19, c('rp:spell_01', .45, .04), c('c:Ice Spell Impact 3', .5, .04), c('c:Water Spell Impact 2', .5, .04)); S('mcrit_2', .26, c('dk:2', .9, .1), c('dk:3', .9, .1))
S('mshot_3', .09, c('rp:spell_02', .3), c('is:ice', .35)); S('mhit_3', .18, *[c(k, .45, .03) for k in ('c:Ice Spell Impact 5', 'c:Ice Spell Impact 1', 'is:ice')]); S('mcrit_3', .26, c('is:coldsnap', .8, .02), c('c:Ice Spell Impact 4', .9, .05))
# ── 그 밖의 싸움 소리 ──
S('bone', .19, c('db:9', .42, .02), c('db:10', .42, .03), c('ic:4', .42, .02), c('db:7', .45, .03))
S('hurt', .25, c('h:07', .4, .02), c('h:20', .4, .02), c('h:26', .4, .02)); S('block', .22, *[c(f'sh:{q}', .5, .012) for q in (2, 8, 10)])
S('throw', .09, c('r:swing2', .16), c('sw:Bow', .3, .03)); S('duo', .25, [c('h:31', .45, .015), c('sh:7', .45, .012, .6)])
S('slam', .3, *[c(k, t, .06) for k, t in (('c:Earth Spell Impact 4', 1.1), ('c:Earth Spell Impact 3', 1.2), ('c:Earth Spell Impact 1', 1.2))])
S('boom', .3, *[c(k, t) for k, t in (('c:explosion_crunch_003', 1.2), ('c:explosion_crunch_001', 1.1), ('c:explosion_crunch_000', .8))])
S('fireb', .27, *[c(f'c:Fire Spell Impact {q}', 1.0, .07) for q in (5, 3, 2)]); S('dashb', .24, c('c:Wind Spell Impact 3', .8, .06)); S('sword', .3, [c('c:Earth Spell Impact 1', 1.2, .05), c('cl:4', .7, .012, .35)]); S('ult', .3, c('c:Fire Spell Impact 2', 1.9, .3))
S('ice', .23, *[c(f'c:Ice Spell Impact {q}', 1.0, .07) for q in (1, 2, 4)]); S('zap', .25, *[c(f'c:Lightning Spell Impact {q}', 1.0, .05) for q in (5, 4, 3)]); S('dark', .21, c('dk:2', 1), c('dk:1', 1.3, .15))
S('cast', .1, c('r:magic1', .5), c('rp:spell_fire_01', .4), c('rp:spell_fire_06', .4)); S('blink', .16, c('c:Wind Spell Impact 5', .7, .08)); S('shootE', .13, c('sw:Bow', .4, .03), c('rp:spell_fire_07', .35)); S('brk', .19, c('wm:wood_breaking_01', .5, .03), c('bfh:wood_breaking_04', .5, .03), c('bfh:breaking_01', .5, .03))
S('dash', .1, c('r:cloth-heavy', .3), c('sw:swish_4', .26, .05)); S('roar', .3, c('mr:monster_roar', 2.4), c('npc:giant2', .9)); S('cry', .22, [c('c:Wind Spell Impact 3', .9, .06), c('npc:ogre2', .58, None, .5)]); S('spawn', .09, c('bfh:rock_falling_03', .5), c('bfh:rock_falling_01', .5)); S('down', .26, [c('h:02', .6, .02), c('c:low_frequency_explosion_000', 1.4, None, .7)])
S('heal', .12, c('c:Healing Spell Impact 4', 1.2, .12), c('c:Healing Spell Impact 10', 1.2, .12)); S('revive', .17, c('c:Healing Spell Impact 6', 2, .25)); S('ready', .09, c('r:interface3', .45)); S('pick', .15, c('c:Healing Spell Impact 9', 1.1, .1)); S('clear', .15, c('win:win-176035', 1.49)); S('win', .18, c('mus:victory.mp3', 11))
S('coin', .07, c('r:coin', .5), c('r:coin2', .6, .1), c('r:coin3', .3)); S('ui', .07, c('r:interface1', .18)); S('no', .11, c('r:interface6', .3))
def mp3(name, y, rate, ch=1):
    p = f'{OUT}/{name}'; subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(ch), '-i', '-', p + '.wav'], input=y.astype('<f4').tobytes(), check=True); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p + '.wav', '-c:a', 'libmp3lame', '-b:a', rate, '-map_metadata', '-1', p + '.mp3'], check=True); return base64.b64encode(open(p + '.mp3', 'rb').read()).decode()
os.makedirs(OUT, exist_ok=True); js = [f'{n}:[' + ','.join("'" + mp3(f'{n}{i}', y, '96k') + "'" for i, y in enumerate(v)) + ']' for n, v in Z.items()]
open(HERE + '/sounds.js', 'w').write('// tools/mksounds.py 가 만든 파일. 직접 고치지 않는다. CC0 효과음(mp3)\nexport const SND={' + ',\n'.join(js) + '};\n')
# 음악: 녹음된 곡을 크기만 맞춰 담는다. 끝과 처음은 게임에서 겹쳐 잇는다
def track(n, f, t=None):
    x = load('mus:' + f, 2); e = env(x.mean(1), 4410); on = np.nonzero(e > e.max() * .03)[0]; x = x[max(0, on[0] - 400):on[-1]]
    if t: x = x[:int(t * SR)]
    x = x * .11 / np.sqrt((x ** 2).mean()); x *= min(1, .95 / np.abs(x).max()); s = mp3('m_' + n, x, '80k', 2); open(HERE + f'/music-{n}.js', 'w').write(f"// tools/mksounds.py 가 만든 파일. CC0 음악(mp3)\nexport default '{s}';\n"); print(n, round(len(x) / SR, 1), '초', len(s) // 1024, 'KB')
for a in (('camp', 'inn.mp3', 100), ('battle', 'battle.mp3', None), ('march', 'army.ogg', None), ('boss', 'apoc.ogg', None)): track(*a)
print(len(Z), '종', sum(map(len, Z.values())), '개', os.path.getsize(HERE + '/sounds.js') // 1024, 'KB')
