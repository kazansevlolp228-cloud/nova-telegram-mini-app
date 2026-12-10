(() => {
  const webApp = window.Telegram?.WebApp;
  const tg = webApp && (webApp.initData || (webApp.platform && webApp.platform !== "unknown"))
    ? webApp : null;
  const form = document.querySelector("#prompt-form");
  const input = document.querySelector("#prompt");
  const counter = document.querySelector("#counter");
  const status = document.querySelector("#status");
  const sendButton = document.querySelector("#send-button");
  const toast = document.querySelector("#toast");
  const searchInput = document.querySelector("#skill-search");
  const emptySearch = document.querySelector("#empty-search");
  let toastTimer;

  const themeOptions = document.querySelector("#theme-options");
  const themeStatus = document.querySelector("#theme-status");
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  const themes = { auto: "Как в Telegram", light: "Светлая", dark: "Тёмная" };
  const themeStorageKey = "nova:theme";
  let theme = "auto";
  try {
    const savedTheme = window.localStorage.getItem(themeStorageKey);
    if (Object.prototype.hasOwnProperty.call(themes, savedTheme)) theme = savedTheme;
  } catch (_) {
    // The theme is still usable in clients that disallow local storage.
  }

  if (tg) {
    tg.ready?.();
    tg.expand?.();
  }

  const renderTheme = () => {
    const automatic = tg?.colorScheme === "dark" || tg?.colorScheme === "light"
      ? tg.colorScheme : systemTheme.matches ? "dark" : "light";
    const active = theme === "auto" ? automatic : theme;
    const background = active === "dark" ? "#151320" : "#fffaf4";
    document.documentElement.dataset.theme = active;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", background);
    document.querySelectorAll('input[name="nova-theme"]').forEach((option) => {
      option.checked = option.value === theme;
    });
    document.querySelectorAll("[data-theme-summary]").forEach((element) => {
      element.textContent = themes[theme];
    });
    try {
      // The Telegram JavaScript bridge also accepts the named theme color on older clients.
      tg?.setHeaderColor?.(tg?.isVersionAtLeast?.("6.9") ? background : "bg_color");
      tg?.setBackgroundColor?.(background);
    } catch (_) {
      // The page theme works independently of the Telegram chrome.
    }
  };

  themeOptions?.addEventListener("change", (event) => {
    const choice = event.target.value;
    if (!Object.prototype.hasOwnProperty.call(themes, choice)) return;
    theme = choice;
    let saved = true;
    try {
      window.localStorage.setItem(themeStorageKey, theme);
    } catch (_) {
      saved = false;
    }
    renderTheme();
    if (themeStatus) themeStatus.textContent = saved
      ? "Тема применена и сохранена на этом устройстве."
      : "Тема применена. Этот клиент не сохраняет выбор между запусками.";
  });
  systemTheme.addEventListener?.("change", renderTheme);
  tg?.onEvent?.("themeChanged", renderTheme);
  renderTheme();

  const showToast = (message) => {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2600);
  };

  const chatTitle = document.querySelector("#chat-title");
  const chatLead = document.querySelector(".chat-intro .page-lead");
  const chatSuggestions = document.querySelector(".chat-suggestions");
  const suggestionPrefix = "У меня предложение по NOVA: ";
  const drafts = { task: "", suggestion: "" };
  let composerMode = "task";
  let returnScreen = "home";
  let enterAnimation;
  let focusTimer;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const goTo = (screenName) => {
    const target = document.querySelector(`[data-screen="${screenName}"]`);
    if (!target || target.classList.contains("active")) return;
    const previous = document.querySelector(".screen.active");
    enterAnimation?.cancel();
    window.clearTimeout(focusTimer);
    document.querySelectorAll(".screen").forEach((screen) => screen.classList.toggle("active", screen === target));
    const navScreen = screenName === "home" || screenName === "catalog" ? screenName : "";
    document.querySelectorAll(".nav-item").forEach((item) => {
      const current = item.dataset.screenLink === navScreen;
      item.classList.toggle("active", current);
      if (current) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    const bottomNav = document.querySelector(".bottom-nav");
    if (bottomNav) bottomNav.hidden = !navScreen;
    window.scrollTo({ top: 0, behavior: "instant" });
    if (!reducedMotion.matches && target.animate) {
      const forward = previous?.dataset.screen === "home" && screenName === "catalog";
      const back = previous?.dataset.screen === "catalog" && screenName === "home";
      const from = forward ? "translateX(12px)" : back ? "translateX(-12px)" : "translateY(7px)";
      enterAnimation = target.animate([{ opacity: 0, transform: from }, { opacity: 1, transform: "none" }], {
        duration: 230, easing: "cubic-bezier(.22,.7,.25,1)",
      });
    }
    if (screenName === "settings") target.querySelector("input:checked")?.focus({ preventScroll: true });
    if (screenName === "chat") {
      focusTimer = window.setTimeout(() => input?.focus({ preventScroll: true }), reducedMotion.matches ? 0 : 175);
    }
  };

  const searchSkills = () => {
    const query = searchInput?.value.trim().toLocaleLowerCase("ru-RU") || "";
    const groups = [...document.querySelectorAll(".skill-group")];
    let visibleCount = 0;
    groups.forEach((group) => {
      const visible = group.textContent.toLocaleLowerCase("ru-RU").includes(query);
      group.hidden = !visible;
      if (visible) visibleCount += 1;
    });
    if (emptySearch) emptySearch.hidden = visibleCount > 0;
  };

  const updateCounter = () => {
    if (counter && input) counter.textContent = `${input.value.length} / 2000`;
  };

  document.querySelectorAll("[data-screen-link]").forEach((button) => {
    button.addEventListener("click", (event) => {
      if (button.tagName === "A") event.preventDefault();
      goTo(button.dataset.screenLink);
    });
  });

  const openComposer = (mode = "task", preset) => {
    if (!input) return;
    const origin = document.querySelector(".screen.active")?.dataset.screen;
    if (origin && origin !== "chat") returnScreen = origin;
    drafts[composerMode] = input.value;
    composerMode = mode;
    const suggestion = mode === "suggestion";
    input.value = preset ?? drafts[mode];
    input.placeholder = suggestion
      ? "Например: добавь шаблон для планирования недели…"
      : "Расскажи NOVA, что нужно сделать…";
    if (chatTitle) chatTitle.textContent = suggestion ? "Что добавить в NOVA?" : "Чем помочь?";
    if (chatLead) chatLead.textContent = suggestion
      ? "Напиши идею или подскажи, чего не хватает. Она отправится в твой чат с NOVA только после нажатия «Отправить»."
      : "Опиши задачу своими словами. Ответ появится в этом Telegram-чате.";
    if (chatSuggestions) chatSuggestions.hidden = suggestion;
    if (status) {
      status.classList.remove("error");
      status.textContent = tg
        ? (suggestion ? "Пока это черновик. Отправка не создаёт заявку в поддержку." : "Уточни запрос или отправь его NOVA — ответ придёт в Telegram.")
        : "Демо-режим: для отправки открой Mini App через Telegram.";
    }
    if (sendButton) sendButton.disabled = false;
    updateCounter();
    goTo("chat");
    if (origin === "chat") input.focus({ preventScroll: true });
  };

  document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => openComposer("task", button.dataset.prompt || ""));
  });

  searchInput?.addEventListener("input", searchSkills);

  document.querySelectorAll("[data-filter]").forEach((chip) => {
    chip.addEventListener("click", () => {
      document.querySelectorAll("[data-filter]").forEach((item) => item.classList.toggle("selected", item === chip));
      document.querySelectorAll(".tool-card[data-category]").forEach((card) => {
        card.hidden = chip.dataset.filter !== "all" && card.dataset.category !== chip.dataset.filter;
      });
    });
  });

  document.querySelector("[data-scroll-tools]")?.addEventListener("click", () => {
    document.querySelector("#tool-grid")?.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  document.querySelectorAll("[data-action]").forEach((button) => {
    button.addEventListener("click", () => {
      switch (button.dataset.action) {
        case "start":
          openComposer();
          break;
        case "new-project":
          openComposer("task", "Помоги начать новый проект. Сначала уточни его цель и предложи первые шаги.");
          break;
        case "close-composer":
          goTo(returnScreen);
          break;
        case "suggest":
          openComposer("suggestion");
          break;
        case "search":
          goTo("catalog");
          window.setTimeout(() => searchInput?.focus({ preventScroll: true }), 160);
          break;
        case "all-projects":
          showToast("Это примеры. История запросов доступна в чате с NOVA.");
          break;
        case "notifications":
          showToast("Пока новых уведомлений нет.");
          break;
        case "settings":
        case "profile-settings":
        case "theme":
          goTo("settings");
          break;
        case "about":
          showToast("NOVA Mini App · идеи и планы в Telegram");
          break;
        case "services-info":
          showToast("Внешние сервисы пока не подключены.");
          break;
        default:
          break;
      }
    });
  });

  const telegramUser = tg?.initDataUnsafe?.user;
  if (telegramUser?.first_name) {
    const displayName = telegramUser.first_name.trim().split(/\s+/)[0];
    const greeting = document.querySelector("#greeting-name");
    const initial = displayName.slice(0, 1).toLocaleUpperCase("ru-RU");
    const greetingPerson = document.querySelector("#greeting-person");
    if (greeting && greetingPerson && telegramUser.first_name?.trim()) {
      greeting.textContent = telegramUser.first_name.trim();
      greetingPerson.hidden = false;
    }
    document.querySelectorAll("#avatar-initial, #profile-initial").forEach((node) => { node.textContent = initial; });
    const handle = document.querySelector("#profile-handle");
    if (handle) handle.textContent = telegramUser.username ? `@${telegramUser.username}` : "Личное пространство NOVA";
  }

  if (input) input.addEventListener("input", updateCounter);

  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    const draft = input?.value.trim() || "";
    const suggestion = composerMode === "suggestion";
    if (!draft) {
      if (status) {
        status.textContent = "Напиши, с чем помочь NOVA.";
        status.classList.add("error");
      }
      input?.focus();
      return;
    }

    const prompt = suggestion ? suggestionPrefix + draft : draft;
    const payload = JSON.stringify({ version: 1, action: "ask", prompt });
    if (prompt.length > 2000 || new TextEncoder().encode(payload).length > 4096) {
      if (status) {
        status.textContent = "Сообщение слишком длинное для Telegram. Сократи текст.";
        status.classList.add("error");
      }
      return;
    }

    if (!tg) {
      if (status) status.textContent = "Демо-режим: запрос не отправлен. Открой NOVA через Telegram.";
      showToast("Для отправки открой Mini App из Telegram.");
      return;
    }

    try {
      tg.sendData(payload);
      drafts[composerMode] = "";
      if (input) input.value = "";
      updateCounter();
      if (status) {
        status.classList.remove("error");
        status.textContent = suggestion ? "Предложение отправлено в чат с NOVA." : "Запрос отправлен. Ответ NOVA появится в этом Telegram-чате.";
      }
      if (sendButton) sendButton.disabled = true;
    } catch (_) {
      if (status) {
        status.textContent = "Не удалось отправить запрос. Закрой Mini App и открой её снова.";
        status.classList.add("error");
      }
    }
  });

  updateCounter();
})();
