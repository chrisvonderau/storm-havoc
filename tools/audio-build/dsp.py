import subprocess
from functools import lru_cache
from pathlib import Path

import numpy as np
from numpy.typing import NDArray
from scipy import signal
from scipy.ndimage import minimum_filter1d, uniform_filter1d

RATE: int = 44100
SQUEEZE_DB: float = 6
Sound = NDArray[np.float64]


@lru_cache(maxsize=256)
def _decoded(path: str, channels: int, start: float, seconds: float) -> Sound:
    command: list[str] = ["ffmpeg", "-v", "error", "-ss", str(start)]
    if seconds > 0:
        command += ["-t", str(seconds)]
    command += ["-i", path, "-f", "f32le", "-ac", str(channels), "-ar", str(RATE), "-"]
    raw: bytes = subprocess.run(command, capture_output=True, check=True).stdout
    data: Sound = np.frombuffer(raw, dtype=np.float32).astype(np.float64)
    return data if channels == 1 else data.reshape(-1, channels)


def load(path: Path, channels: int = 1, start: float = 0, seconds: float = 0) -> Sound:
    return _decoded(str(path), channels, start, seconds).copy()


def length(seconds: float) -> int:
    return max(1, round(seconds * RATE))


def clock(seconds: float) -> Sound:
    return np.arange(length(seconds)) / RATE


def trim(x: Sound, floor_db: float = -48) -> Sound:
    level: Sound = np.abs(x) if x.ndim == 1 else np.abs(x).max(axis=1)
    peak: float = float(level.max(initial=0))
    if peak <= 0:
        return x
    loud: NDArray[np.intp] = np.nonzero(level > peak * 10 ** (floor_db / 20))[0]
    return x[max(0, loud[0] - 88) : loud[-1] + 1]


def norm(x: Sound, peak: float = 1.0) -> Sound:
    top: float = float(np.abs(x).max(initial=0))
    return x if top <= 0 else x * (peak / top)


def pitch(x: Sound, semitones: float) -> Sound:
    if semitones == 0:
        return x
    ratio: float = 2 ** (semitones / 12)
    at: Sound = np.arange(0, len(x) - 1, ratio)
    if x.ndim == 1:
        y: Sound = x if ratio <= 1 else low(x, RATE / 2 / ratio * 0.95)
        return np.interp(at, np.arange(len(y)), y)
    return np.stack([pitch(x[:, side], semitones) for side in range(x.shape[1])], axis=1)


def _filtered(x: Sound, hz: float | tuple[float, float], kind: str, order: int) -> Sound:
    top: float = RATE / 2 * 0.98
    band: float | list[float] = [min(hz[0], top * 0.9), min(hz[1], top)] if isinstance(hz, tuple) else min(hz, top)
    return signal.sosfilt(signal.butter(order, band, kind, fs=RATE, output="sos"), x, axis=0)


def low(x: Sound, hz: float, order: int = 2) -> Sound:
    return _filtered(x, hz, "lowpass", order)


def high(x: Sound, hz: float, order: int = 2) -> Sound:
    return _filtered(x, hz, "highpass", order)


def band(x: Sound, lo: float, hi: float, order: int = 2) -> Sound:
    return _filtered(x, (lo, hi), "bandpass", order)


def drive(x: Sound, amount: float) -> Sound:
    return np.tanh(x * amount) / np.tanh(amount)


def fades(x: Sound, into: float = 0.002, out: float = 0.02) -> Sound:
    y: Sound = x.copy()
    a: int = min(len(y), length(into))
    b: int = min(len(y), length(out))
    shape_in: Sound = np.linspace(0, 1, a)
    shape_out: Sound = np.linspace(1, 0, b) ** 1.5
    if y.ndim == 2:
        shape_in, shape_out = shape_in[:, None], shape_out[:, None]
    y[:a] *= shape_in
    y[-b:] *= shape_out
    return y


