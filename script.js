const header = document.querySelector(".site-header");
const menuToggle = document.querySelector(".menu-toggle");
const navigation = document.querySelector(".navigation");
const currentYear = document.querySelector("#current-year");

function updateHeader() {
  header.classList.toggle("is-scrolled", window.scrollY > 24);
}

function closeMenu() {
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Abrir menu");
  navigation.classList.remove("is-open");
  document.body.classList.remove("menu-open");
}

updateHeader();
window.addEventListener("scroll", updateHeader, { passive: true });

menuToggle.addEventListener("click", () => {
  const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isOpen));
  menuToggle.setAttribute("aria-label", isOpen ? "Abrir menu" : "Fechar menu");
  navigation.classList.toggle("is-open", !isOpen);
  document.body.classList.toggle("menu-open", !isOpen);
  if (!isOpen) {
    window.setTimeout(() => navigation.querySelector("a")?.focus({ preventScroll: true }), 50);
  }
});

navigation.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    if (menuToggle.getAttribute("aria-expanded") === "true") {
      closeMenu();
    }
  });
});

navigation.addEventListener("click", (event) => {
  if (event.target === navigation && menuToggle.getAttribute("aria-expanded") === "true") {
    closeMenu();
  }
});

navigation.addEventListener("keydown", (event) => {
  if (event.key !== "Tab" || menuToggle.getAttribute("aria-expanded") !== "true") {
    return;
  }

  const links = [...navigation.querySelectorAll("a")];
  const firstLink = links[0];
  const lastLink = links[links.length - 1];

  if (event.shiftKey && document.activeElement === firstLink) {
    event.preventDefault();
    lastLink.focus();
  } else if (!event.shiftKey && document.activeElement === lastLink) {
    event.preventDefault();
    firstLink.focus();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
    closeMenu();
    menuToggle.focus();
  }
});

const mobileMenuQuery = window.matchMedia("(max-width: 1024px)");
mobileMenuQuery.addEventListener("change", (event) => {
  if (!event.matches && menuToggle.getAttribute("aria-expanded") === "true") {
    closeMenu();
  }
});

const revealItems = document.querySelectorAll("[data-reveal]");
if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.14 });
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}

if (currentYear) currentYear.textContent = String(new Date().getFullYear());

document.querySelectorAll(".faq-list details").forEach((item) => {
  item.addEventListener("toggle", () => {
    const symbol = item.querySelector("summary span");
    if (item.open) {
      document.querySelectorAll(".faq-list details").forEach((other) => {
        if (other !== item) other.open = false;
      });
      if (symbol) symbol.textContent = "−";
    } else if (symbol) {
      symbol.textContent = "+";
    }
  });
});

const batteryStrip = document.querySelector(".battery-strip");
if (batteryStrip) {
  const countOnce = (element) => {
    const target = Number(element.dataset.count);
    const duration = 1200;
    const start = performance.now();
    const suffix = element.dataset.suffix || "";
    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      element.textContent = String(Math.round(target * (1 - Math.pow(1 - progress, 3)))) + suffix;
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  };
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting) {
        batteryStrip.querySelectorAll("[data-count]").forEach(countOnce);
        observer.disconnect();
      }
    }, { threshold: .35 });
    observer.observe(batteryStrip);
  } else {
    batteryStrip.querySelectorAll("[data-count]").forEach(countOnce);
  }
}

if (window.location.pathname === "/" || window.location.pathname.endsWith("/index.html")) {
  const structuredData = document.createElement("script");
  structuredData.type = "application/ld+json";
  structuredData.textContent = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Store",
    name: "RX Mobilidade",
    url: "https://rx-mobilidade.vercel.app/",
    image: "https://rx-mobilidade.vercel.app/assets/hero1.webp",
    logo: "https://rx-mobilidade.vercel.app/assets/logo.webp",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Praça Tufi Nami, 706",
      addressLocality: "Praia Grande",
      addressRegion: "SP",
      postalCode: "11701-500",
      addressCountry: "BR"
    },
    sameAs: [
      "https://www.instagram.com/rx.mobilidadeeletrica/",
      "https://www.google.com/maps/place/Rx+mobilidade/@-24.0074,-46.4227,17z/"
    ]
  });
  document.head.append(structuredData);
}
