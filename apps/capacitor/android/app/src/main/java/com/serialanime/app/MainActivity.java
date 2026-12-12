package com.serialanime.app;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void registerPlugins(Bridge bridge) {
    super.registerPlugins(bridge);
    bridge.registerPlugin(TvPlugin.class);
  }
}