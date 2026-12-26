import numpy as np

from dsp import RATE, Sound, band, clock, curve, drive, fades, high, hit, length, low, mix, noise, norm, pad, swept, tone, wander

Rng = np.random.Generator


def whoosh(r: Rng, seconds: float, lo: float, hi: float, peak: float = 0.45, width: float = 1.3) -> Sound:
    shape: Sound = curve(seconds, [(0, 0), (peak * 0.5, 0.25), (peak, 1), (peak + (1 - peak) * 0.4, 0.35), (1, 0)]) ** 1.4
    centre: Sound = curve(seconds, [(0, lo), (peak, hi), (1, lo * 1.2)])
    return norm(swept(noise(r, seconds), centre, width) * shape)


def boom(seconds: float, hz: float, decay: float, punch: float = 2.2, grit: float = 2) -> Sound:
    t: Sound = clock(seconds)
    line: Sound = hz * (1 + (punch - 1) * np.exp(-t / 0.035))
    return norm(drive(tone(line, seconds) * hit(seconds, 0.002, decay), grit))


def crackle(r: Rng, seconds: float, per_second: float, lo: float = 1500, hi: float = 11000, sharp: float = 0.0012) -> Sound:
    x: Sound = np.zeros(length(seconds))
    count: int = max(1, r.poisson(per_second * seconds))
    for at in r.integers(0, len(x), count):
        size: int = int(RATE * sharp * r.uniform(1, 8))
        piece: Sound = r.standard_normal(size) * np.exp(-np.arange(size) / (size / 4)) * r.pareto(2.2) * r.choice([-1, 1])
        end: int = min(len(x), at + size)
        x[at:end] += piece[: end - at]
    return norm(np.tanh(band(x, lo, hi) * 2 / max(1e-9, float(np.abs(x).max()))))


def arc(r: Rng, seconds: float, hz: float = 95, bright: float = 7000, decay: float = 0.2) -> Sound:
    line: Sound = wander(r, seconds, 28, hz * 0.6, hz * 1.9)
    buzz: Sound = high(tone(line, seconds, "saw") * (0.4 + 0.6 * np.abs(noise(r, seconds))), 700)
    gate: Sound = (wander(r, seconds, 45, -0.6, 1) > 0) * 1.0
    spit: Sound = crackle(r, seconds, 130, 2500, 14000)
    return norm(mix(low(buzz * low(gate, 400), bright) * 0.6, spit) * hit(seconds, 0.002, decay))


def zap(r: Rng, seconds: float, top: float = 3800, bottom: float = 160, decay: float = 0.1) -> Sound:
    t: Sound = clock(seconds)
    line: Sound = bottom + (top - bottom) * np.exp(-t / (seconds * 0.14)) + noise(r, seconds) * 90
    body: Sound = drive(tone(line, seconds, "saw") + tone(line * 1.51, seconds) * 0.5, 2)
    return norm(high(body, 120) * hit(seconds, 0.001, decay))


def thunder_crack(r: Rng, seconds: float = 1.6, sharp: float = 1) -> Sound:
    snap: Sound = crackle(r, 0.35, 420, 900, 14000, 0.002) * hit(0.35, 0.001, 0.07) * sharp
    tear: Sound = high(noise(r, seconds, 0.4), 350) * hit(seconds, 0.002, 0.1) * 0.9
    claps: Sound = np.zeros(length(seconds))
    for at in np.sort(r.uniform(0.02, 0.45, 6)):
        burst: Sound = low(noise(r, 0.3, 0.8), r.uniform(1200, 5000)) * hit(0.3, 0.002, r.uniform(0.04, 0.11)) * r.uniform(0.35, 0.9)
        start: int = length(at)
        claps[start : start + len(burst)] += burst[: len(claps) - start]
    return norm(drive(mix(snap, tear, claps, boom(seconds, 52, 0.28, 3) * 0.9), 2.2))


def rumble(r: Rng, seconds: float, dark: float = 220, rolls: int = 7, attack: float = 0.05) -> Sound:
    t: Sound = clock(seconds)
    envelope: Sound = np.zeros(len(t))
    for index in range(rolls):
        at: float = r.uniform(0, seconds * 0.6) if index > 0 else 0
        late: Sound = np.maximum(0, t - at)
        envelope += (t >= at) * np.minimum(1, late / attack) * np.exp(-late / r.uniform(0.12, max(0.2, seconds * 0.3))) * r.uniform(0.4, 1) * (1 - at / seconds * 0.7)
    flutter: Sound = wander(r, seconds, 14, 0.45, 1)
    deep: Sound = low(noise(r, seconds, 2.1), dark, 3)
    grain: Sound = band(noise(r, seconds, 1), dark, dark * 5) * 0.22
    return norm(fades((norm(deep) + grain) * envelope * flutter, 0.004, seconds * 0.35))


