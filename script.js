(function () {
  "use strict";

  var doc = document;
  var root = doc.documentElement;
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  root.classList.add("js");

  function all(selector, scope) {
    return Array.prototype.slice.call((scope || doc).querySelectorAll(selector));
  }

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function numberFrom(input, fallback) {
    var value = Number.parseFloat(input.value);
    return Number.isFinite(value) ? value : fallback;
  }

  function formatInteger(value) {
    try {
      return new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(value);
    } catch (error) {
      return String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    }
  }

  function setCurrentDate() {
    var targets = all("[data-today]");
    if (!targets.length) return;

    try {
      var today = new Intl.DateTimeFormat("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric"
      }).format(new Date());

      targets.forEach(function (target) {
        target.textContent = today;
      });
    } catch (error) {
      targets.forEach(function (target) {
        target.textContent = "сегодня";
      });
    }
  }

  function setupHeader() {
    var header = doc.getElementById("siteHeader");
    if (!header) return;

    var scheduled = false;

    function update() {
      header.classList.toggle("is-scrolled", window.scrollY > 22);
      scheduled = false;
    }

    window.addEventListener("scroll", function () {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(update);
    }, { passive: true });

    update();
  }

  function setupMenu() {
    var header = doc.getElementById("siteHeader");
    var toggle = doc.getElementById("menuToggle");
    var menu = doc.getElementById("mobileMenu");
    if (!header || !toggle || !menu) return;

    function setMenu(open, returnFocus) {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
      menu.setAttribute("aria-hidden", String(!open));
      menu.classList.toggle("is-open", open);
      header.classList.toggle("is-menu-open", open);
      doc.body.classList.toggle("menu-open", open);

      if (open) {
        var firstLink = menu.querySelector("a");
        if (firstLink) {
          window.setTimeout(function () {
            firstLink.focus({ preventScroll: true });
          }, reduceMotion ? 0 : 180);
        }
      } else if (returnFocus) {
        toggle.focus({ preventScroll: true });
      }
    }

    toggle.addEventListener("click", function () {
      setMenu(toggle.getAttribute("aria-expanded") !== "true", false);
    });

    all("a", menu).forEach(function (link) {
      link.addEventListener("click", function () {
        setMenu(false, false);
      });
    });

    doc.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setMenu(false, true);
      }

      if (event.key !== "Tab" || toggle.getAttribute("aria-expanded") !== "true") return;

      var focusable = all('a[href], button:not([disabled]), input:not([disabled])', header).filter(function (item) {
        return item.offsetParent !== null;
      });
      if (!focusable.length) return;

      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (event.shiftKey && doc.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && doc.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    window.addEventListener("resize", function () {
      if (window.innerWidth > 860 && toggle.getAttribute("aria-expanded") === "true") {
        setMenu(false, false);
      }
    });
  }

  function setupOfferControls() {
    var grid = doc.getElementById("offersGrid");
    var filters = doc.getElementById("filterControls");
    var sorts = doc.getElementById("sortControls");
    var status = doc.getElementById("ratingStatus");
    if (!grid || !filters || !sorts) return;

    var cards = all(".offer", grid);
    var filterButtons = all("button[data-filter]", filters);
    var sortButtons = all("button[data-sort]", sorts);
    var currentFilter = "all";
    var currentSort = "rank";
    var controlsReady = false;

    function value(card, attribute) {
      return Number(card.getAttribute(attribute)) || 0;
    }

    function applyControls() {
      var ordered = cards.slice().sort(function (a, b) {
        if (currentSort === "amount") {
          return value(b, "data-amount") - value(a, "data-amount") || value(a, "data-rank") - value(b, "data-rank");
        }
        return value(a, "data-rank") - value(b, "data-rank");
      });

      ordered.forEach(function (card) {
        grid.appendChild(card);
      });

      var visibleCount = 0;
      ordered.forEach(function (card) {
        var visible = currentFilter === "all" || card.getAttribute("data-category") === currentFilter;
        card.hidden = !visible;
        card.classList.remove("offer-anim");
        if (visible) {
          if (!reduceMotion && controlsReady) {
            void card.offsetWidth;
            card.style.setProperty("--stagger", String(visibleCount));
            card.classList.add("offer-anim");
          }
          visibleCount += 1;
        }
      });

      filterButtons.forEach(function (button) {
        button.setAttribute("aria-pressed", String(button.getAttribute("data-filter") === currentFilter));
      });

      sortButtons.forEach(function (button) {
        button.setAttribute("aria-pressed", String(button.getAttribute("data-sort") === currentSort));
      });

      if (status) {
        status.textContent = "Показано предложений: " + visibleCount + " из 9. Сортировка: " + (currentSort === "amount" ? "по сумме" : "по рейтингу") + ".";
      }
    }

    filterButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        currentFilter = button.getAttribute("data-filter") || "all";
        applyControls();
      });
    });

    sortButtons.forEach(function (button) {
      button.addEventListener("click", function () {
        currentSort = button.getAttribute("data-sort") || "rank";
        applyControls();
      });
    });

    applyControls();
    controlsReady = true;
  }

  function setupCalculator() {
    var amountRange = doc.getElementById("freebetAmountRange");
    var amountInput = doc.getElementById("freebetAmount");
    var oddsRange = doc.getElementById("oddsRange");
    var oddsInput = doc.getElementById("oddsValue");
    var result = doc.getElementById("calculatorResult");
    var formula = doc.getElementById("calculatorFormula");
    var presets = all(".presets button[data-value]");
    var payoutOptions = all('input[name="payout"]');

    if (!amountRange || !amountInput || !oddsRange || !oddsInput || !result || !formula) return;

    function setProgress(range) {
      var min = Number(range.min) || 0;
      var max = Number(range.max) || 100;
      var current = clamp(numberFrom(range, min), min, max);
      var progress = max === min ? 0 : ((current - min) / (max - min)) * 100;
      range.style.setProperty("--range-progress", progress.toFixed(2) + "%");
    }

    function updatePresets(amount) {
      presets.forEach(function (button) {
        button.setAttribute("aria-pressed", String(Number(button.getAttribute("data-value")) === amount));
      });
    }

    var shownPayout = 0;
    var tweenId = null;

    function showPayout(value) {
      if (reduceMotion) {
        result.textContent = formatInteger(value) + " ₽";
        shownPayout = value;
        return;
      }
      var from = shownPayout;
      var start = performance.now();
      var duration = 240;
      if (tweenId) window.cancelAnimationFrame(tweenId);
      result.classList.add("bump");
      var frame = function (now) {
        var t = Math.min((now - start) / duration, 1);
        var eased = 1 - Math.pow(1 - t, 2);
        result.textContent = formatInteger(Math.round(from + (value - from) * eased)) + " ₽";
        if (t < 1) tweenId = window.requestAnimationFrame(frame);
        else { tweenId = null; result.classList.remove("bump"); }
      };
      tweenId = window.requestAnimationFrame(frame);
      shownPayout = value;
    }

    function calculate() {
      var amount = clamp(numberFrom(amountInput, 10000), Number(amountInput.min), Number(amountInput.max));
      var odds = clamp(numberFrom(oddsInput, 2.1), Number(oddsInput.min), Number(oddsInput.max));
      var selected = doc.querySelector('input[name="payout"]:checked');
      var returnsStake = selected && selected.value === "sr";
      var payout = Math.max(0, Math.round(returnsStake ? amount * odds : amount * (odds - 1)));

      showPayout(payout);
      formula.textContent = returnsStake
        ? formatInteger(amount) + " ₽ × " + odds.toFixed(2) + " = " + formatInteger(payout) + " ₽"
        : formatInteger(amount) + " ₽ × (" + odds.toFixed(2) + " − 1) = " + formatInteger(payout) + " ₽";

      updatePresets(amount);
    }

    function syncFromRange(range, input) {
      input.value = range.value;
      setProgress(range);
      calculate();
    }

    function syncFromInput(input, range, decimals) {
      var fallback = numberFrom(range, Number(range.min));
      var inputValue = numberFrom(input, fallback);
      var rangeValue = clamp(inputValue, Number(range.min), Number(range.max));
      range.value = decimals ? rangeValue.toFixed(2) : String(Math.round(rangeValue));
      setProgress(range);
      calculate();
    }

    function normalize(input, decimals) {
      var normalized = clamp(numberFrom(input, Number(input.min)), Number(input.min), Number(input.max));
      input.value = decimals ? normalized.toFixed(2) : String(Math.round(normalized));
      calculate();
    }

    amountRange.addEventListener("input", function () {
      syncFromRange(amountRange, amountInput);
    });

    oddsRange.addEventListener("input", function () {
      syncFromRange(oddsRange, oddsInput);
      oddsInput.value = Number(oddsRange.value).toFixed(2);
      calculate();
    });

    amountInput.addEventListener("input", function () {
      syncFromInput(amountInput, amountRange, false);
    });

    oddsInput.addEventListener("input", function () {
      syncFromInput(oddsInput, oddsRange, true);
    });

    amountInput.addEventListener("blur", function () {
      normalize(amountInput, false);
      syncFromInput(amountInput, amountRange, false);
    });

    oddsInput.addEventListener("blur", function () {
      normalize(oddsInput, true);
      syncFromInput(oddsInput, oddsRange, true);
    });

    presets.forEach(function (button) {
      button.addEventListener("click", function () {
        var amount = Number(button.getAttribute("data-value"));
        amountInput.value = String(amount);
        amountRange.value = String(clamp(amount, Number(amountRange.min), Number(amountRange.max)));
        setProgress(amountRange);
        calculate();
      });
    });

    payoutOptions.forEach(function (radio) {
      radio.addEventListener("change", calculate);
    });

    setProgress(amountRange);
    setProgress(oddsRange);
    calculate();
  }

  function setupFaq() {
    var items = all(".faq-item");
    if (!items.length) return;

    function close(item) {
      var button = item.querySelector("button[aria-controls]");
      var panel = item.querySelector(".faq-panel");
      if (!button || !panel) return;
      button.setAttribute("aria-expanded", "false");
      panel.setAttribute("aria-hidden", "true");
      panel.classList.remove("is-open");
    }

    function open(item) {
      var button = item.querySelector("button[aria-controls]");
      var panel = item.querySelector(".faq-panel");
      if (!button || !panel) return;
      button.setAttribute("aria-expanded", "true");
      panel.setAttribute("aria-hidden", "false");
      panel.classList.add("is-open");
    }

    items.forEach(function (item) {
      var button = item.querySelector("button[aria-controls]");
      if (!button) return;

      button.addEventListener("click", function () {
        var willOpen = button.getAttribute("aria-expanded") !== "true";
        items.forEach(close);
        if (willOpen) open(item);
      });
    });
  }

  function setupReveal() {
    var items = all(".reveal");
    if (!items.length) return;

    all(".offer").forEach(function (item, index) {
      item.style.setProperty("--reveal-delay", Math.min(index % 3, 2) * 70 + "ms");
    });

    all(".step").forEach(function (item, index) {
      item.style.setProperty("--reveal-delay", index * 80 + "ms");
    });

    if (reduceMotion || !("IntersectionObserver" in window)) {
      items.forEach(function (item) {
        item.classList.add("is-visible");
      });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, {
      threshold: 0.08,
      rootMargin: "0px 0px -45px 0px"
    });

    items.forEach(function (item) {
      observer.observe(item);
    });
  }

  function setupActiveNavigation() {
    if (!("IntersectionObserver" in window)) return;

    var links = all('.desktop-nav a[href^="#"]');
    var sections = ["rating", "calculator", "how", "faq"].map(function (id) {
      return doc.getElementById(id);
    }).filter(Boolean);

    if (!links.length || !sections.length) return;

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (link) {
          var active = link.getAttribute("href") === "#" + entry.target.id;
          link.classList.toggle("is-active", active);
          if (active) {
            link.setAttribute("aria-current", "location");
          } else {
            link.removeAttribute("aria-current");
          }
        });
      });
    }, {
      rootMargin: "-30% 0px -60% 0px",
      threshold: 0
    });

    sections.forEach(function (section) {
      observer.observe(section);
    });
  }

  setCurrentDate();
  function setupCounters() {
    var counters = all("[data-count]");
    if (!counters.length || reduceMotion || !("IntersectionObserver" in window)) return;

    function runCounter(node) {
      var target = Number(node.getAttribute("data-count")) || 0;
      var start = performance.now();
      var duration = 1400;
      var frame = function (now) {
        var t = Math.min((now - start) / duration, 1);
        var eased = 1 - Math.pow(1 - t, 3);
        node.textContent = formatInteger(Math.round(target * eased));
        if (t < 1) window.requestAnimationFrame(frame);
      };
      window.requestAnimationFrame(frame);
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        runCounter(entry.target);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.6 });

    counters.forEach(function (node) { observer.observe(node); });
  }

  setupHeader();
  setupMenu();
  setupOfferControls();
  setupCalculator();
  setupFaq();
  setupReveal();
  setupActiveNavigation();
  setupCounters();
})();
