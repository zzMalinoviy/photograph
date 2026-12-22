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
    $("#servicesGrid").innerHTML = services.map((service, index) =>
      `<article class="service-card ${index === 0 ? "featured" : ""}">
        <span class="service-number">${String(index + 1).padStart(2, "0")}</span>
        <div class="service-icon">${esc(service.icon || "✳")}</div>
        <h3>${esc(service.title)}</h3><p>${esc(service.description)}</p>
        <div class="service-bottom">
          <strong>${service.priceFrom ? "от " : ""}${Number(service.price || 0).toLocaleString("ru-RU")} ${esc(siteData.settings?.currency || "₽")}</strong>
          <a href="#contacts">ОБСУДИТЬ СЪЁМКУ ↗</a>
        </div>
      </article>`
    ).join("");
  }

  function renderProcess() {
    $("#processGrid").innerHTML = (Array.isArray(siteData.process) ? siteData.process : [])
      .map(step => `<article class="process-step"><span>${esc(step.number)}</span><h3>${esc(step.title)}</h3><p>${esc(step.description)}</p></article>`).join("");
  }

  function renderReviews() {
    $("#reviewsGrid").innerHTML = (Array.isArray(siteData.reviews) ? siteData.reviews : [])
      .filter(review => review && review.visible !== false)
      .map((review, index) => {
        const rating = Math.max(0, Math.min(5, Number(review.rating) || 5));
        return `<article class="review-card ${index === 0 ? "review-highlight" : ""}">
          <div class="review-stars" aria-label="Оценка: ${rating} из 5">${"★".repeat(rating)}</div>
          <p>“${esc(review.text)}”</p><h3>${esc(review.name)}</h3><span>${esc(review.service)}</span>
        </article>`;
      }).join("");
  }

  const socialIcons = {
    telegram: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M21.7 4.3 18.5 20c-.2 1.1-.9 1.3-1.8.8l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L6 13.4l-4.9-1.5c-1.1-.3-1.1-1.1.2-1.6L20.4 3c.9-.3 1.7.2 1.3 1.3Z"/></svg>',
    max: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.2c-5.5 0-9.8 3.8-9.8 8.8 0 2.4 1 4.5 2.7 6.1l-.7 3.2c-.1.6.5 1 1 .7l3.3-1.7c1.1.3 2.3.5 3.5.5 5.5 0 9.8-3.8 9.8-8.8S17.5 2.2 12 2.2Zm-1.1 13.1-3.5-3.7 8.8-4.8-4.7 8.4c-.2.4-.4.4-.6.1Z"/></svg>',
    vk: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3.2 7.2h3.1c.2 3.5 1.6 5 2.7 5.3V7.2h2.9v3c1.1-.1 2.3-1.5 2.7-3h2.9c-.2 1.2-1.4 2.7-2.4 3.4 1 .5 2.5 1.8 3 3.8h-3.2c-.5-1.4-1.8-2.5-3-2.6v2.6H11C6.1 14.4 3.4 11 3.2 7.2Z"/></svg>'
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
      ["отзывы", renderReviews],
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
