package com.serialanime.app;

import android.content.pm.PackageManager;
import android.content.res.Configuration;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "Tv")
public class TvPlugin extends Plugin {
  @PluginMethod
  public void isTv(PluginCall call) {
    boolean isTv = false;
    try {
      PackageManager pm = getContext().getPackageManager();
      if (pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK)) {
        isTv = true;
      }
      Configuration cfg = getContext().getResources().getConfiguration();
      if ((cfg.uiMode & Configuration.UI_MODE_TYPE_MASK) == Configuration.UI_MODE_TYPE_TELEVISION) {
        isTv = true;
      }
    } catch (Exception ignored) {
      // Keep the default (non-TV) answer when detection fails.
    }
    JSObject ret = new JSObject();
    ret.put("isTv", isTv);
    call.resolve(ret);
  }
}