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

const mobileMenuQuery = window.matchMedia("(max-width: 640px)");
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

currentYear.textContent = String(new Date().getFullYear());
