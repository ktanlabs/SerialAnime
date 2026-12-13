package com.serialanime.app;

import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.os.Build;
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
      if (pm != null && pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK)) {
        isTv = true;
      }
      Configuration cfg = getContext().getResources().getConfiguration();
      if (cfg != null) {
        int type = cfg.uiMode & Configuration.UI_MODE_TYPE_MASK;
        if (type == Configuration.UI_MODE_TYPE_TELEVISION) {
          isTv = true;
        }
      }
      String model = Build.MODEL == null ? "" : Build.MODEL.toLowerCase();
      String manufacturer = Build.MANUFACTURER == null ? "" : Build.MANUFACTURER.toLowerCase();
      if (model.contains("tv") || manufacturer.contains("tv")) {
        isTv = true;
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