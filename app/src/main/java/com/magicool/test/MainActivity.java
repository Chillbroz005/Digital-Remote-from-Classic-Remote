package com.magicool.test;

import android.app.Activity;
import android.hardware.ConsumerIrManager;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import org.json.JSONArray;

public class MainActivity extends Activity {
    private ConsumerIrManager ir;
    private WebView webView;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        ir = (ConsumerIrManager) getSystemService(CONSUMER_IR_SERVICE);

        webView = new WebView(this);
        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setBlockNetworkLoads(true);
        webView.addJavascriptInterface(this, "IR");
        webView.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(insets.getSystemWindowInsetLeft(), insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(), insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        setContentView(webView);
        webView.loadUrl("file:///android_asset/index.html");
    }

    @JavascriptInterface
    public void setSweepActive(boolean active) {
        runOnUiThread(() -> webView.setKeepScreenOn(active));
    }

    private boolean available() {
        return ir != null && ir.hasIrEmitter();
    }

    @JavascriptInterface
    public String diagnostics() {
        try {
            if (!available()) return "Android reports no consumer IR emitter.";

            ConsumerIrManager.CarrierFrequencyRange[] ranges = ir.getCarrierFrequencies();
            if (ranges == null || ranges.length == 0) {
                return "IR emitter detected. Android did not report carrier ranges.";
            }
            StringBuilder result = new StringBuilder("IR emitter detected. Carrier ranges (Hz): ");
            for (int index = 0; index < ranges.length; index++) {
                if (index > 0) result.append(", ");
                result.append(ranges[index].getMinFrequency()).append("–")
                        .append(ranges[index].getMaxFrequency());
            }
            return result.toString();
        } catch (RuntimeException error) {
            return "IR hardware query failed: " + error;
        }
    }

    @JavascriptInterface
    public String carrierRanges() {
        try {
            if (!available()) return "null";

            JSONArray result = new JSONArray();
            ConsumerIrManager.CarrierFrequencyRange[] ranges = ir.getCarrierFrequencies();
            if (ranges != null) {
                for (ConsumerIrManager.CarrierFrequencyRange range : ranges) {
                    result.put(new JSONArray().put(range.getMinFrequency()).put(range.getMaxFrequency()));
                }
            }
            return result.toString();
        } catch (RuntimeException error) {
            return "null";
        }
    }

    @JavascriptInterface
    public String send(int hz, String json) {
        try {
            if (!available()) return "IR emitter unavailable.";

            ConsumerIrManager.CarrierFrequencyRange[] ranges = ir.getCarrierFrequencies();
            if (ranges != null && ranges.length > 0) {
                boolean supported = false;
                for (ConsumerIrManager.CarrierFrequencyRange range : ranges) {
                    supported |= hz >= range.getMinFrequency() && hz <= range.getMaxFrequency();
                }
                if (!supported) return "Android does not report support for " + hz + " Hz.";
            }

            JSONArray durations = new JSONArray(json);
            if (durations.length() == 0) return "Empty IR pattern.";
            int[] pattern = new int[durations.length()];
            long total = 0;
            for (int index = 0; index < pattern.length; index++) {
                pattern[index] = durations.getInt(index);
                if (pattern[index] <= 0) return "Invalid IR duration.";
                total += pattern[index];
            }
            if (total >= 2_000_000) return "IR pattern reaches Android's two-second limit.";
            ir.transmit(hz, pattern);
            return "";
        } catch (Exception error) {
            return "IR transmission failed: " + error;
        }
    }
}
