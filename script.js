document.addEventListener("DOMContentLoaded", async () => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const portfolioGrid = $("#portfolioGrid");
  const lightbox = $("#lightbox");
  const lightboxImage = $("#lightboxImage");
  const themeToggle = $("#themeToggle");
  const menuToggle = $("#menuToggle");
  const mainNav = $("#mainNav");
  let siteData = null;
  let lastFocusedElement = null;

  const esc = (value) => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
  })[char]);

  function applyTheme(theme, save = false) {
    const isDark = theme === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    document.body.classList.toggle("dark", isDark);
    themeToggle.textContent = isDark ? "☾" : "☼";
    themeToggle.setAttribute("aria-label", isDark ? "Включить светлую тему" : "Включить тёмную тему");
    if (save) {
      try { localStorage.setItem("yura-theme", theme); } catch (_) {}
    }
  }

  let savedTheme = "light";
  try { savedTheme = localStorage.getItem("yura-theme") || "light"; } catch (_) {}
  applyTheme(savedTheme);
  themeToggle.addEventListener("click", () => {
    applyTheme(document.body.classList.contains("dark") ? "light" : "dark", true);
  });

  function markMissingImage(img, label) {
    if (!img || img.dataset.fallbackApplied === "true") return;
    img.dataset.fallbackApplied = "true";
    img.classList.add("image-unavailable");
    const placeholder = document.createElement("div");
    placeholder.className = "image-placeholder";
    placeholder.textContent = label || "Фотография будет добавлена позже";
    img.insertAdjacentElement("afterend", placeholder);
    img.hidden = true;
  }

  function renderPhotographer() {
    const photographer = siteData.photographer || {};
    const heroImage = $("#heroImage");
    const aboutImage = $("#aboutImage");
    if (photographer.heroImage) heroImage.src = photographer.heroImage;
    if (photographer.aboutImage) aboutImage.src = photographer.aboutImage;
    heroImage.alt = (photographer.name || "Фотограф") + " — фотограф";
    aboutImage.alt = (photographer.name || "Фотограф") + " — обо мне";
    heroImage.addEventListener("error", () => markMissingImage(heroImage, "Портрет фотографа появится здесь"), { once: true });
    aboutImage.addEventListener("error", () => markMissingImage(aboutImage, "Фотография появится здесь"), { once: true });
    $("#heroTitle").innerHTML = `Привет! Меня зовут ${esc(photographer.name || "Юра")}.<em>${esc(photographer.slogan || "")}</em>`;
    $("#heroDescription").textContent = photographer.description || "";
    $("#aboutText").innerHTML = (Array.isArray(photographer.about) ? photographer.about : [])
      .map(paragraph => `<p>${esc(paragraph)}</p>`).join("");
  }

  function renderStats() {
    $("#aboutStats").innerHTML = (Array.isArray(siteData.stats) ? siteData.stats : [])
      .map(stat => `<div><strong>${esc(stat.value)}</strong><span>${esc(stat.label)}</span></div>`).join("");
  }

  function renderGallery() {
    const categories = Array.isArray(siteData.categories) ? siteData.categories : [];
    const photos = (Array.isArray(siteData.gallery) ? siteData.gallery : [])
      .filter(photo => photo && photo.visible !== false && photo.src)
      .sort((a, b) => (a.order || 0) - (b.order || 0));

    const availableCategories = categories.filter(category =>
      photos.some(photo => photo.category === category.id)
    );

    $("#portfolioFilters").innerHTML = [
      '<button class="filter-btn active" type="button" data-filter="all">Все работы</button>',
      ...availableCategories.map(category =>
        `<button class="filter-btn" type="button" data-filter="${esc(category.id)}">${esc(category.name)}</button>`
      )
    ].join("");

    portfolioGrid.innerHTML = photos.length ? photos.map((photo, index) => {
      const category = categories.find(item => item.id === photo.category);
      const thumbnail = photo.thumbnail || photo.src;
      return `<article class="portfolio-item ${index % 5 === 0 ? "tall" : ""}" data-category="${esc(photo.category || "")}" tabindex="0" role="button" aria-label="Открыть фотографию: ${esc(photo.title || photo.alt || "Фотография")}">
        <img src="${esc(thumbnail)}" data-full="${esc(photo.src)}" alt="${esc(photo.alt || photo.title || "Фотография")}" loading="lazy">
        <div class="portfolio-image-placeholder">Фотография будет добавлена позже</div>
        <div class="portfolio-overlay"><span>${esc(category?.name || "Фотография")}</span><h3>${esc(photo.title || "")}</h3><span class="view-photo" aria-hidden="true">↗</span></div>
      </article>`;
    }).join("") : '<p class="gallery-empty">Фотографии скоро появятся.</p>';

    $("#galleryCount").textContent = photos.length
      ? `Показано фотографий: ${photos.length}`
      : "Галерея пока пуста.";

    portfolioGrid.querySelectorAll(".portfolio-item img").forEach(img => {
      img.addEventListener("error", () => {
        img.hidden = true;
        img.parentElement.classList.add("image-missing");
      }, { once: true });
      img.addEventListener("load", () => {
        img.parentElement.classList.remove("image-missing");
      }, { once: true });
    });

    // Делегирование сохраняет один обработчик независимо от числа фильтров.
    $("#portfolioFilters").addEventListener("click", event => {
      const button = event.target.closest(".filter-btn");
      if (!button) return;
      const filter = button.dataset.filter;
      $("#portfolioFilters").querySelectorAll(".filter-btn").forEach(item =>
        item.classList.toggle("active", item === button)
      );
      let visibleCount = 0;
      portfolioGrid.querySelectorAll(".portfolio-item").forEach((item, index) => {
        const shouldShow = filter === "all" || item.dataset.category === filter;
        item.classList.toggle("hidden", !shouldShow);
        item.classList.remove("filter-enter");
        if (shouldShow) {
          visibleCount++;
          item.style.animationDelay = `${visibleCount * 45}ms`;
          void item.offsetWidth;
          item.classList.add("filter-enter");
        }
      });
      $("#galleryCount").textContent = `Показано фотографий: ${visibleCount}`;
    });
  }

  function openLightbox(item) {
    const image = item.querySelector("img");
    if (!image) return;
    const source = image.dataset.full || image.currentSrc || image.src;
    if (!source || image.hidden || image.naturalWidth === 0) return;
    lastFocusedElement = document.activeElement;
    lightboxImage.alt = image.alt || "Фотография";
    lightboxImage.onerror = () => {
      console.error("Не удалось открыть оригинал фотографии:", source);
      closeLightbox();
    };
    lightboxImage.src = source;
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    $("#lightboxClose").focus();
  }

  function closeLightbox() {
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    window.setTimeout(() => {
      if (!lightbox.classList.contains("open")) lightboxImage.removeAttribute("src");
    }, 350);
    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") lastFocusedElement.focus();
  }

  portfolioGrid.addEventListener("click", event => {
    const item = event.target.closest(".portfolio-item");
    if (item && !item.classList.contains("hidden")) openLightbox(item);
  });
  portfolioGrid.addEventListener("keydown", event => {
    const item = event.target.closest(".portfolio-item");
    if (item && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      if (!item.classList.contains("hidden")) openLightbox(item);
    }
  });
  $("#lightboxClose").addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", event => {
    if (event.target === lightbox) closeLightbox();
  });

  function renderServices() {
    const services = (Array.isArray(siteData.services) ? siteData.services : [])
      .filter(service => service && service.visible !== false)
      .sort((a, b) => (a.order || 0) - (b.order || 0));
    const selector = $("#servicesWheel");
    const options = $("#servicesGrid");
    const detail = $("#serviceDetail");
    if (!selector || !options || !detail) return;
    const symbols = ["✳", "♡", "✦", "◈", "⌁", "✧"];
    options.innerHTML = services.map((service, index) =>
      '<button class="category-tab' + (index === 0 ? ' active' : '') + '" type="button" role="tab" data-service-index="' + index + '" aria-selected="' + (index === 0) + '" aria-controls="serviceDetail">' +
      '<span class="category-tab-icon">' + esc(service.icon || symbols[index % symbols.length]) + '</span>' +
      '<span class="category-tab-copy"><small>КАТЕГОРИЯ / ' + String(index + 1).padStart(2, "0") + '</small><strong>' + esc(service.title) + '</strong></span>' +
      '<span class="category-tab-arrow">↗</span></button>'
    ).join("");
    const selectService = index => {
      const service = services[index];
      if (!service) return;
      options.querySelectorAll(".category-tab").forEach((button, buttonIndex) => {
        const active = buttonIndex === index;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
        button.tabIndex = active ? 0 : -1;
      });
      detail.innerHTML =
        '<div class="category-info-top"><span>НАПРАВЛЕНИЕ / ' + String(index + 1).padStart(2, "0") + '</span><span class="category-info-symbol">' + esc(service.icon || symbols[index % symbols.length]) + '</span></div>' +
        '<h3>' + esc(service.title) + '</h3>' +
        '<p>' + esc(service.description || "Обсудим идею и подберём подходящий формат съёмки.") + '</p>' +
        '<div class="category-info-bottom"><span>ТВОЯ ИСТОРИЯ — МОЙ ВЗГЛЯД</span><a href="#contacts">ОБСУДИТЬ СЪЁМКУ <b>↗</b></a></div>';
      detail.classList.remove("category-info-enter");
      void detail.offsetWidth;
      detail.classList.add("category-info-enter");
      selector.style.setProperty("--selected-category", index);
    };
    options.onclick = event => {
      const button = event.target.closest("[data-service-index]");
      if (button) selectService(Number(button.dataset.serviceIndex));
    };
    options.onkeydown = event => {
      const button = event.target.closest("[data-service-index]");
      if (!button || !["ArrowDown", "ArrowUp"].includes(event.key)) return;
      event.preventDefault();
      const next = (Number(button.dataset.serviceIndex) + (event.key === "ArrowDown" ? 1 : -1) + services.length) % services.length;
      selectService(next);
      options.querySelector('[data-service-index="' + next + '"]')?.focus();
    };
    if (services.length) selectService(0);
  }

  function renderProcess() {
    $("#processGrid").innerHTML = (Array.isArray(siteData.process) ? siteData.process : [])
      .map(step => `<article class="process-step"><span>${esc(step.number)}</span><h3>${esc(step.title)}</h3><p>${esc(step.description)}</p></article>`).join("");
  }

  const socialIcons = {
    telegram: '<img src="assets/telegram-svgrepo-com.svg" alt="" aria-hidden="true" loading="lazy">',
    max: '<img src="assets/max.svg" alt="" aria-hidden="true" loading="lazy">',
    vk: '<img src="assets/vk-v2-svgrepo-com.svg" alt="" aria-hidden="true" loading="lazy">'
  };

  function normalizeSocialType(social) {
    const key = String(social.icon || social.id || social.name || "").toLowerCase();
    if (key.includes("telegram") || key === "tg") return "telegram";
    if (key.includes("max")) return "max";
    if (key === "vk" || key.includes("вконтакте")) return "vk";
    return "";
  }

  function renderSocials() {
    const socials = Array.isArray(siteData.socials) ? siteData.socials : [];
    const available = socials.filter(social => {
      if (!social || social.visible === false || !social.url) return false;
      if (/your_username|your_page|example\.com|ваш_логин/i.test(social.url)) return false;
      try {
        const url = new URL(social.url);
        return url.protocol === "https:" && normalizeSocialType(social);
      } catch (_) { return false; }
    });

    const buttons = available.map(social => {
      const type = normalizeSocialType(social);
      const label = type === "telegram" ? "Telegram" : type === "max" ? "MAX" : "ВКонтакте";
      return `<a class="social-profile social-profile--${type}" href="${esc(social.url)}" target="_blank" rel="noopener noreferrer">
        <span class="social-avatar social-avatar--${type}">${socialIcons[type]}</span>
        <span class="social-profile-copy"><strong>${label}</strong><small>Открыть профиль</small></span>
        <span class="social-profile-arrow" aria-hidden="true">↗</span>
      </a>`;
    }).join("");

    const emptyMessage = '<p class="social-empty">Ссылки на профили появятся здесь после настройки адресов в data.json.</p>';
    $("#contactSocials").innerHTML = buttons || emptyMessage;
    $("#heroSocials").innerHTML = available.map(social => {
      const type = normalizeSocialType(social);
      const label = type === "telegram" ? "Telegram" : type === "max" ? "MAX" : "ВКонтакте";
      return `<a class="social-mini social-mini--${type}" href="${esc(social.url)}" target="_blank" rel="noopener noreferrer" aria-label="${label}">${socialIcons[type]}</a>`;
    }).join("");
    $("#footerSocials").innerHTML = $("#heroSocials").innerHTML;
  }

  function observeReveal() {
    // Контент не должен оставаться скрытым, если IntersectionObserver не сработал
    // (например, из-за особенностей браузера или загрузки страницы с якорем).
    const elements = document.querySelectorAll(".reveal");
    elements.forEach((element, index) => {
      element.classList.add("visible");
      element.style.transitionDelay = `${Math.min(index * 70, 350)}ms`;
    });
  }

  function closeMenu() {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Открыть меню");
  }
  menuToggle.addEventListener("click", () => {
    const isOpen = !mainNav.classList.contains("open");
    mainNav.classList.toggle("open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Закрыть меню" : "Открыть меню");
  });
  mainNav.addEventListener("click", event => {
    if (event.target.closest("a")) closeMenu();
  });
  document.addEventListener("click", event => {
    if (!event.target.closest(".site-header")) closeMenu();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      if (lightbox.classList.contains("open")) closeLightbox();
      closeMenu();
    }
  });

  try {
    const response = await fetch("data.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`Не удалось загрузить data.json: HTTP ${response.status}`);
    siteData = await response.json();
    // Каждый раздел рендерится независимо: ошибка одного блока не ломает остальные.
    const renderTasks = [
      ["профиль фотографа", renderPhotographer],
      ["статистика", renderStats],
      ["галерея", renderGallery],
      ["услуги", renderServices],
      ["этапы работы", renderProcess],
      ["социальные сети", renderSocials]
    ];
    for (const [sectionName, render] of renderTasks) {
      try { render(); }
      catch (sectionError) { console.error(`Ошибка раздела «${sectionName}»:`, sectionError); }
    }
    $("#footerDescription").textContent = siteData.photographer?.slogan || "";
    $("#copyright").textContent = `© ${new Date().getFullYear()} ${siteData.settings?.siteName || "YURA PHOTOGRAPHY"}`;
    document.title = siteData.settings?.siteTitle || "YURA PHOTOGRAPHY";
    const descriptionMeta = $('meta[name="description"]');
    if (descriptionMeta) descriptionMeta.content = siteData.settings?.description || "";
    observeReveal();
  } catch (error) {
    console.error("Ошибка загрузки сайта:", error);
    portfolioGrid.innerHTML = '<p class="load-error">Не удалось загрузить содержимое сайта. Проверьте data.json.</p>';
    $("#galleryCount").textContent = "Ошибка загрузки данных.";
  }
});
