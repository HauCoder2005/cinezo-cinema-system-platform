// Tooltip cho mọi phần tử có data-tip (điểm trên đường, hàng trong biểu đồ quả tạ).
(() => {
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.hidden = true;
  tip.setAttribute("role", "tooltip");
  document.body.append(tip);

  const place = (x, y) => {
    const pad = 14;
    const right = x + pad + tip.offsetWidth > window.innerWidth;
    tip.style.left = `${right ? x - pad - tip.offsetWidth : x + pad}px`;
    tip.style.top = `${y + pad}px`;
  };

  document.addEventListener("pointerover", (event) => {
    const target = event.target.closest("[data-tip]");
    if (!target) {
      tip.hidden = true;
      return;
    }
    tip.textContent = target.dataset.tip;
    tip.hidden = false;
    place(event.clientX, event.clientY);
  });
  document.addEventListener("pointermove", (event) => {
    if (!tip.hidden) place(event.clientX, event.clientY);
  });
  document.addEventListener("pointerleave", () => {
    tip.hidden = true;
  });
})();

// Chọn lần chạy và chuyển tab; nhớ lựa chọn qua lần tự tải lại (localStorage, bỏ qua nếu bị chặn).
(() => {
  const store = {
    get: (key) => { try { return localStorage.getItem(key); } catch { return null; } },
    set: (key, value) => { try { localStorage.setItem(key, value); } catch { /* bỏ qua */ } },
  };
  const select = document.getElementById("run-select");
  const views = [...document.querySelectorAll(".run-view")];

  const showTab = (view, key) => {
    const tabs = [...view.querySelectorAll(".tab")];
    const target = tabs.find((tab) => tab.dataset.tab === key) ? key : tabs[0]?.dataset.tab;
    tabs.forEach((tab) => tab.setAttribute("aria-selected", String(tab.dataset.tab === target)));
    view.querySelectorAll(".tab-panel").forEach((p) => { p.hidden = p.dataset.tab !== target; });
    store.set("cinezo-tab", target);
  };
  const showRun = (date) => {
    const match = views.find((v) => v.dataset.run === date) ? date : views[0]?.dataset.run;
    views.forEach((v) => { v.hidden = v.dataset.run !== match; });
    if (select) select.value = match;
    store.set("cinezo-run", match);
    const view = views.find((v) => v.dataset.run === match);
    if (view) showTab(view, store.get("cinezo-tab"));
  };

  views.forEach((view) =>
    view.querySelectorAll(".tab").forEach((tab) =>
      tab.addEventListener("click", () => showTab(view, tab.dataset.tab)),
    ),
  );
  select?.addEventListener("change", () => showRun(select.value));
  showRun(store.get("cinezo-run"));
})();
