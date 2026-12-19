const tg = window.Telegram?.WebApp;
const API_URL = window.ALTERA_API_URL ||
  "https://bot-1789213141-7968-kaydzhe-mind.bothost.tech";
const lootboxDemoMode = new URLSearchParams(window.location.search).get("demo") === "1";
const $ = (id) => document.getElementById(id);
const catalogNode = $("catalog");
const statusNode = $("status");
const checkoutNode = $("checkout");
const quantityNode = $("quantity");
let categories = [];
let activeStoryCategory = "all";
let cart = loadCart();
let selected = null;
let quantity = 1;
let currentProductId = null;
let checkoutMode = "single";
let activePromo = null;
let depositProvider = "cryptobot";
let depositPollTimer = null;
let previousCartCount = 0;
let pendingPayment = null;
let favoriteItems = [];
let checkoutReturnFocus = null;
let purchasePollTimer = null;
let purchaseExpiryTimer = null;
let currentBalance = null;
let currentHistoryTab = "purchases";
let withdrawProvider = "";
let walletAddressValidationSequence = 0;
let checkoutRequestKey = null;
let xrocketChoice = null;
let toastTimeout = null;
let toastRemovalTimeout = null;
let balanceSheetAmount = 0;
let balanceSheetPollTimer = null;
let balanceSheetContext = "profile";
let currentReferrals = {};
let lootboxCatalog = [];
let lootboxCatalogLoaded = false;
let lootboxRevealTimer = null;
let lootboxResultTrigger = null;
let lootboxOpening = false;
let pullRefreshStartY = 0;
let pullRefreshDistance = 0;
let pullRefreshActive = false;

function disableTelegramVerticalSwipes() {
  tg?.disableVerticalSwipes?.();
  tg?.setSwipeBehavior?.({ allow_vertical_swipe: false });
}
disableTelegramVerticalSwipes();
tg?.ready();
tg?.expand();
disableTelegramVerticalSwipes();
tg?.onEvent?.("viewportChanged", disableTelegramVerticalSwipes);
tg?.setHeaderColor?.("#17212B");
tg?.setBackgroundColor?.("#17212B");
function syncTelegramSafeAreas() {
  const safeArea = tg?.safeAreaInset || {};
  const contentSafeArea = tg?.contentSafeAreaInset || {};
  const fullscreenInset = tg?.isFullscreen && !(Number(contentSafeArea.top) > 0) ? 44 : 0;
  const inset = (name) => Math.max(
    Number(safeArea[name]) || 0,
    Number(contentSafeArea[name]) || 0,
  );

  document.documentElement.classList.toggle("telegram-fullscreen", Boolean(tg?.isFullscreen));
  document.documentElement.style.setProperty("--tg-safe-area-top", `${inset("top") + fullscreenInset}px`);
  document.documentElement.style.setProperty("--tg-safe-area-right", `${inset("right")}px`);
  document.documentElement.style.setProperty("--tg-safe-area-bottom", `${inset("bottom")}px`);
  document.documentElement.style.setProperty("--tg-safe-area-left", `${inset("left")}px`);
}
syncTelegramSafeAreas();
tg?.onEvent?.("safeAreaChanged", syncTelegramSafeAreas);
tg?.onEvent?.("contentSafeAreaChanged", syncTelegramSafeAreas);
tg?.onEvent?.("fullscreenChanged", syncTelegramSafeAreas);

function initPullToRefresh() {
  const indicator = $("pull-refresh");
  const maxDistance = 88;

  document.addEventListener("touchstart", (event) => {
    const activeView = document.querySelector(".view.active-view");
    if (!activeView || !["catalog-view", "profile-view"].includes(activeView.id) || window.scrollY > 2) return;
    pullRefreshStartY = event.touches[0].clientY;
    pullRefreshActive = true;
  }, { passive: true });

  document.addEventListener("touchmove", (event) => {
    if (!pullRefreshActive) return;
    const distance = Math.max(0, event.touches[0].clientY - pullRefreshStartY);
    if (!distance) return;
    event.preventDefault();
    pullRefreshDistance = Math.min(maxDistance, distance * .55);
    indicator.classList.add("is-visible");
    indicator.style.setProperty("--pull-distance", `${pullRefreshDistance}px`);
    indicator.classList.toggle("is-ready", pullRefreshDistance >= 66);
  }, { passive: false });

  document.addEventListener("touchend", async () => {
    if (!pullRefreshActive) return;
    pullRefreshActive = false;
    const ready = pullRefreshDistance >= 66;
    pullRefreshDistance = 0;
    indicator.style.setProperty("--pull-distance", "0px");
    indicator.classList.remove("is-ready");
    if (!ready) {
      indicator.classList.remove("is-visible");
      return;
    }
    indicator.classList.add("is-loading");
    indicator.querySelector(".pull-refresh-label").textContent = "Обновляем...";
    haptic("light");
    const activeView = document.querySelector(".view.active-view");
    if (activeView?.id === "profile-view") await loadProfile();
    else await loadCatalog();
    indicator.querySelector(".pull-refresh-label").textContent = "Обновлено";
    setTimeout(() => indicator.classList.remove("is-visible", "is-loading"), 520);
  }, { passive: true });

  document.addEventListener("touchcancel", () => {
    pullRefreshActive = false;
    pullRefreshDistance = 0;
    indicator.style.setProperty("--pull-distance", "0px");
    indicator.classList.remove("is-visible", "is-ready", "is-loading");
  }, { passive: true });
}

initPullToRefresh();

if (lootboxDemoMode) {
  $("lootbox-demo-notice").hidden = false;
  setLootboxBalance(100);
}
let maxVisualViewportHeight = window.visualViewport?.height || window.innerHeight;
function syncFixedPanelsWithKeyboard() {
  const viewport = window.visualViewport;
  if (!viewport) return;
  const focusedElement = document.activeElement;
  const keyboardTarget = focusedElement instanceof HTMLElement
    && (focusedElement.matches("input, textarea, select") || focusedElement.isContentEditable);
  if (!keyboardTarget && viewport.height > maxVisualViewportHeight - 80) {
    maxVisualViewportHeight = Math.max(maxVisualViewportHeight, viewport.height);
  }
  const keyboardInset = keyboardTarget && maxVisualViewportHeight - viewport.height > 120
    ? Math.max(0, maxVisualViewportHeight - viewport.height - viewport.offsetTop)
    : 0;
  document.documentElement.style.setProperty("--keyboard-offset", `${keyboardInset}px`);
}
window.visualViewport?.addEventListener("resize", syncFixedPanelsWithKeyboard);
window.visualViewport?.addEventListener("scroll", syncFixedPanelsWithKeyboard);
window.addEventListener("resize", syncFixedPanelsWithKeyboard);
document.addEventListener("focusin", syncFixedPanelsWithKeyboard);
document.addEventListener("focusout", () => requestAnimationFrame(syncFixedPanelsWithKeyboard));
syncFixedPanelsWithKeyboard();
function initBottomSheetDragToClose() {
  document.querySelectorAll(".balance-sheet-modal").forEach((modal) => {
    const sheet = modal.querySelector(".balance-sheet");
    if (!sheet) return;

    let startY = 0;
    let dragY = 0;
    let startedAt = 0;
    let dragging = false;
    let dragFrame = 0;

    const resetSheet = () => {
      sheet.classList.remove("is-sheet-dragging");
      modal.classList.remove("is-sheet-dragging");
      sheet.classList.add("is-sheet-resetting");
      sheet.style.transform = "";
      setTimeout(() => sheet.classList.remove("is-sheet-resetting"), 220);
    };

    sheet.addEventListener("pointerdown", (event) => {
      if (event.target.closest("button, input, select, textarea, [data-copy]")) return;
      if (!event.target.closest(".balance-sheet-grabber, .balance-sheet-header")) return;
      if (modal.hidden) return;

      dragging = true;
      startY = event.clientY;
      dragY = 0;
      startedAt = performance.now();
      sheet.classList.remove("is-sheet-resetting");
      sheet.classList.add("is-sheet-dragging");
      modal.classList.add("is-sheet-dragging");
      sheet.setPointerCapture?.(event.pointerId);
      event.preventDefault();
    });

    sheet.addEventListener("pointermove", (event) => {
      if (!dragging) return;
      dragY = Math.max(0, event.clientY - startY);
      if (dragFrame) cancelAnimationFrame(dragFrame);
      dragFrame = requestAnimationFrame(() => {
        sheet.style.transform = `translate3d(0, ${dragY}px, 0)`;
        const backdrop = modal.querySelector(".balance-sheet-backdrop");
        if (backdrop) backdrop.style.opacity = String(Math.max(.25, 1 - dragY / 360));
      });
    });

    const finishDrag = (event) => {
      if (!dragging) return;
      dragging = false;
      sheet.releasePointerCapture?.(event.pointerId);

      const elapsed = Math.max(1, performance.now() - startedAt);
      const velocity = dragY / elapsed;
      if (dragY >= 110 || velocity >= .65) {
        sheet.classList.remove("is-sheet-dragging");
        modal.classList.remove("is-sheet-dragging");
        sheet.style.transition = "transform .22s ease-in";
        sheet.style.transform = "translate3d(0, 110%, 0)";
        setTimeout(() => {
          sheet.style.transition = "";
          sheet.style.transform = "";
          modal.hidden = true;
          document.body.classList.remove("balance-sheet-open");
          const backdrop = modal.querySelector(".balance-sheet-backdrop");
          if (backdrop) backdrop.style.opacity = "";
        }, 220);
      } else {
        resetSheet();
        const backdrop = modal.querySelector(".balance-sheet-backdrop");
        if (backdrop) backdrop.style.opacity = "";
      }
    };

    sheet.addEventListener("pointerup", finishDrag);
    sheet.addEventListener("pointercancel", finishDrag);
  });
}
initBottomSheetDragToClose();
$("checkout-close").addEventListener("click", closeCheckout);
$("balance-sheet-close").addEventListener("click", closeBalanceSheet);
$("balance-sheet-modal").querySelector(".balance-sheet-backdrop").addEventListener("click", closeBalanceSheet);
$("withdraw-open").addEventListener("click", openWithdrawModal);
$("withdraw-close").addEventListener("click", closeWithdrawModal);
$("withdraw-modal").querySelector(".withdraw-backdrop").addEventListener("click", closeWithdrawModal);
$("support-open").addEventListener("click", openSupportSheet);
$("support-sheet-close").addEventListener("click", closeSupportSheet);
$("support-sheet-modal").querySelector(".support-sheet-backdrop").addEventListener("click", closeSupportSheet);
$("withdraw-form").addEventListener("submit", submitWithdrawal);
$("lootbox-balance-refresh").addEventListener("click", () => loadLootboxes(true));
$("lootbox-result-modal").addEventListener("click", (event) => {
  if (event.target.closest("[data-lootbox-close]")) closeLootboxResult();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("lootbox-result-modal").hidden) {
    event.preventDefault();
    closeLootboxResult();
  }
});
$("withdraw-modal").querySelectorAll("[data-withdraw-provider]").forEach((button) => {
  button.addEventListener("click", () => selectWithdrawProvider(button.dataset.withdrawProvider));
});
$("cart-sheet-close").addEventListener("click", closeCartSheet);
$("cart-sheet-modal").querySelector(".cart-sheet-backdrop").addEventListener("click", closeCartSheet);
$("cart-sheet-list").addEventListener("click", handleCartClick);
$("cart-sheet-checkout").addEventListener("click", () => {
  closeCartSheet();
  openCartCheckout();
});
$("balance-sheet-minus").addEventListener("click", () => setBalanceSheetAmount(balanceSheetAmount - 10));
$("balance-sheet-plus").addEventListener("click", () => setBalanceSheetAmount(balanceSheetAmount + 10));
$("balance-sheet-presets").addEventListener("click", (event) => {
  const button = event.target.closest("[data-sheet-preset]");
  if (button) setBalanceSheetAmount(Number(button.dataset.sheetPreset));
});
$("balance-sheet-modal").querySelectorAll("[data-balance-provider]").forEach((button) => {
  button.addEventListener("click", () => startBalanceSheetDeposit(button.dataset.balanceProvider));
});
$("referral-sheet-close").addEventListener("click", closeReferralSheet);
$("referral-sheet-modal").querySelector(".referral-sheet-backdrop").addEventListener("click", closeReferralSheet);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("referral-sheet-modal").hidden) {
    event.preventDefault();
    closeReferralSheet();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("support-sheet-modal").hidden) {
    event.preventDefault();
    closeSupportSheet();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("balance-sheet-modal").hidden) {
    event.preventDefault();
    closeBalanceSheet();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("cart-sheet-modal").hidden) {
    event.preventDefault();
    closeCartSheet();
  }
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("withdraw-modal").hidden) {
    event.preventDefault();
    closeWithdrawModal();
  }
});
const updateNewsOpen = $("update-news-open");
if (updateNewsOpen) {
  updateNewsOpen.addEventListener("click", () => {
    $("news-modal").hidden = false;
    $("news-modal-close").focus();
  });
}
$("news-modal-close").addEventListener("click", () => { $("news-modal").hidden = true; });
$("news-modal").addEventListener("click", (event) => {
  if (event.target === $("news-modal")) $("news-modal").hidden = true;
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !$("news-modal").hidden) {
    $("news-modal").hidden = true;
    updateNewsOpen?.focus();
  }
});
$("quantity-minus").addEventListener("click", () => changeQuantity(-1));
$("quantity-plus").addEventListener("click", () => changeQuantity(1));
$("pay-balance").addEventListener("click", () => {
  const total = baseCheckoutTotal() * (1 - (activePromo?.amount || 0) / 100);
  if (Number.isFinite(Number(currentBalance)) && Number(currentBalance) < total) {
    openBalanceSheet(total - Number(currentBalance));
    return;
  }
  submitPurchase("balance");
});
$("pay-xrocket").addEventListener("click", () => submitPurchase("xrocket"));
$("pay-cryptobot").addEventListener("click", () => submitPurchase("cryptobot"));
$("pay-stars").addEventListener("click", () => submitPurchase("stars"));
$("waiting-open").addEventListener("click", () => pendingPayment && openPaymentLink(pendingPayment.pay_url));
$("xrocket-choice-close").addEventListener("click", () => { $("xrocket-choice-modal").hidden = true; xrocketChoice = null; });
$("xrocket-open-choice").addEventListener("click", () => {
  $("xrocket-choice-modal").hidden = true;
  if (xrocketChoice?.payUrl) openPaymentLink(xrocketChoice.payUrl);
});
$("xrocket-qr-choice").addEventListener("click", () => {
  if (xrocketChoice && !xrocketChoice.qrShown) {
    $("xrocket-choice-qr").src = `https://quickchart.io/qr?size=220&text=${encodeURIComponent(xrocketChoice.payUrl)}`;
    $("xrocket-choice-amount").textContent = `${Number(xrocketChoice.amount || 0).toFixed(2)} USDT`;
    $("xrocket-choice-qr-panel").hidden = false;
    xrocketChoice.qrShown = true;
    $("xrocket-qr-choice").textContent = "Проверить платеж";
    return;
  }
  if (xrocketChoice?.mode === "purchase") {
    checkPurchasePayment(true);
  } else if (xrocketChoice?.mode === "deposit") {
    checkDepositPayment(true);
  }
});
$("waiting-copy").addEventListener("click", () => pendingPayment && copyText(pendingPayment.pay_url)
  .then(() => showToast("Ссылка скопирована")).catch(() => showToast("Не удалось скопировать ссылку", "error")));
