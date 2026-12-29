package bd.bro.mohasin.caption;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;
import com.arthenica.ffmpegkit.FFmpegKit;
import com.arthenica.ffmpegkit.FFmpegSession;
import com.arthenica.ffmpegkit.ReturnCode;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "CsmMedia",
    permissions = {
        @Permission(alias = "media", strings = { "android.permission.READ_MEDIA_VIDEO", "android.permission.READ_MEDIA_IMAGES" }),
        @Permission(alias = "storage", strings = { Manifest.permission.READ_EXTERNAL_STORAGE }),
        @Permission(alias = "write", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
    }
)
public class CsmMediaPlugin extends Plugin {

    private final ExecutorService io = Executors.newSingleThreadExecutor();
    // চলমান ffmpeg session রাখা হয়, যাতে cancel করা যায়
    private final Map<String, FFmpegSession> sessions = new ConcurrentHashMap<>();

    private String readAlias() {
        return Build.VERSION.SDK_INT >= 33 ? "media" : "storage";
    }

    // Android 14-এ "শুধু বাছাই করা ছবি" দিলেও query চলবে, তাই ফলাফল যা পাওয়া যায় তাই দেখাই
    private boolean canRead() {
        if (getPermissionState(readAlias()) == PermissionState.GRANTED) return true;
        return Build.VERSION.SDK_INT >= 34 &&
            getContext().checkSelfPermission("android.permission.READ_MEDIA_VISUAL_USER_SELECTED") == 0;
    }

    @PluginMethod
    public void list(PluginCall call) {
        if (canRead()) query(call);
        else requestPermissionForAlias(readAlias(), call, "readDone");
    }

    @PermissionCallback
    private void readDone(PluginCall call) {
        if (canRead()) query(call);
        else call.reject("permission");
    }

