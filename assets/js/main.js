// PartyKlik — navigatie, lightbox en kleine interacties
(function () {
  "use strict";

  // Adaptieve header: 'verduistert' mee zolang de donkere hero achter de
  // header zit, en wordt weer de lichte balk zodra je bij lichte content komt.
  (function adaptiveHeader() {
    var header = document.querySelector(".site-header");
    var hero = document.querySelector(".hero, .page-hero");
    if (!header || !hero) return;
    function onScroll() {
      var threshold = hero.offsetHeight - header.offsetHeight - 4;
      if (window.scrollY < threshold) header.classList.add("over-hero");
      else header.classList.remove("over-hero");
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
  })();

  // Flits-oorsprong exact op de ringlamp in de herofoto zetten.
  // object-fit: cover snijdt de foto per schermformaat anders bij; hieronder
  // rekenen we uit waar het punt (ringlamp) in de bronfoto op het scherm valt.
  (function positioneerFlits() {
    var hero = document.querySelector(".hero");
    var img = hero && hero.querySelector(".hero-media img");
    if (!hero || !img) return;
    var FX = 0.342, FY = 0.232; // positie van de ringlamp in de bronfoto (fractie)
    var POSX = 0.5, POSY = 0.38; // object-position: center 38%
    function update() {
      var CW = hero.clientWidth, CH = hero.clientHeight;
      var NW = img.naturalWidth || 1200, NH = img.naturalHeight || 1600;
      if (!CW || !CH) return;
      var scale = Math.max(CW / NW, CH / NH);
      var RW = NW * scale, RH = NH * scale;
      var sx = (CW - RW) * POSX + FX * RW;
      var sy = (CH - RH) * POSY + FY * RH;
      hero.style.setProperty("--flash-x", ((sx / CW) * 100).toFixed(1) + "%");
      hero.style.setProperty("--flash-y", ((sy / CH) * 100).toFixed(1) + "%");
    }
    if (img.complete && img.naturalWidth) update();
    else img.addEventListener("load", update);
    window.addEventListener("resize", update);
  })();

  // Intro "de foto wordt gemaakt" — klasse is pre-paint gezet door een inline
  // snippet in de <head> van elke pagina; hier de aftelling tonen, opruimen en de
  // sessie markeren.
  if (document.documentElement.classList.contains("intro-pending")) {
    try {
      sessionStorage.setItem("pk-intro", "1");
    } catch (e) {}

    // Photobooth-aftelling "3 · 2 · 1 · Lachen! 📸" in het zoeker-kader.
    // Alleen tonen als beweging is toegestaan; anders blijft het rustig.
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      var heroEl = document.querySelector(".hero, .page-hero");
      if (heroEl) {
        var cd = document.createElement("div");
        cd.className = "pk-countdown";
        cd.setAttribute("aria-hidden", "true");
        cd.innerHTML =
          '<span class="pk-cd-num pk-cd-3">3</span>' +
          '<span class="pk-cd-num pk-cd-2">2</span>' +
          '<span class="pk-cd-num pk-cd-1">1</span>' +
          '<span class="pk-cd-smile"><span class="pk-cd-emoji">📸</span>Lachen!</span>';
        heroEl.appendChild(cd);
        window.setTimeout(function () {
          cd.remove();
        }, 2900);
      }
    }

    window.setTimeout(function () {
      document.documentElement.classList.remove("intro-pending");
    }, 2900);
  }

  // Scroll-reveal: stappen komen gestaffeld in beeld
  var revealItems = Array.prototype.slice.call(document.querySelectorAll(".steps li"));
  if (
    revealItems.length &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    document.documentElement.classList.add("reveal-ready");
    var revealCheck = function () {
      var batch = 0;
      revealItems = revealItems.filter(function (el) {
        if (el.getBoundingClientRect().top < window.innerHeight * 0.88) {
          window.setTimeout(function () {
            el.classList.add("in-view");
          }, 150 * batch++);
          return false;
        }
        return true;
      });
      if (!revealItems.length) {
        window.removeEventListener("scroll", revealCheck);
        window.removeEventListener("resize", revealCheck);
      }
    };
    window.addEventListener("scroll", revealCheck, { passive: true });
    // Ook bij een hoger venster: Googlebot scrolt niet, maar rekt het venster op.
    window.addEventListener("resize", revealCheck);
    revealCheck();
  }

  // Mobiel menu
  var toggle = document.querySelector(".nav-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = document.body.classList.toggle("nav-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      toggle.setAttribute("aria-label", open ? "Menu sluiten" : "Menu openen");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape" || !document.body.classList.contains("nav-open")) return;
      toggle.click();
      toggle.focus();
    });
  }

  // Lightbox voor galerijfoto's
  var links = document.querySelectorAll(".gallery a[href$='.jpg']");
  if (links.length) {
    var box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "Fotoweergave");
    box.innerHTML =
      '<img alt=""><button type="button" aria-label="Sluiten">×</button>';
    document.body.appendChild(box);
    var img = box.querySelector("img");
    var geopend = null; // de foto waar de focus na sluiten naar terug moet

    function close() {
      if (!geopend) return;
      box.classList.remove("open");
      document.body.classList.remove("lightbox-open");
      img.removeAttribute("src");
      geopend.focus();
      geopend = null;
    }

    links.forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        geopend = a;
        img.src = a.getAttribute("href");
        img.alt = a.querySelector("img") ? a.querySelector("img").alt : "";
        box.classList.add("open");
        document.body.classList.add("lightbox-open");
        box.querySelector("button").focus();
      });
    });

    box.addEventListener("click", function (e) {
      if (e.target !== img) close();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") close();
      // De sluitknop is het enige bedienbare element: focus blijft binnen de fotoweergave.
      if (e.key === "Tab" && geopend) {
        e.preventDefault();
        box.querySelector("button").focus();
      }
    });
  }
})();