def pad(x: Sound, before: float = 0, total: float = 0) -> Sound:
    shape: tuple[int, ...] = (round(before * RATE), *x.shape[1:])
    y: Sound = np.concatenate([np.zeros(shape), x]) if before > 0 else x
    short: int = round(total * RATE) - len(y)
    return np.concatenate([y, np.zeros((short, *x.shape[1:]))]) if short > 0 else y


def mix(*layers: Sound) -> Sound:
    size: int = max(len(layer) for layer in layers)
    wide: bool = any(layer.ndim == 2 for layer in layers)
    total: Sound = np.zeros((size, 2) if wide else size)
    for layer in layers:
        total[: len(layer)] += layer[:, None] if wide and layer.ndim == 1 else layer
    return total


def curve(seconds: float, points: list[tuple[float, float]]) -> Sound:
    return np.interp(clock(seconds) / seconds, [at for at, _ in points], [level for _, level in points])


def shaped(x: Sound, points: list[tuple[float, float]]) -> Sound:
    line: Sound = np.interp(np.arange(len(x)) / len(x), [at for at, _ in points], [level for _, level in points])
    return x * (line[:, None] if x.ndim == 2 else line)


def hit(seconds: float, attack: float, decay: float) -> Sound:
    t: Sound = clock(seconds)
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-np.maximum(0, t - attack) / decay)


def noise(rng: np.random.Generator, seconds: float, tilt: float = 0) -> Sound:
    size: int = length(seconds)
    white: Sound = rng.standard_normal(size)
    if tilt == 0:
        return norm(white)
    spectrum = np.fft.rfft(white)
    freq: Sound = np.maximum(np.fft.rfftfreq(size, 1 / RATE), 20)
    return norm(np.fft.irfft(spectrum * freq ** (-tilt / 2), size))


def wander(rng: np.random.Generator, seconds: float, hz: float, lo: float, hi: float) -> Sound:
    count: int = max(4, int(seconds * hz) + 3)
    knots: Sound = rng.uniform(lo, hi, count)
    at: Sound = np.linspace(0, count - 1, length(seconds))
    base: NDArray[np.intp] = np.minimum(at.astype(int), count - 2)
    share: Sound = (1 - np.cos((at - base) * np.pi)) / 2
    return knots[base] * (1 - share) + knots[base + 1] * share


