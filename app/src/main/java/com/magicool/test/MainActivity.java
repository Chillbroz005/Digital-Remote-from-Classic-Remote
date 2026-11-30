package com.magicool.test;
import android.app.Activity;import android.os.Bundle;import android.hardware.ConsumerIrManager;import android.webkit.*;import org.json.JSONArray;
public class MainActivity extends Activity {
 ConsumerIrManager ir;
 @Override public void onCreate(Bundle b){super.onCreate(b);ir=(ConsumerIrManager)getSystemService(CONSUMER_IR_SERVICE);WebView w=new WebView(this);w.getSettings().setJavaScriptEnabled(true);w.getSettings().setAllowFileAccess(false);w.addJavascriptInterface(this,"IR");setContentView(w);w.loadUrl("file:///android_asset/index.html");}
 @JavascriptInterface public boolean available(){return ir!=null&&ir.hasIrEmitter();}
 @JavascriptInterface public String send(int hz,String json){try{if(!available())return "IR emitter unavailable";JSONArray a=new JSONArray(json);int[] p=new int[a.length()];long total=0;for(int i=0;i<p.length;i++){p[i]=a.getInt(i);if(p[i]<=0)return "Invalid pulse";total+=p[i];}if(total>2000000)return "Pattern too long";ir.transmit(hz,p);return "Signal sent; check AC response";}catch(Exception e){return e.toString();}}
}