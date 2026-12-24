// 发布构建会覆盖这个值；Web/PWA 同源部署时保持空字符串即可。
// 不要在这里放临时隧道或测试环境地址。
window.HABITPET_API_BASE = '';
// v12.5：发布链接需带 sharecode（网关对不带码的请求返回 403 HTML）。
// 浏览器版留空——前端会自动从当前地址栏的 ?sharecode= 读取，家长用带码链接打开即可。
// APK 版由 build_apk.sh 用 webview-apk/runtime-config.injected.js 覆盖成本地壳所需的固定值。
window.HABITPET_SHARE_CODE = '';
