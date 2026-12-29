import base64, glob, hashlib, json, os, re, subprocess, sys, time
import requests
from fontTools.ttLib import TTFont

E = os.environ
JOB, MODE, RID = E.get("JOB", ""), E.get("MODE", ""), E.get("RID", "")

# log public হলেও ফাইলের ঠিকানা যেন আন্দাজ করা না যায়
DIR = "capjobs/" + hashlib.sha256((JOB + E.get("CLOUDINARY_SECRET", "")).encode()).hexdigest()[:32]


def url(kind, pid):
    return f"https://res.cloudinary.com/{E['CLOUDINARY_CLOUD']}/{kind}/upload/v{int(time.time())}/{pid}"


def upload(kind, pid, path):
    p = {"overwrite": "true", "public_id": pid, "timestamp": str(int(time.time()))}
    base = "&".join(f"{k}={p[k]}" for k in sorted(p)) + E["CLOUDINARY_SECRET"]
    p.update(api_key=E["CLOUDINARY_KEY"], signature=hashlib.sha1(base.encode()).hexdigest())
    with open(path, "rb") as f:
        r = requests.post(f"https://api.cloudinary.com/v1_1/{E['CLOUDINARY_CLOUD']}/{kind}/upload",
                          data=p, files={"file": f}, timeout=600)
    r.raise_for_status()


def put_json(name, obj):
    with open("out.json", "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False)
    upload("raw", f"{DIR}/{name}.json", "out.json")


def download(u, path):
    with requests.get(u, stream=True, timeout=600) as r:
        r.raise_for_status()
        with open(path, "wb") as f:
            for c in r.iter_content(1 << 20):
                f.write(c)


def run(*a):
    subprocess.run(a, check=True)


def duration(path):
    return float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration",
                                          "-of", "csv=p=0", path]))


def transcribe():
    download(url("video", f"{DIR}/in"), "in.mp4")
    if duration("in.mp4") > 310:
        raise ValueError("ভিডিও ৫ মিনিটের বেশি")
    run("ffmpeg", "-y", "-i", "in.mp4", "-vn", "-ac", "1", "-ar", "16000", "-b:a", "64k",
        "-f", "segment", "-segment_time", "30", "a%03d.mp3")
    lang = E.get("LANG_CODE", "bn")
    words, offset = [], 0.0
    api = f"https://api.cloudflare.com/client/v4/accounts/{E['CF_ACCOUNT_ID']}/ai/run/@cf/openai/whisper-large-v3-turbo"
    for chunk in sorted(glob.glob("a[0-9]*.mp3")):
        body = {"audio": base64.b64encode(open(chunk, "rb").read()).decode(), "vad_filter": True}
        if lang in ("bn", "en"):
            body["language"] = lang
        r = requests.post(api, json=body, headers={"Authorization": f"Bearer {E['CF_API_TOKEN']}"}, timeout=300)
        if not r.ok:
            raise ValueError(f"Workers AI {r.status_code}: {r.text[:200]}")
        for s in r.json()["result"].get("segments") or []:
            ws = s.get("words")
            if not ws:  # word timing না পেলে সমান ভাগ
                t = s["text"].split()
                step = (s["end"] - s["start"]) / max(len(t), 1)
                ws = [{"word": w, "start": s["start"] + i * step, "end": s["start"] + (i + 1) * step}
                      for i, w in enumerate(t)]
            for w in ws:
                if w["word"].strip():
                    words.append({"w": w["word"].strip(), "s": round(w["start"] + offset, 2),
                                  "e": round(w["end"] + offset, 2)})
        offset += duration(chunk)
    if not words:
        raise ValueError("কোনো কথা পাওয়া যায়নি")
    put_json("words", {"words": words})


def color(hexv):
    h = str(hexv).lstrip("#")
    if len(h) != 6 or any(c not in "0123456789abcdefABCDEF" for c in h):
        h = "FFFFFF"
    return f"&H{h[4:6]}{h[2:4]}{h[0:2]}&"


