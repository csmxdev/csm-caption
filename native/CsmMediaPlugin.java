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
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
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

    /** Timeline-এর জন্য ভিডিওর ছোট ছোট ছবি */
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
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            } finally {
                try { r.release(); } catch (Exception ignored) {}
            }
        });
    }

    /** তৈরি ভিডিও Gallery-তে (Movies/CSMCaption) নামায় */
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
                HttpURLConnection con = (HttpURLConnection) new URL(call.getString("url")).openConnection();
                con.setConnectTimeout(30000);
                con.setReadTimeout(60000);
                if (con.getResponseCode() != 200) throw new Exception("HTTP " + con.getResponseCode());
                ContentValues v = new ContentValues();
                v.put("_display_name", call.getString("name", "caption.mp4"));
                v.put("mime_type", "video/mp4");
                if (Build.VERSION.SDK_INT >= 29) {
                    v.put("relative_path", "Movies/CSMCaption");
                    v.put("is_pending", 1);
                }
                item = cr.insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, v);
                try (InputStream in = con.getInputStream(); OutputStream os = cr.openOutputStream(item)) {
                    copy(in, os, con.getContentLengthLong());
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
}
