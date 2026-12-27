package com.zjh.wordduel;

import android.app.Activity;
import android.os.Bundle;
import android.graphics.Color;
import android.view.View;
import android.view.WindowManager;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public class MainActivity extends Activity {
    // 游戏服务器部署在用户自己的 VPS（阿里云香港）上
    private static final String GAME_URL = "http://YOUR_SERVER_IP:3002/";
    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setTextZoom(100); // 不跟随系统大字体缩放，防止界面溢出屏幕
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame()) {
                    String html = "<html><head><meta charset='utf-8'>"
                        + "<meta name='viewport' content='width=device-width,initial-scale=1'></head>"
                        + "<body style='font-family:sans-serif;text-align:center;padding:60px 24px;background:#87c5eb;color:#123'>"
                        + "<div style='font-size:56px'>⭐</div><h2>单词对决暂时连不上</h2>"
                        + "<p>检查一下网络，或者等一会儿再试。</p>"
                        + "<button onclick=\"location.href='" + GAME_URL + "'\" "
                        + "style='font-size:18px;padding:13px 34px;border:none;border-radius:14px;"
                        + "background:#ff6e40;color:#fff;font-weight:bold'>重新连接</button></body></html>";
                    view.loadDataWithBaseURL(null, html, "text/html", "utf-8", null);
                }
            }
        });
        setContentView(web);
        // 状态栏/导航栏与页面同色系，去掉顶部黑边
        getWindow().setStatusBarColor(Color.rgb(207, 226, 242));
        getWindow().setNavigationBarColor(Color.rgb(233, 226, 239));
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
            | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        web.loadUrl(GAME_URL);
    }

    @Override
    protected void onPause() { super.onPause(); if (web != null) web.onPause(); }
    @Override
    protected void onResume() { super.onResume(); if (web != null) web.onResume(); }
    @Override
    protected void onDestroy() { if (web != null) web.destroy(); super.onDestroy(); }
}