def ts(t):
    cs = int(round(max(t, 0) * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def clean(t):
    return " ".join(str(t).replace("{", "").replace("}", "").replace("\\", "").split())


def num(v, lo, hi, default):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return default
    return min(max(v, lo), hi) if v == v else default


FILTERS = {
    "bright": "eq=brightness=0.06",
    "vivid": "eq=saturation=1.4:contrast=1.08",
    "warm": "colorbalance=rs=0.1:gs=0.02:bs=-0.1:rm=0.08:bm=-0.08",
    "cinema": "eq=contrast=1.15:saturation=0.85:brightness=-0.02",
    "bw": "hue=s=0",
}
RATIOS = {"9:16": 9 / 16, "1:1": 1.0, "4:5": 4 / 5, "16:9": 16 / 9}
NOTO = "fonts/NotoSansBengali-Bold.ttf"


def font_info(path):
    """libass-এর font size = (ascent+descent); preview-এর CSS px-এর সাথে মেলাতে অনুপাত লাগে"""
    f = TTFont(path, fontNumber=0)
    os2, upm = f["OS/2"], f["head"].unitsPerEm
    k = (os2.usWinAscent + os2.usWinDescent) / upm
    return f["name"].getDebugName(1).replace(",", " "), k if k > 0 else 1.3


def build_ass(conf, w, h, font_path=NOTO):
    st = conf["style"]
    font, k = font_info(font_path)
    bold = 0 if st.get("fontAsset") else -1
    px = min(w, h) * num(st.get("size"), 3, 18, 8) / 100
    size = int(px * k)
    main, hi = color(st.get("color", "#FFFFFF")), color(st.get("highlight", "#FFE000"))
    pos = f"\\an5\\pos({int(w * num(st.get('x'), 0, 1, 0.5))},{int(h * num(st.get('y'), 0, 1, 0.82))})"
    out = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: C,{font},{size},{main},&H000000&,&H80000000&,{bold},1,{max(2, int(px // 14))},1,5,{w // 20},{w // 20},0,1

[Events]
Format: Layer, Start, End, Style, Text
"""
    tpl = st.get("template", "karaoke")
    for line in conf["lines"]:
        ws = [x for x in line if clean(x["w"])]
        if not ws:
            continue
        if tpl == "minimal":
            out += f"Dialogue: 0,{ts(ws[0]['s'])},{ts(ws[-1]['e'])},C,{{{pos}\\fad(120,120)}}{' '.join(clean(x['w']) for x in ws)}\n"
            continue
        for i, cur in enumerate(ws):
            end = ws[i + 1]["s"] if i + 1 < len(ws) else cur["e"]
            if tpl == "pop":
                text = f"{{\\c{hi}\\fscx70\\fscy70\\t(0,120,\\fscx115\\fscy115)}}{clean(cur['w'])}"
            else:
                parts = []
                for j, x in enumerate(ws[: i + 1] if tpl == "reveal" else ws):
                    t = clean(x["w"])
                    if j == i:
                        if tpl == "box":
                            tag = f"\\3c{hi}\\c&H000000&\\bord{max(4, int(px * 0.16))}\\shad0"
                        elif tpl == "neon":
                            tag = f"\\3c{hi}\\bord{max(3, int(px * 0.12))}\\blur{max(3, int(px * 0.1))}"
                        else:
                            tag = f"\\c{hi}"
                        t = f"{{{tag}}}{t}{{\\r}}"
                    parts.append(t)
                text = " ".join(parts)
            out += f"Dialogue: 0,{ts(cur['s'])},{ts(end)},C,{{{pos}}}{text}\n"
    return out


def probe(path, entries, stream=None):
    cmd = ["ffprobe", "-v", "error", "-show_entries", entries, "-of", "csv=p=0"]
    if stream:
        cmd += ["-select_streams", stream]
    return subprocess.check_output(cmd + [path]).decode().strip()


def burn(src, conf, dst, font_path=NOTO, logo=None):
    ed = conf.get("edit") or {}
    pre = []
    if ed.get("ratio") in RATIOS:
        r = RATIOS[ed["ratio"]]
        pre.append(f"crop=w='min(iw,ih*{r})':h='min(ih,iw/{r})'")
    pre.append("scale=1280:1280:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1")
    run("ffmpeg", "-y", "-i", src, "-vf", ",".join(pre), "-frames:v", "1", "frame.png")
    w, h = map(int, probe("frame.png", "stream=width,height").split(",")[:2])
    with open("sub.ass", "w", encoding="utf-8") as f:
        f.write(build_ass(conf, w, h, font_path))
    if ed.get("filter") in FILTERS:
        pre.append(FILTERS[ed["filter"]])
    pre.append("ass=sub.ass:fontsdir=fonts")

    total = duration(src)
    start = num(ed.get("start"), 0, total, 0)
    end = num(ed.get("end"), 0, total, total)
    if end - start < 0.5:
        start, end = 0, total
    speed = num(ed.get("speed"), 0.5, 2, 1)
    cut = f"trim=start={start:.2f}:end={end:.2f},setpts=(PTS-STARTPTS)/{speed},format=yuv420p"

    graph = f"[0:v]{','.join(pre)}[v0];"
    inputs = ["-i", src]
    lg = ed.get("logo")
    if logo and lg:
        inputs += ["-i", logo]
        lw = max(2, int(w * num(lg.get("size"), 5, 90, 24) / 100))
        x, y = num(lg.get("x"), 0, 1, 0.8), num(lg.get("y"), 0, 1, 0.1)
        graph += f"[1:v]scale={lw}:-1[lg];[v0][lg]overlay=x={int(w * x)}-w/2:y={int(h * y)}-h/2[v1];[v1]{cut}[v]"
    else:
        graph += f"[v0]{cut}[v]"
    maps = ["-map", "[v]"]
    if probe(src, "stream=index", "a"):
        vol = num(ed.get("volume"), 0, 2, 1)
        graph += f";[0:a]atrim=start={start:.2f}:end={end:.2f},asetpts=PTS-STARTPTS,atempo={speed},volume={vol}[a]"
        maps += ["-map", "[a]", "-c:a", "aac", "-b:a", "128k"]
    run("ffmpeg", "-y", *inputs, "-filter_complex", graph, *maps, "-c:v", "libx264", "-preset", "veryfast",
        "-crf", "23", "-movflags", "+faststart", dst)


def asset(aid, path, ext):
    if not re.fullmatch(r"[a-f0-9]{32}", aid or ""):
        return None
    download(url("raw", f"{DIR}/asset-{aid}.{ext}"), path)
    return path


def render():
    r = requests.get(url("raw", f"{DIR}/conf-{RID}.json"), timeout=60)
    r.raise_for_status()
    conf = r.json()
    download(url("video", f"{DIR}/in"), "in.mp4")
    os.makedirs("fonts", exist_ok=True)
    font = asset(conf["style"].get("fontAsset"), "fonts/custom.ttf", "ttf") or NOTO
    lg = (conf.get("edit") or {}).get("logo") or {}
    burn("in.mp4", conf, "out.mp4", font, asset(lg.get("asset"), "logo.png", "png"))
    upload("video", f"{DIR}/out-{RID}", "out.mp4")
    put_json(f"done-{RID}", {"ok": True})


if __name__ == "__main__":
    print(f"::add-mask::{DIR}")
    try:
        {"transcribe": transcribe, "render": render}[MODE]()
    except Exception as ex:
        msg = str(ex) if isinstance(ex, ValueError) else "কাজ ব্যর্থ, GitHub Actions log দেখুন"
        put_json("words" if MODE == "transcribe" else f"done-{RID}", {"error": msg})
        raise
