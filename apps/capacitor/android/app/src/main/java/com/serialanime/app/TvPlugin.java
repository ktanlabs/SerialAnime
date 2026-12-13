package com.serialanime.app;

import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.os.Build;
import android.util.DisplayMetrics;
import android.util.Log;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Tv")
public class TvPlugin extends Plugin {
  private static final String TAG = "SerialAnimeTv";

  @PluginMethod
  public void isTv(PluginCall call) {
    boolean isTv = false;
    try {
      PackageManager pm = getContext().getPackageManager();
      if (pm != null) {
        if (pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK)) isTv = true;
        // Televizyonlarda dokunmatik ekran genellikle yoktur.
        if (!pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN)) isTv = true;
      }

      Configuration cfg = getContext().getResources().getConfiguration();
      if (cfg != null) {
        int type = cfg.uiMode & Configuration.UI_MODE_TYPE_MASK;
        if (type == Configuration.UI_MODE_TYPE_TELEVISION) isTv = true;
      }

      // Ekran boyutu: TV'ler genellikle >= 960dp geniş.
      try {
        DisplayMetrics dm = getContext().getResources().getDisplayMetrics();
        if (dm != null && dm.widthPixels >= 1280) {
          // Dokunmatik cihaz değilse (TV) say.
          if (pm == null || !pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN)) {
            isTv = true;
          }
        }
      } catch (Exception ignored) {
        /* no-op */
      }

      // Model/üretici/ürün adlarında TV geçiyorsa.
      String[] tokens = {
        Build.MODEL, Build.MANUFACTURER, Build.BRAND, Build.DEVICE, Build.PRODUCT,
      };
      for (String t : tokens) {
        if (t == null) continue;
        String v = t.toLowerCase();
        if (v.contains("tv") || v.contains("bravia") || v.contains("aft")
            || v.contains("googletv") || v.contains("shield") || v.contains("chromecast")) {
          isTv = true;
        }
      }
    } catch (Exception e) {
      Log.e(TAG, "isTv detection failed", e);
    }
    Log.i(TAG, "isTv=" + isTv);
    JSObject ret = new JSObject();
    ret.put("isTv", isTv);
    call.resolve(ret);
  }
}