document.addEventListener("DOMContentLoaded", async () => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const portfolioGrid = $("#portfolioGrid");
  const lightbox = $("#lightbox");
  const lightboxImage = $("#lightboxImage");
  const themeToggle = $("#themeToggle");
  const menuToggle = $("#menuToggle");
  const mainNav = $("#mainNav");
  let siteData = null;
  let activeFilter = "all";
  let lastFocusedElement = null;

  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
  })[c]);

  function applyTheme(theme, save = false) {
    const dark = theme === "dark";
    document.documentElement.classList.toggle("dark", dark);
    document.body.classList.toggle("dark", dark);
    themeToggle.textContent = dark ? "☾" : "☼";
    themeToggle.setAttribute("aria-label", dark ? "Включить светлую тему" : "Включить тёмную тему");
    if (save) {
      try { localStorage.setItem("yura-theme", theme); } catch (_) {}
    }
  }

  let initialTheme = "light";
  try { initialTheme = localStorage.getItem("yura-theme") || "light"; } catch (_) {}
  applyTheme(initialTheme);
  themeToggle.addEventListener("click", () => {
    applyTheme(document.body.classList.contains("dark") ? "light" : "dark", true);
  });

  function renderPhotographer() {
    const p = siteData.photographer || {};
    $("#heroImage").src = p.heroImage || "";
    $("#heroImage").alt = (p.name || "Фотограф") + " — фотограф";
    $("#aboutImage").src = p.aboutImage || "";
    $("#aboutImage").alt = (p.name || "Фотограф") + " — обо мне";
    $("#heroTitle").innerHTML = `Привет! Меня зовут ${esc(p.name || "Юра")}.<em>${esc(p.slogan || "")}</em>`;
    $("#heroDescription").textContent = p.description || "";
    $("#aboutText").innerHTML = (p.about || []).map(t => `<p>${esc(t)}</p>`).join("");
  }

  function renderGallery() {
    const categories = siteData.categories || [];
    const photos = (siteData.gallery || []).filter(p => p.visible !== false)
      .filter(p => p.src && p.thumbnail)
      .sort((a,b) => (a.order || 0) - (b.order || 0));

    const available = categories.filter(c => photos.some(p => p.category === c.id));
    $("#portfolioFilters").innerHTML = [
      '<button class="filter-btn active" type="button" data-filter="all">Все работы</button>',
      ...available.map(c => `<button class="filter-btn" type="button" data-filter="${esc(c.id)}">${esc(c.name)}</button>`)
    ].join("");

    portfolioGrid.innerHTML = photos.map((p,i) => {
      const cat = categories.find(c => c.id === p.category);
      return `<article class="portfolio-item ${i % 5 === 0 ? "tall" : ""}" data-category="${esc(p.category)}" tabindex="0" role="button" aria-label="Открыть фотографию: ${esc(p.title)}">
        <img src="${esc(p.thumbnail || p.src)}" data-full="${esc(p.src)}" alt="${esc(p.alt)}" loading="lazy">
        <div class="portfolio-overlay"><span>${esc(cat?.name || p.category)}</span><h3>${esc(p.title)}</h3><button class="view-photo" type="button" tabindex="-1" aria-label="Посмотреть фотографию">↗</button></div>
      </article>`;
    }).join("");

    $("#galleryCount").textContent = photos.length ? `Показано фотографий: ${photos.length}` : "Фотографии пока не добавлены.";
    $("#portfolioFilters").addEventListener("click", e => {
      const button = e.target.closest(".filter-btn");
      if (!button) return;
      activeFilter = button.dataset.filter;
      $("#portfolioFilters").querySelectorAll(".filter-btn").forEach(b => b.classList.toggle("active", b === button));
      portfolioGrid.querySelectorAll(".portfolio-item").forEach((item, i) => {
        const show = activeFilter === "all" || item.dataset.category === activeFilter;
        item.classList.toggle("hidden", !show);
        item.classList.remove("filter-enter");
        if (show) {
          void item.offsetWidth;
          item.style.animationDelay = `${i * 45}ms`;
          item.classList.add("filter-enter");
        }
      });
      const count = [...portfolioGrid.querySelectorAll(".portfolio-item")].filter(x => !x.classList.contains("hidden")).length;
      $("#galleryCount").textContent = `Показано фотографий: ${count}`;
    });
  }

  // Один делегированный обработчик открытия — без дублирующих слушателей.
  function openLightbox(item) {
    const img = item.querySelector("img");
    if (!img) return;
    const src = img.dataset.full || img.currentSrc || img.src;
    if (!src) return;
    lastFocusedElement = document.activeElement;
    lightboxImage.alt = img.alt || "Фотография";
    lightboxImage.src = src;
    lightbox.classList.add("open");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    $("#lightboxClose").focus();
  }
  function closeLightbox() {
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    setTimeout(() => {
      if (!lightbox.classList.contains("open")) lightboxImage.removeAttribute("src");
    }, 350);
    if (lastFocusedElement?.focus) lastFocusedElement.focus();
  }
  portfolioGrid.addEventListener("click", e => {
    const item = e.target.closest(".portfolio-item");
    if (item && !item.classList.contains("hidden")) openLightbox(item);
  });
  portfolioGrid.addEventListener("keydown", e => {
    const item = e.target.closest(".portfolio-item");
    if (item && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      if (!item.classList.contains("hidden")) openLightbox(item);
    }
  });
  $("#lightboxClose").addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", e => { if (e.target === lightbox) closeLightbox(); });

  function renderStats() {
    $("#aboutStats").innerHTML = (siteData.stats || []).map(s => `<div><strong>${esc(s.value)}</strong><span>${esc(s.label)}</span></div>`).join("");
  }
  function renderServices() {
    const list = (siteData.services || []).filter(s => s.visible !== false).sort((a,b) => (a.order||0)-(b.order||0));
    $("#servicesGrid").innerHTML = list.map((s,i) => `<article class="service-card ${i===0?"featured":""}"><span class="service-number">${String(i+1).padStart(2,"0")}</span><div class="service-icon">${esc(s.icon||"✳")}</div><h3>${esc(s.title)}</h3><p>${esc(s.description)}</p><div class="service-bottom"><strong>${s.priceFrom?"от ":""}${Number(s.price).toLocaleString("ru-RU")} ${esc(siteData.settings?.currency||"₽")}</strong><a href="#contacts" data-service="${esc(s.id)}">ОБСУДИТЬ СЪЁМКУ ↗</a></div></article>`).join("");
    $("#clientService").innerHTML = '<option value="">Выбери вариант</option>' + list.map(s => `<option value="${esc(s.id)}">${esc(s.title)}</option>`).join("");
    $("#servicesGrid").addEventListener("click", e => {
      const link = e.target.closest("[data-service]");
      if (link) $("#clientService").value = link.dataset.service;
    });
  }
  function renderProcess() {
    $("#processGrid").innerHTML = (siteData.process || []).map(s => `<article class="process-step"><span>${esc(s.number)}</span><h3>${esc(s.title)}</h3><p>${esc(s.description)}</p></article>`).join("");
  }
  function renderReviews() {
    $("#reviewsGrid").innerHTML = (siteData.reviews || []).filter(r => r.visible !== false).map((r,i) => `<article class="review-card ${i===0?"review-highlight":""}"><div class="review-stars">${"★".repeat(Math.max(0,Math.min(5,Number(r.rating)||5)))}</div><p>“${esc(r.text)}”</p><h3>${esc(r.name)}</h3><span>${esc(r.service)}</span></article>`).join("");
  }
  function renderContacts() {
    const c = siteData.contacts || {};
    const links = [];
    if (c.telegram && !c.telegram.includes("your_username")) links.push(["Telegram",c.telegram]);
    if (c.vk && !c.vk.includes("your_page")) links.push(["ВКонтакте",c.vk]);
    if (c.email && !c.email.includes("your@email")) links.push(["Email","mailto:"+c.email]);
    if (c.phone) links.push(["Телефон","tel:"+c.phone]);
    $("#contactLinks").innerHTML = links.map(([n,u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)} ↗</a>`).join("");
  }
  function renderSocials() {
    const links = (siteData.socials || []).filter(s => s.visible !== false && s.url);
    const html = links.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(s.name)}">${esc(s.name)} ↗</a>`).join("");
    $("#heroSocials").innerHTML = html;
    $("#footerSocials").innerHTML = html;
  }
  function observeReveal() {
    const nodes = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) { nodes.forEach(n => n.classList.add("visible")); return; }
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add("visible"); observer.unobserve(entry.target); }
    }), {threshold:0.12});
    nodes.forEach(n => observer.observe(n));
  }
  function closeMenu() {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded","false");
    menuToggle.setAttribute("aria-label","Открыть меню");
  }
  menuToggle.addEventListener("click", () => {
    const open = !mainNav.classList.contains("open");
    mainNav.classList.toggle("open",open);
    menuToggle.setAttribute("aria-expanded",String(open));
    menuToggle.setAttribute("aria-label",open?"Закрыть меню":"Открыть меню");
  });
  mainNav.addEventListener("click", e => { if (e.target.closest("a")) closeMenu(); });
  document.addEventListener("click", e => {
    if (!e.target.closest(".site-header")) closeMenu();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { closeLightboxIfOpen(); closeMenu(); }
  });
  function closeLightboxIfOpen() { if (lightbox.classList.contains("open")) closeLightbox(); }

  $("#contactForm").addEventListener("submit", e => {
    e.preventDefault();
    $("#formMessage").textContent = "Спасибо! Форма пока работает в демонстрационном режиме — отправка заявки ещё не подключена.";
  });

  try {
    const response = await fetch("data.json", {cache:"no-cache"});
    if (!response.ok) throw new Error("Не удалось загрузить data.json: " + response.status);
    siteData = await response.json();
    renderPhotographer();
    renderStats();
    renderGallery();
    renderServices();
    renderProcess();
    renderReviews();
    renderContacts();
    renderSocials();
    $("#footerDescription").textContent = siteData.photographer?.slogan || "";
    $("#copyright").textContent = `© ${new Date().getFullYear()} ${siteData.settings?.siteName || "YURA PHOTOGRAPHY"}`;
    document.title = siteData.settings?.siteTitle || "YURA PHOTOGRAPHY";
    const meta = $('meta[name="description"]');
    if (meta) meta.content = siteData.settings?.description || "";
    observeReveal();
  } catch (error) {
    console.error("Ошибка загрузки сайта:", error);
    portfolioGrid.innerHTML = '<p class="load-error">Не удалось загрузить содержимое сайта. Проверьте data.json.</p>';
    $("#galleryCount").textContent = "Ошибка загрузки данных.";
  }
});
