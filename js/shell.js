/* App shell: icons, sidebar, dropdowns and light/dark mode. Display only, no data logic. */
(function () {
  const paths = {
    home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    grid: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
    tag: '<path d="M3 12V3h9l9 9-9 9zM8 8h.01"/>',
    cart: '<path d="M2 3h3l2.5 12h11l2.5-8H6M9 20h.01M18 20h.01"/>',
    heart: '<path d="M12 20S3 14.5 3 8.5A4.5 4.5 0 0112 6a4.5 4.5 0 019 2.5C21 14.5 12 20 12 20z"/>',
    chat: '<path d="M4 4h16v12H9l-5 4z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-6 8-6s7 1.5 8 6"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.5-4 3-5.5 7-5.5s6.5 1.5 7 5.5M16 5a3.500 3.500 0 010 7M18 14.500c2.500.5 3.700 2.500 4 5.500"/>',
    crown: '<path d="M3 7l4.500 4L12 5l4.500 6L21 7l-2 12H5z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    bell: '<path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    pin: '<path d="M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.500"/>',
    box: '<path d="M12 3l9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.500 9.500h4a1.500 1.500 0 010 3h-3a1.500 1.500 0 000 3h4"/>',
    image: '<path d="M3 5h18v14H3zM3 16l5-5 5 5 3-3 5 5M9 9h.01"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.900 4.900L7 7M17 17l2.100 2.100M2 12h3M19 12h3M4.900 19.100L7 17M17 7l2.100-2.100"/>',
    money: '<path d="M3 6h18v12H3zM12 9.500a2.500 2.500 0 100 5 2.500 2.500 0 000-5zM6 12h.01M18 12h.01"/>',
    lock: '<path d="M5 11h14v10H5zM8 11V7a4 4 0 018 0v4"/>',
    card: '<path d="M3 5h18v14H3zM3 10h18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
    logout: '<path d="M10 4H4v16h6M15 8l4 4-4 4M19 12H9"/>',
    store: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6zM9 20v-6h6v6"/>'
  };

  const root = document.documentElement;
  const remember = (k, val) => { try { localStorage.setItem(k, val); } catch {} };
  const recall = (k) => { try { return localStorage.getItem(k); } catch { return null; } };

  const Shell = {
    icon(name) {
      return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${paths[name] || ""}</svg>`;
    },
    hydrate(scope = document) {
      scope.querySelectorAll("i[data-icon]").forEach((el) => (el.outerHTML = Shell.icon(el.dataset.icon)));
    },
    closeDrawer() { root.classList.remove("drawer-open"); },
    toggleSidebar() {
      if (window.matchMedia("(min-width: 1024px)").matches) {
        const collapsed = root.classList.toggle("sidebar-collapsed");
        remember("kds_sidebar", collapsed ? "collapsed" : "open");
      } else {
        root.classList.toggle("drawer-open");
      }
    },
    toggleTheme() {
      const light = root.classList.toggle("light");
      remember("kds_theme", light ? "light" : "dark");
    },
    closeMenus(except) {
      document.querySelectorAll(".menu-panel").forEach((p) => { if (p !== except) p.hidden = true; });
    },
    setActive(el) {
      document.querySelectorAll(".side-nav .nav-item.active").forEach((n) => n.classList.remove("active"));
      el.classList.add("active");
    }
  };
  window.Shell = Shell;

  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("[data-menu]");
    if (trigger) {
      const panel = trigger.parentElement.querySelector(".menu-panel");
      Shell.closeMenus(panel);
      panel.hidden = !panel.hidden;
      return;
    }
    Shell.closeMenus();

    const group = e.target.closest("[data-group]");
    if (group) {
      root.classList.remove("sidebar-collapsed");
      const open = group.getAttribute("aria-expanded") !== "true";
      group.setAttribute("aria-expanded", open);
      document.getElementById(group.dataset.group).hidden = !open;
      return;
    }
    const item = e.target.closest(".side-nav .nav-item");
    if (item) {
      if (item.hasAttribute("data-nav")) Shell.setActive(item);
      Shell.closeDrawer();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { Shell.closeDrawer(); Shell.closeMenus(); }
  });

  document.addEventListener("DOMContentLoaded", () => {
    if (recall("kds_sidebar") === "collapsed") root.classList.add("sidebar-collapsed");
    Shell.hydrate();
    // Swap icon placeholders in anything the feature scripts render later
    new MutationObserver((list) => {
      if (list.some((m) => m.addedNodes.length) && document.querySelector("i[data-icon]")) Shell.hydrate();
    }).observe(document.body, { childList: true, subtree: true });
  });
})();