    private void query(PluginCall call) {
        io.execute(() -> {
            boolean video = !"image".equals(call.getString("type"));
            int offset = call.getInt("offset", 0);
            int limit = call.getInt("limit", 30);
            Uri base = video ? MediaStore.Video.Media.EXTERNAL_CONTENT_URI : MediaStore.Images.Media.EXTERNAL_CONTENT_URI;
            String[] cols = video
                ? new String[] { "_id", "_display_name", "_size", "duration" }
                : new String[] { "_id", "_display_name", "_size" };
            JSArray items = new JSArray();
            boolean more = false;
            try (Cursor c = getContext().getContentResolver().query(base, cols, null, null, "date_added DESC")) {
                if (c != null && c.moveToPosition(offset)) {
                    do {
                        if (items.length() >= limit) { more = true; break; }
                        Uri uri = ContentUris.withAppendedId(base, c.getLong(0));
                        JSObject o = new JSObject();
                        o.put("uri", uri.toString());
                        o.put("name", c.getString(1));
                        o.put("size", c.getLong(2));
                        o.put("duration", video ? c.getLong(3) / 1000.0 : 0);
                        o.put("thumb", thumb(uri, video));
                        items.put(o);
                    } while (c.moveToNext());
                }
                JSObject res = new JSObject();
                res.put("items", items);
                res.put("more", more);
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    private String jpeg(Bitmap b, int max) {
        if (b == null) return "";
        float k = Math.min(1f, (float) max / Math.max(b.getWidth(), b.getHeight()));
        Bitmap s = Bitmap.createScaledBitmap(b, Math.max(1, Math.round(b.getWidth() * k)), Math.max(1, Math.round(b.getHeight() * k)), true);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        s.compress(Bitmap.CompressFormat.JPEG, 72, out);
        return "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
    }

    private String thumb(Uri uri, boolean video) {
        try {
            if (Build.VERSION.SDK_INT >= 29) return jpeg(getContext().getContentResolver().loadThumbnail(uri, new Size(320, 320), null), 320);
            long id = ContentUris.parseId(uri);
            Bitmap b = video
                ? MediaStore.Video.Thumbnails.getThumbnail(getContext().getContentResolver(), id, MediaStore.Video.Thumbnails.MINI_KIND, null)
                : MediaStore.Images.Thumbnails.getThumbnail(getContext().getContentResolver(), id, MediaStore.Images.Thumbnails.MINI_KIND, null);
            return jpeg(b, 320);
        } catch (Exception e) {
            return "";
        }
    }

    /** বাছাই করা ফাইল app cache-এ কপি করে, যাতে নিজস্ব player চালাতে পারে */
    @PluginMethod
    public void open(PluginCall call) {
        String uri = call.getString("uri");
        io.execute(() -> {
            try {
                File dir = new File(getContext().getCacheDir(), "media");
                dir.mkdirs();
                String prefix = call.getString("slot", "video");
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) if (f.getName().startsWith(prefix)) f.delete();
                File out = new File(dir, prefix + System.currentTimeMillis() + ("video".equals(prefix) ? ".mp4" : ".img"));
                try (InputStream in = getContext().getContentResolver().openInputStream(Uri.parse(uri));
                     OutputStream os = new FileOutputStream(out)) {
                    copy(in, os, 0);
                }
                JSObject res = new JSObject();
                res.put("path", "file://" + out.getAbsolutePath());
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    /** Timeline-এর জন্য ভিডিওর ছোট ছোট ছবি + অডিও ট্র্যাক আছে কিনা */
    @PluginMethod
    public void frames(PluginCall call) {
        String path = call.getString("path", "").replace("file://", "");
        int count = Math.max(1, Math.min(call.getInt("count", 10), 40));
        io.execute(() -> {
            MediaMetadataRetriever r = new MediaMetadataRetriever();
            try {
                r.setDataSource(path);
                long ms = Long.parseLong(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION));
                JSArray frames = new JSArray();
                for (int i = 0; i < count; i++) {
                    long us = ms * 1000L * i / count;
                    frames.put(jpeg(r.getFrameAtTime(us, MediaMetadataRetriever.OPTION_CLOSEST_SYNC), 120));
                }
                JSObject res = new JSObject();
                res.put("frames", frames);
                res.put("hasAudio", "yes".equals(r.extractMetadata(MediaMetadataRetriever.METADATA_KEY_HAS_AUDIO)));
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            } finally {
                try { r.release(); } catch (Exception ignored) {}
            }
        });
    }

    /** তৈরি ভিডিও Gallery-তে (Movies/CSMCaption) নামায় — এখন local ফাইল অথবা http url দুটোই চলবে */
    @PluginMethod
    public void save(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29 && getPermissionState("write") != PermissionState.GRANTED) {
            requestPermissionForAlias("write", call, "writeDone");
        } else download(call);
    }

    @PermissionCallback
    private void writeDone(PluginCall call) {
        if (getPermissionState("write") == PermissionState.GRANTED) download(call);
        else call.reject("permission");
    }

    private void download(PluginCall call) {
        io.execute(() -> {
            ContentResolver cr = getContext().getContentResolver();
            Uri item = null;
            try {
                String src = call.getString("url", "");
                InputStream in;
                long total = 0;
                if (src.startsWith("file://")) {
                    File f = new File(src.replace("file://", ""));
                    total = f.length();
                    in = new FileInputStream(f);
                } else {
                    HttpURLConnection con = (HttpURLConnection) new URL(src).openConnection();
                    con.setConnectTimeout(30000);
                    con.setReadTimeout(60000);
                    if (con.getResponseCode() != 200) throw new Exception("HTTP " + con.getResponseCode());
                    total = con.getContentLengthLong();
                    in = con.getInputStream();
                }
                ContentValues v = new ContentValues();
                v.put("_display_name", call.getString("name", "caption.mp4"));
                v.put("mime_type", "video/mp4");
                if (Build.VERSION.SDK_INT >= 29) {
                    v.put("relative_path", "Movies/CSMCaption");
                    v.put("is_pending", 1);
                }
                item = cr.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
                try (InputStream ins = in; OutputStream os = cr.openOutputStream(item)) {
                    copy(ins, os, total);
                }
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues done = new ContentValues();
                    done.put("is_pending", 0);
                    cr.update(item, done, null, null);
                }
                call.resolve();
            } catch (Exception e) {
                if (item != null) cr.delete(item, null, null);
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    private void copy(InputStream in, OutputStream os, long total) throws Exception {
        byte[] buf = new byte[1 << 16];
        long done = 0;
        int last = -1;
        for (int n; (n = in.read(buf)) > 0; ) {
            os.write(buf, 0, n);
            done += n;
            if (total > 0) {
                int pct = (int) (done * 100 / total);
                if (pct != last) {
                    last = pct;
                    JSObject p = new JSObject();
                    p.put("percent", pct);
                    notifyListeners("progress", p);
                }
            }
        }
    }

    /* ===================== নতুন: সব local processing (audio বের করা + caption burn render) ===================== */

    private File renderDir(String name) {
        File dir = new File(new File(getContext().getCacheDir(), "render"), name == null || name.isEmpty() ? "tmp" : name);
        dir.mkdirs();
        return dir;
    }

    /** নতুন খালি/পরিষ্কার temp dir, audio chunk বা render-এর scratch space হিসেবে */
    @PluginMethod
    public void ensureDir(PluginCall call) {
        io.execute(() -> {
            File dir = renderDir(call.getString("name", "tmp"));
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) f.delete();
            JSObject res = new JSObject();
            res.put("path", "file://" + dir.getAbsolutePath());
            call.resolve(res);
        });
    }

    /** কোনো dir-এর ভেতরের ফাইল sorted ভাবে list করে (যেমন ffmpeg segment করা mp3 chunk গুলো) */
    @PluginMethod
    public void listDir(PluginCall call) {
        io.execute(() -> {
            File dir = new File(call.getString("path", "").replace("file://", ""));
            File[] files = dir.listFiles();
            JSArray arr = new JSArray();
            if (files != null) {
                Arrays.sort(files);
                for (File f : files) arr.put("file://" + f.getAbsolutePath());
            }
            JSObject res = new JSObject();
            res.put("items", arr);
            call.resolve(res);
        });
    }

    /** text file লেখে (যেমন .ass subtitle), path ফেরত দেয় */
    @PluginMethod
    public void writeText(PluginCall call) {
        io.execute(() -> {
            try {
                File dir = renderDir(call.getString("dir", "render"));
                File f = new File(dir, call.getString("name", "file.txt"));
                try (OutputStream os = new FileOutputStream(f)) {
                    os.write(call.getString("text", "").getBytes("UTF-8"));
                }
                JSObject res = new JSObject();
                res.put("path", "file://" + f.getAbsolutePath());
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    /** base64 bytes থেকে ফাইল লেখে (custom font / logo PNG), path ফেরত দেয় */
    @PluginMethod
    public void writeBytes(PluginCall call) {
        io.execute(() -> {
            try {
                File dir = renderDir(call.getString("dir", "render"));
                File f = new File(dir, call.getString("name", "file.bin"));
                byte[] data = Base64.decode(call.getString("base64", ""), Base64.DEFAULT);
                try (OutputStream os = new FileOutputStream(f)) {
                    os.write(data);
                }
                JSObject res = new JSObject();
                res.put("path", "file://" + f.getAbsolutePath());
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    /** render-এর আউটপুটের জন্য খালি path বানায় (আগেরটা থাকলে মুছে) */
    @PluginMethod
    public void ensurePath(PluginCall call) {
        io.execute(() -> {
            File dir = renderDir(call.getString("dir", "render"));
            File f = new File(dir, call.getString("name", "out.mp4"));
            if (f.exists()) f.delete();
            JSObject res = new JSObject();
            res.put("path", "file://" + f.getAbsolutePath());
            call.resolve(res);
        });
    }

    /** APK-তে bundled asset (যেমন default বাংলা ফন্ট) cache-এ একবারই কপি করে path দেয় */
    @PluginMethod
    public void ensureAsset(PluginCall call) {
        io.execute(() -> {
            try {
                String name = call.getString("name", "");
                File f = new File(getContext().getCacheDir(), "assets/" + name);
                File parent = f.getParentFile();
                if (parent != null) parent.mkdirs();
                if (!f.exists()) {
                    try (InputStream in = getContext().getAssets().open(name); OutputStream os = new FileOutputStream(f)) {
                        copy(in, os, 0);
                    }
                }
                JSObject res = new JSObject();
                res.put("path", "file://" + f.getAbsolutePath());
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    /**
     * একটা ffmpeg command চালায় (audio বের করা বা caption burn — দুটোই এর মধ্য দিয়ে যায়)।
     * args: argv-এর মতো string array (shell quoting লাগে না)
     * totalMs: দিলে progress % event (ffmpegProgress) পাঠানো হয়
     * id: cancel()-এর জন্য ঐচ্ছিক session id
     */
    @PluginMethod
    public void ffmpeg(PluginCall call) {
        String id = call.getString("id", UUID.randomUUID().toString());
        JSArray argArr = call.getArray("args");
        double totalMs = call.getDouble("totalMs", 0.0);
        String[] args;
        try {
            args = new String[argArr == null ? 0 : argArr.length()];
            for (int i = 0; i < args.length; i++) args[i] = argArr.getString(i);
        } catch (Exception e) {
            call.reject("bad args");
            return;
        }
        FFmpegSession session = FFmpegKit.executeWithArgumentsAsync(
            args,
            s -> {
                sessions.remove(id);
                JSObject res = new JSObject();
                res.put("ok", ReturnCode.isSuccess(s.getReturnCode()));
                res.put("code", s.getReturnCode() == null ? -1 : s.getReturnCode().getValue());
                if (!ReturnCode.isSuccess(s.getReturnCode())) {
                    String log = s.getAllLogsAsString();
                    res.put("log", log == null ? "" : log.length() > 4000 ? log.substring(log.length() - 4000) : log);
                }
                call.resolve(res);
            },
            log -> {},
            stats -> {
                if (totalMs > 0) {
                    JSObject p = new JSObject();
                    p.put("percent", Math.max(0, Math.min(100, stats.getTime() * 100.0 / totalMs)));
                    notifyListeners("ffmpegProgress", p);
                }
            }
        );
        sessions.put(id, session);
    }

    /** চলমান ffmpeg session বাতিল করে */
    @PluginMethod
    public void cancel(PluginCall call) {
        FFmpegSession s = sessions.remove(call.getString("id", ""));
        if (s != null) FFmpegKit.cancel(s.getSessionId());
        call.resolve();
    }
}