$("waiting-check").addEventListener("click", () => pendingPayment && checkPurchasePayment(true));
$("product-back").addEventListener("click", () => showView("catalog-view"));
$("filters-toggle").addEventListener("click", () => {
  const toggle = $("filters-toggle");
  const panel = $("filters-panel");
  const expanded = toggle.getAttribute("aria-expanded") !== "true";
  toggle.setAttribute("aria-expanded", String(expanded));
  panel.classList.toggle("is-open", expanded);
  panel.setAttribute("aria-hidden", String(!expanded));
  panel.toggleAttribute("inert", !expanded);
});
$("tutorial-back").addEventListener("click", () => renderTutorialStep(tutorialStep - 1));
$("tutorial-next").addEventListener("click", () => {
  if (tutorialStep === tutorialSteps.length - 1) finishTutorial();
  else renderTutorialStep(tutorialStep + 1);
});
const tutorialSteps = [
  {
    title: "Разделы магазина",
    description: "Нижнее меню переключает основные разделы: Лутбоксы — сюрпризы за USDT, Каталог — товары, Профиль — баланс и покупки, Избранное — сохранённые позиции, Корзина — выбранные товары."
  },
  {
    title: "Поиск и каталог",
    description: "Найдите товар по названию через поиск. Фильтры помогают выбрать категорию, порядок сортировки и показать только товары в наличии; кнопка ↻ обновляет список."
  },
  {
    title: "Карточка товара",
    description: "Откройте карточку, чтобы посмотреть описание, цену и наличие. Кнопка «Купить» ведёт к оформлению, а «В корзину» сохраняет товар для покупки вместе с другими."
  },
  {
    title: "Корзина",
    description: "Проверьте выбранные товары и количество, удалите лишнее и нажмите «Перейти к оплате», чтобы оформить заказ."
  },
  {
    title: "Профиль и баланс",
    description: "В профиле отображаются баланс и покупки. Там же можно пополнить баланс, выбрав сумму и способ оплаты."
  },
  {
    title: "Избранное",
    description: "Нажмите звездочку на товаре, чтобы сохранить его в избранное и быстро найти позже."
  }
];
let tutorialStep = 0;
const tutorialSeenKey = `altera-tutorial-seen-v2:${tg?.initDataUnsafe?.user?.id || "guest"}`;
function renderTutorialStep(index) {
  tutorialStep = Math.max(0, Math.min(index, tutorialSteps.length - 1));
  const step = tutorialSteps[tutorialStep];
  $("tutorial-title").textContent = step.title;
  $("tutorial-description").textContent = step.description;
  $("tutorial-step-count").textContent = `Шаг ${tutorialStep + 1} из ${tutorialSteps.length}`;
  $("tutorial-progress-fill").style.width = `${((tutorialStep + 1) / tutorialSteps.length) * 100}%`;
  $("tutorial-back").hidden = tutorialStep === 0;
  $("tutorial-next").textContent = tutorialStep === tutorialSteps.length - 1 ? "Готово" : "Далее";
}
function startTutorial() {
  renderTutorialStep(0);
  $("tutorial-modal").hidden = false;
  $("tutorial-next").focus();
}
function finishTutorial() {
  $("tutorial-modal").hidden = true;
  localStorage.setItem(tutorialSeenKey, "true");
}
document.addEventListener("keydown", (event) => {
  if ($("tutorial-modal").hidden) return;
  if (event.key === "Escape") {
    event.preventDefault();
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    $("tutorial-next").click();
  } else if (event.key === "ArrowLeft" && tutorialStep > 0) {
    event.preventDefault();
    $("tutorial-back").click();
  }
});
$("cart-checkout").addEventListener("click", () => openCartCheckout());
$("cart-bar-open").addEventListener("click", () => openCartCheckout());
$("refresh-catalog").addEventListener("click", () => {
  haptic("light");
  loadCatalog();
  showToast("Каталог обновляется");
});
$("promo-apply").addEventListener("click", () => applyPromo($("promo-input"), $("promo-status")));
$("checkout-promo-apply").addEventListener("click", () => applyPromo($("checkout-promo"), $("checkout-promo-status")));
$("search").addEventListener("input", renderCatalog);
$("category-filter").addEventListener("change", () => {
  activeStoryCategory = $("category-filter").value;
  document.querySelectorAll(".category-story").forEach((story) => story.classList.toggle("active", story.dataset.storyCategory === activeStoryCategory));
  renderCatalog();
});
$("sort").addEventListener("change", renderCatalog);
$("stock-filter").addEventListener("change", renderCatalog);
$("popular-queries").addEventListener("click", (event) => {
  const button = event.target.closest("[data-query]");
  if (button) { $("search").value = button.dataset.query; renderCatalog(); }
});
$("category-stories").addEventListener("click", (event) => {
  const button = event.target.closest("[data-story-category]");
  if (!button) return;
  activeStoryCategory = button.dataset.storyCategory;
  const hasCategoryOption = [...$("category-filter").options].some((option) => option.value === activeStoryCategory);
  $("category-filter").value = activeStoryCategory === "goskey" || !hasCategoryOption ? "all" : activeStoryCategory;
  document.querySelectorAll(".category-story").forEach((story) => story.classList.toggle("active", story === button));
  renderCatalog();
});
$("reset-filters").addEventListener("click", () => {
  $("search").value = "";
  $("category-filter").value = "all";
  activeStoryCategory = "all";
  document.querySelectorAll(".category-story").forEach((story) => story.classList.toggle("active", story.dataset.storyCategory === "all"));
  $("sort").value = "default";
  $("stock-filter").value = "all";
  saveCatalogFilters();
  renderCatalog();
});
$("history-date-filter").addEventListener("change", loadHistory);
$("withdraw-network").addEventListener("change", () => {
  $("withdraw-status").textContent = "";
  updateWalletAddressValidation();
});
$("withdraw-address").addEventListener("input", () => {
  $("withdraw-status").textContent = "";
  updateWalletAddressValidation();
});
$("favorites-sort").addEventListener("change", loadFavorites);
$("favorites-stock-filter").addEventListener("change", loadFavorites);
$("cart-clear").addEventListener("click", () => {
  if (!cart.length || !window.confirm("Очистить корзину?")) return;
  cart = [];
  saveCart();
  renderCart();
  showToast("Корзина очищена");
});
$("favorites-buy-all").addEventListener("click", () => {
  const available = favoriteItems.filter((item) => item.stock > 0);
  if (!available.length) return showToast("В избранном нет товаров в наличии", "error");
  available.forEach((item) => addToCart(item.id));
  openCartSheet();
  showToast("Доступные товары добавлены в корзину");
});
$("success-close").addEventListener("click", closeSuccess);
$("success-history").addEventListener("click", () => {
  closeSuccess();
  setHistoryTab("purchases");
  showView("history-view");
});
document.querySelectorAll(".amount-option").forEach((button) => button.addEventListener("click", () => {
  $("deposit-amount").value = button.dataset.amount;
  document.querySelectorAll(".amount-option").forEach((option) => option.classList.toggle("active", option === button));
}));
$("deposit-amount").addEventListener("input", () => {
  const amount = Number($("deposit-amount").value);
  document.querySelectorAll(".amount-option").forEach((option) => {
    option.classList.toggle("active", Number(option.dataset.amount) === amount && Number.isFinite(amount));
  });
});
document.querySelectorAll(".provider-option").forEach((button) => button.addEventListener("click", () => {
  depositProvider = button.dataset.provider;
  document.querySelectorAll(".provider-option").forEach((option) => option.classList.toggle("active", option === button));
  const providerName = { xrocket: "xRocket", cryptobot: "Crypto Pay", stars: "Telegram Stars" }[depositProvider] || "xRocket";
  $("deposit-submit").textContent = `Пополнить через ${providerName}`;
}));
$("deposit-submit").addEventListener("click", startDeposit);
document.body.addEventListener("click", async (event) => {
  const supportContact = event.target.closest("[data-support-url]");
  if (supportContact) {
    openPaymentLink(supportContact.dataset.supportUrl);
  }
  const referralButton = event.target.closest("[data-referral-open]");
  if (referralButton) {
    openReferralSheet();
  }
  const rippleTarget = event.target.closest("button:not([disabled]), .card");
  if (rippleTarget && !rippleTarget.classList.contains("tab") && !rippleTarget.classList.contains("settings-button")) {
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    const rect = rippleTarget.getBoundingClientRect();
    ripple.style.left = `${event.clientX - rect.left}px`;
    ripple.style.top = `${event.clientY - rect.top}px`;
    rippleTarget.appendChild(ripple);
    setTimeout(() => ripple.remove(), 550);
  }
  const copyButton = event.target.closest("[data-copy]");
  if (!copyButton) return;
  copyText(copyButton.dataset.copy)
    .then(() => showToast("Ссылка скопирована"))
    .catch(() => showToast("Не удалось скопировать ссылку", "error"));
});
document.body.addEventListener("click", (event) => {
  const retry = event.target.closest("[data-retry]");
  if (!retry) return;
  if (retry.dataset.retry === "history") loadHistory();
  if (retry.dataset.retry === "withdrawals") loadWithdrawals();
  if (retry.dataset.retry === "favorites") loadFavorites();
  if (retry.dataset.retry === "catalog") loadCatalog();
});
function activateTab(tab) {
  if (tab.dataset.view === "cart-view") {
    openCartSheet();
    return;
  }
  showView(tab.dataset.view);
}

const tabs = [...document.querySelectorAll(".tab")];
const tabsBar = document.querySelector(".tabs");
let tabDrag = null;
let pointerHandledTabClick = false;

function tabAtPoint(clientX, clientY) {
  const element = document.elementFromPoint(clientX, clientY);
  return element?.closest(".tab") || null;
}

function previewTab(tab) {
  tabs.forEach((item) => item.classList.toggle("is-preview", item === tab));
}

tabs.forEach((tab) => tab.addEventListener("click", (event) => {
  if (pointerHandledTabClick) {
    event.preventDefault();
    pointerHandledTabClick = false;
    return;
  }
  activateTab(tab);
}));

tabsBar?.addEventListener("pointerdown", (event) => {
  const tab = event.target.closest(".tab");
  if (!tab || event.pointerType === "mouse" && event.button !== 0) return;
  tabDrag = {
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    dragged: false,
    target: tab,
  };
  tabsBar.setPointerCapture?.(event.pointerId);
});

tabsBar?.addEventListener("pointermove", (event) => {
  if (!tabDrag || tabDrag.pointerId !== event.pointerId) return;
  const distance = Math.hypot(event.clientX - tabDrag.startX, event.clientY - tabDrag.startY);
  if (distance > 8) tabDrag.dragged = true;
  if (!tabDrag.dragged) return;
  event.preventDefault();
  tabsBar.classList.add("is-dragging");
  const target = tabAtPoint(event.clientX, event.clientY);
  if (target && tabs.includes(target)) {
    tabDrag.target = target;
    previewTab(target);
  }
}, { passive: false });

function finishTabDrag(event, cancelled = false) {
  if (!tabDrag || tabDrag.pointerId !== event.pointerId) return;
  const target = tabDrag.target;
  tabDrag = null;
  tabsBar.classList.remove("is-dragging");
  previewTab(null);
  if (tabsBar.hasPointerCapture?.(event.pointerId)) tabsBar.releasePointerCapture(event.pointerId);
  if (cancelled) return;
  pointerHandledTabClick = true;
  activateTab(target);
}

tabsBar?.addEventListener("pointerup", (event) => finishTabDrag(event));
tabsBar?.addEventListener("pointercancel", (event) => finishTabDrag(event, true));

document.body.addEventListener("click", (event) => {
  const button = event.target.closest("[data-lootbox-open]");
  if (button) openLootbox(button);
});
$("p2p-create-toggle").addEventListener("click", () => {
  showToast("Отдел на доработке, ещё немного и он откроется.");
});
$("p2p-cancel-create").addEventListener("click", () => {
  $("p2p-listing-form").reset();
  $("p2p-listing-form").hidden = true;
  $("p2p-form-status").textContent = "";
});
$("p2p-refresh").addEventListener("click", loadMarketplace);
$("p2p-listing-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = event.currentTarget.querySelector('[type="submit"]');
  const status = $("p2p-form-status");
  button.disabled = true;
  status.textContent = "Публикуем объявление...";
  try {
    await waitForTelegramInitData();
    await api("/api/p2p/listings", {
      method: "POST",
      body: JSON.stringify({
        title: $("p2p-title-input").value,
        description: $("p2p-description-input").value,
        price: $("p2p-price-input").value,
        legal_goods_confirmed: $("p2p-legal-confirm").checked
      })
    });
    event.currentTarget.reset();
    event.currentTarget.hidden = true;
    status.textContent = "";
    showToast("Объявление отправлено на проверку");
    await loadMarketplace();
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});
document.body.addEventListener("click", async (event) => {
  const retryButton = event.target.closest("#p2p-retry");
  if (retryButton) return loadMarketplace();
  const disputeOpen = event.target.closest("[data-p2p-dispute-open]");
  if (disputeOpen) {
    const form = document.querySelector(`[data-dispute-form="${Number(disputeOpen.dataset.p2pDisputeOpen)}"]`);
    if (form) form.hidden = !form.hidden;
    return;
  }
  const listingCancel = event.target.closest("[data-p2p-cancel-listing]");
  const buyButton = event.target.closest("[data-p2p-buy]");
  const actionButton = event.target.closest("[data-p2p-action]");
  if (!listingCancel && !buyButton && !actionButton) return;
  const button = listingCancel || buyButton || actionButton;
  button.disabled = true;
  try {
    await waitForTelegramInitData();
    if (listingCancel) {
      await api("/api/p2p/deals/action", {
        method: "POST",
        body: JSON.stringify({ action: "cancel-listing", listing_id: Number(listingCancel.dataset.p2pCancelListing) })
      });
      showToast("Объявление снято");
    } else if (buyButton) {
      const key = buyButton.dataset.idempotencyKey
        || globalThis.crypto?.randomUUID?.()
        || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      buyButton.dataset.idempotencyKey = key;
      const result = await api("/api/p2p/deals", {
        method: "POST",
        body: JSON.stringify({ listing_id: Number(buyButton.dataset.p2pBuy), idempotency_key: key })
      });
      delete buyButton.dataset.idempotencyKey;
      showToast(`Оплата ${Number(result.total).toFixed(2)} USDT удерживается до подтверждения`);
    } else {
      const action = actionButton.dataset.p2pAction;
      const payload = { action, deal_id: Number(actionButton.dataset.dealId) };
      if (action.endsWith("-listing")) {
        payload.listing_id = Number(actionButton.dataset.listingId);
      } else if (action.startsWith("admin-")) {
        const note = document.querySelector(`[data-p2p-resolution-note="${payload.deal_id}"]`);
        payload.note = note?.value || "";
      }
      await api("/api/p2p/deals/action", { method: "POST", body: JSON.stringify(payload) });
      showToast(action === "confirm" ? "Получение подтверждено" : "Статус сделки обновлён");
    }
    await loadMarketplace();
  } catch (error) {
    showToast(error.message, "error");
    button.disabled = false;
  }
});
document.body.addEventListener("submit", async (event) => {
  const form = event.target.closest("[data-dispute-form]");
  if (!form) return;
  event.preventDefault();
  const button = form.querySelector('[type="submit"]');
  button.disabled = true;
  try {
    await waitForTelegramInitData();
    await api("/api/p2p/deals/action", {
      method: "POST",
      body: JSON.stringify({
        action: "dispute",
        deal_id: Number(form.dataset.disputeForm),
        reason: form.querySelector("textarea").value
      })
    });
    showToast("Спор открыт, средства остаются на удержании");
    await loadMarketplace();
  } catch (error) {
    showToast(error.message, "error");
    button.disabled = false;
  }
});
document.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch") return;
  if (window._ambientFrame) cancelAnimationFrame(window._ambientFrame);
  window._ambientFrame = requestAnimationFrame(() => {
    const x = (event.clientX / window.innerWidth - .5) * 16;
    const y = (event.clientY / window.innerHeight - .5) * 16;
    document.body.style.setProperty("--pointer-x", x.toFixed(2));
    document.body.style.setProperty("--pointer-y", y.toFixed(2));
  });
}, { passive: true });
document.body.addEventListener("click", async (event) => {
  const historyTabButton = event.target.closest("[data-history-tab]");
  if (historyTabButton) setHistoryTab(historyTabButton.dataset.historyTab);
  const viewButton = event.target.closest("[data-view]");
  if (viewButton && !viewButton.classList.contains("tab")) showView(viewButton.dataset.view);
  const cancelWithdrawalButton = event.target.closest("[data-withdraw-cancel]");
  if (cancelWithdrawalButton) await cancelWithdrawal(cancelWithdrawalButton);
  const repeatButton = event.target.closest("[data-repeat-cat]");
  if (repeatButton) {
    const item = categories.find((entry) => String(entry.id) === repeatButton.dataset.repeatCat);
    if (item && item.stock > 0) { showView("catalog-view"); startPurchase(item); }
    else showToast("Товар закончился", "error");
  }
  const favoriteButton = event.target.closest("[data-favorite-id]");
  if (favoriteButton) toggleFavorite(Number(favoriteButton.dataset.favoriteId), favoriteButton);
  const notifyButton = event.target.closest("[data-favorite-notify]");
  if (notifyButton) toggleFavoriteNotification(notifyButton);
  const orderAction = event.target.closest("[data-order-action]");
  if (orderAction) {
    if (orderAction.dataset.orderAction === "support") {
      showToast(`Напишите в поддержку бота и укажите заказ ${orderAction.dataset.orderNumber || ""}`);
    } else if (orderAction.dataset.orderAction === "receive") {
      try {
        const result = await api("/api/history/item", { method: "POST", body: JSON.stringify({ history_id: Number(orderAction.dataset.historyId) }) });
        showSuccessScreen(orderAction.dataset.orderNumber, result.item);
      } catch (error) { showToast(error.message, "error"); }
    } else if (orderAction.dataset.orderAction === "copy") {
      try {
        const result = await api("/api/history/item", { method: "POST", body: JSON.stringify({ history_id: Number(orderAction.dataset.historyId) }) });
        await copyText(result.item || "");
        showToast("Товар скопирован");
      } catch (error) { showToast(error.message, "error"); }
    }
  }
});
catalogNode.addEventListener("click", handleCatalogClick);
$("product-detail").addEventListener("click", handleCatalogClick);
$("favorites-list").addEventListener("click", handleCatalogClick);
$("catalog").addEventListener("pointermove", handleCardTilt, { passive: true });
$("catalog").addEventListener("pointerleave", resetCardTilt, { passive: true });
$("cart-list").addEventListener("click", handleCartClick);
checkoutNode.addEventListener("click", (event) => {
  if (event.target === checkoutNode) closeCheckout();
});
document.addEventListener("keydown", (event) => {
  if (!$("balance-sheet-modal").hidden) return;
  if (checkoutNode.hidden) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeCheckout();
    return;
  }
  if (event.key !== "Tab") return;
  const focusable = [...checkoutNode.querySelectorAll(
    'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
  )];
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});

function headers() {
  const result = { "Content-Type": "application/json" };
  const initData = getTelegramInitData();
  if (initData) result["X-Telegram-Init-Data"] = initData;
  return result;
}

function getTelegramInitData() {
  return tg?.initData || window.Telegram?.WebApp?.initData || "";
}

function openPaymentLink(url) {
  if (!url) throw new Error("Ссылка на оплату недоступна");
  if (/^https:\/\/t\.me\//i.test(url) && tg?.openTelegramLink) {
    tg.openTelegramLink(url);
    return;
  }
  if (tg?.openLink) {
    tg.openLink(url);
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}

async function waitForTelegramInitData(timeout = 2000) {
  const startedAt = Date.now();
  while (Date.now() - startedAt < timeout) {
    const initData = getTelegramInitData();
    if (initData) return initData;
    window.Telegram?.WebApp?.ready();
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return "";
}

async function api(path, options = {}) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { ...headers(), ...(options.headers || {}) }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "Ошибка запроса");
    error.authError = data.auth_error;
    throw error;
  }
  return data;
}

function lootboxMoney(value) {
  return Number(value).toFixed(2).replace(/\.?0+$/, "");
}

function setLootboxBalance(value) {
  currentBalance = Number(value);
  $("lootbox-balance").innerHTML = `<img class="lootbox-usdt-icon" src="./assets/tether-usdt-icon.png" alt="USDT"><span>${currentBalance.toFixed(2)}</span>`;
}

function renderLootboxes(boxes) {
  const track = $("lootbox-track");
  if (!boxes.length) {
    track.innerHTML = "";
    $("lootboxes-status").textContent = "Коробки временно недоступны.";
    return;
  }
  $("lootboxes-status").textContent = "";
  const cardTemplate = (box, index) => {
    const prizes = (Array.isArray(box.prizes) ? box.prizes : [])
      .map(Number)
      .filter((value) => Number.isFinite(value) && value > 0);
    const prizeChips = prizes.map((prize) =>
      `<span class="lootbox-prize-chip">${lootboxMoney(prize)}<img src="./assets/tether-usdt-icon.png" alt="USDT"></span>`
    ).join("");
    const logoCount = [1, 2, 3, 5][index] || 1;
    const tokenLogos = box.icon === "snowflake"
      ? `<span class="lootbox-snowflake-icon" aria-hidden="true">❄</span>`
      : Array.from({ length: logoCount }, () =>
          `<img class="lootbox-token-logo" src="./assets/tether-usdt-icon.png" alt="">`
        ).join("");
    const minPrize = prizes.length ? Math.min(...prizes) : 0;
    const maxPrize = prizes.length ? Math.max(...prizes) : 0;
    const tiers = ["Начинающий лудик", "Познающий лудик", "Опытный лудик", "Сумасшедший лудик"];
    const tier = box.limited
      ? "ЛИМИТИРОВАННЫЙ"
      : tiers[index] || `Уровень ${index + 1}`;
    const remaining = box.limited
      ? `<span class="lootbox-limited-remaining">Использований: ${Number(box.used || 0)} / ${Number(box.limit || 0)} · осталось ${Number(box.remaining ?? box.limit ?? 0)}</span>`
      : "";
    return `<article class="lootbox-card ${box.limited ? "is-limited" : ""}" role="listitem" data-lootbox-card="${index}">
      <div class="lootbox-card-top"><span class="lootbox-tier">${tier}</span></div>
      ${box.limited
        ? `<div class="lootbox-card-art lootbox-card-art-snowflake" aria-hidden="true">
            <span class="lootbox-art-glow"></span>
            <div class="lootbox-winter-icons">
              <div class="lootbox-snowflake-icon">❄</div>
            </div>
          </div>`
        : `<div class="lootbox-card-art" aria-hidden="true">
            <span class="lootbox-art-glow"></span>
            <div class="lootbox-case" data-logo-count="${logoCount}">
              <span class="lootbox-case-lid"></span>
              <span class="lootbox-case-body"><span class="lootbox-case-ribbon"></span></span>
              <div class="lootbox-token-cloud">${tokenLogos}</div>
            </div>
            <span class="lootbox-art-spark lootbox-art-spark-one"></span><span class="lootbox-art-spark lootbox-art-spark-two"></span>
          </div>`}
      <div class="lootbox-card-copy">
        <span class="lootbox-card-range"><span>Диапазон приза</span>${lootboxMoney(minPrize)} — ${lootboxMoney(maxPrize)} <img src="./assets/tether-usdt-icon.png" alt="USDT"></span>
        <h3>${escapeHtml(String(box.name || "Секретный бокс"))}</h3>
        ${remaining}
        <div class="lootbox-prizes-label">Возможные призы</div>
        <div class="lootbox-prize-list">${prizeChips}</div>
      </div>
      <button class="lootbox-open-button" type="button" data-lootbox-open="${escapeHtml(String(box.id))}">
        <span class="lootbox-open-label">Открыть бокс</span>
        <strong>${lootboxMoney(box.price)} <img src="./assets/tether-usdt-icon.png" alt="USDT"></strong>
      </button>
    </article>`;
  };
  const limited = boxes.filter((box) => box.limited);
  const regular = boxes.filter((box) => !box.limited);
  const limitedRow = limited.length
    ? `<div class="lootbox-limited-row">${limited.map((box) => cardTemplate(box, boxes.indexOf(box))).join("")}</div>`
    : "";
  const regularRow = regular.length
    ? `<div class="lootbox-track-regular">${regular.map((box) => cardTemplate(box, boxes.indexOf(box))).join("")}</div>`
    : "";
  track.innerHTML = limitedRow + regularRow;
  updateLootboxScrollPosition();
}

