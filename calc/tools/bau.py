# 使い方: python3 calc/tools/bau.py <Meiの置き場所> <声の名前…>
#   例: python3 calc/tools/bau.py ~/mei gokigen koinu    2つの声を作り直して index.html に入れる
#   うしろに --wav を付けると、index.html はそのままにして、聞くための .wav を今の場所に書き出す
# さきちの「バウ」を作る。声を直すときは SPEC の数字を変える（f0=高さHz、a・tr・u・rel=長さms、r=大きいほど小さい子の響き、breath=息）
# 用意: pip install numpy scipy pyworld pyopenjtalk-plus "setuptools<81"
#   元の声は HTS Voice "Mei"（(c) 2009-2013 Nagoya Institute of Technology、CC BY 3.0）。MMDAgent の配布物か、npm の node-openjtalk の voice/mei にある
# 同じ数字で作り直しても、息や雑音の細かい所は少し変わる
import warnings; warnings.filterwarnings('ignore')
import base64, re, sys
from pathlib import Path
import numpy as np, pyopenjtalk, pyworld as world
from pyopenjtalk import htsengine
from scipy.interpolate import PchipInterpolator as curve
from scipy.io import wavfile
from scipy.ndimage import gaussian_filter1d as smooth
from scipy.signal import butter, lfilter, resample_poly, sosfilt, sosfiltfilt

HTML = Path(__file__).resolve().parent.parent / 'index.html'
FS = 48000
rng = np.random.default_rng(3)
semitone = lambda hz: 440 * 2 ** (np.round(12 * np.log2(hz / 440)) / 12)
steps = [(x, semitone(h)) for x, h in zip(np.linspace(0, 1, 17), curve((0, .3, .6, 1), (370, 523, 466, 330))(np.linspace(0, 1, 17)))]

# 声の設計。mood=元の声の表情、env=大きさの変化dB、fast・burst=「バ」の出だしの速さと、くちびるのはじける音の強さ
SPEC = {
    'genki': dict(mood='happy', r=1.22, a=85, tr=40, u=70, rel=35, f0=((0, 370), (.3, 545), (.6, 500), (1, 340)), env=((0, -2), (.08, 0), (.45, 0), (.75, -3), (1, -8)), fast=18, burst=.15),
    'funwari': dict(mood='normal', r=1.15, bar=10, a=90, tr=55, u=85, rel=60, f0=((0, 340), (.35, 415), (1, 335)), env=((0, -6), (.12, 0), (.5, -1), (.8, -4), (1, -12)), breath=.75, tilt=-3, fast=18, burst=.35),
    'gokigen': dict(mood='happy', r=1.2, a=85, tr=30, u=95, rel=45, f0=((0, 436), (.12, 440), (.45, 440), (.58, 587), (1, 587)), env=((0, -2), (.08, 0), (.4, -2), (.6, 0), (.8, -2), (1, -9)), jit=.003, fast=18, burst=.15),
    'amaenbo': dict(mood='normal', r=1.2, a=85, tr=55, u=165, rel=55, f0=((0, 390), (.25, 370), (.5, 345), (1, 600)), env=((0, -2), (.06, 0), (.4, -2), (.75, -2), (1, -9)), breath=.35, wide=1.26, fast=12, burst=.35),
    'yancha': dict(mood='angry', r=1.12, bar=16, a=70, tr=30, u=42, rel=8, f0=((0, 340), (.35, 470), (1, 280)), env=((0, -2), (.07, 0), (.5, 0), (1, -2)), rough=.28, breath=.2, cut=True, tilt=1.5, fast=18, burst=.15),
    'hisohiso': dict(mood='bashful', r=1.12, bar=6, a=80, tr=45, u=70, rel=45, env=((0, -2), (.1, 0), (.45, -1), (.8, -3), (1, -10)), whisper=True, tilt=2, attack=2, fast=24, burst=.15),
    'nemunemu': dict(mood='sad', r=1.12, bar=14, a=125, tr=95, u=150, rel=110, f0=((0, 300), (.25, 335), (.6, 290), (1, 205)), env=((0, -2), (.06, 0), (.4, -1), (.7, -4), (1, -14)), breath=.45, tilt=-2.5, fast=12, burst=.15),
    'koinu': dict(mood='happy', r=1.45, bar=8, a=58, tr=32, u=30, rel=26, f0=((0, 540), (.35, 860), (.6, 780), (1, 430)), env=((0, -6), (.08, 0), (.5, -1), (1, -7)), rough=.22, breath=.55, tilt=1, fast=18, burst=.35),
    'hanapecha': dict(mood='normal', r=1.08, bar=16, a=80, tr=45, u=65, rel=20, f0=((0, 270), (.35, 345), (1, 245)), env=((0, -2), (.08, 0), (.45, 0), (.75, -3), (1, -8)), nasal=.75, rough=.18, breath=.25, fast=18, burst=.35),
    'pikopiko': dict(mood='happy', r=1.2, bar=10, a=85, tr=35, u=65, rel=20, f0=steps, env=((0, -6), (.08, 0), (.45, 0), (.75, -3), (1, -8)), jit=0, fast=18, burst=.15),
}
WOO = {'happy': (275, 308), 'bashful': (145, 295), 'sad': (135, 305), 'angry': (280, 308), 'normal': (150, 265)}   # 元の声で「ウ」が続く所（声の始まりからのms）

