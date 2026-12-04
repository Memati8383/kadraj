/* Kadraj site — gezinme, şablon filtresi, sahne girişleri. */
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Kurulum komutları: panoya erişim yoksa metin seçilir; başarı uydurulmaz. */
  const copyStatus = document.createElement("p");
  copyStatus.className = "copy-status";
  copyStatus.setAttribute("role", "status");
  document.body.append(copyStatus);
  let copyStatusTimer;
  const announceCopy = (message) => {
    window.clearTimeout(copyStatusTimer);
    copyStatus.textContent = message;
    copyStatusTimer = window.setTimeout(() => { copyStatus.textContent = ""; }, 8000);
  };
  for (const command of document.querySelectorAll("code.cmd")) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "command-copy";
    button.textContent = "Komutu kopyala";
    button.setAttribute("aria-label", `Komutu kopyala: ${command.textContent.trim()}`);
    command.after(button);
    button.addEventListener("click", async () => {
      try {
        if (!navigator.clipboard) throw new Error("Panoya erişilemiyor");
        await navigator.clipboard.writeText(command.textContent.trim());
        announceCopy("Komut panoya kopyalandı.");
      } catch {
        const range = document.createRange();
        range.selectNodeContents(command);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
        announceCopy("Panoya erişilemedi. Seçili komutu Ctrl+C ile kopyalayabilirsin.");
      }
    });
  }

  /* ---------------------------------------------------------- mobil menü */
  const toggle = document.querySelector(".nav-toggle");
  const links = document.getElementById("nav-links");

  if (toggle && links) {
    let previousOverflow = null;
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute("aria-label", open ? "Menüyü kapat" : "Menüyü aç");
      links.classList.toggle("is-open", open);
      if (open && previousOverflow === null) {
        previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
      } else if (!open && previousOverflow !== null) {
        document.body.style.overflow = previousOverflow;
        previousOverflow = null;
      }
    };

    toggle.addEventListener("click", () => {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    links.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest("a")) {
        setOpen(false);
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        toggle.focus();
      }
    });

    document.addEventListener("click", (event) => {
      if (event.target instanceof Node && !links.contains(event.target) && !toggle.contains(event.target)) setOpen(false);
    });

    window.addEventListener("resize", () => {
      if (window.innerWidth > 1080) setOpen(false);
    });
  }

  /* ---------------------------------------------------------- şablon filtresi */
  const chips = Array.from(document.querySelectorAll(".filter-chip"));
  const cards = Array.from(document.querySelectorAll(".template-card"));
  const grid = document.getElementById("template-grid");
  const note = document.getElementById("filter-note");
  let activeFilter = "all";
  let searchQuery = "";
  const search = document.createElement("input");
  search.type = "search";
  search.id = "template-search";
  search.placeholder = "Akış adı veya kullanım amacı";
  const searchLabel = document.createElement("label");
  searchLabel.className = "template-search";
  const searchTitle = document.createElement("span");
  searchTitle.textContent = "Şablonlarda ara";
  searchLabel.append(searchTitle, search);
  grid?.before(searchLabel);
  search.setAttribute("aria-controls", "template-grid");
  const templateTools = document.createElement("div");
  templateTools.className = "template-tools";
  const resetTemplates = document.createElement("button");
  resetTemplates.type = "button";
  resetTemplates.className = "command-copy";
  resetTemplates.textContent = "Filtreleri temizle";
  const shareTemplates = document.createElement("button");
  shareTemplates.type = "button";
  shareTemplates.className = "command-copy";
  shareTemplates.textContent = "Bu seçimin bağlantısını kopyala";
  templateTools.append(resetTemplates, shareTemplates);
  searchLabel.after(templateTools);
  const searchTexts = new Map(cards.map((card) => [card,
    card.textContent.toLocaleLowerCase("tr-TR")]));

  /* İmleci takip eden ışık: yalnızca gerçek fare olan cihazlarda. */
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    for (const card of cards) {
      card.addEventListener("pointermove", (event) => {
        const rect = card.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width) * 100;
        const y = ((event.clientY - rect.top) / rect.height) * 100;
        card.style.setProperty("--spot-x", `${x.toFixed(1)}%`);
        card.style.setProperty("--spot-y", `${y.toFixed(1)}%`);
      });

      card.addEventListener("pointerleave", () => {
        card.style.setProperty("--spot-x", "50%");
        card.style.setProperty("--spot-y", "0%");
      });
    }
  }

  /* Kartın herhangi bir yerine tıklamak şablon penceresini açar; klavye için
     odak noktası görünür çağrı düğmesi olarak kalır. */
  for (const card of cards) {
    const title = card.querySelector("h3");
    if (title) {
      title.id ||= `template-title-${cards.indexOf(card)}`;
      card.setAttribute("aria-labelledby", title.id);
      const opener = card.querySelector(".template-open");
      if (opener) opener.setAttribute("aria-label", `${title.textContent.trim()} şablonunu incele`);
    }
    card.addEventListener("click", (event) => {
      if (event.target instanceof Element && event.target.closest(".template-open")) return;
      card.querySelector(".template-open")?.click();
    });
  }

  const applyFilter = (filter) => {
    activeFilter = filter;
    let visible = 0;
    for (const card of cards) {
      const match = (filter === "all" || card.dataset.format === filter) &&
        searchTexts.get(card).includes(searchQuery);
      card.hidden = !match;
      if (match) visible += 1;
    }

    grid?.classList.toggle("is-single", visible === 1);

    for (const chip of chips) {
      const active = chip.dataset.filter === filter;
      chip.classList.toggle("is-active", active);
      chip.setAttribute("aria-pressed", String(active));
    }

    if (note) {
      note.textContent = visible === 0
        ? "Eşleşen akış yok. Aramayı kısaltabilir veya Tümü filtresini seçebilirsin."
        : `${visible} akış gösteriliyor · süreler geçişler düşülerek hesaplanır`;
    }
    resetTemplates.disabled = filter === "all" && !searchQuery;
  };

  const selectionUrl = () => {
    const url = new URL(window.location.href);
    if (activeFilter === "all") url.searchParams.delete("format");
    else url.searchParams.set("format", activeFilter);
    if (search.value.trim()) url.searchParams.set("q", search.value.trim());
    else url.searchParams.delete("q");
    url.hash = "sablonlar";
    return url;
  };
  const saveSelection = () => {
    try { window.history.replaceState(null, "", selectionUrl()); } catch { /* Filtre yine çalışır. */ }
  };
  resetTemplates.addEventListener("click", () => {
    search.value = "";
    searchQuery = "";
    applyFilter("all");
    saveSelection();
    search.focus();
  });
  shareTemplates.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(selectionUrl().href);
      announceCopy("Seçili filtre ve aramanın bağlantısı kopyalandı.");
    } catch {
      saveSelection();
      announceCopy("Panoya erişilemedi. Bağlantıyı tarayıcının adres çubuğundan kopyalayabilirsin.");
    }
  });
  const restoreSelection = () => {
    const params = new URL(window.location.href).searchParams;
    search.value = (params.get("q") || "").slice(0, 200);
    searchQuery = search.value.trim().toLocaleLowerCase("tr-TR");
    const format = params.get("format");
    applyFilter(["landscape", "portrait", "square"].includes(format) ? format : "all");
  };
  search.maxLength = 200;
  restoreSelection();
  window.addEventListener("popstate", restoreSelection);

  search.addEventListener("input", () => {
    searchQuery = search.value.trim().toLocaleLowerCase("tr-TR");
    applyFilter(activeFilter);
    saveSelection();
  });

  for (const chip of chips) {
    chip.addEventListener("click", () => {
      applyFilter(chip.dataset.filter || "all");
      saveSelection();
    });
  }

  /* SSS: JavaScript olmadan bütün sorular yerel details öğeleriyle çalışır. */
  const faqSearch = document.getElementById("faq-search");
  const faqItems = Array.from(document.querySelectorAll(".faq-list > details"));
  if (faqSearch && faqItems.length) {
    document.getElementById("faq-tools").hidden = false;
    const filterQuestions = () => {
      const query = faqSearch.value.trim().toLocaleLowerCase("tr-TR");
      let count = 0;
      for (const item of faqItems) {
        item.hidden = !item.textContent.toLocaleLowerCase("tr-TR").includes(query);
        if (!item.hidden) count += 1;
      }
      document.getElementById("faq-count").textContent = count
        ? `${count} / ${faqItems.length} soru gösteriliyor`
        : "Eşleşen soru yok. Aramayı kısalt veya temizle.";
      document.getElementById("faq-reset").disabled = !faqSearch.value;
    };
    faqSearch.addEventListener("input", filterQuestions);
    document.getElementById("faq-reset").addEventListener("click", () => {
      faqSearch.value = "";
      filterQuestions();
      faqSearch.focus();
    });
    filterQuestions();
  }

  /* Kullanıcının hazırlık notlarıdır; kurulum veya cihaz tespiti değildir. */
  const setupChecks = Array.from(document.querySelectorAll("[data-setup-check]"));
  const setupKey = "kadraj.site.setup.v1";
  const setupNotice = document.getElementById("setup-storage-note");
  const updateSetup = () => {
    const count = setupChecks.filter((input) => input.checked).length;
    const progress = document.getElementById("setup-progress");
    if (progress) progress.textContent = `${count} / ${setupChecks.length} adım işaretlendi`;
  };
  try {
    const stored = JSON.parse(window.localStorage.getItem(setupKey) || "{}");
    for (const input of setupChecks) input.checked = stored?.[input.dataset.setupCheck] === true;
  } catch { if (setupNotice) setupNotice.hidden = false; }
  const persistSetup = () => {
    updateSetup();
    try {
      window.localStorage.setItem(setupKey, JSON.stringify(Object.fromEntries(
        setupChecks.map((input) => [input.dataset.setupCheck, input.checked]),
      )));
    } catch { if (setupNotice) setupNotice.hidden = false; }
  };
  setupChecks.forEach((input) => input.addEventListener("change", persistSetup));
  document.getElementById("setup-reset")?.addEventListener("click", () => {
    setupChecks.forEach((input) => { input.checked = false; });
    persistSetup();
  });
  updateSetup();

  /* ---------------------------------------------------------- yerel-first anı */
  const statement = document.querySelector(".statement");
  if (statement) {
    const words = Array.from(statement.querySelectorAll(".statement-line .word"));
    words.forEach((word, index) => word.style.setProperty("--i", String(index)));

    if (reduceMotion || !("IntersectionObserver" in window)) {
      statement.classList.add("is-lit");
    } else {
      const statementObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            statement.classList.add("is-lit");
            statementObserver.disconnect();
          }
        },
        { threshold: 0.42 },
      );
      statementObserver.observe(statement);
    }
  }

  /* ---------------------------------------------------------- şablon detayı */
  const dialog = document.getElementById("template-dialog");
  const openers = Array.from(document.querySelectorAll("[data-open-story]"));
  const player = document.getElementById("tpl-player");

  if (dialog && openers.length > 0 && player instanceof HTMLIFrameElement) {
    const order = openers.map((button) => button.dataset.openStory).filter(Boolean);
    const titleEl = document.getElementById("tpl-dialog-title");
    const kickerEl = document.getElementById("tpl-dialog-kicker");
    const descEl = document.getElementById("tpl-dialog-description");
    const factsEl = document.getElementById("tpl-dialog-facts");
    const scenesEl = document.getElementById("tpl-dialog-scenes");
    const timelineEl = document.getElementById("tpl-dialog-timeline");
    const countEl = document.getElementById("tpl-dialog-count");
    const panelEl = dialog.querySelector(".tpl-panel");
    const nextBtn = document.getElementById("tpl-dialog-next");
    const prevBtn = document.getElementById("tpl-dialog-prev");
    const closeBtn = dialog.querySelector(".tpl-close");
    const installEl = document.getElementById("tpl-dialog-install");
    const slot = document.getElementById("tpl-player-slot");
    let swapTimer = 0;

    let templates = null;
    let current = 0;
    let lastFocus = null;

    const fact = (label, value) => {
      if (!value) return null;
      const row = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value;
      row.append(dt, dd);
      return row;
    };

    const sceneNode = (scene, index) => {
      const li = document.createElement("li");
      li.className = "tpl-scene";

      const top = document.createElement("span");
      top.className = "tpl-scene-top";
      const num = document.createElement("span");
      num.textContent = `${String(index + 1).padStart(2, "0")} · ${scene.layoutLabel}`;
      const time = document.createElement("span");
      time.textContent = `${scene.seconds} sn`;
      top.append(num, time);

      const title = document.createElement("b");
      title.textContent = scene.title.replace(/\n+/g, " / ");

      li.append(top, title);

      if (scene.subtitle) {
        const sub = document.createElement("i");
        sub.textContent = scene.subtitle;
        li.append(sub);
      }

      if (scene.bullets.length > 0) {
        const list = document.createElement("ul");
        for (const bullet of scene.bullets) {
          const item = document.createElement("li");
          item.textContent = bullet;
          list.append(item);
        }
        li.append(list);
      }

      return li;
    };

    const render = (index) => {
      if (!templates || templates.length === 0) return;
      current = (index + templates.length) % templates.length;
      const story = templates[current];
      const ratio = story.width / story.height;

      kickerEl.textContent = `${story.lookLabel} · ${story.width} × ${story.height}`;
      titleEl.textContent = story.label;
      descEl.textContent = story.description;
      if (countEl) countEl.textContent = `${current + 1} / ${templates.length}`;

      factsEl.replaceChildren(
        ...[
          fact("Süre", `${story.seconds} sn`),
          fact("Sahne", `${story.scenes.length} sahne · ${story.fps} fps`),
          fact("Görünüm", story.lookLabel),
          fact("Geçiş", story.transitionLabel),
          fact("Altyazı", story.captions ? "Açık" : "Kapalı"),
          fact("Filigran", story.watermark || "Yok"),
        ].filter(Boolean),
      );

      scenesEl.replaceChildren(...story.scenes.map(sceneNode));

      if (timelineEl) {
        const total = story.scenes.reduce((sum, scene) => sum + Math.max(scene.seconds, 0.1), 0);
        timelineEl.replaceChildren(
          ...story.scenes.map((scene) => {
            const segment = document.createElement("span");
            segment.style.flexGrow = String(Math.max(scene.seconds, 0.1) / total);
            segment.title = scene.title.replace(/\n+/g, " / ");
            return segment;
          }),
        );
      }

      player.src = `demo/?story=${encodeURIComponent(story.id)}&embed=1`;
      player.title = `${story.label} — şablon videosu`;
      if (slot) slot.style.setProperty("--ar", ratio.toFixed(4));
      dialog.dataset.shape = ratio >= 1.2 ? "wide" : "tall";
      installEl.href = "#kurulum";

      /* Şablon değişirken künye kısa bir sönükleşmeyle yerine oturur; içerik
         kaymaz, yalnızca okunurluk kesilir. */
      if (panelEl) {
        panelEl.classList.add("is-swapping");
        window.clearTimeout(swapTimer);
        swapTimer = window.setTimeout(() => panelEl.classList.remove("is-swapping"), 130);
      }
    };

    const open = async (index) => {
      lastFocus = document.activeElement;
      await loadTemplates();
      if (!templates?.length) return;
      render(index);
      if (!dialog.open) dialog.showModal();
      dialog.focus({ preventScroll: true });
    };

    const close = () => {
      if (dialog.open) dialog.close();
    };

    dialog.addEventListener("close", () => {
      if (dialog.open) return;
      player.src = "about:blank";
      if (lastFocus instanceof HTMLElement) lastFocus.focus({ preventScroll: true });
    });

    /* Gömülü oynatıcı açılışta kendi düğmesine odaklanır; klavye ve Esc
       kısayolları pencerede kalsın diye odağı geri alıyoruz. */
    player.addEventListener("load", () => {
      if (!dialog.open) return;
      window.setTimeout(() => {
        if (dialog.open && document.activeElement === player) dialog.focus({ preventScroll: true });
      }, 450);
    });

    window.addEventListener("message", (event) => {
      if (event.origin !== window.location.origin || event.source !== player.contentWindow) return;
      if (event.data && event.data.type === "kadraj:close-template") close();
    });

    closeBtn?.addEventListener("click", close);

    nextBtn?.addEventListener("click", () => render(current + 1));
    prevBtn?.addEventListener("click", () => render(current - 1));

    dialog.addEventListener("keydown", (event) => {
      if (event.altKey || event.metaKey || event.ctrlKey) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        render(current - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        render(current + 1);
      }
    });

    /* Telefonda oklar posterin üzerine binmesin diye sahne küçülür. */
    installEl?.addEventListener("click", close);

    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) close();
    });

    for (const button of openers) {
      button.addEventListener("click", (event) => {
        event.preventDefault();
        const id = button.dataset.openStory;
        const index = id ? order.indexOf(id) : -1;
        void open(index < 0 ? 0 : index);
      });
    }

    // Şablon verisi ilk tıklamada iner; sayfa açılışına ek istek bindirmeyiz.
    let templatesReady = null;
    const loadTemplates = () => {
      if (!templatesReady) {
        templatesReady = fetch("templates.json")
          .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
          .then((payload) => {
            templates = Array.isArray(payload.stories) ? payload.stories : [];
            dialog.dataset.ready = "true";
          })
          .catch(() => {
            for (const button of openers) {
              button.disabled = true;
              button.textContent = "Önizleme yüklenemedi";
              button.title = "Bağlantını kontrol edip sayfayı yenileyebilirsin.";
            }
          });
      }
      return templatesReady;
    };
  }

  /* ------------------------------------------------ örnek video posteri */
  // Poster, sayfa açılırken değil bölüm görüş alanına yaklaşınca yüklenir.
  const sampleVideo = document.querySelector(".sample-player video[data-poster]");
  if (sampleVideo) {
    const showPoster = () => {
      const poster = sampleVideo.dataset.poster;
      if (poster && !sampleVideo.hasAttribute("poster")) {
        sampleVideo.setAttribute("poster", poster);
      }
    };
    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          showPoster();
          observer.disconnect();
        }
      }, { rootMargin: "240px" });
      observer.observe(sampleVideo);
    } else {
      showPoster();
    }
  }
})();