async function loadLootboxes(refresh = false) {
  $("lootboxes-status").textContent = lootboxCatalogLoaded ? "" : "Загружаем коробки...";
  try {
    if (!lootboxCatalogLoaded || refresh) {
      const data = await api("/api/lootboxes");
      lootboxCatalog = Array.isArray(data.boxes) ? data.boxes : [];
      if (lootboxDemoMode && !lootboxCatalog.some((box) => box.id === "new-year-2027")) {
        lootboxCatalog.unshift({
          id: "new-year-2027",
          name: "Новый год 2027",
          price: 25,
          prizes: [1, 25, 150],
          prize_odds: [9996, 3, 1],
          limited: true,
          limit: 150,
          used: 0,
          remaining: 150,
          icon: "snowflake",
        });
      }
      lootboxCatalogLoaded = true;
      renderLootboxes(lootboxCatalog);
      if (data.balance !== undefined) setLootboxBalance(data.balance);
    }
    if (currentBalance === null && !await waitForTelegramInitData(300)) {
      $("lootbox-balance").innerHTML = `<img class="lootbox-usdt-icon" src="./assets/tether-usdt-icon.png" alt="USDT"><span>Открой в Telegram</span>`;
    }
  } catch (error) {
    $("lootboxes-status").textContent = `Не удалось загрузить коробки: ${error.message}`;
  }
}

function updateLootboxScrollPosition() {
  // Regular lootbox cards use native horizontal scroll-snap; no extra button state is needed.
}

function scrollLootboxes(direction) {
  const track = $("lootbox-track");
  const regular = track.querySelector(".lootbox-track-regular");
  const card = regular?.querySelector("[data-lootbox-card]")
    || track.querySelector("[data-lootbox-card]");
  if (!card) return;
  const scrollContainer = regular || track;
  const gap = Number.parseFloat(getComputedStyle(scrollContainer).columnGap || getComputedStyle(scrollContainer).gap) || 0;
  scrollContainer.scrollBy({ left: direction * (card.getBoundingClientRect().width + gap), behavior: "smooth" });
}

async function openLootbox(button) {
  if (lootboxOpening || button.disabled) return;
  const box = lootboxCatalog.find((item) => item.id === button.dataset.lootboxOpen);
  if (!box) {
    showToast("Эта коробка больше недоступна.", "error");
    return;
  }
  lootboxOpening = true;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  const previousLabel = button.querySelector(".lootbox-open-label")?.textContent || "Открыть";
  button.querySelector(".lootbox-open-label").textContent = "Открываем...";
  const requestKey = button.dataset.requestKey
    || globalThis.crypto?.randomUUID?.()
    || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  button.dataset.requestKey = requestKey;
  let openingConfirmed = false;
  try {
    if (lootboxDemoMode) {
      const demoPrizes = (Array.isArray(box.prizes) ? box.prizes : [])
        .map(Number)
        .filter((prize) => Number.isFinite(prize) && prize > 0);
      const demoOdds = Array.isArray(box.prize_odds) ? box.prize_odds.map(Number) : [];
      if (!demoPrizes.length || demoOdds.length !== demoPrizes.length
        || demoOdds.some((odds) => !Number.isInteger(odds) || odds < 0)
        || demoOdds.reduce((total, odds) => total + odds, 0) !== 10000) {
        throw new Error("Не удалось загрузить корректные шансы демо-призов.");
      }
      const roll = Math.floor(Math.random() * 10000);
      let cumulativeOdds = 0;
      const prizeIndex = demoOdds.findIndex((odds) => {
        cumulativeOdds += odds;
        return roll < cumulativeOdds;
      });
      if (prizeIndex < 0) throw new Error("Не удалось определить демо-приз.");
      const prize = demoPrizes[prizeIndex];
      showLootboxResult({
        box_name: box.name,
        cost: Number(box.price),
        prize
      }, currentBalance ?? 100, button);
      openingConfirmed = true;
      return;
    }
    if (!await waitForTelegramInitData(1200)) {
      throw new Error("Открой Mini App через Telegram, чтобы играть на баланс.");
    }
    const result = await api("/api/lootboxes/open", {
      method: "POST",
      body: JSON.stringify({ box_id: box.id, request_key: requestKey })
    });
    if (!result.opening) throw new Error("Сервер не вернул результат открытия.");
    delete button.dataset.requestKey;
    setLootboxBalance(result.balance);
    showLootboxResult(result.opening, result.balance, button);
    openingConfirmed = true;
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
    const label = button.querySelector(".lootbox-open-label");
    if (label) label.textContent = previousLabel;
    if (!openingConfirmed) lootboxOpening = false;
  }
}

function showLootboxResult(opening, balance, trigger) {
  const modal = $("lootbox-result-modal");
  const art = $("lootbox-result-art");
  const doneButton = modal.querySelector(".lootbox-result-done");
  const rarityNode = $("lootbox-result-rarity");
  $("lootbox-result-title").textContent = lootboxDemoMode ? "Демо-открытие..." : "Сюрприз раскрывается...";
  $("lootbox-result-description").textContent = lootboxDemoMode
    ? `${opening.box_name} · ${lootboxMoney(opening.cost)} USDT · без списания`
    : `${opening.box_name} · ${lootboxMoney(opening.cost)} USDT`;
  $("lootbox-result-prize").textContent = "";
  art.classList.remove("is-revealed");
  art.classList.add("is-revealing");
  const prize = Number(opening.prize);
  const rarity = prize >= 100 ? "legendary" : prize >= 25 ? "epic" : "common";
  const rarityInfo = {
    common: ["Обычный приз", "#91a1b1"],
    epic: ["Редкий приз", "#b795ff"],
    legendary: ["Легендарный приз", "#ffd47c"],
  }[rarity];
  art.dataset.rarity = rarity;
  rarityNode.hidden = true;
  doneButton.disabled = true;
  lootboxResultTrigger = trigger;
  modal.hidden = false;
  document.body.classList.add("lootbox-result-open");
  modal.querySelector(".lootbox-result-close").focus();
  clearTimeout(lootboxRevealTimer);
  lootboxRevealTimer = setTimeout(() => {
    const net = Number(opening.prize) - Number(opening.cost);
    $("lootbox-result-prize").textContent = `${lootboxMoney(opening.prize)} USDT`;
    $("lootbox-result-title").textContent = lootboxDemoMode
      ? "Демо-результат"
      : net > 0 ? "Вот это дроп!" : net === 0 ? "Бокс вернул цену" : "Награда зачислена";
    $("lootbox-result-description").textContent = lootboxDemoMode
      ? `${opening.box_name} · приз ${lootboxMoney(opening.prize)} USDT · баланс не менялся`
      : `${opening.box_name} · цена ${lootboxMoney(opening.cost)} USDT · приз ${lootboxMoney(opening.prize)} USDT · баланс ${Number(balance).toFixed(2)} USDT`;
    art.classList.remove("is-revealing");
    art.classList.add("is-revealed");
    const rarityNode = $("lootbox-result-rarity");
    const prizeValue = Number(opening.prize);
    const rarity = prizeValue >= 100 ? "legendary" : prizeValue >= 25 ? "epic" : "common";
    const rarityInfo = {
      common: ["Обычный приз", "#91a1b1"],
      epic: ["Редкий приз", "#b795ff"],
      legendary: ["Легендарный приз", "#ffd47c"],
    }[rarity];
    rarityNode.hidden = false;
    rarityNode.textContent = rarityInfo[0];
    rarityNode.style.setProperty("--rarity-color", rarityInfo[1]);
    launchLootboxConfetti(art);
    doneButton.disabled = false;
    doneButton.focus();
  }, 1250);
}

function launchLootboxConfetti(art) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rarity = art.dataset.rarity || "common";
  const colors = rarity === "legendary"
    ? ["#ffd47c", "#fff5b8", "#ffad54", "#63c8f7", "#ffffff"]
    : rarity === "epic"
      ? ["#b795ff", "#d8c5ff", "#63c8f7", "#ffffff", "#f1c76f"]
      : ["#63c8f7", "#ffffff", "#91a1b1", "#f1c76f"];
  const count = rarity === "legendary" ? 86 : rarity === "epic" ? 58 : 34;
  const layer = document.createElement("div");
  layer.className = "lootbox-confetti";
  layer.setAttribute("aria-hidden", "true");
  const rect = art.getBoundingClientRect();
  for (let index = 0; index < count; index += 1) {
    const piece = document.createElement("span");
    const angle = (Math.PI * 2 * index) / 42 + Math.random() * .28;
    const distance = 62 + Math.random() * 105;
    piece.style.setProperty("--confetti-x", `${Math.cos(angle) * distance}px`);
    piece.style.setProperty("--confetti-y", `${Math.sin(angle) * distance + 48}px`);
    piece.style.setProperty("--confetti-delay", `${Math.random() * .16}s`);
    piece.style.setProperty("--confetti-color", colors[index % colors.length]);
    piece.style.left = `${rect.width / 2}px`;
    piece.style.top = `${rect.height / 2}px`;
    layer.appendChild(piece);
  }
  art.appendChild(layer);
  setTimeout(() => layer.remove(), 1500);
}

function closeLootboxResult() {
  clearTimeout(lootboxRevealTimer);
  $("lootbox-result-modal").hidden = true;
  document.body.classList.remove("lootbox-result-open");
  lootboxOpening = false;
  if (lootboxResultTrigger?.isConnected) lootboxResultTrigger.focus();
  lootboxResultTrigger = null;
}

async function loadMarketplace() {
  const listingsNode = $("p2p-listings");
  if (!listingsNode) return;
  $("p2p-listings-status").textContent = "Загружаем объявления...";
  try {
    const data = await api("/api/p2p");
    const money = (value) => `${Number(value || 0).toFixed(2)} USDT`;
    const sellerName = (username) => username ? `@${escapeHtml(username)}` : "Пользователь Telegram";
    listingsNode.innerHTML = data.listings.length ? data.listings.map((listing) => `
      <article class="p2p-card">
        <div class="p2p-card-top"><span>ГАРАНТ-СДЕЛКА</span><small>Продавец: ${sellerName(listing.seller)}</small></div>
        <h3>${escapeHtml(listing.title)}</h3>
        <p>${escapeHtml(listing.description)}</p>
        <div class="p2p-card-buy"><strong>${money(listing.price)}</strong>
          <button class="primary-button" type="button" data-p2p-buy="${Number(listing.id)}" ${listing.is_owner ? "disabled" : ""}>
            ${listing.is_owner ? "Ваше объявление" : `Купить · ${money(listing.buyer_total)}`}
          </button>
        </div>
        <small class="p2p-fee-note">Включая комиссию покупателя 3% · деньги удерживаются до подтверждения</small>
      </article>`).join("") : `<div class="empty-state p2p-empty-state"><span class="empty-state-visual" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M14 20h36v29H14zM22 20v-6h20v6M24 31h16M32 26v10"/></svg></span><strong>Пока нет объявлений</strong><span>Можно создать первое — нажмите «＋ Объявление».</span></div>`;
    $("p2p-listings-status").textContent = `Баланс: ${money(data.balance)} · комиссия покупателя ${Number(data.fee_percent)}%`;
    $("p2p-own-listings").innerHTML = data.own_listings.length ? data.own_listings.map((listing) => `
      <article class="p2p-own-card">
        <div><strong>${escapeHtml(listing.title)}</strong><span>${money(listing.price)} · ${{pending: "на проверке", active: "активно", reserved: "зарезервировано", sold: "продано", cancelled: "снято", rejected: "отклонено"}[listing.status] || escapeHtml(listing.status)}</span></div>
        ${listing.status === "active" ? `<button class="text-button" type="button" data-p2p-cancel-listing="${Number(listing.id)}">Снять</button>` : ""}
      </article>`).join("") : `<p class="muted">У вас пока нет объявлений.</p>`;
    $("p2p-deals").innerHTML = data.deals.length ? data.deals.map((deal) => {
      const isBuyer = Number(deal.buyer_id) === Number(tg?.initDataUnsafe?.user?.id);
      const statusText = {
        funded: "Оплачено · ожидается выдача продавцом",
        delivered: "Выдано · ожидается подтверждение покупателя",
        disputed: "Открыт спор · средства удерживаются",
        released: "Сделка завершена",
        refunded: "Средства возвращены покупателю"
      }[deal.status] || "Статус сделки";
      const actions = deal.status === "funded" && !isBuyer
        ? `<button class="primary-button" type="button" data-p2p-action="mark-delivered" data-deal-id="${Number(deal.id)}">Отметить как выданное</button>`
        : deal.status === "delivered" && isBuyer
          ? `<div class="p2p-deal-actions"><button class="primary-button" type="button" data-p2p-action="confirm" data-deal-id="${Number(deal.id)}">Подтвердить получение</button><button class="secondary-button" type="button" data-p2p-dispute-open="${Number(deal.id)}">Открыть спор</button></div><form class="p2p-dispute-form" data-dispute-form="${Number(deal.id)}" hidden><label><span>Что случилось?</span><textarea minlength="10" maxlength="1000" required></textarea></label><button class="secondary-button" type="submit">Отправить спор</button></form>`
          : "";
      return `<article class="p2p-deal-card">
        <div class="p2p-card-top"><span>СДЕЛКА #${Number(deal.id)}</span><small>${escapeHtml(statusText)}</small></div>
        <h3>${escapeHtml(deal.title)}</h3>
        <p>${isBuyer ? `Продавец: ${sellerName(deal.seller)}` : `Покупатель: ${sellerName(deal.buyer)}`}</p>
        <div class="p2p-deal-values"><span>Цена <strong>${money(deal.price)}</strong></span><span>Комиссия 3% <strong>${money(deal.fee)}</strong></span><span>Оплачено <strong>${money(deal.total)}</strong></span></div>
        ${deal.deadline_at && ["funded", "delivered"].includes(deal.status) ? `<small class="p2p-deadline">Срок: ${escapeHtml(new Date(deal.deadline_at).toLocaleString("ru-RU"))}</small>` : ""}
        ${deal.status === "disputed" && deal.dispute_reason ? `<p class="p2p-dispute-reason"><strong>Причина спора:</strong> ${escapeHtml(deal.dispute_reason)}</p>` : ""}
        ${actions}
      </article>`;
    }).join("") : `<p class="muted">У вас пока нет сделок.</p>`;
    $("p2p-moderation-section").hidden = !data.is_admin;
    $("p2p-moderation").innerHTML = data.admin_pending_listings?.length ? data.admin_pending_listings.map((listing) => `
      <article class="p2p-deal-card">
        <div class="p2p-card-top"><span>ПРОВЕРКА · #${Number(listing.id)}</span><small>${money(listing.price)}</small></div>
        <h3>${escapeHtml(listing.title)}</h3>
        <p>Продавец: ${sellerName(listing.seller)}</p>
        <p>${escapeHtml(listing.description)}</p>
        <div class="p2p-deal-actions"><button class="primary-button" type="button" data-p2p-action="admin-approve-listing" data-listing-id="${Number(listing.id)}">Одобрить</button><button class="secondary-button" type="button" data-p2p-action="admin-reject-listing" data-listing-id="${Number(listing.id)}">Отклонить</button></div>
      </article>`).join("") : `<p class="muted">Объявлений на проверке нет.</p>`;
    $("p2p-admin-section").hidden = !data.is_admin;
    $("p2p-admin-disputes").innerHTML = data.admin_disputes?.length ? data.admin_disputes.map((deal) => `
      <article class="p2p-deal-card">
        <div class="p2p-card-top"><span>СПОР · СДЕЛКА #${Number(deal.id)}</span><small>${money(deal.total)}</small></div>
        <h3>${escapeHtml(deal.title)}</h3>
        <p>Продавец: ${sellerName(deal.seller)} · Покупатель: ${sellerName(deal.buyer)}</p>
        <p class="p2p-dispute-reason">${escapeHtml(deal.reason)}</p>
        <label><span>Примечание к решению</span><textarea data-p2p-resolution-note="${Number(deal.id)}" minlength="5" maxlength="1000" placeholder="Кратко укажите основание решения"></textarea></label>
        <div class="p2p-deal-actions"><button class="primary-button" type="button" data-p2p-action="admin-release" data-deal-id="${Number(deal.id)}">Выплатить продавцу</button><button class="secondary-button" type="button" data-p2p-action="admin-refund" data-deal-id="${Number(deal.id)}">Вернуть покупателю</button></div>
      </article>`).join("") : `<p class="muted">Открытых споров нет.</p>`;
  } catch (error) {
    $("p2p-listings-status").textContent = `Не удалось загрузить P2P: ${error.message}`;
    listingsNode.innerHTML = `<button class="secondary-button" type="button" id="p2p-retry">Повторить</button>`;
  }
}

function showView(viewId) {
  const activeView = document.getElementById(viewId);
  if (!activeView?.classList.contains("view")) return;
  if (viewId !== "product-view") {
    currentProductId = null;
    localStorage.removeItem("altera-active-product");
  }
  document.querySelectorAll(".view").forEach((view) => {
    view.hidden = view.id !== viewId;
    view.classList.toggle("active-view", view.id === viewId);
  });
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.view === viewId));
  $("cart-bar").hidden = viewId !== "catalog-view" || !cart.some((line) => line.quantity > 0);
  activeView?.setAttribute("tabindex", "-1");
  activeView?.focus({ preventScroll: true });
  if (viewId === "cart-view") renderCart();
  if (viewId === "history-view") {
    if (currentHistoryTab === "withdrawals") loadWithdrawals();
    else loadHistory();
  }
  if (viewId === "profile-view") loadProfile();
  if (viewId === "lootboxes-view") loadLootboxes();
  if (viewId === "favorites-view") loadFavorites();
  if (viewId === "sell-view") loadMarketplace();
}

