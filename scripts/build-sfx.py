"""Builds the interface sounds (src/assets/sfx/<event>.ogg) from a local Genshin Impact install.

The game keeps its sounds in Wwise packages (GenshinImpact_Data/StreamingAssets/AudioAssets/*.pck),
numbered, not named. Each sound below was picked by ear from the UI banks (docs/ASSET_SOURCES.md says
how they were found). This script finds those numbers in the packages, decodes them with vgmstream
(https://github.com/vgmstream/vgmstream), trims the silence and sets each to its level.

Needs numpy, ffmpeg on PATH and vgmstream-cli.
Usage: python scripts/build-sfx.py "<...>/GenshinImpact_Data/StreamingAssets/AudioAssets" <vgmstream-cli.exe> src/assets/sfx
"""
import glob, mmap, os, struct, subprocess, sys, tempfile
import numpy as np

# event: (sound id in the game's packages, peak level in dBFS). Levels set how loud each is next to
# the others: lock-in loudest, click and toggle quietest.
PICKS = {
    'click': (11640759, -9),     # Play_UI_Button_Bag_Switch
    'confirm': (281711533, -5),  # start-up bank; the shorter twin of Play_UI_Button_General_Confirm
    'lock': (149984322, -3),     # Play_UI_Button_Item_Equip
    'invalid': (1007092043, -6),  # the one "no": an unavailable choice, a file that won't open
    'open': (277422939, -6),     # Play_UI_Menu_Focus
    'toggle': (842327441, -9),   # start-up bank
    'clock': (555340891, -8),    # Play_UI_Menu_Clock: the clock opening (prep time), and the draft clock's last 10 seconds
    # Play_UI_Time_Adjust, the clock's Confirm, is a layer container that crossfades four sounds by
    # the time of day set (05:30 morning, 08:00 day, 16:30 dusk, 19:00 night). Prep time starts and
    # ends at the top of the dial, which is noon on the game's clock, so its start uses the day layer;
    # the hand passing the other marks plays theirs. Levels keep the container's spacing (dusk 2 dB under).
    'clockConfirm': (821772770, -6),
    'clockDusk': (555256564, -7),
    'clockNight': (801221561, -6),
    'clockMorning': (330739327, -6),
    'clockClose': (428273051, -8),  # Play_UI_Menu_Clock_Close
}
SR = 48000


def find(audio_dir, wanted):
    """Byte ranges of the wanted sound ids: embedded in soundbanks (DIDX/DATA) or streamed (.pck table)."""
    found = {}
    for path in [os.path.join(audio_dir, 'Minimum.pck')] + sorted(glob.glob(os.path.join(audio_dir, 'Banks*.pck'))):
        with open(path, 'rb') as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as m:
            i = m.find(b'BKHD')
            while i != -1 and len(found) < len(wanted):
                p, didx, data = i, [], None
                while p + 8 <= len(m):
                    tag, size = m[p:p + 4], struct.unpack_from('<I', m, p + 4)[0]
                    if tag == b'BKHD' and p != i:
                        break
                    if tag == b'DIDX':
                        didx = [struct.unpack_from('<III', m, p + 8 + k) for k in range(0, size, 12)]
                    elif tag == b'DATA':
                        data = p + 8
                    elif tag not in (b'BKHD', b'HIRC', b'STID', b'STMG', b'ENVS', b'PLAT', b'INIT', b'FXPR'):
                        break
                    p += 8 + size
                for wid, off, size in didx:
                    if wid in wanted and data is not None:
                        found[wid] = (path, data + off, size)
                i = m.find(b'BKHD', max(p, i + 4))
    for path in sorted(glob.glob(os.path.join(audio_dir, 'Streamed*.pck'))):
        with open(path, 'rb') as f:
            _, _, lang, banks, streamed, _ = struct.unpack_from('<IIIIII', f.read(32), 4)
            f.seek(28 + lang + banks)
            table = f.read(streamed)
            for k in range(struct.unpack_from('<I', table)[0]):
                wid, block, size, off, _ = struct.unpack_from('<IIIII', table, 4 + k * 20)
                if wid in wanted:
                    found.setdefault(wid, (path, off * block, size))
    return found


def main(audio_dir, vgmstream, out):
    found = find(audio_dir, {w for w, _ in PICKS.values()})
    os.makedirs(out, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for event, (wid, level) in PICKS.items():
            path, off, size = found[wid]
            with open(path, 'rb') as f:
                f.seek(off)
                open(os.path.join(tmp, 'x.wem'), 'wb').write(f.read(size))
            subprocess.run([vgmstream, '-o', os.path.join(tmp, 'x.wav'), os.path.join(tmp, 'x.wem')], check=True, capture_output=True)
            raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(tmp, 'x.wav'), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
            x = np.frombuffer(raw, np.float32).astype(float).reshape(-1, 2)
            env = np.abs(x).max(axis=1)
            on = np.where(env > env.max() * 10 ** (-60 / 20))[0]
            x = x[on[0]:on[-1] + 1] / env.max() * 10 ** (level / 20)
            fade = min(len(x), int(0.01 * SR))
            x[-fade:] *= np.linspace(1, 0, fade)[:, None]
            dest = os.path.join(out, f'{event}.ogg')
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libvorbis', '-q:a', '5', dest],
                           input=x.astype(np.float32).tobytes(), check=True)
            print(f'{event}: sound {wid} from {os.path.basename(path)}, {len(x) / SR:.2f} s, {os.path.getsize(dest)} B')


if __name__ == '__main__':
    main(*sys.argv[1:4])