def chime(hz: float, seconds: float, decay: float, partials: tuple[tuple[float, float], ...] = ((1, 1), (2.76, 0.5), (5.4, 0.25), (8.93, 0.12))) -> Sound:
    t: Sound = clock(seconds)
    total: Sound = np.zeros(len(t))
    for ratio, level in partials:
        if hz * ratio < RATE * 0.45:
            total += np.sin(2 * np.pi * hz * ratio * t) * level * np.exp(-t / (decay / (0.6 + 0.4 * ratio)))
    return norm(fades(total, 0.001, seconds * 0.2))


BELL: tuple[tuple[float, float], ...] = ((0.5, 0.7), (1, 1), (1.003, 0.6), (1.19, 0.75), (1.5, 0.5), (2, 0.6), (2.51, 0.3), (2.67, 0.25), (3.01, 0.2), (4.1, 0.12), (5.43, 0.08))


def bell(hz: float, seconds: float, decay: float) -> Sound:
    return chime(hz, seconds, decay, BELL)


def shimmer(r: Rng, seconds: float, notes: list[float], per_second: float = 16, decay: float = 0.35) -> Sound:
    x: Sound = np.zeros(length(seconds + decay * 2))
    for _ in range(int(per_second * seconds)):
        note: Sound = chime(float(r.choice(notes)) * float(r.choice([1, 1, 2])), decay * 2, decay * r.uniform(0.4, 1)) * r.uniform(0.15, 1)
        start: int = int(r.uniform(0, seconds) * RATE)
        x[start : start + len(note)] += note[: len(x) - start]
    return norm(fades(x, 0.005, decay))


def voices(r: Rng, notes: list[float], seconds: float, dark: float = 1800, vowel: tuple[float, float] = (620, 1050)) -> Sound:
    total: Sound = np.zeros(length(seconds))
    for note in notes:
        for _ in range(3):
            line: Sound = note * (1 + 0.006 * np.sin(2 * np.pi * r.uniform(4.2, 5.6) * clock(seconds) + r.uniform(0, 6)) + r.uniform(-0.004, 0.004))
            total += tone(line, seconds, "saw", r.uniform(0, 6))
    formed: Sound = band(total, vowel[0] * 0.75, vowel[0] * 1.3) + band(total, vowel[1] * 0.8, vowel[1] * 1.25) * 0.6 + low(total, 300) * 0.4
    return norm(low(formed, dark))


def pad_chord(r: Rng, notes: list[float], seconds: float, dark: float = 1500) -> Sound:
    sides: list[Sound] = []
    for _ in range(2):
        total: Sound = np.zeros(length(seconds))
        for note in notes:
            for detune in (-0.0035, 0.001, 0.0042):
                total += tone(note * (1 + detune + r.uniform(-0.001, 0.001)), seconds, "saw", r.uniform(0, 6)) * (110 / note) ** 0.35
            total += tone(note, seconds, "sine", r.uniform(0, 6)) * 0.8
        opened: Sound = low(total, dark * 0.45) + low(total, dark) * wander(r, seconds, 0.4, 0.1, 0.6)
        sides.append(opened)
    return norm(np.stack(sides, axis=1))


def flames(r: Rng, seconds: float, body: float = 420, spit: float = 26) -> Sound:
    roar: Sound = low(noise(r, seconds, 1.3), body * 2.5) * wander(r, seconds, 9, 0.35, 1)
    air: Sound = band(noise(r, seconds, 0.6), 900, 6000) * wander(r, seconds, 13, 0.03, 0.35)
    return norm(mix(norm(roar), air, crackle(r, seconds, spit, 1200, 9000, 0.002) * 0.6))


def bubbles(r: Rng, seconds: float, per_second: float, lo: float, hi: float) -> Sound:
    x: Sound = np.zeros(length(seconds + 0.2))
    for _ in range(max(1, r.poisson(per_second * seconds))):
        size: float = r.uniform(0.03, 0.12)
        base: float = np.exp(r.uniform(np.log(lo), np.log(hi)))
        t: Sound = clock(size)
        blip: Sound = np.sin(2 * np.pi * base * (t + 4 * t**2)) * np.sin(np.pi * t / size) ** 1.5 * r.uniform(0.2, 1)
        start: int = int(r.uniform(0, seconds) * RATE)
        x[start : start + len(blip)] += blip[: len(x) - start]
    return norm(x)


def swell(x: Sound, into: float) -> Sound:
    size: int = min(len(x), length(into))
    y: Sound = x.copy()
    y[:size] *= (np.linspace(0, 1, size) ** 2)[:, None] if x.ndim == 2 else np.linspace(0, 1, size) ** 2
    return y


def later(x: Sound, seconds: float) -> Sound:
    return pad(x, seconds)


def gears(r: Rng, seconds: float, rate: float, sources: list[Sound]) -> Sound:
    x: Sound = np.zeros(length(seconds + 0.4))
    at: float = 0
    while at < seconds:
        piece: Sound = sources[int(r.integers(0, len(sources)))] * r.uniform(0.4, 1)
        start: int = int(at * RATE)
        x[start : start + len(piece)] += piece[: len(x) - start]
        at += r.uniform(0.85, 1.15) / rate
    return norm(x)