async function openProductPage(item) {
  currentProductId = item.id;
  localStorage.setItem("altera-active-product", String(item.id));
  showView("product-view");
  const node = $("product-detail");
  node.innerHTML = `<div class="skeleton skeleton-product"></div>`;
  try {
    const data = await api(`/api/product?cat_id=${encodeURIComponent(item.id)}`);
    const product = data.product || item;
    const rating = Number(product.rating || 0);
    const reviews = product.reviews || [];
    const canReview = product.has_purchased_product === true;
    const productName = (product.name || "").toUpperCase();
    const productImage = product.group === "gy_1970" && productName.includes("ПОД ГК")
      ? `<img src="./assets/gosuslugi-key-logo.jpg" alt="Логотип Госуслуг под ГК">`
      : product.group === "gy_1970"
        ? `<img src="./assets/gosuslugi-logo.jpg" alt="Логотип Госуслуг">`
      : productName.includes("TELE2")
        ? `<img src="./assets/t2-logo.jpg" alt="Логотип T2">`
        : productName.includes("BEELINE")
          ? `<img src="./assets/beeline-logo.jpg" alt="Логотип Билайн">`
          : productName.includes("MEGAFON")
            ? `<img src="./assets/megafon-logo.jpg" alt="Логотип МегаФона">`
          : productName.includes("YOTA")
            ? `<img src="./assets/yota-logo.jpg" alt="Логотип YOTA">`
          : productName.includes("ТБАНК") || productName.includes("TBANK")
            ? `<img src="./assets/tbank-logo.jpg" alt="Логотип Т-Банка">`
          : product.group === "l0gu_1970"
          ? `<img src="./assets/mts-logo.jpg" alt="Логотип МТС">`
          : escapeHtml((product.name || "A").slice(0, 1).toUpperCase());
    node.innerHTML = `
      <div class="product-drop">
        <div class="product-drop-topline">
          <span class="product-drop-category">${escapeHtml(groupTitle(product.group || "other"))}</span>
          <span class="product-stock ${product.stock > 0 ? "is-available" : "is-empty"}">${product.stock > 0 ? `В наличии: ${product.stock}шт` : "Нет в наличии"}</span>
        </div>
        <div class="product-drop-hero">
          <div class="product-image">${productImage}</div>
          <div class="product-drop-copy">
            <h1 id="product-title">${escapeHtml(product.name)}</h1>
            <div class="product-rating">${rating ? `★ ${rating.toFixed(1)}` : "Новый товар"} <span>· ${Number(product.reviews_count || reviews.length)} отзывов</span></div>
          </div>
        </div>
        <div class="product-drop-purchase">
          <div class="product-drop-price"><span>Цена</span><strong>${Number(product.price).toFixed(2)} <img class="tether-price-icon product-tether-icon" src="./assets/tether-usdt-icon.png" alt="" aria-label="Tether"></strong></div>
          ${product.instant_delivery !== false ? `<p class="product-drop-fulfillment">Моментальная выдача после оплаты</p>` : ""}
          ${product.stock > 0 ? `<div class="product-actions product-drop-actions">
            <button id="product-buy" class="primary-button">${product.has_purchased_category === true ? "Купить снова" : "Купить сейчас"}</button>
            <button id="product-cart" class="secondary-button">В корзину</button>
          </div>` : ""}
        </div>
      </div>
      <section class="product-section product-description-section"><h2>Описание товара</h2><div class="product-description is-expanded"><p>${formatCardDescription(product.description || "Описание отсутствует.")}</p></div></section>
      <section class="product-section"><h2>Отзывы</h2>${reviews.length ? `<div class="product-review-list">${reviews.slice(0, 3).map((review) => `<article class="review-line"><strong>★ ${Number(review.rating)}</strong><p>${escapeHtml(review.text || "")}</p></article>`).join("")}</div>` : `<p class="muted">Отзывов пока нет.</p>`}${canReview ? `<div class="review-form"><label>Ваша оценка <select id="review-rating"><option value="5">★★★★★</option><option value="4">★★★★</option><option value="3">★★★</option><option value="2">★★</option><option value="1">★</option></select></label><textarea id="review-text" maxlength="1000" placeholder="Расскажите о товаре"></textarea><button id="review-submit" class="secondary-button" type="button">Оставить отзыв</button><p id="review-status" class="form-status"></p></div>` : `<p class="muted">Оставить отзыв можно после покупки этого товара.</p>`}</section>
      <section class="product-section"><h2>Похожие товары</h2><div class="similar-products">${categories.filter((entry) => entry.id !== product.id && entry.group === product.group).slice(0, 3).map(cardTemplate).join("") || `<p class="muted">Похожих товаров пока нет.</p>`}</div></section>`;
    const buyButton = $("product-buy");
    const cartButton = $("product-cart");
    buyButton?.addEventListener("click", () => startPurchase(product));
    cartButton?.addEventListener("click", () => { addToCart(product.id); showToast("Товар добавлен в корзину"); });
    if (canReview) $("review-submit").addEventListener("click", async () => {
      const button = $("review-submit");
      button.disabled = true;
      try {
        const result = await api("/api/reviews", { method: "POST", body: JSON.stringify({ cat_id: product.id, rating: Number($("review-rating").value), text: $("review-text").value }) });
            await openProductPage(product);
            const status = $("review-status");
            if (status) status.textContent = result.message;
      } catch (error) { $("review-status").textContent = error.message; }
      finally { button.disabled = false; }
    });
  } catch (error) {
    node.innerHTML = `<div class="empty-state">${escapeHtml(error.message)}</div>`;
  }
}

function renderCatalog() {
  const query = $("search").value.trim().toLowerCase();
  const group = $("category-filter").value;
  const stockFilter = $("stock-filter").value;
  const sort = $("sort").value;
  saveCatalogFilters();
  let visible = categories.filter((item) =>
    (activeStoryCategory === "goskey"
      ? (item.group || "other") === "gy_1970" && isGoskeyProduct(item)
      : activeStoryCategory !== "all"
        ? (item.group || "other") === activeStoryCategory
        : group === "all" || (item.group || "other") === group) &&
    (stockFilter !== "in-stock" || item.stock > 0) &&
    matchesSearch(item, query)
  );
  visible.sort((a, b) => {
    if (sort === "price-asc") return Number(a.price) - Number(b.price);
    if (sort === "price-desc") return Number(b.price) - Number(a.price);
    if (sort === "name") return a.name.localeCompare(b.name, "ru");
    if (sort === "stock") return Number(b.stock) - Number(a.stock);
    if (sort === "rating") return Number(b.rating) - Number(a.rating);
    return Number(a.id) - Number(b.id);
  });
  const groups = new Map();
  visible.forEach((item) => {
    const key = item.group || "other";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });
  const hasActiveFilters = Boolean(query) || group !== "all" || stockFilter !== "all" || sort !== "default";
  const categoryView = group !== "all"
    ? `<section class="catalog-group"><h2 class="group-title">${escapeHtml(groupTitle(group))}</h2><div class="group-items">${visible.map(cardTemplate).join("")}</div></section>`
    : hasActiveFilters
      ? [...groups.entries()].map(([key, items]) => `
    <section class="catalog-group">
      <h2 class="group-title">${escapeHtml(groupTitle(key))}</h2>
      <div class="group-items">${items.map(cardTemplate).join("")}</div>
    </section>
  `).join("")
  : [...groups.entries()].map(([key, items]) => `
    <section class="catalog-group">
  <h2 class="group-title">${escapeHtml(groupTitle(key))}</h2>
  <div class="group-items">${items.map(cardTemplate).join("")}</div>
    </section>
  `).join("");
  catalogNode.innerHTML = visible.length ? categoryView : `<div class="empty-state catalog-empty"><span class="empty-state-visual" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="28" cy="28" r="17"/><path d="m41 41 13 13M21 28h14M28 21v14"/></svg></span><strong>Ничего не нашли</strong><span>Попробуйте изменить запрос или сбросить фильтры.</span><button class="secondary-button" data-reset-filters type="button">Сбросить фильтры</button></div>`;
  statusNode.hidden = true;
}

function matchesSearch(item, query) {
  if (!query) return true;
  const normalize = (value) => String(value || "").toLocaleLowerCase("ru-RU")
    .normalize("NFKC").replace(/[ё]/g, "е").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  const text = normalize(`${item.name || ""} ${item.description || ""}`);
  const words = text.split(/\s+/).filter(Boolean);
  return normalize(query).split(/\s+/).filter(Boolean).every((word) =>
    text.includes(word) || words.some((token) => fuzzyWordMatch(word, token))
  );
}
function fuzzyWordMatch(query, token) {
  if (query === token) return true;
  const distanceLimit = query.length < 5 ? 1 : Math.max(1, Math.ceil(query.length * .3));
  if (levenshtein(query, token) <= distanceLimit) return true;
  // Also accept a dropped/extra character, a common mobile keyboard typo.
  const [shorter, longer] = query.length <= token.length ? [query, token] : [token, query];
  let index = 0;
  for (const char of shorter) {
    index = longer.indexOf(char, index);
    if (index < 0) return false;
    index += 1;
  }
  return longer.length - shorter.length <= 2;
}
function levenshtein(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j++) { const value = row[j]; row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = value; }
  }
  return row[b.length];
}
function renderCatalogSkeleton(count = 6) {
  catalogNode.innerHTML = `<div class="skeleton-grid">${Array.from({ length: count }, () => `
    <article class="card skeleton-card" aria-hidden="true">
      <div class="skeleton skeleton-short"></div><div class="skeleton skeleton-title"></div>
      <div class="skeleton skeleton-description"></div><div class="skeleton skeleton-price"></div>
      <div class="skeleton skeleton-buttons"></div>
    </article>`).join("")}</div>`;
  statusNode.hidden = true;
}

function formatCardDescription(value) {
  const description = String(value || "Моментальная выдача после оплаты")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+(\[!\])/g, "\n$1")
    .replace(/[ \t]+(Происхождение\s*:)/giu, "\n$1")
    .replace(/[ \t]+(Подойд[её]т под\s*:)/giu, "\n$1")
    .replace(/[ \t]+—[ \t]*/g, "\n— ")
    .replace(/\n{2,}/g, "\n")
    .trim();
  return escapeHtml(description).replace(/\n/g, "<br>");
}

function cardTemplate(item) {
  const rating = Number(item.rating || 0);
  const reviews = Number(item.reviews_count || 0);
  const restockDate = formatRestockDate(item.updated_at);
  const category = groupTitle(item.group || "other");
  const categoryMark = category.match(/[A-ZА-ЯЁ]/u)?.[0] || category.charAt(0).toUpperCase();
  const badges = (item.badges || []).slice(0, 2)
    .map((badge) => `<span class="badge">${escapeHtml(badge)}</span>`).join("");
  return `<article class="card" data-product-id="${item.id}" tabindex="0" aria-label="${escapeHtml(item.name)}" data-tilt-card>
    <div class="product-card-main">
      <div class="product-art" aria-hidden="true">
        <span class="product-art-label">${escapeHtml(category)}</span>
        <span class="product-art-mark">${escapeHtml(categoryMark)}</span>
        <span class="product-art-orbit"></span>
      </div>
      <div class="product-card-copy">
        <div class="card-top"><div class="card-category-meta"><span class="pill">${escapeHtml(groupTitle(item.group || "other"))}</span>${restockDate ? `<span class="product-restock-pill">${escapeHtml(restockDate)}</span>` : ""}</div><button class="favorite-button ${item.favorite ? "is-favorite" : ""}" data-favorite-id="${item.id}" aria-label="${item.favorite ? "Удалить из избранного" : "Добавить в избранное"}" aria-pressed="${Boolean(item.favorite)}">${favoriteIcon(item.favorite)}</button></div>
        ${badges ? `<div class="badges">${badges}</div>` : ""}
        <h2>${escapeHtml(item.name)}</h2>
        <p class="description">${escapeHtml(item.description || "Моментальная выдача после оплаты")}</p>
        <div class="product-rating" aria-label="Рейтинг ${rating.toFixed(1)} из 5">${rating ? `★ ${rating.toFixed(1)}` : "Новый товар"} <span>· ${reviews} отзывов</span></div>
      </div>
    </div>
    <div class="card-bottom">
      <div class="card-price-stock"><div class="price">${Number(item.price).toFixed(2)} <img class="tether-price-icon" src="./assets/tether-usdt-icon.png" alt="" aria-label="Tether"></div><span class="stock ${item.stock > 0 ? "stock-available" : "stock-empty"}">${item.stock > 0 ? `В наличии: ${item.stock}шт` : "Нет в наличии"}</span></div>
      ${item.stock > 0 ? `<div class="card-actions"><button class="cart-add" data-id="${item.id}">В корзину</button><button class="buy" data-id="${item.id}">Купить</button></div>` : ""}
    </div>
  </article>`;
}

function formatRestockDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";

  const now = new Date();
  const dayStart = (value) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  const daysAgo = Math.floor((dayStart(now) - dayStart(date)) / 86400000);
  const dateLabel = daysAgo === 0
    ? "сегодня"
    : daysAgo === 1
      ? "вчера"
      : date.toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "short",
        ...(date.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
      });
  const timeLabel = date.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  return `Пополнено ${dateLabel}, ${timeLabel}`;
}

function favoriteIcon(isFavorite) {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.9L12 3.5Z" ${isFavorite ? 'fill="currentColor"' : 'fill="none"'} stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function groupTitle(group) {
  return { l0gu_1970: "Мобильные операторы", gy_1970: "Госуслуги", tbank: "Банковские аккаунты", other: "Другие товары" }[group] || group;
}
function isGoskeyProduct(item) {
  return /госключ|под\s*гк/i.test(item.name || "");
}
function categoryStoryTemplate(group) {
  const title = group === "tbank" ? "Т-Банк" : groupTitle(group);
  const image = group === "gy_1970"
    ? '<img src="./assets/gosuslugi-logo.jpg" alt="">'
    : group === "tbank"
      ? '<img src="./assets/tbank-logo.jpg" alt="">'
      : "";
  const icon = image || escapeHtml(title.slice(0, 1));
  return `<button class="category-story" type="button" data-story-category="${escapeHtml(group)}"><span>${icon}</span><small>${escapeHtml(title)}</small></button>`;
}
function handleCardTilt(event) {
  if (window.matchMedia("(prefers-reduced-motion: reduce), (hover: none)").matches || event.pointerType === "touch") return;
  const card = event.target.closest("[data-tilt-card]");
  const activeCard = document.querySelector(".card.is-tilting");
  if (activeCard && activeCard !== card) resetCardTilt({ target: activeCard });
  if (!card) return;
  const bounds = card.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - .5;
  const y = (event.clientY - bounds.top) / bounds.height - .5;
  card.classList.add("is-tilting");
  card.style.setProperty("--tilt-x", `${(y * -3.2).toFixed(2)}deg`);
  card.style.setProperty("--tilt-y", `${(x * 3.2).toFixed(2)}deg`);
}

function resetCardTilt(event) {
  const card = event.target.closest?.("[data-tilt-card]") || document.querySelector(".card.is-tilting");
  if (!card) return;
  card.classList.remove("is-tilting");
  card.style.removeProperty("--tilt-x");
  card.style.removeProperty("--tilt-y");
}

function handleCatalogClick(event) {
  if (event.target.closest("[data-favorite-notify]")) return;
  if (event.target.closest("[data-reset-filters]")) {
    $("reset-filters").click();
    return;
  }
  if (event.target.closest("[data-favorite-id]")) return;
  const button = event.target.closest("button[data-id]");
  const card = event.target.closest("[data-product-id]");
  const itemId = button?.dataset.id || card?.dataset.productId;
  const item = categories.find((entry) => String(entry.id) === itemId)
    || favoriteItems.find((entry) => String(entry.id) === itemId);
  if (!item) return;
  if (!button) { openProductPage(item); return; }
  if (button.classList.contains("cart-add")) {
    addToCart(item.id);
    haptic("light");
    button.classList.add("is-added");
    button.textContent = "Добавлено ✓";
    button.closest(".card")?.classList.add("cart-added");
    setTimeout(() => {
      button.classList.remove("is-added");
      button.textContent = "В корзину";
      button.closest(".card")?.classList.remove("cart-added");
    }, 1200);
    showToast("Товар добавлен в корзину");
  } else startPurchase(item);
}

async function startPurchase(item) {
  if (!item || Number(item.stock) < 1) return;
  haptic("light");
  const total = lineTotal(item, 1);
  try {
    await loadProfile();
  } catch (error) {
    showToast(error.message || "Не удалось проверить баланс", "error");
    return;
  }
  const balance = Number(currentBalance);
  if (!Number.isFinite(balance)) {
    showToast("Не удалось проверить баланс", "error");
    return;
  }
  if (balance < total) {
    openBalanceSheet(total - balance, true);
    return;
  }
  closeBalanceSheet();
  openCheckout(item);
}

function openCheckout(item) {
  checkoutReturnFocus = document.activeElement;
  checkoutRequestKey = crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  selected = item;
  checkoutMode = "single";
  quantity = 1;
  $("checkout-promo").value = activePromo?.code || "";
  $("checkout-promo-status").textContent = activePromo?.message || "";
  $("quantity-controls").hidden = false;
  $("checkout-name").textContent = item.name;
  $("checkout-price").textContent = `${Number(item.price).toFixed(2)} USDT за штуку · в наличии ${item.stock}`;
  $("checkout-description").textContent = item.description || "Описание отсутствует";
  $("payment-waiting").hidden = true;
  $("payment-options").hidden = false;
  pendingPayment = null;
  checkoutNode.hidden = false;
  document.body.classList.add("checkout-open");
  updateCheckout();
  if (currentBalance === null) loadProfile().then(updateCheckout);
  requestAnimationFrame(() => $("checkout-close").focus());
}

async function openCartCheckout() {
  if (!cart.length) return;
  const unavailable = cart.some((line) => {
    const item = categories.find((entry) => entry.id === line.id);
    return !item || item.stock < 1 || line.quantity > item.stock;
  });
  if (unavailable) return showToast("Уберите недоступные товары из корзины", "error");
  try {
    await loadProfile();
  } catch (error) {
    showToast(error.message || "Не удалось проверить баланс", "error");
    return;
  }
  const balance = Number(currentBalance);
  const cartBaseTotal = baseCartTotal();
  const discount = activePromo?.promo_type === "percent" ? Number(activePromo.amount) : 0;
  const cartTotal = cartBaseTotal * (1 - (Number.isFinite(discount) ? discount : 0) / 100);
  if (Number.isFinite(balance) && balance < cartTotal) {
    openBalanceSheet(cartTotal - balance, true);
    return;
  }
  closeBalanceSheet();
  selected = null;
  checkoutReturnFocus = document.activeElement;
  checkoutRequestKey = crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  checkoutMode = "cart";
  $("checkout-promo").value = activePromo?.code || "";
  $("checkout-promo-status").textContent = activePromo?.message || "";
  $("quantity-controls").hidden = true;
  $("checkout-name").textContent = "Ваша корзина";
  $("checkout-price").textContent = `${cart.length} ${plural(cart.length, "позиция", "позиции", "позиций")}`;
  $("checkout-description").textContent = cart.map((line) => {
    const item = categories.find((entry) => entry.id === line.id);
    return `${item?.name || "Товар"} × ${line.quantity}`;
  }).join("\n");
  $("payment-waiting").hidden = true;
  $("payment-options").hidden = false;
  pendingPayment = null;
  checkoutNode.hidden = false;
  document.body.classList.add("checkout-open");
  updateCheckout();
  if (currentBalance === null) loadProfile().then(updateCheckout);
  requestAnimationFrame(() => $("checkout-close").focus());
}

function closeCheckout() {
  if (purchasePollTimer) clearInterval(purchasePollTimer);
  if (purchaseExpiryTimer) clearInterval(purchaseExpiryTimer);
  purchasePollTimer = null;
  purchaseExpiryTimer = null;
  pendingPayment = null;
  checkoutNode.hidden = true;
  document.body.classList.remove("checkout-open");
  selected = null;
  checkoutRequestKey = null;
  if (checkoutReturnFocus?.focus) checkoutReturnFocus.focus();
  checkoutReturnFocus = null;
}

function changeQuantity(delta) {
  if (!selected) return;
  quantity = Math.max(1, Math.min(Number(selected.stock), quantity + delta));
  quantityNode.classList.remove("quantity-pop");
  void quantityNode.offsetWidth;
  quantityNode.classList.add("quantity-pop");
  haptic("light");
  updateCheckout();
}

function checkoutLines() {
  return checkoutMode === "cart" ? cart : [{ id: selected.id, quantity }];
}

function lineTotal(item, count) {
  const subtotal = Number(item.price) * count;
  return count >= 10 ? subtotal * .8 : subtotal;
}

function baseCheckoutTotal() {
  return checkoutLines().reduce((sum, line) => {
    const item = categories.find((entry) => entry.id === line.id);
    return sum + (item ? lineTotal(item, line.quantity) : 0);
  }, 0);
}