band = lambda x, a, b: sosfilt(butter(2, [a, b], 'band', fs=FS, output='sos'), x)


def source(folder, mood):
    """元の声に「バウ」をゆっくり言わせて、高さ・響き・息に分ける（1msごと）"""
    engine = htsengine.HTSEngine(str(folder / f'mei_{mood}.htsvoice').encode()); engine.set_speed(.45)
    x = engine.synthesize(pyopenjtalk.extract_fullcontext('バウ')); x = np.asarray(x[0] if isinstance(x, tuple) else x, float); x /= np.abs(x).max(); fs = int(engine.get_sampling_frequency())
    f0, t = world.harvest(x, fs, f0_floor=120, f0_ceil=700, frame_period=1.0); f0 = world.stonemask(x, f0, t, fs); f0 = np.interp(t, t[f0 > 0], f0[f0 > 0])
    sp, ap = world.cheaptrick(x, f0, t, fs), world.d4c(x, f0, t, fs); fr = np.linspace(0, fs / 2, sp.shape[1])
    level = smooth(10 * np.log10(sp[:, (fr >= 100) & (fr < 6000)].sum(1) + 1e-12), 4)
    return dict(sp=sp, ap=ap, fr=fr, level=level, start=int(np.argmax(level > level.max() - 32)))


def say(s, mood, r, a, tr, u, rel, env, f0=None, bar=18, fast=18, burst=.15, breath=0, tilt=0, rough=0, nasal=0, whisper=False, attack=3, cut=False, jit=.006, wide=None):
    fr, (u0, u1), n = s['fr'], WOO[mood], bar + a + tr + u + rel; ms = np.arange(n); t = ms / (n - 1)
    # 出来上がりの時刻 → 元の声の時刻。口の動きは滑らかにし、はじける所はそのまま残す
    at = np.interp(ms, [0, bar, bar + fast, bar + a, bar + a + tr, bar + a + tr + u, n], [-bar * .6, 0, 36, 100, u0, u1, u1]) + s['start']
    i = at.astype(int); q = (at - i)[:, None]; L = np.log(s['sp'] + 1e-14); L = L[i] * (1 - q) + L[i + 1] * q; ap = s['ap'][i] * (1 - q) + s['ap'][i + 1] * q
    k = bar + 18; L[k:] = smooth(L, 8, axis=0)[k:]
    warp = np.interp(t, [0, 1], [r, wide or r])                                              # 口と のどを小さくする（子どもの声の響き）
    sp = np.exp([np.interp(fr / w, fr, l) for w, l in zip(warp, L)]); ap = np.array([np.interp(fr / w, fr, l) for w, l in zip(warp, ap)])
    sp /= sp[:, (fr > 80) & (fr < 9000)].sum(1, keepdims=True)
    if tilt: sp *= (np.maximum(fr, 900) / 900) ** (tilt / 3.01)
    if nasal: sp *= ((1 - nasal * np.exp(-.5 * ((fr - 950) / 230) ** 2)) * (1 + 2.5 * nasal * np.exp(-.5 * ((fr - 300) / 90) ** 2) + .8 * nasal * np.exp(-.5 * ((fr - 1350) / 160) ** 2))) ** 2
    if breath: ap = 1 - (1 - ap) * (1 - breath * np.clip((fr - 500) / 3500, 0, 1))
    sp[:bar] /= 1 + (np.maximum(fr, 60) / 420) ** 6                                          # 「バ」の前の、口を閉じた声（ごく小さく）
    level = np.interp(at, np.arange(len(s['level'])), s['level']); level -= level[bar:bar + a].max(); w = np.clip((bar + fast - ms) / fast, 0, 1) / 2
    gain = curve(*zip(*env))(np.clip((ms - bar) / (n - bar), 0, 1)); gain = np.where(ms < bar, -34, gain * (1 - w) + np.maximum(level, -26) * w); sp *= 10 ** (gain / 10)[:, None]
    if whisper: pitch, ap = np.zeros(n), np.ones_like(sp)
    else: knots = np.arange(0, n + 8, 8); pitch = curve(*zip(*f0))(t) * (1 + jit * np.interp(ms, knots, rng.normal(0, 1, len(knots)))); ap = np.clip(ap, 1e-4, 1 - 1e-6)
    y = world.synthesize(np.ascontiguousarray(pitch, float), np.ascontiguousarray(sp + 1e-16), np.ascontiguousarray(ap), FS, 1.0); m = np.arange(len(y))
    if rough: y *= 1 + rough * np.sin(np.pi * np.cumsum(np.interp(m / FS * 1000, ms, pitch)) / FS) * np.interp(m / len(m), [0, .1, .7, 1], [0, 1, 1, .3])
    p, k, pop = bar * FS // 1000, int(.009 * FS), np.zeros_like(y); pop[p:p + k] = rng.normal(0, 1, k) * np.exp(-np.arange(k) / (.0025 * FS)); pop = band(pop, 350, 2200); y += pop * np.abs(y).max() * burst / np.abs(pop).max()
    head, tail = int(attack * FS / 1000), int((.007 if cut else max(rel, 25) / 1000) * FS); y[:head] *= np.sin(np.linspace(0, np.pi / 2, head)) ** 2; y[-tail:] *= np.cos(np.linspace(0, np.pi / 2, tail)) ** 2
    return y