def swept(x: Sound, centre: Sound, width: float = 1.4) -> Sound:
    frame: int = 1024
    hop: int = 256
    window: Sound = np.hanning(frame + 1)[:frame]
    padded: Sound = np.concatenate([np.zeros(frame), x, np.zeros(frame)])
    out: Sound = np.zeros(len(padded))
    freq: Sound = np.maximum(np.fft.rfftfreq(frame, 1 / RATE), 10)
    for start in range(0, len(padded) - frame, hop):
        middle: float = float(centre[min(len(centre) - 1, max(0, start - frame // 2))])
        gain: Sound = np.exp(-0.5 * (np.log2(freq / middle) / (width / 2)) ** 2)
        out[start : start + frame] += np.fft.irfft(np.fft.rfft(padded[start : start + frame] * window) * gain, frame) * window
    return out[frame : frame + len(x)] / 1.5


def tone(freq: Sound | float, seconds: float, shape: str = "sine", phase: float = 0) -> Sound:
    line: Sound = np.full(length(seconds), freq) if isinstance(freq, (int, float)) else freq
    angle: Sound = 2 * np.pi * np.cumsum(line) / RATE + phase
    if shape == "saw":
        return 2 * ((angle / (2 * np.pi)) % 1) - 1
    if shape == "square":
        return np.sign(np.sin(angle))
    return np.sin(angle)


def room(rng: np.random.Generator, x: Sound, seconds: float, wet: float, dark: float = 5000, before: float = 0.012, wide: bool = False) -> Sound:
    size: int = length(seconds * 1.4)
    fall: Sound = np.exp(-6.9 * np.arange(size) / RATE / seconds)
    sides: int = 2 if wide or x.ndim == 2 else 1
    tails: list[Sound] = []
    for side in range(sides):
        source: Sound = x[:, side] if x.ndim == 2 else x
        impulse: Sound = high(low(rng.standard_normal(size), dark), 160) * fall
        impulse /= np.sqrt(np.sum(impulse**2))
        tails.append(pad(signal.fftconvolve(source, impulse), before))
    tail: Sound = tails[0] if sides == 1 else np.stack(tails, axis=1)
    return mix(x, tail * wet)


def looped(x: Sound, period: float, blend: float = 2.0) -> Sound:
    size: int = length(period)
    over: int = length(blend)
    source: Sound = x
    while len(source) < size + over:
        joined: int = min(over, len(x) // 3)
        ramp: Sound = np.sqrt(np.linspace(0, 1, joined))
        ramp = ramp[:, None] if x.ndim == 2 else ramp
        seam: Sound = source[-joined:] * ramp[::-1] + x[:joined] * ramp
        source = np.concatenate([source[:-joined], seam, x[joined:]])
    body: Sound = source[:size].copy()
    ramp_in: Sound = np.sqrt(np.linspace(0, 1, over))
    ramp_in = ramp_in[:, None] if x.ndim == 2 else ramp_in
    body[:over] = body[:over] * ramp_in + source[size : size + over] * ramp_in[::-1]
    return body


def wrapped(body: Sound, lead: float = 0.12, tail: float = 0.3) -> Sound:
    return np.concatenate([body[-length(lead) :], body, body[: length(tail)]])


def _weighted(x: Sound) -> Sound:
    shelf: Sound = signal.sosfilt(np.array([[1.53512486, -2.69169619, 1.19839281, 1, -1.69065929, 0.73248077]]), x, axis=0)
    return signal.sosfilt(np.array([[1.0, -2.0, 1.0, 1, -1.99004745, 0.99007225]]), shelf, axis=0)


def loudness(x: Sound, peak_moment: bool) -> float:
    y: Sound = _weighted(x)
    power: Sound = y**2 if y.ndim == 1 else np.sum(y**2, axis=1)
    block: int = min(len(power), length(0.2 if peak_moment else 0.4))
    total: Sound = np.concatenate([[0.0], np.cumsum(power)])
    starts: NDArray[np.intp] = np.arange(0, len(power) - block + 1, max(1, block // 4))
    means: Sound = (total[starts + block] - total[starts]) / block
    level: float = float(means.max()) if peak_moment else float(np.mean(means[means > means.max() * 0.05]))
    return -0.691 + 10 * np.log10(max(level, 1e-12))


def limited(x: Sound, ceiling: float) -> Sound:
    level: Sound = np.abs(x) if x.ndim == 1 else np.abs(x).max(axis=1)
    if level.max(initial=0) <= ceiling:
        return x
    span: int = length(0.004)
    need: Sound = np.minimum(1, ceiling / np.maximum(level, 1e-9))
    gain: Sound = uniform_filter1d(minimum_filter1d(need, span * 2 + 1), span)
    return x * (gain[:, None] if x.ndim == 2 else gain)


def levelled(x: Sound, target: float, ceiling_db: float = -2, peak_moment: bool = True) -> Sound:
    ceiling: float = 10 ** (ceiling_db / 20)
    y: Sound = x - np.mean(x, axis=0)
    top: float = max(1e-9, float(np.abs(y).max(initial=0)))
    most: float = 20 * np.log10(ceiling / top) + SQUEEZE_DB
    y = limited(y * 10 ** (min(target - loudness(y, peak_moment), most) / 20), ceiling)
    return np.clip(y, -ceiling, ceiling)


def encode(x: Sound, path: Path, kbps: int) -> None:
    channels: int = 1 if x.ndim == 1 else 2
    path.parent.mkdir(parents=True, exist_ok=True)
    command: list[str] = ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ac", str(channels), "-ar", str(RATE), "-i", "-", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", f"{kbps}k", str(path)]
    subprocess.run(command, input=x.astype(np.float32).tobytes(), check=True)
