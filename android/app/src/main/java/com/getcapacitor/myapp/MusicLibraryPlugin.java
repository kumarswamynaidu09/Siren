package com.getcapacitor.myapp;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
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
import java.io.IOException;

/**
 * Lists the music Android has already indexed. Songs are returned as content:// addresses that the
 * WebView streams directly, so the app never needs its own copy.
 */
@CapacitorPlugin(
    name = "MusicLibrary",
    permissions = {
        @Permission(alias = MusicLibraryPlugin.AUDIO, strings = { Manifest.permission.READ_MEDIA_AUDIO }),
        @Permission(alias = MusicLibraryPlugin.STORAGE, strings = { Manifest.permission.READ_EXTERNAL_STORAGE })
    }
)
public class MusicLibraryPlugin extends Plugin {

    static final String AUDIO = "audio";
    static final String STORAGE = "storage";

    private static final int ARTWORK_SIZE = 512;
    private static final int ARTWORK_QUALITY = 85;

    /** Android 13 replaced general storage access with one permission per media type. */
    private static String requiredPermission() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU ? AUDIO : STORAGE;
    }

    @PluginMethod
    public void scan(PluginCall call) {
        if (getPermissionState(requiredPermission()) == PermissionState.GRANTED) {
            listSongs(call);
        } else {
            requestPermissionForAlias(requiredPermission(), call, "onPermissionResult");
        }
    }

    @PermissionCallback
    private void onPermissionResult(PluginCall call) {
        if (getPermissionState(requiredPermission()) == PermissionState.GRANTED) {
            listSongs(call);
        } else {
            call.reject("Siren needs access to your music. You can allow it in Android's app settings.");
        }
    }

    private void listSongs(PluginCall call) {
        // Permission results arrive on the main thread, and large libraries take a while to read.
        getBridge().execute(() -> {
            try {
                JSObject result = new JSObject();
                result.put("songs", querySongs());
                call.resolve(result);
            } catch (RuntimeException e) {
                call.reject("Could not read the music on this phone.", e);
            }
        });
    }

    private JSArray querySongs() {
        boolean hasRelativePath = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q;
        Uri collection = MediaStore.Audio.Media.EXTERNAL_CONTENT_URI;
        String pathColumn = hasRelativePath ? MediaStore.Audio.Media.RELATIVE_PATH : MediaStore.Audio.Media.DATA;
        String[] columns = {
            MediaStore.Audio.Media._ID,
            MediaStore.Audio.Media.DISPLAY_NAME,
            MediaStore.Audio.Media.TITLE,
            MediaStore.Audio.Media.ARTIST,
            MediaStore.Audio.Media.ALBUM,
            MediaStore.Audio.Media.ALBUM_ID,
            MediaStore.Audio.Media.DURATION,
            MediaStore.Audio.Media.SIZE,
            MediaStore.Audio.Media.MIME_TYPE,
            pathColumn
        };
        String onlyMusic = MediaStore.Audio.Media.IS_MUSIC + " != 0";
        String newestFirst = MediaStore.Audio.Media.DATE_ADDED + " DESC";

        JSArray songs = new JSArray();
        ContentResolver resolver = getContext().getContentResolver();
        try (Cursor cursor = resolver.query(collection, columns, onlyMusic, null, newestFirst)) {
            while (cursor != null && cursor.moveToNext()) {
                String path = cursor.getString(9);
                JSObject song = new JSObject();
                song.put("uri", ContentUris.withAppendedId(collection, cursor.getLong(0)).toString());
                song.put("name", cursor.getString(1));
                song.put("title", cursor.getString(2));
                song.put("artist", knownOrNull(cursor.getString(3)));
                song.put("album", knownOrNull(cursor.getString(4)));
                song.put("albumId", cursor.getString(5));
                song.put("durationMs", cursor.getLong(6));
                song.put("size", cursor.getLong(7));
                song.put("type", cursor.getString(8));
                song.put("path", hasRelativePath ? withoutTrailingSlash(path) : new File(path).getParent());
                songs.put(song);
            }
        }
        return songs;
    }

    private static String knownOrNull(String value) {
        return "<unknown>".equals(value) ? null : value;
    }

    private static String withoutTrailingSlash(String path) {
        return path != null && path.endsWith("/") ? path.substring(0, path.length() - 1) : path;
    }

    @PluginMethod
    public void artwork(PluginCall call) {
        String uri = call.getString("uri");
        if (uri == null) {
            call.reject("A uri is required.");
            return;
        }
        JSObject result = new JSObject();
        byte[] image = readArtwork(Uri.parse(uri));
        if (image != null) {
            result.put("image", Base64.encodeToString(image, Base64.NO_WRAP));
        }
        call.resolve(result);
    }

    /** Returns null when the song has no artwork, which both APIs report by failing. */
    private byte[] readArtwork(Uri uri) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            try {
                Size size = new Size(ARTWORK_SIZE, ARTWORK_SIZE);
                Bitmap bitmap = getContext().getContentResolver().loadThumbnail(uri, size, null);
                ByteArrayOutputStream jpeg = new ByteArrayOutputStream();
                bitmap.compress(Bitmap.CompressFormat.JPEG, ARTWORK_QUALITY, jpeg);
                bitmap.recycle();
                return jpeg.toByteArray();
            } catch (IOException e) {
                return null;
            }
        }
        MediaMetadataRetriever retriever = new MediaMetadataRetriever();
        try {
            retriever.setDataSource(getContext(), uri);
            return retriever.getEmbeddedPicture();
        } catch (RuntimeException e) {
            return null;
        } finally {
            try {
                retriever.release();
            } catch (IOException ignored) {
                // Nothing is left to clean up.
            }
        }
    }
}