def snort(ms=125):
    """鼻をならす「フゴッ」"""
    n = ms * FS // 1000; t = np.arange(n) / FS; x = rng.normal(0, 1, n + 2000)
    x = sum(g * band(x, c - b, c + b)[2000:] / np.std(band(x, c - b, c + b)) for c, b, g in ((430, 110, 1), (1150, 220, .8), (2500, 420, .4)))
    return x * (.12 + np.clip(np.sin(2 * np.pi * np.cumsum(np.linspace(46, 34, n)) / FS), 0, 1) ** 1.5) * np.interp(t / t[-1], [0, .12, .6, 1], [0, 1, .85, 0])


def beep(y, rate=9600, half=8):
    """昔のゲーム機のように、音をあらい段々にする"""
    x = sosfiltfilt(butter(6, 4300, 'low', fs=FS, output='sos'), y); x = np.tanh(x / np.abs(x).max() * 1.8); n = len(x) * rate // FS
    x = np.round(x[(np.arange(n) * FS / rate).astype(int)] * (half - 1)) / (half - 1); return x[np.minimum(n - 1, (np.arange(len(y)) * rate / FS).astype(int))]


def loudness(x):
    """いちばん大きい0.1秒の大きさ。人の耳の感じ方に近い重み（ITU-R BS.1770）をかける"""
    x = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], np.pad(x, (0, FS // 8))); x = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], x)
    e = np.concatenate([[0], np.cumsum(x ** 2)]); n = FS // 10; return 10 * np.log10((e[n:] - e[:-n]).max() / n + 1e-12)


def voice(folder, name):
    spec = SPEC[name]; y = say(source(folder, spec['mood']), **spec)
    if name == 'hanapecha': s = snort(); y = np.concatenate([y, np.zeros(FS * 12 // 1000), s * .8 * np.abs(y).max() / np.abs(s).max()])
    if name == 'pikopiko': y = beep(y)
    y = sosfiltfilt(butter(2, 140, 'high', fs=FS, output='sos'), np.pad(y, (0, 240)))[:len(y)]
    for _ in range(4): y = y * 10 ** (((-18 if name == 'hisohiso' else -15) - loudness(y)) / 20); y = np.where(np.abs(y) > .6, np.sign(y) * (.6 + .32 * np.tanh((np.abs(y) - .6) / .32)), y)   # 音割れしないように丸める
    y = y[::2] if name == 'pikopiko' else resample_poly(y, 1, 2); y[-96:] *= np.linspace(1, 0, 96)   # 24000Hz にする
    return (np.clip(y, -1, 1) * 32767).astype('<i2')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--wav']; names = args[1:]
    if not names or not set(names) <= set(SPEC): sys.exit('声の名前を付けてください: ' + ' '.join(SPEC))
    html = HTML.read_text(encoding='utf-8')
    for name in names:
        x = voice(Path(args[0]).expanduser(), name); print(f'{name} {len(x) / 24:.0f}ms 最大{np.abs(x).max() / 32768:.2f}')
        if '--wav' in sys.argv: wavfile.write(f'{name}.wav', 24000, x)
        html, n = re.subn(rf'(data-voice="{name}">)[^<]*', lambda m: m[1] + base64.b64encode(x.tobytes()).decode(), html); assert n == 1
    if '--wav' not in sys.argv: HTML.write_text(html, encoding='utf-8')
