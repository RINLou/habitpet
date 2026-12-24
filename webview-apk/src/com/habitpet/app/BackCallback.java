package com.habitpet.app;

import android.webkit.ValueCallback;

// 顶层类 + 原始类型实现 ValueCallback：规避 JDK 21 javac 为泛型桥接方法写入
// MethodParameters(<no name>) 导致旧版 d8 3.3.20 触发 NullPointerException 的缺陷。
@SuppressWarnings({"unchecked", "rawtypes"})
final class BackCallback implements ValueCallback {
    private final MainActivity act;

    BackCallback(MainActivity a) {
        this.act = a;
    }

    @Override
    public void onReceiveValue(Object raw) {
        if (act.isFinishing() || act.isDestroyed()) return;
        String value = raw instanceof String ? (String) raw : null;
        if ("true".equals(value)) return;
        if (act.webView != null && act.webView.canGoBack()) act.webView.goBack();
        else act.finish();
    }
}
