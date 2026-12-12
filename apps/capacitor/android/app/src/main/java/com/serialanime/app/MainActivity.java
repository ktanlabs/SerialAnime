package com.serialanime.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
  @Override
  public void onCreate(Bundle savedInstanceState) {
    registerPlugin(TvPlugin.class);
    super.onCreate(savedInstanceState);
  }
}