function updateCheckout() {
  if (checkoutMode === "single" && selected) {
    quantityNode.textContent = quantity;
    $("quantity-minus").disabled = quantity <= 1;
    $("quantity-plus").disabled = quantity >= Number(selected.stock);
  }
  const base = baseCheckoutTotal();
  const discount = activePromo?.promo_type === "percent" ? Number(activePromo.amount) : 0;
  const total = base * (1 - discount / 100);
  $("checkout-total").textContent = `Итого: ${total.toFixed(2)} USDT`;
  const balance = Number(currentBalance);
  const hasBalance = Number.isFinite(balance);
  $("checkout-balance").textContent = hasBalance
    ? `Баланс: ${balance.toFixed(2)} USDT`
    : "Баланс: загрузка...";
  $("checkout-shortage").hidden = !hasBalance || balance >= total;
  if (hasBalance && balance < total) {
    $("checkout-shortage").textContent = `Не хватает ${(total - balance).toFixed(2)} USDT`;
  }
  $("pay-balance").disabled = hasBalance && balance < total;
}

function openBalanceSheet(shortage, purchaseMode = false) {
  balanceSheetContext = purchaseMode ? "purchase" : "profile";
  balanceSheetAmount = Math.max(1, Math.ceil((Number(shortage) || 1) * 100) / 100);
  const balanceSheetCoin = '<img class="balance-sheet-inline-coins" src="./assets/tether-usdt-icon.png" alt="Tether" aria-label="Tether">';
  $("balance-sheet-message").innerHTML = purchaseMode
    ? `Пополните баланс для покупки на ${balanceSheetAmount.toFixed(2)} ${balanceSheetCoin}`
    : `Не хватает ${Math.max(0, Number(shortage || 0)).toFixed(2)} ${balanceSheetCoin} для покупки`;
  $("balance-sheet-status").textContent = "";
  const presets = [...new Set([balanceSheetAmount, 50, 100, 250, 500])]
    .filter((amount) => amount >= 1 && amount <= 10000)
    .slice(0, 5);
  $("balance-sheet-presets").innerHTML = presets
    .map((amount) => `<button type="button" data-sheet-preset="${amount}" class="${amount === balanceSheetAmount ? "active" : ""}">${Number.isInteger(Number(amount)) ? String(Number(amount)) : Number(amount).toFixed(2)}</button>`)
    .join("");
  $("balance-sheet-modal").hidden = false;
  document.body.classList.add("balance-sheet-open");
  setBalanceSheetAmount(balanceSheetAmount);
  haptic("light");
  requestAnimationFrame(() => $("balance-sheet-close").focus());
}

function closeBalanceSheet() {
  $("balance-sheet-modal").hidden = true;
  document.body.classList.remove("balance-sheet-open");
  balanceSheetContext = "profile";
}

function openReferralSheet() {
  $("referral-sheet-count").textContent = String(Number(currentReferrals.count || 0));
  $("referral-sheet-earnings").textContent = Number(currentReferrals.earnings || 0).toFixed(2);
  const referralLink = String(currentReferrals.link || "").trim();
  $("referral-sheet-link").textContent = referralLink || "Ссылка недоступна";
  $("referral-sheet-copy").dataset.copy = referralLink;
  $("referral-sheet-copy").disabled = !referralLink;
  $("referral-sheet-modal").hidden = false;
  document.body.classList.add("balance-sheet-open");
  haptic("light");
  requestAnimationFrame(() => $("referral-sheet-close").focus());
}

function closeReferralSheet() {
  $("referral-sheet-modal").hidden = true;
  document.body.classList.remove("balance-sheet-open");
}

function openSupportSheet() {
  $("support-sheet-modal").hidden = false;
  document.body.classList.add("balance-sheet-open");
  haptic("light");
  requestAnimationFrame(() => $("support-sheet-close").focus());
}

function closeSupportSheet() {
  $("support-sheet-modal").hidden = true;
  document.body.classList.remove("balance-sheet-open");
}

function openCartSheet() {
  renderCartSheet();
  $("cart-sheet-modal").hidden = false;
  document.body.classList.add("balance-sheet-open");
  haptic("light");
  requestAnimationFrame(() => $("cart-sheet-close").focus());
}

function closeCartSheet() {
  $("cart-sheet-modal").hidden = true;
  document.body.classList.remove("balance-sheet-open");
}

function pollBalanceSheetDeposit(invoiceId, amount) {
  if (balanceSheetPollTimer) clearInterval(balanceSheetPollTimer);
  let attempts = 0;
  balanceSheetPollTimer = setInterval(async () => {
    if (++attempts > 90) {
      clearInterval(balanceSheetPollTimer);
      balanceSheetPollTimer = null;
      $("balance-sheet-status").textContent = "Время ожидания истекло.";
      return;
    }
    try {
      const result = await api(`/api/deposit/status?invoice_id=${encodeURIComponent(invoiceId)}`);
      if (result.status === "paid") {
        clearInterval(balanceSheetPollTimer);
        balanceSheetPollTimer = null;
        currentBalance = Number(result.balance);
        $("balance-sheet-status").textContent = "Оплата подтверждена.";
        haptic("success");
        showToast(`Баланс пополнен на ${Number(amount || 0).toFixed(2)} USDT`);
        loadProfile().then(updateCheckout);
      } else if (result.status === "expired") {
        clearInterval(balanceSheetPollTimer);
        balanceSheetPollTimer = null;
        $("balance-sheet-status").textContent = "Счёт просрочен. Выберите сумму ещё раз.";
      }
    } catch (error) {
      if (error.status !== 404 && error.status !== 502) {
        $("balance-sheet-status").textContent = error.message || "Не удалось проверить оплату.";
      }
    }
  }, 4000);
}

function setBalanceSheetAmount(amount) {
  balanceSheetAmount = Math.max(1, Math.min(10000, Number(amount) || 1));
  balanceSheetAmount = Math.round(balanceSheetAmount * 100) / 100;
  $("balance-sheet-value").textContent = balanceSheetAmount.toFixed(2);
  $("balance-sheet-minus").disabled = balanceSheetAmount <= 1;
  $("balance-sheet-modal").querySelectorAll("[data-sheet-preset]").forEach((button) => {
    button.classList.toggle("active", Math.abs(Number(button.dataset.sheetPreset) - balanceSheetAmount) < 0.001);
  });
}

async function startBalanceSheetDeposit(provider) {
  if (provider === "stars") {
    $("balance-sheet-status").textContent = "Оплаты через Telegram Stars отключены для всех.";
    return;
  }
  if (!await waitForTelegramInitData()) {
    $("balance-sheet-status").textContent = "Откройте приложение из Telegram.";
    return;
  }
  const providerButtons = $("balance-sheet-modal").querySelectorAll("[data-balance-provider]");
  providerButtons.forEach((button) => button.disabled = true);
  $("balance-sheet-status").textContent = "Создаём счёт...";
  haptic("medium");
  try {
    const result = await api("/api/deposit", {
      method: "POST",
      body: JSON.stringify({ amount: balanceSheetAmount, provider })
    });
    if (provider === "stars") {
      if (!tg?.openInvoice || !result.invoice_link) throw new Error("Telegram Stars недоступны в этом клиенте.");
      tg.openInvoice(result.invoice_link, (invoiceStatus) => {
        if (invoiceStatus === "paid") {
          $("balance-sheet-status").textContent = "Баланс пополнен.";
          loadProfile().then(updateCheckout);
          haptic("success");
        } else if (invoiceStatus === "cancelled" || invoiceStatus === "failed") {
          $("balance-sheet-status").textContent = "Оплата отменена.";
        }
      });
      return;
    }
    if ((result.provider || provider) === "cryptobot") {
      const cryptobotUrl = result.mini_app_url || result.pay_url;
      if (!cryptobotUrl) throw new Error("Ссылка Crypto Pay недоступна.");
      $("balance-sheet-status").textContent = "Ожидаем оплату Crypto Pay...";
      pollBalanceSheetDeposit(result.invoice_id, balanceSheetAmount);
      if (tg?.openTelegramLink && /^https:\/\/t\.me\//i.test(cryptobotUrl)) {
        tg.openTelegramLink(cryptobotUrl);
      } else if (tg?.openLink) {
        tg.openLink(cryptobotUrl);
      } else {
        window.open(cryptobotUrl, "_blank", "noopener,noreferrer");
      }
      return;
    }
    if ((result.provider || provider) === "xrocket") {
      const xrocketUrl = result.mini_app_url || result.pay_url;
      if (!xrocketUrl) throw new Error("Ссылка xRocket недоступна.");
      $("balance-sheet-status").textContent = "Ожидаем оплату xRocket...";
      pollBalanceSheetDeposit(result.invoice_id, balanceSheetAmount);
      if (balanceSheetContext === "purchase") {
        $("xrocket-choice-modal").hidden = true;
        closeBalanceSheet();
        openPaymentLink(xrocketUrl);
        return;
      }
      xrocketChoice = {
        payUrl: xrocketUrl,
        amount: balanceSheetAmount,
        invoiceId: result.invoice_id,
        mode: "deposit",
        provider: "xrocket",
        qrShown: false,
      };
      $("xrocket-choice-qr-panel").hidden = true;
      $("xrocket-qr-choice").textContent = "Оплатить через QR-код";
      setExternalPaymentProvider("xrocket");
      $("xrocket-choice-description").textContent = `Счёт создан на ${balanceSheetAmount.toFixed(2)} USDT. Перейдите в xRocket или оплатите по QR-коду.`;
      $("xrocket-open-choice").textContent = "Перейти в xRocket";
      $("xrocket-choice-modal").hidden = false;
      return;
    }
    const providerName = provider === "cryptobot" ? "Crypto Pay" : "xRocket";
    xrocketChoice = {
      payUrl: result.pay_url,
      amount: balanceSheetAmount,
      invoiceId: result.invoice_id,
      mode: "deposit",
      provider: result.provider || provider,
      qrShown: false,
    };
    $("xrocket-choice-qr-panel").hidden = true;
    $("xrocket-qr-choice").textContent = "Оплатить через QR-код";
    setExternalPaymentProvider(result.provider || provider);
    $("xrocket-choice-description").textContent = `Счёт создан на ${balanceSheetAmount.toFixed(2)} USDT. Перейдите в ${providerName} или оплатите по QR-коду.`;
    $("xrocket-open-choice").textContent = `Перейти в ${providerName}`;
    $("xrocket-choice-modal").hidden = false;
    $("balance-sheet-status").textContent = `Ожидаем оплату ${providerName}...`;
  } catch (error) {
    $("balance-sheet-status").textContent = error.message;
    showToast(error.message, "error");
  } finally {
    providerButtons.forEach((button) => button.disabled = button.dataset.balanceProvider === "stars");
  }
}

async function applyPromo(input, output) {
  const code = input.value.trim().toUpperCase();
  if (!code) { output.textContent = "Введите промокод."; return; }
  output.textContent = "Проверяем...";
  try {
    const result = await api("/api/promo", { method: "POST", body: JSON.stringify({ code }) });
    if (result.promo_type === "fixed") {
      activePromo = null;
      output.textContent = result.message;
      input.value = "";
      loadProfile();
      showToast("Промокод применён");
      haptic("success");
      return;
    }
    activePromo = result;
    $("checkout-promo").value = code;
    $("promo-input").value = code;
    output.textContent = result.message;
    updateCheckout();
    showToast("Промокод применён");
    haptic("success");
  } catch (error) {
    output.textContent = error.message;
  }
}

function submitPurchase(payment) {
  if (payment === "stars") {
    $("checkout-promo-status").textContent = "Оплаты через Telegram Stars отключены для всех.";
    return;
  }
  if (!tg) { setStatus("Откройте Web App внутри Telegram для покупки."); return; }
  const lines = checkoutLines();
  if (!lines.length || lines.some((line) => !categories.find((item) => item.id === line.id))) return;
  const purchaseLines = lines.map((line) => ({ id: line.id, quantity: line.quantity }));
  const amount = (baseCheckoutTotal() * (1 - (activePromo?.amount || 0) / 100)).toFixed(2);
  tg.showPopup({
    title: "Подтверждение покупки",
    message: `${checkoutMode === "cart" ? "Корзина" : selected.name}\n${amount} USDT`,
    buttons: [{ id: "confirm", type: "default", text: "Подтвердить" }, { id: "cancel", type: "cancel", text: "Отмена" }]
  }, async (buttonId) => {
    if (buttonId !== "confirm") return;
    haptic("medium");
    const payload = {
      action: "purchase",
      payment,
      idempotency_key: checkoutRequestKey
    };
    if (checkoutMode === "single") {
      // Keep the legacy fields for containers that have not restarted yet.
      payload.cat_id = Number(lines[0].id);
      payload.quantity = Number(lines[0].quantity);
      payload.items = [{ cat_id: payload.cat_id, quantity: payload.quantity }];
    } else {
      payload.items = lines.map((line) => ({
        cat_id: Number(line.id),
        quantity: Number(line.quantity)
      }));
    }
    if (activePromo?.promo_type === "percent") payload.promo_code = activePromo.code;
    const payButtons = ["pay-balance", "pay-xrocket", "pay-cryptobot", "pay-stars"]
      .map((id) => $(id)).filter(Boolean);
    payButtons.forEach((button) => {
      button.disabled = true;
      button.classList.add("is-loading");
      button.setAttribute("aria-busy", "true");
    });
    try {
      if (!await waitForTelegramInitData()) {
        $("favorites-status").hidden = false;
        throw new Error("Откройте приложение из Telegram");
      }
      const result = await api("/api/purchase", {
        method: "POST",
        body: JSON.stringify(payload)
      });
      if (result.provider === "balance" && result.status === "paid") {
        applyPurchasedStock(purchaseLines);
        cart = checkoutMode === "cart" ? [] : cart;
        saveCart();
        closeCheckout();
        loadProfile();
        loadHistory();
        const itemText = (result.items || []).map((item) => item.data).join("\n");
        showSuccessScreen(result.order_number, itemText);
        haptic("success");
        return;
      }
      if (["xrocket", "cryptobot"].includes(result.provider) && result.pay_url) {
        const paymentUrl = result.provider === "xrocket"
          ? (result.mini_app_url || result.pay_url)
          : result.pay_url;
        pendingPayment = { ...result, pay_url: paymentUrl, purchaseLines };
        showPaymentWaiting(pendingPayment);
        showToast(`Счёт ${result.provider === "cryptobot" ? "Crypto Pay" : "xRocket"} создан`);
        pollPurchasePayment();
        if (result.provider === "xrocket") {
          $("xrocket-choice-modal").hidden = true;
          openPaymentLink(paymentUrl);
        }
        return;
      }

      if (result.provider === "stars" && result.invoice_link) {
        if (!tg.openInvoice) throw new Error("Telegram Stars недоступны в этом клиенте");
        tg.openInvoice(result.invoice_link, (invoiceStatus) => {
          if (invoiceStatus === "paid") {
            applyPurchasedStock(purchaseLines);
            closeCheckout();
            showSuccessScreen(result.order_number, "Товар будет доступен в истории покупок после подтверждения.");
            loadProfile();
            loadHistory();
            haptic("success");
          } else if (invoiceStatus === "cancelled" || invoiceStatus === "failed") {
            showToast("Оплата отменена", "error");
          }
        });
        return;
      }
      throw new Error("Сервер не вернул данные платежа");
    } catch (error) {
      showToast(error.message, "error");
      setStatus(error.message);
    } finally {
      payButtons.forEach((button) => {
        button.disabled = button.id === "pay-stars";
        button.classList.remove("is-loading");
        button.removeAttribute("aria-busy");
      });
    }
  });
}

function showPaymentWaiting(result) {
  const providerName = result.provider === "cryptobot" ? "Crypto Pay" : "xRocket";
  $("xrocket-choice-qr-panel").hidden = true;
  $("xrocket-qr-choice").textContent = "Оплатить через QR-код";
  $("payment-waiting").hidden = false;
  $("payment-options").hidden = true;
  $("waiting-order").textContent = result.order_number
    ? `Заказ ${result.order_number} · ${Number(result.amount || 0).toFixed(2)} USDT`
    : `Счёт ${providerName} создан`;
  $("payment-qr").src = `https://quickchart.io/qr?size=220&text=${encodeURIComponent(result.pay_url)}`;
  $("waiting-amount").textContent = `${Number(result.amount || 0).toFixed(2)} USDT`;
  $("waiting-status").textContent = "Проверяем оплату автоматически...";
  $("waiting-open").textContent = `Открыть ${providerName}`;
  $("waiting-indicator").textContent = "● Проверка каждые 4 секунды";
  const createdAt = Date.now();
  const expiresAt = createdAt + 30 * 60 * 1000;
  if (purchaseExpiryTimer) clearInterval(purchaseExpiryTimer);
  purchaseExpiryTimer = setInterval(() => {
    const remaining = Math.max(0, expiresAt - Date.now());
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    $("waiting-expiry").textContent = remaining
      ? `Счёт действует ещё ${minutes}:${String(seconds).padStart(2, "0")}`
      : "Срок счёта истёк";
    if (!remaining) {
      clearInterval(purchaseExpiryTimer);
      $("waiting-indicator").textContent = "● Счёт больше не принимается";
      $("waiting-check").disabled = true;
    }

  }, 1000);
  $("waiting-check").disabled = false;
  $("waiting-check").classList.remove("is-loading");
  $("waiting-expiry").textContent = "Счёт действует 30 минут";
  xrocketChoice = {
    payUrl: result.pay_url,
    amount: result.amount,
    mode: "purchase",
    provider: result.provider,
    qrShown: false,
  };
  setExternalPaymentProvider(result.provider);
  $("xrocket-choice-description").textContent = `Счёт создан на нужную сумму. Перейдите в ${providerName} или оплатите по QR-коду.`;
  $("xrocket-open-choice").textContent = `Перейти в ${providerName}`;
  $("xrocket-choice-modal").hidden = false;
  $("xrocket-open-choice").focus();
}

function setExternalPaymentProvider(provider) {
  const isCryptoBot = provider === "cryptobot";
  const name = isCryptoBot ? "CRYPTO PAY" : "XROCKET";
  const image = isCryptoBot ? "./assets/cryptobot-icon.png" : "./assets/xrocket-icon.png";
  $("external-payment-provider").innerHTML = `<img class="payment-provider-icon" src="${image}" alt=""> <span>${name}</span>`;
}

function showSuccessScreen(orderNumber, itemText) {
  closeCheckout();
  $("success-order").textContent = orderNumber ? `Заказ ${orderNumber} оплачен.` : "Заказ оплачен.";
  $("success-items").textContent = itemText || "Товар доступен в разделе «Покупки».";
  $("purchase-success").hidden = false;
  $("purchase-success").classList.remove("success-visible");
  requestAnimationFrame(() => $("purchase-success").classList.add("success-visible"));
  launchConfetti();
  $("success-close").focus();
}

