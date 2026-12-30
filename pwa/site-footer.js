(function () {
  "use strict";
  // The modal isolates bubbling events from editor shortcuts. Guard navigation first.
  document.addEventListener("click", (event) => {
    const link = event.target.closest('.site-legal a, .site-feedback, a[data-bfv="feedback"]');
    if (
      !link ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    if (
      window.beadPlayground?.getDiagnostics().unsaved &&
      !window.confirm(
        window.ForgeLanguage.tr("离开点灯匣？当前作品有未保存为JSON的改动。取消后可先保存；参考图不会随暂存保留。"),
      )
    )
      event.preventDefault();
  }, { capture: true });

  // Keep the original controls until the complete, local visitor UI is ready.
  const host = document.getElementById("visitor-tools");
  const share = document.getElementById("headerShare");
  const gift = document.querySelector(".site-feedback");
  const offline = document.querySelector(".pwa-panel");
  if (!host || !share || !gift || !document.getElementById("visitor-style")?.sheet)
    return;
  const language = window.ForgeLanguage;
  const tools = window.BrothforgeVisitor?.mount(host, {
    lang: language.current,
    dark: true,
    share: () => share.click(),
    get feedback() { return gift.href; },
    rows: [{
      id: "language", type: "action", label: ["语言", "Language"],
      run: () => language.toggle(),
    }, ...(offline ? [{
      id: "install",
      type: "action",
      label: ["安装与离线", "Install & offline"],
      value: ["查看", "View"],
      run() {
        document.getElementById("headerExport")?.click();
        offline.open = true;
        offline.querySelector("summary")?.focus();
        offline.scrollIntoView({ block: "nearest" });
      },
    }] : [])],
  });
  if (!tools) return;
  language.onChange(() => tools.refresh());
  share.hidden = gift.hidden = true;
  host.hidden = false;
  document.getElementById("shareDialog")?.addEventListener("close", () => {
    host.querySelector('[data-bfv="settings"]')?.focus({ preventScroll: true });
  });
})();
