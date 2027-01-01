package bd.bro.mohasin.caption;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Size;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import androidx.annotation.OptIn;
import androidx.media3.common.C;
import androidx.media3.common.Effect;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.audio.AudioProcessor;
import androidx.media3.common.audio.ChannelMixingAudioProcessor;
import androidx.media3.common.audio.ChannelMixingMatrix;
import androidx.media3.common.audio.SonicAudioProcessor;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.effect.BitmapOverlay;
import androidx.media3.effect.FrameDropEffect;
import androidx.media3.effect.MatrixTransformation;
import androidx.media3.effect.OverlayEffect;
import androidx.media3.effect.OverlaySettings;
import androidx.media3.effect.Presentation;
import androidx.media3.effect.RgbMatrix;
import androidx.media3.effect.SpeedChangeEffect;
import androidx.media3.effect.TextureOverlay;
import androidx.media3.transformer.Composition;
import androidx.media3.transformer.EditedMediaItem;
import androidx.media3.transformer.EditedMediaItemSequence;
import androidx.media3.transformer.Effects;
import androidx.media3.transformer.ExportException;
import androidx.media3.transformer.ExportResult;
import androidx.media3.transformer.ProgressHolder;
import androidx.media3.transformer.Transformer;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.common.collect.ImmutableList;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@OptIn(markerClass = UnstableApi.class)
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
    // চলমান export (একবারে একটাই); শুধু UI thread থেকে ছোঁয়া হয়
    private final Handler ui = new Handler(Looper.getMainLooper());
    private Transformer transformer;
    private PluginCall running;
    private String runningId;
    private WebView csmRenderer;
    private PluginCall csmFrameCall;
    private File csmFrameFile;
    private int csmFrameWidth;
    private int csmFrameHeight;
    private int csmPageWidth;
    private int csmPageHeight;
    private boolean csmPageReady;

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
                ? new String[] { "_id", "_display_name", "_size", "duration", "date_added" }
                : new String[] { "_id", "_display_name", "_size", "date_added" };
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
                        o.put("dateAdded", c.getLong(video ? 4 : 3));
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

    /** বাছাই করা media স্থায়ী app storage-এ কপি করে, যাতে draft restart-এর পরও চলে */
    @PluginMethod
    public void open(PluginCall call) {
        String uri = call.getString("uri");
        String existingPath = call.getString("path", "");
        io.execute(() -> {
            try {
                File dir = new File(getContext().getFilesDir(), "media");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("Media storage তৈরি করা যায়নি");

                File source = existingPath.isEmpty() ? null : new File(plain(existingPath)).getCanonicalFile();
                File persistentDir = dir.getCanonicalFile();
                File persistentDraftsDir = new File(getContext().getFilesDir(), "drafts").getCanonicalFile();
                File legacyDir = new File(getContext().getCacheDir(), "media").getCanonicalFile();
                boolean inPersistentStorage = source != null && (
                    source.getPath().startsWith(persistentDir.getPath() + File.separator) ||
                    source.getPath().startsWith(persistentDraftsDir.getPath() + File.separator));
                boolean inLegacyCache = source != null &&
                    source.getPath().startsWith(legacyDir.getPath() + File.separator);
                if (source != null && source.isFile() && (inPersistentStorage || inLegacyCache)) {
                    if (inPersistentStorage) {
                        JSObject res = new JSObject();
                        res.put("path", "file://" + source.getAbsolutePath());
                        call.resolve(res);
                        return;
                    }
                } else {
                    source = null;
                }

                String prefix = call.getString("slot", "video").replaceAll("[^A-Za-z0-9_-]", "");
                if (prefix.isEmpty()) prefix = "media";
                File out = new File(dir, prefix + System.nanoTime() + ("video".equals(prefix) ? ".mp4" : ".img"));
                try (InputStream in = source != null
                        ? new FileInputStream(source)
                        : getContext().getContentResolver().openInputStream(Uri.parse(uri));
                     OutputStream os = new FileOutputStream(out)) {
                    if (in == null) throw new Exception("Media file খোলা যায়নি");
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

    @PluginMethod
    public void stat(PluginCall call) {
        io.execute(() -> {
            try {
                File file = new File(plain(call.getString("path", ""))).getCanonicalFile();
                if (!file.isFile() || !file.canRead()) throw new Exception("Media file পড়া যায়নি");
                JSObject result = new JSObject();
                result.put("size", file.length());
                call.resolve(result);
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

    /** JSON design ফাইল Download/CSMCaption-এ save */
    @PluginMethod
    public void saveText(PluginCall call) {
        if (Build.VERSION.SDK_INT < 29) {
            call.reject("unsupported");
            return;
        }
        io.execute(() -> {
            ContentResolver cr = getContext().getContentResolver();
            Uri item = null;
            try {
                ContentValues v = new ContentValues();
                v.put("_display_name", call.getString("name", "design.json"));
                v.put("mime_type", call.getString("mimeType", "application/json"));
                v.put("relative_path", "Download/CSMCaption");
                item = cr.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                try (OutputStream os = cr.openOutputStream(item)) {
                    String text = call.getString("text", "");
                    // .csm এর মতো binary file base64 হয়ে আসে
                    boolean base64 = Boolean.TRUE.equals(call.getBoolean("base64", false));
                    os.write(base64 ? android.util.Base64.decode(text, android.util.Base64.DEFAULT) : text.getBytes("UTF-8"));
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

    /* ===================== local processing: Media3 Transformer ===================== */

    private File renderDir(String name) {
        File dir = new File(new File(getContext().getCacheDir(), "render"), name == null || name.isEmpty() ? "tmp" : name);
        dir.mkdirs();
        return dir;
    }

    private File draftDir(String name) {
        String safeName = name == null ? "" : name.replaceAll("[^A-Za-z0-9_-]", "_");
        File dir = new File(new File(getContext().getFilesDir(), "drafts"), safeName.isEmpty() ? "tmp" : safeName);
        if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("Draft storage তৈরি করা যায়নি");
        return dir;
    }

    private static String plain(String path) {
        return path.replace("file://", "");
    }

    /** পরিষ্কার temp dir */
    @PluginMethod
    public void ensureDir(PluginCall call) {
        io.execute(() -> {
            try {
                File dir = call.getBoolean("persistent", false)
                    ? draftDir(call.getString("name", "tmp"))
                    : renderDir(call.getString("name", "tmp"));
                File[] old = dir.listFiles();
                if (old != null) for (File f : old) f.delete();
                JSObject res = new JSObject();
                res.put("path", "file://" + dir.getAbsolutePath());
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    /** base64 bytes থেকে ফাইল লেখে (caption PNG), path ফেরত দেয় */
    @PluginMethod
    public void writeBytes(PluginCall call) {
        io.execute(() -> {
            try {
                File dir = call.getBoolean("persistent", false)
                    ? draftDir(call.getString("dir", "render"))
                    : renderDir(call.getString("dir", "render"));
                File f = new File(dir, call.getString("name", "file.bin"));
                try (OutputStream os = new FileOutputStream(f, call.getBoolean("append", false))) {
                    os.write(Base64.decode(call.getString("base64", ""), Base64.DEFAULT));
                }
                JSObject res = new JSObject();
                res.put("path", "file://" + f.getAbsolutePath());
                call.resolve(res);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    /** HTML/CSS caption frame rendered by the same Android WebView engine as the editor preview. */
    @PluginMethod
    public void renderCsmFrame(PluginCall call) {
        String html = call.getString("html", "");
        String css = call.getString("css", "");
        String markup = call.getString("markup", "");
        String dirName = call.getString("dir", "");
        String name = call.getString("name", "");
        int width = call.getInt("width", 0), height = call.getInt("height", 0);
        if (html.length() > 8 * 1024 * 1024 || css.length() > 2 * 1024 * 1024 || markup.length() > 64 * 1024
            || html.isEmpty() && markup.isEmpty()
            || !dirName.matches("[A-Za-z0-9_-]{1,80}") || !name.matches("[A-Za-z0-9_.-]{1,80}")
            || width < 2 || height < 2 || width > 4096 || height > 4096 || (long) width * height > 12_000_000L) {
            call.reject("CSM frame settings invalid");
            return;
        }
        try {
            File dir = renderDir(dirName).getCanonicalFile();
            File output = new File(dir, name).getCanonicalFile();
            if (!output.getPath().startsWith(dir.getPath() + File.separator)) throw new Exception("CSM frame path invalid");
            ui.post(() -> loadCsmFrame(call, html, css, markup, output, width, height));
        } catch (Exception e) {
            call.reject(String.valueOf(e.getMessage()));
        }
    }

    private void loadCsmFrame(PluginCall call, String html, String css, String markup, File output, int width, int height) {
        if (csmFrameCall != null) {
            call.reject("CSM renderer busy");
            return;
        }
        if (html.isEmpty() && (!csmPageReady || csmRenderer == null || csmPageWidth != width || csmPageHeight != height)) {
            call.reject("CSM renderer page is not ready");
            return;
        }
        csmFrameCall = call;
        csmFrameFile = output;
        csmFrameWidth = width;
        csmFrameHeight = height;
        try {
            if (csmRenderer == null) {
                csmRenderer = new WebView(getActivity());
                WebSettings settings = csmRenderer.getSettings();
                settings.setJavaScriptEnabled(true);
                settings.setAllowFileAccess(false);
                settings.setAllowContentAccess(false);
                settings.setBlockNetworkLoads(true);
                settings.setAllowUniversalAccessFromFileURLs(false);
                settings.setJavaScriptCanOpenWindowsAutomatically(false);
                settings.setSupportMultipleWindows(false);
                settings.setTextZoom(100);
                csmRenderer.setBackgroundColor(Color.TRANSPARENT);
                csmRenderer.setLayerType(View.LAYER_TYPE_SOFTWARE, null);
                csmRenderer.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
                csmRenderer.setWebViewClient(new WebViewClient() {
                    @Override
                    public void onPageFinished(WebView view, String url) {
                        if (csmFrameCall != null && view == csmRenderer && "https://csm.local/".equals(url)) {
                            captureAfterVisual(view);
                        }
                    }
                });
            }
            WebView view = csmRenderer;
            FrameLayout content = getActivity().findViewById(android.R.id.content);
            ViewGroup.LayoutParams params = view.getLayoutParams();
            FrameLayout.LayoutParams frameParams = params instanceof FrameLayout.LayoutParams
                ? (FrameLayout.LayoutParams) params : new FrameLayout.LayoutParams(width, height);
            frameParams.width = width;
            frameParams.height = height;
            frameParams.leftMargin = -width - 100;
            if (view.getParent() == null) content.addView(view, frameParams);
            else view.setLayoutParams(frameParams);
            if (!html.isEmpty()) {
                csmPageReady = false;
                csmPageWidth = width;
                csmPageHeight = height;
                view.loadDataWithBaseURL("https://csm.local/", html, "text/html", "UTF-8", null);
            } else {
                StringBuilder script = new StringBuilder("(function(){var s=document.getElementById('csm-document-style');if(!s)return false;");
                if (!css.isEmpty()) {
                    script.append("s.textContent=")
                        .append(org.json.JSONObject.quote("html,body{margin:0;width:100%;height:100%;overflow:hidden;background:transparent}" + css))
                        .append(';');
                }
                script.append("document.body.innerHTML=").append(org.json.JSONObject.quote(markup)).append(";return true;})()");
                view.evaluateJavascript(script.toString(), result -> {
                    if (csmFrameCall != call) return;
                    if (!"true".equals(result)) {
                        finishCsmFrame(null, "CSM frame update failed");
                        return;
                    }
                    captureAfterVisual(view);
                });
            }
            ui.postDelayed(() -> {
                if (csmFrameCall == call) finishCsmFrame(null, "CSM frame render timeout");
            }, 15_000);
        } catch (Exception e) {
            finishCsmFrame(null, String.valueOf(e.getMessage()));
        }
    }

    private void captureCsmFrame(WebView view) {
        PluginCall call = csmFrameCall;
        if (call == null) return;
        try {
            view.measure(
                View.MeasureSpec.makeMeasureSpec(csmFrameWidth, View.MeasureSpec.EXACTLY),
                View.MeasureSpec.makeMeasureSpec(csmFrameHeight, View.MeasureSpec.EXACTLY)
            );
            view.layout(0, 0, csmFrameWidth, csmFrameHeight);
            Bitmap bitmap = Bitmap.createBitmap(csmFrameWidth, csmFrameHeight, Bitmap.Config.ARGB_8888);
            view.draw(new Canvas(bitmap));
            try (OutputStream output = new FileOutputStream(csmFrameFile)) {
                if (!bitmap.compress(Bitmap.CompressFormat.PNG, 100, output)) throw new Exception("CSM PNG encode failed");
            } finally {
                bitmap.recycle();
            }
            JSObject result = new JSObject();
            result.put("path", "file://" + csmFrameFile.getAbsolutePath());
            csmPageReady = true;
            finishCsmFrame(result, null);
        } catch (Exception e) {
            finishCsmFrame(null, String.valueOf(e.getMessage()));
        }
    }

    private void captureAfterVisual(WebView view) {
        if (Build.VERSION.SDK_INT >= 23) {
            view.postVisualStateCallback(System.nanoTime(), new WebView.VisualStateCallback() {
                @Override
                public void onComplete(long requestId) {
                    captureCsmFrame(view);
                }
            });
        } else {
            view.postDelayed(() -> captureCsmFrame(view), 80);
        }
    }

    private void finishCsmFrame(JSObject result, String error) {
        PluginCall call = csmFrameCall;
        csmFrameCall = null;
        csmFrameFile = null;
        if (call == null) return;
        if (error == null) call.resolve(result);
        else call.reject(error);
    }

    @PluginMethod
    public void releaseCsmRenderer(PluginCall call) {
        ui.post(() -> {
            try {
                if (csmFrameCall != null) finishCsmFrame(null, "CSM frame render cancelled");
                if (csmRenderer != null) {
                    csmRenderer.stopLoading();
                    if (csmRenderer.getParent() instanceof ViewGroup) {
                        ((ViewGroup) csmRenderer.getParent()).removeView(csmRenderer);
                    }
                    csmRenderer.destroy();
                    csmRenderer = null;
                }
                csmPageReady = false;
                csmPageWidth = 0;
                csmPageHeight = 0;
                call.resolve();
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    /** render-এর আউটপুটের জন্য খালি path */
    @PluginMethod
    public void ensurePath(PluginCall call) {
        io.execute(() -> {
            File f = new File(renderDir(call.getString("dir", "render")), call.getString("name", "out.mp4"));
            if (f.exists()) f.delete();
            JSObject res = new JSObject();
            res.put("path", "file://" + f.getAbsolutePath());
            call.resolve(res);
        });
    }

    private MediaItem clip(PluginCall call) {
        return new MediaItem.Builder()
            .setUri(Uri.fromFile(new File(plain(call.getString("src", "")))))
            .setClippingConfiguration(new MediaItem.ClippingConfiguration.Builder()
                .setStartPositionMs(call.getInt("startMs", 0))
                .setEndPositionMs(call.getInt("endMs", 0))
                .build())
            .build();
    }

    private MediaItem clip(String src, int startMs, int endMs) {
        return new MediaItem.Builder()
            .setUri(Uri.fromFile(new File(plain(src))))
            .setClippingConfiguration(new MediaItem.ClippingConfiguration.Builder()
                .setStartPositionMs(startMs)
                .setEndPositionMs(endMs)
                .build())
            .build();
    }

    /** ভিডিওর একটা অংশের অডিও 16kHz mono AAC (.m4a) করে বের করে */
    @PluginMethod
    public void extractAudio(PluginCall call) {
        ui.post(() -> {
            try {
                File out = new File(plain(call.getString("dir", "")), call.getString("name", "a.m4a"));
                List<AudioProcessor> chain = new ArrayList<>();
                if (call.getBoolean("hq", false)) {
                    // music মেশানোর জন্য আসল মানের অডিও, speed এখানেই বসানো হয়
                    float speed = call.getFloat("speed", 1f);
                    if (speed != 1f) {
                        SonicAudioProcessor sonic = new SonicAudioProcessor();
                        sonic.setSpeed(speed);
                        chain.add(sonic);
                    }
                } else {
                    ChannelMixingAudioProcessor mono = new ChannelMixingAudioProcessor();
                    // সব channel সমান ভাগে মিশিয়ে mono (5.1 অডিওতেও চলে)
                    for (int in = 1; in <= 8; in++) {
                        float[] mix = new float[in];
                        Arrays.fill(mix, 1f / in);
                        mono.putChannelMixingMatrix(new ChannelMixingMatrix(in, 1, mix));
                    }
                    SonicAudioProcessor rate = new SonicAudioProcessor();
                    rate.setOutputSampleRateHz(16000);
                    chain.add(mono);
                    chain.add(rate);
                }
                EditedMediaItem item = new EditedMediaItem.Builder(clip(call))
                    .setRemoveVideo(true)
                    .setEffects(new Effects(chain, ImmutableList.of()))
                    .build();
                start(call, new Composition.Builder(new EditedMediaItemSequence(item)).build(), out, false);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    /** trim, speed, আওয়াজ, ratio, রং, transition, text/sticker আর animated caption সহ final video */
    @PluginMethod
    public void render(PluginCall call) {
        ui.post(() -> {
            try {
                JSArray clipSpecs = call.getArray("clips");
                if (clipSpecs != null && clipSpecs.length() > 0) {
                    renderClips(call, clipSpecs);
                    return;
                }
                float speed = call.getFloat("speed", 1f);
                float volume = call.getFloat("volume", 1f);
                String mix = plain(call.getString("audio", ""));

                List<AudioProcessor> audio = new ArrayList<>();
                if (mix.isEmpty() && volume != 1f) {
                    ChannelMixingAudioProcessor gain = new ChannelMixingAudioProcessor();
                    for (int n = 1; n <= 8; n++) {
                        try {
                            gain.putChannelMixingMatrix(ChannelMixingMatrix.create(n, n).scaleBy(volume));
                        } catch (UnsupportedOperationException ignored) {
                            // এই channel সংখ্যার default matrix নেই
                        }
                    }
                    audio.add(gain);
                }
                if (mix.isEmpty() && speed != 1f) {
                    SonicAudioProcessor sonic = new SonicAudioProcessor();
                    sonic.setSpeed(speed);
                    audio.add(sonic);
                }

                int width = call.getInt("width", 720);
                int height = call.getInt("height", 1280);
                List<Effect> video = new ArrayList<>();
                video.add(FrameDropEffect.createDefaultFrameDropEffect(call.getInt("fps", 60) / speed));
                video.add(Presentation.createForWidthAndHeight(width, height, Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP));

                float[] grade = floats(call.getArray("matrix"));
                video.add((RgbMatrix) (timeUs, useHdr) -> grade);
                if ("zoom".equals(call.getString("intro"))) video.add(zoomIn(call.getInt("introMs", 600) * 1000L * speed));

                // সব overlay speed-এর আগে, তাই সময় আসল ভিডিওর হিসাবেই থাকে
                List<TextureOverlay> overlays = new ArrayList<>();
                JSObject layers = call.getObject("layers");
                overlays.add(cueOverlay(layers, 0f, 0f));
                JSObject captions = call.getObject("captions");
                overlays.add(cueOverlay(captions, (float) captions.getDouble("x"), (float) captions.getDouble("y")));
                TextureOverlay fade = fadeOverlay(call, speed, width, height);
                if (fade != null) overlays.add(fade);
                JSObject mark = call.getObject("mark");
                if (mark != null) overlays.add(cueOverlay(mark, 0f, 0f));
                video.add(new OverlayEffect(ImmutableList.copyOf(overlays)));
                if (speed != 1f) video.add(new SpeedChangeEffect(speed));

                EditedMediaItem item = new EditedMediaItem.Builder(clip(call))
                    .setRemoveAudio(!mix.isEmpty())
                    .setEffects(new Effects(audio, video))
                    .build();
                List<EditedMediaItemSequence> sequences = new ArrayList<>();
                sequences.add(new EditedMediaItemSequence(item));
                if (!mix.isEmpty()) {
                    EditedMediaItem sound = new EditedMediaItem.Builder(MediaItem.fromUri(Uri.fromFile(new File(mix)))).build();
                    sequences.add(new EditedMediaItemSequence(sound));
                }
                Composition composition = new Composition.Builder(sequences)
                    .setHdrMode(Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_OPEN_GL)
                    .build();
                start(call, composition, new File(plain(call.getString("dst", ""))), true);
            } catch (Exception e) {
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    private void renderClips(PluginCall call, JSArray clipSpecs) throws Exception {
        float speed = call.getFloat("speed", 1f);
        float volume = call.getFloat("volume", 1f);
        String mix = plain(call.getString("audio", ""));
        int width = call.getInt("width", 720), height = call.getInt("height", 1280);
        float[] grade = floats(call.getArray("matrix"));
        List<EditedMediaItem> items = new ArrayList<>();

        for (int i = 0; i < clipSpecs.length(); i++) {
            org.json.JSONObject spec = clipSpecs.getJSONObject(i);
            String src = spec.getString("src");
            int startMs = spec.getInt("startMs"), endMs = spec.getInt("endMs");
            String intro = spec.optString("intro", "none"), outro = spec.optString("outro", "none");

            List<AudioProcessor> audio = new ArrayList<>();
            if (mix.isEmpty() && volume != 1f) {
                ChannelMixingAudioProcessor gain = new ChannelMixingAudioProcessor();
                for (int n = 1; n <= 8; n++) {
                    try { gain.putChannelMixingMatrix(ChannelMixingMatrix.create(n, n).scaleBy(volume)); }
                    catch (UnsupportedOperationException ignored) {}
                }
                audio.add(gain);
            }
            if (mix.isEmpty() && speed != 1f) {
                SonicAudioProcessor sonic = new SonicAudioProcessor();
                sonic.setSpeed(speed);
                audio.add(sonic);
            }

            List<Effect> video = new ArrayList<>();
            video.add(FrameDropEffect.createDefaultFrameDropEffect(call.getInt("fps", 60) / speed));
            int layout = "fit".equals(spec.optString("fit", "fill"))
                ? Presentation.LAYOUT_SCALE_TO_FIT
                : Presentation.LAYOUT_SCALE_TO_FIT_WITH_CROP;
            video.add(Presentation.createForWidthAndHeight(width, height, layout));
            video.add((RgbMatrix) (timeUs, useHdr) -> grade);
            org.json.JSONObject transform = spec.optJSONObject("transform");
            if (spec.has("transformMotion")) video.add(clipMotion(samples(spec.getJSONArray("transformMotion")), width / (float) height));
            else if (transform != null) video.add(clipTransform(transform, width / (float) height));
            if (i == 0 && "zoom".equals(intro)) video.add(zoomIn(call.getInt("introMs", 600) * 1000L * speed));
            // JSON design-এর zoom/shake/রং: শুধু ভিডিওতে লাগে, তার ওপরে overlay বসে
            if (spec.has("motion")) video.add(motion(samples(spec.getJSONArray("motion")), width / (float) height));
            if (spec.has("colors")) video.add(colors(samples(spec.getJSONArray("colors"))));

            List<TextureOverlay> overlays = new ArrayList<>();
            overlays.add(cueOverlay(toJSObject(spec.getJSONObject("layers")), 0f, 0f));
            JSObject captions = toJSObject(spec.getJSONObject("captions"));
            overlays.add(cueOverlay(captions, (float) captions.getDouble("x"), (float) captions.getDouble("y")));
            TextureOverlay fade = fadeOverlay(
                intro, outro, spec.optInt("introMs", call.getInt("introMs", 600)),
                spec.optInt("outroMs", call.getInt("outroMs", 600)),
                (endMs - startMs) * 1000L, speed, width, height
            );
            if (fade != null) overlays.add(fade);
            if (!spec.isNull("mark")) overlays.add(cueOverlay(toJSObject(spec.getJSONObject("mark")), 0f, 0f));
            video.add(new OverlayEffect(ImmutableList.copyOf(overlays)));
            if (speed != 1f) video.add(new SpeedChangeEffect(speed));

            EditedMediaItem item = new EditedMediaItem.Builder(clip(src, startMs, endMs))
                .setRemoveAudio(!mix.isEmpty())
                .setEffects(new Effects(audio, video))
                .build();
            items.add(item);
        }

        List<EditedMediaItemSequence> sequences = new ArrayList<>();
        sequences.add(new EditedMediaItemSequence(ImmutableList.copyOf(items)));
        if (!mix.isEmpty()) {
            EditedMediaItem sound = new EditedMediaItem.Builder(MediaItem.fromUri(Uri.fromFile(new File(mix)))).build();
            sequences.add(new EditedMediaItemSequence(sound));
        }
        Composition composition = new Composition.Builder(sequences)
            .setHdrMode(Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_OPEN_GL)
            .build();
        start(call, composition, new File(plain(call.getString("dst", ""))), true);
    }

    private JSObject toJSObject(org.json.JSONObject source) throws Exception {
        JSObject out = new JSObject();
        java.util.Iterator<String> keys = source.keys();
        while (keys.hasNext()) {
            String key = keys.next();
            out.put(key, source.get(key));
        }
        return out;
    }

    private static float[] floats(JSArray array) throws Exception {
        float[] out = new float[array.length()];
        for (int i = 0; i < out.length; i++) out[i] = (float) array.getDouble(i);
        return out;
    }

    private static float[][] samples(org.json.JSONArray list) throws Exception {
        float[][] out = new float[list.length()][];
        for (int i = 0; i < out.length; i++) {
            org.json.JSONArray row = list.getJSONArray(i);
            out[i] = new float[row.length()];
            for (int j = 0; j < out[i].length; j++) out[i][j] = (float) row.getDouble(j);
        }
        return out;
    }

    /** ms (প্রথম কলাম) অনুযায়ী ঠিক আগের sample */
    private static float[] sampleAt(float[][] list, float ms) {
        int low = 0, high = list.length - 1;
        while (low < high) {
            int mid = (low + high + 1) / 2;
            if (list[mid][0] <= ms + 1f) low = mid;
            else high = mid - 1;
        }
        return list[low];
    }

    /** [ms, scale, tx, ty, degree] */
    private MatrixTransformation motion(float[][] list, float aspect) {
        return new MatrixTransformation() {
            private long first = C.TIME_UNSET;

            @Override
            public Matrix getMatrix(long presentationTimeUs) {
                if (first == C.TIME_UNSET) first = presentationTimeUs;
                float[] s = sampleAt(list, (presentationTimeUs - first) / 1000f);
                Matrix matrix = new Matrix();
                matrix.postScale(s[1], s[1]);
                // NDC চৌকো নয়, তাই aspect ঠিক রেখে ঘোরানো; y ওপরমুখী
                matrix.postScale(aspect, 1f);
                matrix.postRotate(-s[4]);
                matrix.postScale(1f / aspect, 1f);
                matrix.postTranslate(2f * s[2], -2f * s[3]);
                return matrix;
            }
        };
    }

    private MatrixTransformation clipTransform(org.json.JSONObject spec, float aspect) {
        float scale = (float) spec.optDouble("scale", 1);
        float x = (float) spec.optDouble("x", 0);
        float y = (float) spec.optDouble("y", 0);
        float rotation = (float) spec.optDouble("rotation", 0);
        float sx = scale * (spec.optBoolean("flipX", false) ? -1 : 1);
        float sy = scale * (spec.optBoolean("flipY", false) ? -1 : 1);
        return new MatrixTransformation() {
            @Override
            public Matrix getMatrix(long presentationTimeUs) {
                Matrix matrix = new Matrix();
                matrix.postScale(sx, sy);
                matrix.postScale(aspect, 1f);
                matrix.postRotate(-rotation);
                matrix.postScale(1f / aspect, 1f);
                matrix.postTranslate(2f * x, -2f * y);
                return matrix;
            }
        };
    }

    /** [ms, scaleX, scaleY, x, y, rotation] for animated clip transforms */
    private MatrixTransformation clipMotion(float[][] list, float aspect) {
        return new MatrixTransformation() {
            private long first = C.TIME_UNSET;

            @Override
            public Matrix getMatrix(long presentationTimeUs) {
                if (first == C.TIME_UNSET) first = presentationTimeUs;
                float[] s = sampleAt(list, (presentationTimeUs - first) / 1000f);
                Matrix matrix = new Matrix();
                matrix.postScale(s[1], s[2]);
                matrix.postScale(aspect, 1f);
                matrix.postRotate(-s[5]);
                matrix.postScale(1f / aspect, 1f);
                matrix.postTranslate(2f * s[3], -2f * s[4]);
                return matrix;
            }
        };
    }

    /** [ms, 16টা matrix সংখ্যা] */
    private RgbMatrix colors(float[][] list) {
        return new RgbMatrix() {
            private long first = C.TIME_UNSET;

            @Override
            public float[] getMatrix(long presentationTimeUs, boolean useHdr) {
                if (first == C.TIME_UNSET) first = presentationTimeUs;
                return Arrays.copyOfRange(sampleAt(list, (presentationTimeUs - first) / 1000f), 1, 17);
            }
        };
    }

    /** শুরুতে একটু বড় থেকে আসল সাইজে আসা */
    private MatrixTransformation zoomIn(float durationUs) {
        return new MatrixTransformation() {
            private long first = C.TIME_UNSET;

            @Override
            public Matrix getMatrix(long presentationTimeUs) {
                if (first == C.TIME_UNSET) first = presentationTimeUs;
                float left = 1f - Math.min(1f, (presentationTimeUs - first) / durationUs);
                float scale = 1f + 0.35f * left * left * left;
                Matrix matrix = new Matrix();
                matrix.postScale(scale, scale);
                return matrix;
            }
        };
    }

    /** শুরু/শেষের fade: এক রঙের ছবি, যার স্বচ্ছতা সময়ের সাথে বদলায় */
    private TextureOverlay fadeOverlay(PluginCall call, float speed, int width, int height) {
        long lengthUs = (call.getInt("endMs", 0) - call.getInt("startMs", 0)) * 1000L;
        return fadeOverlay(call.getString("intro", "none"), call.getString("outro", "none"),
            call.getInt("introMs", 600), call.getInt("outroMs", 600), lengthUs, speed, width, height);
    }

    private TextureOverlay fadeOverlay(String intro, String outro, int introMs, int outroMs, long lengthUs, float speed, int width, int height) {
        boolean in = "black".equals(intro) || "white".equals(intro);
        boolean out = "black".equals(outro) || "white".equals(outro);
        if (!in && !out) return null;
        Bitmap black = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        black.eraseColor(Color.BLACK);
        Bitmap white = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888);
        white.eraseColor(Color.WHITE);
        float inUs = introMs * 1000f * speed;
        float outUs = outroMs * 1000f * speed;
        return new BitmapOverlay() {
            private long first = C.TIME_UNSET;

            private long time(long us) {
                if (first == C.TIME_UNSET) first = us;
                return us - first;
            }

            @Override
            public Bitmap getBitmap(long presentationTimeUs) {
                boolean ending = out && time(presentationTimeUs) > lengthUs - outUs;
                return "white".equals(ending ? outro : intro) ? white : black;
            }

            @Override
            public OverlaySettings getOverlaySettings(long presentationTimeUs) {
                long t = time(presentationTimeUs);
                float alpha = 0f;
                if (in) alpha = Math.max(alpha, 1f - t / inUs);
                if (out) alpha = Math.max(alpha, 1f - (lengthUs - t) / outUs);
                return new OverlaySettings.Builder().setAlphaScale(Math.max(0f, Math.min(1f, alpha))).build();
            }
        };
    }

    /** সময় অনুযায়ী PNG দেখায়; (x,y) = frame-এ ছবির কেন্দ্র, -1..1 */
    private BitmapOverlay cueOverlay(JSObject track, float x, float y) throws Exception {
        org.json.JSONArray cues = track.getJSONArray("cues");
        int n = cues.length();
        long[] from = new long[n];
        long[] to = new long[n];
        String[] paths = new String[n];
        for (int i = 0; i < n; i++) {
            org.json.JSONObject c = cues.getJSONObject(i);
            from[i] = c.getLong("s") * 1000;
            to[i] = c.getLong("e") * 1000;
            paths[i] = plain(c.getString("path"));
        }
        Bitmap blank = BitmapFactory.decodeFile(plain(track.getString("blank")));
        if (blank == null) throw new Exception("overlay পড়া যায়নি");
        OverlaySettings place = new OverlaySettings.Builder().setBackgroundFrameAnchor(x, y).build();
        return new BitmapOverlay() {
            private long first = C.TIME_UNSET;
            private int current = -1;
            private Bitmap bitmap = blank;

            @Override
            public Bitmap getBitmap(long presentationTimeUs) {
                if (first == C.TIME_UNSET) first = presentationTimeUs;
                long t = presentationTimeUs - first;
                int low = 0, high = from.length - 1, index = -1;
                while (low <= high) {
                    int mid = (low + high) / 2;
                    if (t < from[mid]) high = mid - 1;
                    else if (t >= to[mid]) low = mid + 1;
                    else {
                        index = mid;
                        break;
                    }
                }
                if (index != current) {
                    current = index;
                    Bitmap next = index < 0 ? blank : BitmapFactory.decodeFile(paths[index]);
                    bitmap = next == null ? blank : next;
                }
                return bitmap;
            }

            @Override
            public OverlaySettings getOverlaySettings(long presentationTimeUs) {
                return place;
            }
        };
    }

    /** UI thread থেকে ডাকতে হবে */
    private void start(PluginCall call, Composition composition, File out, boolean report) {
        if (transformer != null) {
            call.reject("busy");
            return;
        }
        Transformer t = new Transformer.Builder(getContext())
            .setVideoMimeType(MimeTypes.VIDEO_H264)
            .setAudioMimeType(MimeTypes.AUDIO_AAC)
            .addListener(new Transformer.Listener() {
                @Override
                public void onCompleted(Composition c, ExportResult result) {
                    finish();
                    JSObject res = new JSObject();
                    res.put("path", "file://" + out.getAbsolutePath());
                    call.resolve(res);
                }

                @Override
                public void onError(Composition c, ExportResult result, ExportException e) {
                    finish();
                    call.reject("Export ব্যর্থ: " + e.getErrorCodeName());
                }
            })
            .build();
        transformer = t;
        running = call;
        runningId = call.getString("id", "");
        try {
            t.start(composition, out.getAbsolutePath());
        } catch (RuntimeException e) {
            finish();
            throw e;
        }
        if (report) poll(t);
    }

    private void poll(Transformer t) {
        ui.postDelayed(() -> {
            if (transformer != t) return;
            ProgressHolder holder = new ProgressHolder();
            if (t.getProgress(holder) == Transformer.PROGRESS_STATE_AVAILABLE) {
                JSObject p = new JSObject();
                p.put("percent", holder.progress);
                notifyListeners("renderProgress", p);
            }
            poll(t);
        }, 300);
    }

    private void finish() {
        transformer = null;
        running = null;
        runningId = null;
    }

    /** চলমান export বাতিল করে */
    @PluginMethod
    public void cancel(PluginCall call) {
        ui.post(() -> {
            if (transformer != null && runningId.equals(call.getString("id", ""))) {
                transformer.cancel();
                running.reject("cancel");
                finish();
            }
            call.resolve();
        });
    }
}