function launchConfetti() {
  const layer = document.createElement("div");
  layer.className = "confetti-layer";
  const colors = ["#7ce7d3", "#20aaf0", "#ffffff", "#f4d37c", "#9b8cff"];
  for (let index = 0; index < 34; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${35 + Math.random() * 30}%`;
    piece.style.background = colors[index % colors.length];
    piece.style.setProperty("--x", `${(Math.random() - .5) * 80}vw`);
    piece.style.setProperty("--r", `${Math.round((Math.random() - .5) * 900)}deg`);
    piece.style.animationDelay = `${Math.random() * .22}s`;
    layer.appendChild(piece);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 2200);
}

function closeSuccess() {
  $("purchase-success").hidden = true;
}

async function checkPurchasePayment(manual = false) {
  if (!pendingPayment?.invoice_id) return false;
  const status = $("waiting-status");
  const checkButton = $("waiting-check");
  let terminal = false;
  if (manual) {
    status.textContent = "Проверяем оплату...";
    checkButton.disabled = true;
    checkButton.classList.add("is-loading");
  }
  try {
    const result = await api(`/api/purchase/status?invoice_id=${encodeURIComponent(pendingPayment.invoice_id)}`);
    if (result.status === "paid" || result.status === "fulfilled") {
      status.textContent = `Оплата подтверждена. Заказ ${result.order_number || ""} выдан.`;
      showToast("Оплата подтверждена");
      applyPurchasedStock(pendingPayment.purchaseLines || []);
      pendingPayment = null;
      if (purchasePollTimer) clearInterval(purchasePollTimer);
      if (purchaseExpiryTimer) clearInterval(purchaseExpiryTimer);
      loadHistory();
      loadProfile();
      haptic("success");
      return true;
    }
    if (result.status === "expired" || result.status === "cancelled") {
      status.textContent = "Счёт просрочен. Создайте новый заказ.";
      $("waiting-indicator").textContent = "● Счёт закрыт";
      $("waiting-check").disabled = true;
      if (manual) showToast("Счёт просрочен или отменён", "error");
      terminal = true;
      return true;
    }
    if (manual) {
      status.textContent = "Оплата ещё не поступила.";
      showToast("Платёж ещё не поступил");
    }
  } catch (error) {
    if (manual) {
      status.textContent = error.message;
      showToast(error.message, "error");
    }
  } finally {
    if (manual) {
      checkButton.disabled = terminal;
      checkButton.classList.remove("is-loading");
    }
  }
  return false;
}

function pollPurchasePayment() {
  let attempts = 0;
  if (purchasePollTimer) clearInterval(purchasePollTimer);
  purchasePollTimer = setInterval(async () => {
    if (!pendingPayment || ++attempts > 90) {
      clearInterval(purchasePollTimer);
      purchasePollTimer = null;
      if (pendingPayment) $("waiting-status").textContent = "Проверка остановлена. Нажмите «Проверить оплату».";
      return;
    }
    if (await checkPurchasePayment()) {
      clearInterval(purchasePollTimer);
      purchasePollTimer = null;
    }
  }, 4000);
}

function addToCart(id, count = 1) {
  const item = categories.find((entry) => entry.id === id);
  if (!item) return;
  const line = cart.find((entry) => entry.id === id);
  if (!item.stock) return showToast("Товар закончился", "error");
  if (line) line.quantity = Math.min(item.stock, line.quantity + count);
  else cart.push({ id, quantity: Math.min(item.stock, count), price: Number(item.price) });
  saveCart();
  renderCart();
  const card = document.querySelector(`[data-product-id="${id}"]`);
  card?.classList.remove("cart-added");
  requestAnimationFrame(() => card?.classList.add("cart-added"));
  showToast(`${item.name} добавлен в корзину`, "success");
  haptic("light");
}

function handleCartClick(event) {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  const id = Number(button.dataset.id);
  const line = cart.find((entry) => entry.id === id);
  const item = categories.find((entry) => entry.id === id);
  if (!line || !item) return;
  if (button.dataset.action === "plus") line.quantity = Math.min(item.stock, line.quantity + 1);
  if (button.dataset.action === "minus") line.quantity -= 1;
  if (button.dataset.action === "remove" || line.quantity < 1) cart = cart.filter((entry) => entry.id !== id);
  saveCart();
  renderCart();
}

function renderCart() {
  const list = $("cart-list");
  list.innerHTML = cart.map((line) => {
    const item = categories.find((entry) => entry.id === line.id);
    if (!item) return "";
    const unavailable = item.stock < 1;
    const priceChanged = line.price != null && Number(line.price) !== Number(item.price);
    const stockChanged = item.stock > 0 && line.quantity > item.stock;
    return `<article class="cart-line ${unavailable ? "is-unavailable" : ""}"><div><strong>${escapeHtml(item.name)}</strong><span>${Number(item.price).toFixed(2)} <img class="tether-price-icon cart-tether-icon" src="./assets/tether-usdt-icon.png" alt="" aria-label="Tether"></span>${priceChanged ? `<em class="cart-warning">Цена изменилась с ${Number(line.price).toFixed(2)} <img class="tether-price-icon cart-tether-icon" src="./assets/tether-usdt-icon.png" alt="" aria-label="Tether"></em>` : ""}${stockChanged ? `<em class="cart-warning">Доступно только ${item.stock} шт.</em>` : ""}${unavailable ? `<em class="cart-warning">Нет в наличии</em>` : ""}</div>
      <div class="cart-controls"><button data-action="minus" data-id="${item.id}" aria-label="Уменьшить количество">−</button><b class="quantity-value">${line.quantity}</b><button data-action="plus" data-id="${item.id}" ${unavailable ? "disabled" : ""} aria-label="Увеличить количество">+</button><button class="remove" data-action="remove" data-id="${item.id}">Удалить</button></div></article>`;
  }).join("");
  const hasItems = cart.length > 0;
  $("cart-clear").hidden = !hasItems;
  $("cart-empty").hidden = hasItems;
  $("cart-summary").hidden = !hasItems;
  const baseTotal = cart.reduce((sum, line) => {
    const item = categories.find((entry) => entry.id === line.id);
    return sum + (item ? Number(item.price) * line.quantity : 0);
  }, 0);
  const total = baseCartTotal();
  const savings = Math.max(0, baseTotal - total);
  $("cart-total").innerHTML = `${total.toFixed(2)} <img class="tether-price-icon cart-tether-icon" src="./assets/tether-usdt-icon.png" alt="" aria-label="Tether">`;
  $("cart-savings").innerHTML = `${savings.toFixed(2)} <img class="tether-price-icon cart-tether-icon" src="./assets/tether-usdt-icon.png" alt="" aria-label="Tether">`;
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  const bonusTarget = 10;
  const progress = Math.min(100, count / bonusTarget * 100);
  $("cart-progress-fill").style.width = `${progress}%`;
  $("cart-progress-label").textContent = count >= bonusTarget ? "Бонус активирован" : "До скидки 20%";
  $("cart-progress-value").textContent = count >= bonusTarget ? "−20%" : `ещё ${bonusTarget - count} ${plural(bonusTarget - count, "товар", "товара", "товаров")}`;
  $("cart-count").textContent = count;
  $("cart-count").hidden = count < 1;
  $("cart-bar").hidden = count < 1 || !$("catalog-view").classList.contains("active-view");
  $("cart-bar-count").textContent = count;
  $("cart-bar-total").innerHTML = `${baseCartTotal().toFixed(2)} <img class="tether-price-icon cart-tether-icon" src="./assets/tether-usdt-icon.png" alt="" aria-label="Tether">`;
  if (count !== previousCartCount) {
    const countNode = $("cart-count");
    countNode.classList.remove("count-pop");
    void countNode.offsetWidth;
    countNode.classList.add("count-pop");
    previousCartCount = count;
  }
  renderCartSheet();
}

function renderCartSheet() {
  const validLines = cart.filter((line) => categories.some((item) => item.id === line.id));
  const hasItems = validLines.length > 0;
  $("cart-sheet-empty").hidden = hasItems;
  $("cart-sheet-summary").hidden = !hasItems;
  $("cart-sheet-list").hidden = !hasItems;
  $("cart-sheet-list").innerHTML = validLines.map((line) => {
    const item = categories.find((entry) => entry.id === line.id);
    if (!item) return "";
    const unavailable = item.stock < 1;
    return `<article class="cart-sheet-line"><div><strong>${escapeHtml(item.name)}</strong><span>${Number(item.price).toFixed(2)} <img class="tether-price-icon cart-tether-icon" src="./assets/tether-usdt-icon.png" alt="" aria-label="Tether"></span>${unavailable ? `<span class="cart-warning">Нет в наличии</span>` : ""}</div>
      <div class="cart-controls"><button data-action="minus" data-id="${item.id}" aria-label="Уменьшить количество">−</button><b class="quantity-value">${line.quantity}</b><button data-action="plus" data-id="${item.id}" ${unavailable ? "disabled" : ""} aria-label="Увеличить количество">+</button><button class="remove" data-action="remove" data-id="${item.id}">Удалить</button></div></article>`;
  }).join("");
  const count = validLines.reduce((sum, line) => sum + line.quantity, 0);
  const baseTotal = validLines.reduce((sum, line) => {
    const item = categories.find((entry) => entry.id === line.id);
    return sum + (item ? Number(item.price) * line.quantity : 0);
  }, 0);
  const total = baseCartTotal();
  const savings = Math.max(0, baseTotal - total);
  const bonusTarget = 10;
  const progress = Math.min(100, count / bonusTarget * 100);
  $("cart-sheet-progress-fill").style.width = `${progress}%`;
  $("cart-sheet-progress-label").textContent = count >= bonusTarget ? "Бонус активирован" : "До скидки 20%";
  $("cart-sheet-progress-value").textContent = count >= bonusTarget ? "−20%" : `ещё ${bonusTarget - count} ${plural(bonusTarget - count, "товар", "товара", "товаров")}`;
  $("cart-sheet-savings").innerHTML = `${savings.toFixed(2)} <img class="tether-price-icon cart-tether-icon" src="./assets/tether-usdt-icon.png" alt="" aria-label="Tether">`;
  $("cart-sheet-total").innerHTML = `${total.toFixed(2)} <img class="tether-price-icon cart-tether-icon" src="./assets/tether-usdt-icon.png" alt="" aria-label="Tether">`;
  $("cart-sheet-checkout").disabled = !cart.length || cart.some((line) => {
    const item = categories.find((entry) => entry.id === line.id);
    return !item || item.stock < 1 || line.quantity > item.stock;
  });
}

function baseCartTotal() {
  return cart.reduce((sum, line) => {
    const item = categories.find((entry) => entry.id === line.id);
    return sum + (item && item.stock > 0 ? lineTotal(item, Math.min(line.quantity, item.stock)) : 0);
  }, 0);
}

async function loadProfile() {
  const initData = lootboxDemoMode ? "demo" : await waitForTelegramInitData();
  if (!initData) {
    $("profile-card").innerHTML = `<div class="empty-state"><span class="empty-state-visual" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="23" r="12"/><path d="M12 55c2-13 10-20 20-20s18 7 20 20M50 14l7 7M57 14l-7 7"/></svg></span><strong>Не удалось открыть профиль</strong><span>Telegram не передал данные авторизации. Откройте Mini App заново кнопкой бота.</span></div>`;
    $("referral-card").hidden = true;
    return;
  }
  try {
    const data = lootboxDemoMode ? {
      balance: 1240.50,
      purchases: 18,
      created_at: "2025-10-12T10:30:00Z",
      recovery_phrase_ready: true,
      is_admin: false,
      user: {
        first_name: "Slurpy",
        last_name: "",
        username: "SlurpyWNT",
        id: 104420,
      },
      referrals: {
        count: 7,
        earnings: 84.25,
        link: "https://t.me/AlteraStoreBot?start=demo",
      },
    } : await api("/api/profile");
    currentBalance = Number(data.balance);
    const user = data.user || {};
    if ($("recovery-setting-status")) {
      $("recovery-setting-status").textContent = data.recovery_phrase_ready
        ? "Фраза настроена и подтверждена. По соображениям безопасности повторно посмотреть её нельзя."
        : "Фраза восстановления ещё не настроена. Без неё нельзя привязать другой Telegram.";
      $("recovery-create-button").hidden = Boolean(data.recovery_phrase_ready);
    }
    const photoUrl = String(user.photo_url || "").trim();
    const avatarFallback = escapeHtml((user.first_name || user.username || "?").slice(0, 1).toUpperCase());
    const avatar = photoUrl
      ? `<img src="${escapeHtml(photoUrl)}" alt="" referrerpolicy="no-referrer" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden>${avatarFallback}</span>`
      : avatarFallback;
    const adminBadge = data.is_admin ? `<span class="admin-badge">Admin</span>` : "";
    $("profile-card").innerHTML = `<div class="profile-main"><div class="profile-avatar"><span class="profile-avatar-snow" aria-hidden="true"></span>${avatar}</div><div class="profile-identity"><h3>${escapeHtml([user.first_name, user.last_name].filter(Boolean).join(" ") || "Пользователь")}</h3><div class="profile-username"><span>${user.username ? "@" + escapeHtml(user.username) : "Без username"}</span><span class="profile-account-id">· ID ${escapeHtml(String(user.id || "—"))}</span>${adminBadge}</div></div></div>
      <div class="stats"><div><strong>${Number(data.balance).toFixed(2)}</strong><span>баланс</span><svg class="stats-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3.5" y="6" width="17" height="12" rx="3" stroke="currentColor" stroke-width="1.7"/><path d="M3.5 10h17M16.5 13.5h2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="16.5" cy="13.5" r=".7" fill="currentColor"/></svg></div><button type="button" class="referral-stat-button purchase-stat-button" data-view="history-view" data-history-tab="purchases" aria-label="Открыть историю покупок"><strong>${data.purchases || 0}</strong><span>товаров куплено</span><svg class="stats-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 8h16l-1.2 11H5.2L4 8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.5 9V6.5a3.5 3.5 0 0 1 7 0V9M9 13h6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><span class="referral-stat-arrow" aria-hidden="true">›</span></button><button type="button" class="referral-stat-button" data-referral-open aria-label="Открыть реферальную программу"><strong>${data.referrals?.count || 0}</strong><span>рефералов</span><svg class="stats-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="9" cy="8" r="3" stroke="currentColor" stroke-width="1.7"/><path d="M3.5 19v-1.5A4.5 4.5 0 0 1 8 13h2a4.5 4.5 0 0 1 4.5 4.5V19h-11ZM16 5.5a3 3 0 0 1 0 5.8M17 13.2a4.5 4.5 0 0 1 3.5 4.3V19h-3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="referral-stat-arrow" aria-hidden="true">›</span></button></div><p class="profile-date">Регистрация: ${formatDate(data.created_at)}</p>`;
    const referrals = data.referrals || {};
    currentReferrals = referrals;
    $("referral-card").innerHTML = "";
    $("referral-card").hidden = true;
    renderCatalog();
  } catch (error) {
    currentBalance = null;
    const authMessages = {
      init_data_missing: "Telegram не передал данные авторизации. Закройте Mini App и откройте его кнопкой в боте.",
      init_data_expired: "Данные авторизации устарели. Закройте Mini App и откройте его заново из бота.",
      signature_mismatch: "Сервер не подтвердил подпись Telegram. Перезапустите бота и API, чтобы загрузились основной бот и подключённые зеркала.",
      invalid_auth_date: "Telegram передал некорректное время авторизации. Перезапустите Mini App.",
      invalid_hash_format: "Telegram передал некорректные данные авторизации. Перезапустите Mini App.",
      duplicate_fields: "В данных авторизации повторяются поля. Закройте Mini App и откройте его заново.",
      init_data_too_large: "Данные авторизации слишком велики. Обратитесь в поддержку.",
      malformed_init_data: "Не удалось разобрать данные авторизации. Закройте Mini App и откройте его заново."
    };
    const message = error.authError
      ? authMessages[error.authError] || "Сервер не смог подтвердить авторизацию Telegram."
      : error.message;
    $("profile-card").innerHTML = `<div class="empty-state"><span class="empty-state-visual" aria-hidden="true"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="22"/><path d="M32 20v18M32 47h.01"/></svg></span><strong>Не удалось загрузить профиль</strong><span>${escapeHtml(message)}</span></div>`;
    $("referral-card").innerHTML = "";
    $("referral-card").hidden = true;
  }
}

async function loadHistory() {
  if (!await waitForTelegramInitData()) { $("history-status").textContent = "История доступна при открытии приложения из Telegram."; return; }
  $("history-status").textContent = "Загрузка...";
  try {
    const days = $("history-date-filter").value;
    const data = await api(`/api/history?limit=100&sort=newest&status=all&days=${encodeURIComponent(days)}`);
    $("history-list").innerHTML = data.history?.length ? data.history.map((entry) => {
      const status = entry.status || "delivered";
      const method = entry.payment_method === "xrocket" ? "xRocket" : entry.payment_method === "cryptobot" ? "Crypto Pay" : entry.payment_method === "stars" ? "Telegram Stars" : "Баланс";
      return `<article class="history-item"><div><strong>${escapeHtml(entry.product)}</strong><span>${escapeHtml(entry.item_preview || "Товар выдан")}</span><span class="history-meta"><b>${escapeHtml(entry.order_number || "Заказ")}</b> · ${method} · ${Number(entry.amount || 0).toFixed(2)} USDT</span></div><div class="history-actions"><time>${formatDate(entry.date)}</time><span class="order-status status-${escapeHtml(status)}">${statusLabel(status)}</span><div class="history-buttons"><button class="text-button" data-order-action="receive" data-history-id="${entry.id}" data-order-number="${escapeHtml(entry.order_number || "")}" ${status === "fulfilled" || status === "delivered" ? "" : "disabled"}>Получить товар</button><button class="text-button" data-order-action="copy" data-history-id="${entry.id}" ${status === "fulfilled" || status === "delivered" ? "" : "disabled"}>Скопировать товар</button><button class="text-button" data-repeat-cat="${entry.cat_id || ""}" ${entry.cat_id ? "" : "disabled"}>Повторить покупку</button><button class="text-button support-button" data-order-action="support" data-order-number="${escapeHtml(entry.order_number || "")}">Проблема с заказом</button></div></div></article>`;
    }).join("") : `<div class="empty-state"><span class="empty-illustration" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="M5 8.5h14l-1 12H6l-1-12Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 9V6.5a3 3 0 0 1 6 0V9M9 13.5l2 2 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></span><strong>Покупок пока нет</strong><span>Ваши выданные товары появятся здесь.</span><button class="secondary-button" data-view="catalog-view" type="button">Перейти в каталог</button></div>`;
    $("history-status").textContent = data.history?.length ? `${data.history.length} записей` : "";
  } catch (error) { $("history-status").innerHTML = `${escapeHtml(error.message)} <button class="text-button inline-retry" type="button" data-retry="history">Повторить</button>`; }
}

