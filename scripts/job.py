import base64, glob, hashlib, json, os, subprocess, sys, time
import requests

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
    h = hexv.lstrip("#")
    if len(h) != 6 or any(c not in "0123456789abcdefABCDEF" for c in h):
        h = "FFFFFF"
    return f"&H{h[4:6]}{h[2:4]}{h[0:2]}&"


def ts(t):
    cs = int(round(max(t, 0) * 100))
    return f"{cs // 360000}:{cs // 6000 % 60:02d}:{cs // 100 % 60:02d}.{cs % 100:02d}"


def clean(t):
    return " ".join(t.replace("{", "").replace("}", "").replace("\\", "").split())


def build_ass(conf, w, h):
    st = conf["style"]
    font = st.get("font") if st.get("font") in ("Hind Siliguri", "Noto Sans Bengali") else "Hind Siliguri"
    size = int(min(w, h) * min(max(float(st.get("size", 8)), 3), 16) / 100)
    main, hi = color(st.get("color", "#FFFFFF")), color(st.get("highlight", "#FFE000"))
    align = {"bottom": 2, "middle": 5, "top": 8}.get(st.get("position"), 2)
    out = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {w}
PlayResY: {h}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, OutlineColour, BackColour, Bold, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: C,{font},{size},{main},&H000000&,&H80000000&,-1,1,{max(2, size // 14)},1,{align},{w // 20},{w // 20},{h // 10},1

[Events]
Format: Layer, Start, End, Style, Text
"""
    tpl = st.get("template", "karaoke")
    for line in conf["lines"]:
        ws = [x for x in line if clean(x["w"])]
        if not ws:
            continue
        if tpl == "minimal":
            out += f"Dialogue: 0,{ts(ws[0]['s'])},{ts(ws[-1]['e'])},C,{{\\fad(120,120)}}{' '.join(clean(x['w']) for x in ws)}\n"
            continue
        for i, cur in enumerate(ws):
            end = ws[i + 1]["s"] if i + 1 < len(ws) else cur["e"]
            if tpl == "pop":
                text = f"{{\\c{hi}\\fscx70\\fscy70\\t(0,120,\\fscx115\\fscy115)}}{clean(cur['w'])}"
            else:
                parts = []
                for j, x in enumerate(ws):
                    t = clean(x["w"])
                    if j == i:
                        tag = f"\\c{hi}" if tpl == "karaoke" else f"\\3c{hi}\\c&H000000&\\bord{max(4, size // 5)}"
                        t = f"{{{tag}}}{t}{{\\r}}"
                    parts.append(t)
                text = " ".join(parts)
            out += f"Dialogue: 0,{ts(cur['s'])},{ts(end)},C,{text}\n"
    return out


def burn(src, conf, dst):
    scale = "scale=1280:1280:force_original_aspect_ratio=decrease:force_divisible_by=2"
    run("ffmpeg", "-y", "-i", src, "-vf", scale, "-frames:v", "1", "frame.png")
    w, h = map(int, subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "stream=width,height",
                                             "-of", "csv=p=0", "frame.png"]).decode().strip().split(",")[:2])
    with open("sub.ass", "w", encoding="utf-8") as f:
        f.write(build_ass(conf, w, h))
    run("ffmpeg", "-y", "-i", src, "-vf", f"{scale},ass=sub.ass:fontsdir=fonts", "-c:v", "libx264",
        "-preset", "veryfast", "-crf", "24", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "128k",
        "-movflags", "+faststart", dst)


def render():
    conf = requests.get(url("raw", f"{DIR}/conf-{RID}.json"), timeout=60)
    conf.raise_for_status()
    download(url("video", f"{DIR}/in"), "in.mp4")
    burn("in.mp4", conf.json(), "out.mp4")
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