function setHistoryTab(tab) {
  if (tab !== "purchases" && tab !== "withdrawals") return;
  currentHistoryTab = tab;
  document.querySelectorAll(".history-tab").forEach((button) => {
    const active = button.dataset.historyTab === tab;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
  $("history-purchases-panel").hidden = tab !== "purchases";
  $("history-withdrawals-panel").hidden = tab !== "withdrawals";
  if (!$("history-view").hidden) {
    if (tab === "withdrawals") loadWithdrawals();
    else loadHistory();
  }
}

function decodeBase58Check(address) {
  const alphabet = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
  if (!/^[1-9A-HJ-NP-Za-km-z]+$/.test(address)) return null;
  let value = 0n;
  for (const char of address) {
    const digit = alphabet.indexOf(char);
    if (digit < 0) return null;
    value = value * 58n + BigInt(digit);
  }
  const bytes = [];
  while (value > 0n) {
    bytes.unshift(Number(value & 255n));
    value >>= 8n;
  }
  const leadingOnes = address.match(/^1*/)[0].length;
  const decoded = new Uint8Array([...Array(leadingOnes).fill(0), ...bytes]);
  if (decoded.length !== 25 || !window.crypto?.subtle) return null;
  return decoded;
}

async function isValidBase58CheckAddress(address, versions) {
  const decoded = decodeBase58Check(address);
  if (!decoded) return false;
  const payload = decoded.slice(0, 21);
  if (!versions.includes(payload[0])) return false;
  try {
    const firstHash = new Uint8Array(await window.crypto.subtle.digest("SHA-256", payload));
    const checksum = new Uint8Array(await window.crypto.subtle.digest("SHA-256", firstHash));
    return decoded.slice(21).every((byte, index) => byte === checksum[index]);
  } catch {
    return false;
  }
}

function withdrawCrc16(bytes) {
  let crc = 0;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function isValidTonAddress(address) {
  if (/^(?:0|-1):[0-9a-fA-F]{64}$/.test(address)) return true;
  if (!/^[A-Za-z0-9+/_-]{48}$/.test(address)) return false;
  try {
    const binary = atob(address.replace(/-/g, "+").replace(/_/g, "/"));
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    if (
      bytes.length !== 36
      || ![0x11, 0x51, 0x91, 0xd1].includes(bytes[0])
      || ![0, 0xff].includes(bytes[1])
    ) return false;
    const checksum = (bytes[34] << 8) | bytes[35];
    return checksum === withdrawCrc16(bytes.slice(0, 34));
  } catch {
    return false;
  }
}

function bech32Polymod(values) {
  const generators = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
  let checksum = 1;
  for (const value of values) {
    const top = checksum >>> 25;
    checksum = (((checksum & 0x1ffffff) << 5) ^ value) >>> 0;
    for (let bit = 0; bit < generators.length; bit += 1) {
      if ((top >>> bit) & 1) checksum = (checksum ^ generators[bit]) >>> 0;
    }
  }
  return checksum >>> 0;
}

function bech32ConvertBits(values, fromBits, toBits, pad) {
  let accumulator = 0;
  let bitCount = 0;
  const result = [];
  const maxValue = (1 << toBits) - 1;
  const maxAccumulator = (1 << (fromBits + toBits - 1)) - 1;
  for (const value of values) {
    if (value < 0 || (value >> fromBits)) return null;
    accumulator = ((accumulator << fromBits) | value) & maxAccumulator;
    bitCount += fromBits;
    while (bitCount >= toBits) {
      bitCount -= toBits;
      result.push((accumulator >> bitCount) & maxValue);
    }
  }
  if (pad) {
    if (bitCount) result.push((accumulator << (toBits - bitCount)) & maxValue);
  } else if (bitCount >= fromBits || ((accumulator << (toBits - bitCount)) & maxValue)) {
    return null;
  }
  return result;
}

function isValidLitecoinBech32(address) {
  const alphabet = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
  if (address.length < 8 || address.length > 90 || (address !== address.toLowerCase() && address !== address.toUpperCase())) return false;
  const value = address.toLowerCase();
  const separator = value.lastIndexOf("1");
  if (separator < 1 || value.slice(0, separator) !== "ltc" || separator + 7 > value.length) return false;
  const data = [];
  for (const char of value.slice(separator + 1)) {
    const digit = alphabet.indexOf(char);
    if (digit < 0) return false;
    data.push(digit);
  }
  const expandedHrp = [..."ltc"].map((char) => char.charCodeAt(0) >>> 5)
    .concat([0], [..."ltc"].map((char) => char.charCodeAt(0) & 31));
  const checksum = bech32Polymod(expandedHrp.concat(data));
  const values = data.slice(0, -6);
  if (!values.length || values[0] > 16) return false;
  const program = bech32ConvertBits(values.slice(1), 5, 8, false);
  if (!program) return false;
  if (values[0] === 0) return checksum === 1 && [20, 32].includes(program.length);
  return checksum === 0x2bc830a3 && program.length >= 2 && program.length <= 40;
}

async function isValidWithdrawWalletAddress(address, network) {
  if (address.length < 10 || address.length > 128) return false;
  if (network === "TRC20") return isValidBase58CheckAddress(address, [0x41]);
  if (network === "BEP20") return /^0x[0-9a-fA-F]{40}$/.test(address);
  if (network === "TON") return isValidTonAddress(address);
  if (network === "LTC") {
    return isValidLitecoinBech32(address) || isValidBase58CheckAddress(address, [0x30, 0x32]);
  }
  return false;
}

function withdrawAddressError(network) {
  return ({
    TRC20: "Для TRC20 нужен корректный адрес TRON (T… с действительной контрольной суммой).",
    BEP20: "Для BEP20 нужен адрес формата 0x и 40 шестнадцатеричных символов.",
    TON: "Для TON нужен корректный friendly-адрес или адрес формата 0:… / -1:…",
    LTC: "Для LTC нужен корректный адрес Litecoin с действительной контрольной суммой."
  })[network] || "Выберите сеть и укажите адрес в её формате.";
}

function withdrawAddressHint(network) {
  return ({
    TRC20: "Адрес TRON начинается с T; проверяется контрольная сумма.",
    BEP20: "Формат адреса: 0x и 40 шестнадцатеричных символов.",
    TON: "Вставьте friendly-адрес или raw-адрес 0:… / -1:…",
    LTC: "Поддерживаются адреса Litecoin ltc1…, L… или M…"
  })[network] || "Укажите адрес именно для выбранной сети.";
}

async function updateWalletAddressValidation() {
  const address = $("withdraw-address").value.trim();
  const network = $("withdraw-network").value;
  const sequence = ++walletAddressValidationSequence;
  const control = $("withdraw-address-control");
  const status = $("withdraw-address-status");
  const input = $("withdraw-address");
  $("withdraw-address-hint").textContent = withdrawAddressHint(network);
  control.classList.remove("is-valid", "is-invalid");
  input.setAttribute("aria-invalid", "false");
  status.textContent = "";
  if (!address) return;
  if (!network) {
    status.textContent = "Сначала выберите сеть.";
    return;
  }
  status.textContent = "Проверяем адрес…";
  const valid = await isValidWithdrawWalletAddress(address, network);
  if (sequence !== walletAddressValidationSequence) return;
  control.classList.add(valid ? "is-valid" : "is-invalid");
  input.setAttribute("aria-invalid", String(!valid));
  status.textContent = valid
    ? `Адрес соответствует сети ${network}.`
    : withdrawAddressError(network);
}

function openWithdrawModal() {
  walletAddressValidationSequence += 1;
  $("withdraw-form").reset();
  $("withdraw-status").textContent = "";
  $("withdraw-available").textContent = currentBalance === null
    ? "Доступный баланс будет проверен при создании заявки."
    : `Доступно: ${Number(currentBalance).toFixed(2)} USDT`;
  withdrawProvider = "";
  $("withdraw-wallet-fields").hidden = true;
  $("withdraw-network").required = false;
  $("withdraw-address").required = false;
  $("withdraw-address-status").textContent = "";
  $("withdraw-address-hint").textContent = withdrawAddressHint("");
  $("withdraw-address-control").classList.remove("is-valid", "is-invalid");
  $("withdraw-address").setAttribute("aria-invalid", "false");
  $("withdraw-modal").querySelectorAll("[data-withdraw-provider]").forEach((button) => {
    button.classList.remove("active");
    button.setAttribute("aria-pressed", "false");
  });
  $("withdraw-modal").hidden = false;
  document.body.classList.add("balance-sheet-open");
  requestAnimationFrame(() => $("withdraw-modal").querySelector("[data-withdraw-provider]").focus());
  haptic("light");
}

function closeWithdrawModal() {
  $("withdraw-modal").hidden = true;
  document.body.classList.remove("balance-sheet-open");
}

function selectWithdrawProvider(provider) {
  if (!["cryptobot", "xrocket", "wallet"].includes(provider)) return;
  withdrawProvider = provider;
  $("withdraw-status").textContent = "";
  $("withdraw-modal").querySelectorAll("[data-withdraw-provider]").forEach((button) => {
    const active = button.dataset.withdrawProvider === provider;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  });
  const isWallet = provider === "wallet";
  $("withdraw-wallet-fields").hidden = !isWallet;
  $("withdraw-network").required = isWallet;
  $("withdraw-address").required = isWallet;
}

async function submitWithdrawal(event) {
  event.preventDefault();
  const status = $("withdraw-status");
  const amount = Number($("withdraw-amount").value);
  let walletNetwork = "";
  let walletAddress = "";
  if (!withdrawProvider) {
    status.textContent = "Сначала выберите способ вывода.";
    return;
  }
  if (!Number.isFinite(amount) || amount < 10 || !Number.isInteger(amount * 100)) {
    status.textContent = "Сумма должна быть не менее 10 USDT и содержать не более двух знаков после запятой.";
    return;
  }
  if (withdrawProvider === "wallet") {
    walletNetwork = $("withdraw-network").value;
    walletAddress = $("withdraw-address").value.trim();
    if (!walletNetwork || !walletAddress) {
      status.textContent = "Укажите сеть и адрес кошелька.";
      return;
    }
    if (!await isValidWithdrawWalletAddress(walletAddress, walletNetwork)) {
      if (walletAddress !== $("withdraw-address").value.trim() || walletNetwork !== $("withdraw-network").value) {
        status.textContent = "Сеть или адрес изменились. Проверьте адрес ещё раз.";
        return;
      }
      $("withdraw-address-control").classList.add("is-invalid");
      $("withdraw-address").setAttribute("aria-invalid", "true");
      $("withdraw-address-status").textContent = withdrawAddressError(walletNetwork);
      $("withdraw-address").focus();
      return;
    }
    if (walletAddress !== $("withdraw-address").value.trim() || walletNetwork !== $("withdraw-network").value) {
      status.textContent = "Сеть или адрес изменились. Проверьте адрес ещё раз.";
      return;
    }
  }
  const submit = $("withdraw-submit");
  const formControls = [...$("withdraw-form").querySelectorAll("input, select, [data-withdraw-provider]")];
  const previousDisabledStates = formControls.map((control) => control.disabled);
  formControls.forEach((control) => { control.disabled = true; });
  submit.disabled = true;
  submit.classList.add("is-loading");
  submit.setAttribute("aria-busy", "true");
  status.textContent = "Создаём заявку...";
  try {
    if (!await waitForTelegramInitData()) {
      status.textContent = "Откройте приложение из Telegram, чтобы создать заявку.";
      return;
    }
    const result = await api("/api/withdrawals", {
      method: "POST",
      body: JSON.stringify({
        amount: Number(amount.toFixed(2)),
        provider: withdrawProvider,
        wallet_network: walletNetwork,
        wallet_address: walletAddress
      })
    });
    currentBalance = Number(result.balance);
    closeWithdrawModal();
    setHistoryTab("withdrawals");
    showView("history-view");
    showToast(result.message || "Заявка создана, сумма зарезервирована");
    haptic("success");
    loadProfile();
  } catch (error) {
    status.textContent = error.message || "Не удалось создать заявку.";
  } finally {
    formControls.forEach((control, index) => { control.disabled = previousDisabledStates[index]; });
    submit.disabled = false;
    submit.classList.remove("is-loading");
    submit.removeAttribute("aria-busy");
  }
}

async function loadWithdrawals() {
  if (!await waitForTelegramInitData()) {
    $("withdrawals-status").textContent = "История выводов доступна при открытии приложения из Telegram.";
    $("withdrawals-list").innerHTML = "";
    return;
  }
  $("withdrawals-status").textContent = "Загрузка...";
  try {
    const data = await api("/api/withdrawals");
    const withdrawals = data.withdrawals || [];
    $("withdrawals-list").innerHTML = withdrawals.length ? withdrawals.map((entry) => {
      const status = entry.status || "pending";
      const provider = entry.provider === "cryptobot"
        ? "@CryptoBot"
        : entry.provider === "xrocket"
          ? "@xRocket"
          : entry.provider === "wallet"
            ? `Крипто-кошелёк · ${escapeHtml(entry.wallet_network || "сеть не указана")}`
            : "Способ не указан";
      const wallet = entry.provider === "wallet" && entry.wallet_address
        ? `<span class="withdrawal-address"><code>${escapeHtml(entry.wallet_address)}</code></span>`
        : "";
      const note = status === "rejected" && entry.admin_note
        ? `<span>Причина: ${escapeHtml(entry.admin_note)}</span>`
        : "";
      return `<article class="history-item"><div><strong>Заявка на вывод #${Number(entry.id)}</strong><span>${provider}</span>${wallet}<span class="history-meta">${Number(entry.amount || 0).toFixed(2)} USDT · ${status === "pending" ? (entry.balance_reserved ? "сумма зарезервирована" : "ожидает обработки") : "создана " + escapeHtml(formatDate(entry.created_at))}</span>${note}</div><div class="history-actions"><time>${escapeHtml(formatDate(entry.created_at))}</time><span class="order-status status-${escapeHtml(status)}">${withdrawalStatusLabel(status, entry.balance_reserved)}</span>${status === "pending" ? `<div class="history-buttons"><button class="text-button" type="button" data-withdraw-cancel="${Number(entry.id)}">Отменить заявку</button></div>` : ""}</div></article>`;
    }).join("") : `<div class="empty-state"><span class="empty-state-visual" aria-hidden="true"><svg viewBox="0 0 64 64"><rect x="13" y="17" width="38" height="34" rx="8"/><path d="M22 17v-5h20v5M24 34h16M32 26v16"/></svg></span><strong>Заявок на вывод пока нет</strong><span>Созданные заявки и их статусы появятся здесь.</span></div>`;
    $("withdrawals-status").textContent = withdrawals.length ? `${withdrawals.length} заявок` : "";
  } catch (error) {
    $("withdrawals-status").innerHTML = `${escapeHtml(error.message)} <button class="text-button inline-retry" type="button" data-retry="withdrawals">Повторить</button>`;
  }
}

async function cancelWithdrawal(button) {
  const requestId = Number(button.dataset.withdrawCancel);
  if (!Number.isInteger(requestId) || requestId < 1) return;
  button.disabled = true;
  try {
    const result = await api("/api/withdrawals/cancel", {
      method: "POST",
      body: JSON.stringify({ request_id: requestId })
    });
    currentBalance = Number(result.balance);
    showToast("Заявка отменена, средства возвращены");
    haptic("success");
    await Promise.all([loadWithdrawals(), loadProfile()]);
  } catch (error) {
    showToast(error.message || "Не удалось отменить заявку", "error");
    button.disabled = false;
  }
}

function withdrawalStatusLabel(status, balanceReserved) {
  const statuses = {
    pending: "Ожидает обработки",
    approved: "Выполнена",
    rejected: balanceReserved ? "Отклонена · средства возвращены" : "Отклонена",
    cancelled: balanceReserved ? "Отменена · средства возвращены" : "Отменена"
  };
  return statuses[status] || "Статус уточняется";
}

async function loadFavorites() {
  if (!await waitForTelegramInitData()) {
    $("favorites-status").hidden = true;
    $("favorites-list").innerHTML = `<div class="empty-state favorites-empty"><span class="empty-state-visual" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="m32 9 7 14 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2 7-14Z"/></svg></span><strong>В избранном пока пусто</strong><span>Нажмите звёздочку на товаре, который хотите сохранить.</span><button class="secondary-button" data-view="catalog-view" type="button">Перейти в каталог</button></div>`;
    return;
  }
  $("favorites-status").hidden = true;
  $("favorites-list").innerHTML = `<div class="skeleton-grid favorite-skeleton-grid">${Array.from({ length: 3 }, () => `
    <article class="card skeleton-card" aria-hidden="true"><div class="skeleton skeleton-short"></div><div class="skeleton skeleton-title"></div><div class="skeleton skeleton-description"></div><div class="skeleton skeleton-price"></div><div class="skeleton skeleton-buttons"></div></article>`).join("")}</div>`;
  try {
    const data = await api("/api/favorites");
    favoriteItems = data.favorites || [];
    const stockFilter = $("favorites-stock-filter").value;
    const sort = $("favorites-sort").value;
    const visible = favoriteItems.filter((item) => stockFilter !== "in-stock" || item.stock > 0).sort((a, b) => {
      if (sort === "price-asc") return Number(a.price) - Number(b.price);
      if (sort === "price-desc") return Number(b.price) - Number(a.price);
      return Number(b.id) - Number(a.id);
    });
    $("favorites-list").innerHTML = visible.length
      ? `<div class="group-items">${visible.map((item) => `${cardTemplate({...item, favorite: true, description: "Сохранённый товар"})}
        <div class="favorite-notifications">
          <button type="button" class="notification-toggle ${item.notify_price ? "active" : ""}" data-favorite-notify="price" data-id="${item.id}" aria-pressed="${item.notify_price ? "true" : "false"}">Цена ${item.notify_price ? "включена" : "выключена"}</button>
          <button type="button" class="notification-toggle ${item.notify_stock ? "active" : ""}" data-favorite-notify="stock" data-id="${item.id}" aria-pressed="${item.notify_stock ? "true" : "false"}">Наличие ${item.notify_stock ? "включено" : "выключено"}</button>
        </div>`).join("")}</div>`
      : `<div class="empty-state favorites-empty"><span class="empty-state-visual" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="m32 9 7 14 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2 7-14Z"/></svg></span><strong>В избранном пока пусто</strong><span>Нажмите звёздочку на товаре, который хотите сохранить.</span><button class="secondary-button" data-view="catalog-view" type="button">Перейти в каталог</button></div>`;
    $("favorites-status").hidden = true;
  } catch (error) { $("favorites-status").hidden = false; $("favorites-status").innerHTML = `${escapeHtml(error.message)} <button class="text-button inline-retry" type="button" data-retry="favorites">Повторить</button>`; }
}

async function toggleFavorite(catId, button) {
  if (!await waitForTelegramInitData()) {
    showToast("Откройте приложение из Telegram", "error");
    return;
  }
  const isFavorite = button.classList.contains("is-favorite");
  button.disabled = true;
  try {
    await api("/api/favorites", {
      method: "POST",
      body: JSON.stringify({ cat_id: catId, remove: isFavorite }),
    });
    const item = categories.find((entry) => entry.id === catId);
    if (item) item.favorite = !isFavorite;
    button.classList.toggle("is-favorite", !isFavorite);
    button.innerHTML = favoriteIcon(!isFavorite);
    button.classList.remove("favorite-pop");
    void button.offsetWidth;
    button.classList.add("favorite-pop");
    haptic(!isFavorite ? "medium" : "light");
    button.setAttribute("aria-pressed", String(!isFavorite));
    button.setAttribute("aria-label", isFavorite ? "Добавить в избранное" : "Удалить из избранного");
    showToast(isFavorite ? "Удалено из избранного" : "Добавлено в избранное");
    if (document.querySelector("#favorites-view.active-view")) loadFavorites();
  } catch (error) { showToast(error.message, "error"); }
  finally { button.disabled = false; }
}

async function toggleFavoriteNotification(button) {
  if (!await waitForTelegramInitData()) {
    showToast("Откройте приложение из Telegram", "error");
    return;
  }
  const catId = Number(button.dataset.id);
  const field = button.dataset.favoriteNotify === "price" ? "notify_price" : "notify_stock";
  const currentlyEnabled = button.getAttribute("aria-pressed") === "true";
  button.disabled = true;
  try {
    await api("/api/favorites", {
      method: "POST",
      body: JSON.stringify({ cat_id: catId, [field]: !currentlyEnabled }),
    });
    button.setAttribute("aria-pressed", String(!currentlyEnabled));
    button.classList.toggle("active", !currentlyEnabled);
    button.textContent = field === "notify_price"
      ? `Цена ${!currentlyEnabled ? "включена" : "выключена"}`
      : `Наличие ${!currentlyEnabled ? "включено" : "выключено"}`;
    showToast(!currentlyEnabled ? "Уведомления включены" : "Уведомления выключены");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    button.disabled = false;
  }
}

function statusLabel(status) {
  return ({
    created: "Создан",
    pending: "Ожидает оплаты",
    paid: "Оплачен",
    fulfilled: "Товар выдан",
    delivered: "Товар выдан",
    failed: "Ошибка выдачи",
    refunded: "Возврат",
    cancelled: "Возврат",
    expired: "Возврат",
  })[status] || "Статус уточняется";
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function setStatus(message) { statusNode.textContent = message; }
function haptic(style = "light") { try { tg?.HapticFeedback?.impactOccurred(style); } catch {} }
function showToast(message, type = "default") {
  const container = $("toast-container");
  if (!container) return;
  clearTimeout(toastTimeout);
  clearTimeout(toastRemovalTimeout);
  const toast = container.querySelector(".toast") || document.createElement("div");
  container.querySelectorAll(".toast").forEach((existingToast) => {
    if (existingToast !== toast) existingToast.remove();
  });
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  if (!toast.isConnected) container.appendChild(toast);
  toast.classList.remove("toast-visible");
  void toast.offsetWidth;
  requestAnimationFrame(() => toast.classList.add("toast-visible"));
  toastTimeout = setTimeout(() => {
    toast.classList.remove("toast-visible");
    toastRemovalTimeout = setTimeout(() => toast.remove(), 220);
  }, 2600);
}
async function copyText(value) {
  if (!value) throw new Error("Ссылка недоступна");
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(value);
  const input = document.createElement("textarea");
  input.value = value;
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  document.execCommand("copy");
  input.remove();
}
async function startDeposit() {
  if (depositProvider === "stars") {
    $("deposit-status").textContent = "Оплаты через Telegram Stars отключены для всех.";
    return;
  }
  if (!await waitForTelegramInitData()) {
    showToast("Откройте приложение из Telegram", "error");
    return;
  }
  const amount = Number($("deposit-amount").value);
  const status = $("deposit-status");
  if (!Number.isFinite(amount) || amount < 1 || amount > 10000) {
    status.textContent = "Сумма должна быть от 1 до 10000 USDT.";
    return;
  }
  const submit = $("deposit-submit");
  submit.disabled = true;
  submit.classList.add("is-loading");
  submit.setAttribute("aria-busy", "true");
  status.textContent = "Создаём счёт...";
  try {
    const result = await api("/api/deposit", {
      method: "POST",
      body: JSON.stringify({ amount: Number(amount.toFixed(2)), provider: depositProvider })
    });
    if (depositProvider === "stars") {
      if (!tg?.openInvoice || !result.invoice_link) throw new Error("Telegram Stars недоступны в этом клиенте.");
      tg.openInvoice(result.invoice_link, (invoiceStatus) => {
        if (invoiceStatus === "paid") {
          showToast(`Баланс пополнен на ${amount.toFixed(2)} USDT`);
          status.textContent = "Оплата подтверждена.";
          loadProfile();
        } else if (invoiceStatus === "cancelled" || invoiceStatus === "failed") {
          status.textContent = "Оплата отменена.";
        }
      });
    } else {
      const providerName = result.provider === "cryptobot" ? "Crypto Pay" : "xRocket";
      xrocketChoice = {
        payUrl: result.pay_url,
        amount,
        invoiceId: result.invoice_id,
        mode: "deposit",
        provider: result.provider,
        qrShown: false,
      };
      $("xrocket-choice-qr-panel").hidden = true;
      $("xrocket-qr-choice").textContent = "Оплатить через QR-код";
      setExternalPaymentProvider(result.provider);
      $("xrocket-choice-description").textContent = `Счёт создан на ${amount.toFixed(2)} USDT. Перейдите в ${providerName} или оплатите по QR-коду.`;
      $("xrocket-open-choice").textContent = `Перейти в ${providerName}`;
      $("xrocket-choice-modal").hidden = false;
      status.textContent = `Ожидаем оплату ${providerName}...`;
      pollDeposit(result.invoice_id, amount);
    }
  } catch (error) {
    status.textContent = error.message;
    showToast(error.message, "error");
  } finally {
    submit.disabled = false;
    submit.classList.remove("is-loading");
    submit.removeAttribute("aria-busy");
  }
}
function pollDeposit(invoiceId, amount) {
  clearInterval(depositPollTimer);
  let attempts = 0;
  depositPollTimer = setInterval(async () => {
    if (++attempts > 90) { clearInterval(depositPollTimer); $("deposit-status").textContent = "Время ожидания истекло."; return; }
    try {
      const result = await api(`/api/deposit/status?invoice_id=${encodeURIComponent(invoiceId)}`);
      if (result.status === "paid") {
        clearInterval(depositPollTimer);
        $("deposit-status").textContent = "Оплата подтверждена.";
        showToast(`Баланс пополнен на ${amount.toFixed(2)} USDT`);
        loadProfile();
      } else if (result.status === "expired") {
        clearInterval(depositPollTimer);
        $("deposit-status").textContent = "Счёт просрочен. Создайте новый.";
      }
    } catch (error) {
      clearInterval(depositPollTimer);
      $("deposit-status").textContent = error.message;
    }
  }, 4000);
}
async function checkDepositPayment(manual = false) {
  if (!xrocketChoice?.invoiceId) return false;
  const status = $("deposit-status");
  if (manual) status.textContent = "Проверяем оплату...";
  try {
    const result = await api(`/api/deposit/status?invoice_id=${encodeURIComponent(xrocketChoice.invoiceId)}`);
    if (result.status === "paid") {
      clearInterval(depositPollTimer);
      status.textContent = "Платеж поступил. Баланс пополнен.";
      showToast(`Баланс пополнен на ${Number(xrocketChoice.amount || 0).toFixed(2)} USDT`);
      loadProfile();
      xrocketChoice = null;
      return true;
    }
    if (result.status === "expired" || result.status === "cancelled") {
      clearInterval(depositPollTimer);
      status.textContent = "Счёт просрочен или отменён. Создайте новый.";
      if (manual) showToast("Счёт просрочен или отменён", "error");
      return true;
    }
    if (manual) {
      status.textContent = "Платеж ещё не поступил.";
      showToast("Платёж ещё не поступил");
    }
  } catch (error) {
    if (manual) {
      status.textContent = error.message;
      showToast(error.message, "error");
    }
  }
  return false;
}
function plural(value, one, few, many) { const n = Math.abs(value) % 100; return (n % 10 === 1 && n !== 11) ? one : (n % 10 >= 2 && n % 10 <= 4 && (n < 10 || n >= 20)) ? few : many; }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[char])); }
function loadCart() { try { return JSON.parse(localStorage.getItem("altera-cart") || "[]").filter((line) => line && Number(line.id) > 0 && Number(line.quantity) > 0); } catch { return []; } }
function saveCart() { localStorage.setItem("altera-cart", JSON.stringify(cart)); }

function applyPurchasedStock(lines) {
  const purchased = new Map();
  lines.forEach((line) => {
    const id = Number(line.id);
    const count = Number(line.quantity);
    if (Number.isInteger(id) && Number.isFinite(count) && count > 0) {
      purchased.set(id, (purchased.get(id) || 0) + count);
    }
  });
  if (!purchased.size) return;
  for (const item of [...categories, ...favoriteItems]) {
    const count = purchased.get(Number(item.id));
    if (count) item.stock = Math.max(0, Number(item.stock || 0) - count);
  }
  cart = cart
    .map((line) => ({
      ...line,
      quantity: Math.max(0, line.quantity - (purchased.get(Number(line.id)) || 0)),
    }))
    .filter((line) => line.quantity > 0);
  saveCart();
  renderCatalog();
  renderCart();
  const product = categories.find((item) => item.id === currentProductId);
  if (product) {
    const inStock = Number(product.stock) > 0;
    const stockLabel = $("product-detail").querySelector(".product-stock");
    if (stockLabel) stockLabel.textContent = inStock ? `В наличии: ${product.stock}шт` : "Нет в наличии";
    const stockBadge = $("product-detail").querySelector(".product-stock-badge");
    if (stockBadge) stockBadge.hidden = inStock;
    const buyButton = $("product-buy");
    const cartButton = $("product-cart");
    const actions = $("product-detail").querySelector(".product-drop-actions");
    if (actions) actions.hidden = !inStock;
  }
  if ($("favorites-view").classList.contains("active-view")) loadFavorites();
  loadCatalog({ showLoading: false });
}

async function loadCatalog({ showLoading = true } = {}) {
  if (showLoading) renderCatalogSkeleton();
  try {
    restoreCatalogFilters();
    const data = await api("/api/catalog");
    categories = data.categories || [];
    $("product-suggestions").innerHTML = categories
      .map((item) => `<option value="${escapeHtml(item.name)}"></option>`)
      .join("");
    const popularQueries = data.popular_queries || [...categories].sort((a, b) => Number(b.reviews_count || 0) - Number(a.reviews_count || 0)).slice(0, 5).map((item) => item.name);
    $("popular-queries").innerHTML = popularQueries.map((query) => `<button type="button" class="query-chip" data-query="${escapeHtml(query)}">${escapeHtml(query)}</button>`).join("");
    const groups = [...new Set(categories.map((item) => item.group || "other"))];
    $("category-filter").innerHTML = `<option value="all">Все категории</option>` + groups.map((group) => `<option value="${escapeHtml(group)}">${escapeHtml(groupTitle(group))}</option>`).join("");
    const hasGoskeyProducts = categories.some(isGoskeyProduct);
    const storyGroups = groups.includes("tbank") ? groups : [...groups, "tbank"];
    $("category-stories").innerHTML = `<button class="category-story active" type="button" data-story-category="all"><span>✦</span><small>Все</small></button>` +
      storyGroups.filter((group) => group !== "tbank").map(categoryStoryTemplate).join("") +
      (hasGoskeyProducts ? '<button class="category-story" type="button" data-story-category="goskey"><span><img src="./assets/gosuslugi-key-logo.jpg" alt=""></span><small>Госключ</small></button>' : "") +
      categoryStoryTemplate("tbank");
    const savedCategory = $("category-filter").dataset.savedValue;
    if (savedCategory && groups.includes(savedCategory)) $("category-filter").value = savedCategory;
    cart = cart.filter((line) => categories.some((item) => item.id === line.id));
    cart.forEach((line) => { const item = categories.find((entry) => entry.id === line.id); line.quantity = Math.min(line.quantity, item.stock); });
    cart = cart.filter((line) => line.quantity > 0);
    saveCart();
    renderCatalog();
    renderCart();
  } catch (error) {
    statusNode.hidden = false;
    statusNode.innerHTML = `Не удалось загрузить каталог. <button class="text-button inline-retry" type="button" data-retry="catalog">Повторить</button>`;
    catalogNode.innerHTML = `<div class="empty-state"><span class="empty-illustration" aria-hidden="true">!</span><strong>Не удалось загрузить товары</strong><span>${escapeHtml(error.message || "Проверьте соединение и попробуйте ещё раз.")}</span></div>`;
  }
}

let appInitialized = false;
let activeRecoveryPhrase = "";

function initializeApp() {
  $("account-gate").hidden = true;
  if (appInitialized) return;
  appInitialized = true;
  showView("catalog-view");
  $("product-detail").innerHTML = `<div class="skeleton skeleton-product"></div>`;
  loadCatalog();
  loadProfile();
  if (localStorage.getItem(tutorialSeenKey) !== "true") {
    window.setTimeout(startTutorial, 500);
  }
}

function showAccountChoice() {
  $("account-gate").hidden = false;
  $("account-choice").hidden = false;
  $("account-login-form").hidden = true;
  $("account-backup").hidden = true;
  $("account-recovery-close").hidden = true;
  $("account-gate-title").textContent = "Приветствуем вас в Altera.";
}

async function beginRecoverySetup() {
  $("account-gate").hidden = false;
  $("account-choice").hidden = true;
  $("account-login-form").hidden = true;
  $("account-backup").hidden = false;
  $("account-recovery-close").hidden = false;
  $("account-recovery-phrase-step").hidden = false;
  $("account-recovery-check-step").hidden = true;
  $("account-gate-title").textContent = "Сохраните фразу восстановления";
  $("account-recovery-status").textContent = "";
  $("account-recovery-continue").disabled = false;
  $("account-recovery-cancel").disabled = false;
  try {
    const data = await api("/api/account/recovery/start", { method: "POST", body: "{}" });
    activeRecoveryPhrase = data.phrase;
    $("account-recovery-words").replaceChildren(...data.phrase.split(" ").map((word) => {
      const item = document.createElement("li");
      item.textContent = word;
      return item;
    }));
  } catch (error) {
    $("account-recovery-status").textContent = error.message || "Не удалось создать фразу восстановления.";
  }
}

async function cancelRecoverySetup() {
  const closeButton = $("account-recovery-close");
  const cancelButton = $("account-recovery-cancel");
  closeButton.disabled = true;
  cancelButton.disabled = true;
  try {
    await api("/api/account/recovery/cancel", { method: "POST", body: "{}" });
    activeRecoveryPhrase = "";
    $("account-recovery-words").replaceChildren();
    $("account-recovery-answers").replaceChildren();
    $("account-recovery-form").reset();
    $("account-recovery-status").textContent = "";
    $("account-recovery-check-status").textContent = "";
    $("account-recovery-close").hidden = true;
    $("account-backup").hidden = true;
    $("account-gate").hidden = true;
  } catch (error) {
    showToast(error.message || "Не удалось отменить действие. Попробуйте ещё раз.", "error");
  } finally {
    closeButton.disabled = false;
    cancelButton.disabled = false;
  }
}

async function beginRecoveryChallenge() {
  const continueButton = $("account-recovery-continue");
  continueButton.disabled = true;
  $("account-recovery-status").textContent = "";
  try {
    const data = await api("/api/account/recovery/challenge", { method: "POST", body: "{}" });
    $("account-recovery-answers").replaceChildren(...data.positions.map((position) => {
      const wrapper = document.createElement("div");
      wrapper.className = "recovery-answer";
      const label = document.createElement("label");
      label.htmlFor = `recovery-word-${position}`;
      label.textContent = `Слово №${position}`;
      const input = document.createElement("input");
      input.id = `recovery-word-${position}`;
      input.dataset.position = String(position);
      input.autocomplete = "off";
      input.autocapitalize = "none";
      input.spellcheck = false;
      input.required = true;
      wrapper.append(label, input);
      return wrapper;
    }));
    activeRecoveryPhrase = "";
    $("account-recovery-words").replaceChildren();
    $("account-recovery-phrase-step").hidden = true;
    $("account-recovery-check-step").hidden = false;
    $("account-gate-title").textContent = "Проверьте сохранение фразы";
    $("account-recovery-check-status").textContent = "";
    $("account-recovery-cancel").disabled = false;
    document.querySelector("#account-recovery-answers input").focus();
  } catch (error) {
    $("account-recovery-status").textContent = error.message || "Не удалось перейти к проверке.";
    continueButton.disabled = false;
  }
}

$("account-login-open").addEventListener("click", () => {
  $("account-choice").hidden = true;
  $("account-login-form").hidden = false;
  if (!$("account-login-words").childElementCount) {
    $("account-login-words").replaceChildren(...Array.from({ length: 12 }, (_, index) => {
      const wrapper = document.createElement("label");
      wrapper.className = "login-recovery-word";
      const number = document.createElement("span");
      number.textContent = String(index + 1);
      const input = document.createElement("input");
      input.type = "text";
      input.name = `word-${index + 1}`;
      input.autocomplete = "off";
      input.autocapitalize = "none";
      input.spellcheck = false;
      input.maxLength = 16;
      input.setAttribute("aria-label", `Слово ${index + 1}`);
      input.required = true;
      wrapper.append(number, input);
      return wrapper;
    }));
    const inputs = [...$("account-login-words").querySelectorAll("input")];
    inputs.forEach((input, index) => {
      input.addEventListener("input", () => {
        input.value = input.value.trim().split(/\s+/).pop().toLowerCase();
      });
      input.addEventListener("keydown", (event) => {
        if (event.key === "Backspace" && !input.value && index > 0) inputs[index - 1].focus();
        if ((event.key === " " || event.key === "Enter") && index < inputs.length - 1) {
          event.preventDefault();
          inputs[index + 1].focus();
        }
      });
      input.addEventListener("paste", (event) => {
        const pastedWords = event.clipboardData?.getData("text").trim().split(/\s+/) || [];
        if (pastedWords.length < 2) return;
        event.preventDefault();
        pastedWords.slice(0, 12).forEach((word, wordIndex) => {
          if (inputs[wordIndex]) inputs[wordIndex].value = word.toLowerCase();
        });
        inputs[Math.min(pastedWords.length, 11)].focus();
      });
    });
  }
  $("account-login-words").querySelector("input").focus();
});
document.querySelector("[data-account-back]").addEventListener("click", showAccountChoice);
$("recovery-create-button").addEventListener("click", beginRecoverySetup);
$("account-recovery-continue").addEventListener("click", beginRecoveryChallenge);
$("account-recovery-close").addEventListener("click", cancelRecoverySetup);
$("account-recovery-cancel").addEventListener("click", cancelRecoverySetup);
$("account-register").addEventListener("click", async (event) => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    await api("/api/account/register", { method: "POST", body: "{}" });
    initializeApp();
  } catch (error) {
    showToast(error.message || "Не удалось создать аккаунт.", "error");
    button.disabled = false;
  }
});
$("account-login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = $("account-login-status");
  const button = event.currentTarget.querySelector('button[type="submit"]');
  status.textContent = "";
  button.disabled = true;
  try {
    await api("/api/account/login", {
      method: "POST",
      body: JSON.stringify({
        phrase: [...$("account-login-words").querySelectorAll("input")]
          .map((input) => input.value.trim().toLowerCase())
          .join(" ")
      })
    });
    initializeApp();
  } catch (error) {
    status.textContent = error.message || "Не удалось привязать Telegram.";
    button.disabled = false;
  }
});
$("account-copy-phrase").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(activeRecoveryPhrase);
    showToast("Фраза скопирована. Сохраните её в надёжном месте.", "success");
  } catch {
    showToast("Не удалось скопировать. Запишите фразу вручную.", "error");
  }
});
$("account-recovery-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = $("account-recovery-check-status");
  const button = event.currentTarget.querySelector('button[type="submit"]');
  const answers = [...$("account-recovery-answers").querySelectorAll("input")].map((input) => ({
    position: Number(input.dataset.position),
    word: input.value
  }));
  status.textContent = "";
  button.disabled = true;
  try {
    await api("/api/account/recovery/confirm", { method: "POST", body: JSON.stringify({ answers }) });
    activeRecoveryPhrase = "";
    $("account-recovery-words").replaceChildren();
    $("recovery-setting-status").textContent = "Фраза подтверждена. Повторно посмотреть её нельзя.";
    initializeApp();
  } catch (error) {
    status.textContent = error.message || "Не удалось подтвердить фразу.";
    button.disabled = false;
  }
});

async function initializeAccountAccess() {
  if (!await waitForTelegramInitData()) {
    initializeApp();
    return;
  }
  try {
    const status = await api("/api/account/status");
    if (status.needs_choice) {
      showAccountChoice();
    } else {
      initializeApp();
    }
  } catch (error) {
    $("account-gate").hidden = false;
    $("account-choice").hidden = true;
    $("account-login-form").hidden = true;
    $("account-backup").hidden = false;
    $("account-gate-title").textContent = "Не удалось проверить аккаунт";
    $("account-recovery-status").textContent = error.message || "Проверьте соединение и перезапустите приложение.";
  }
}

initializeAccountAccess();

function saveCatalogFilters() {
  localStorage.setItem("altera-catalog-filters", JSON.stringify({
    search: $("search").value,
    category: $("category-filter").value,
    sort: $("sort").value,
    stock: $("stock-filter").value
  }));
}

function restoreCatalogFilters() {
  try {
    const saved = JSON.parse(localStorage.getItem("altera-catalog-filters") || "{}");
    $("search").value = saved.search || "";
    $("sort").value = saved.sort || "default";
    $("stock-filter").value = saved.stock || "all";
    if (saved.category) $("category-filter").dataset.savedValue = saved.category;
  } catch {
    localStorage.removeItem("altera-catalog-filters");
  }
}
