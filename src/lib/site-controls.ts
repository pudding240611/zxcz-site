const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const copyTimers = new Map<HTMLButtonElement, number>();
let tocObserver: IntersectionObserver | undefined;
let pageVersion = 0;

type Theme = "light" | "dark" | "system";

function readTheme(): Theme {
  try {
    const theme = localStorage.getItem("theme");
    if (theme === "light" || theme === "dark") return theme;
  } catch {}
  return "system";
}

let theme = readTheme();

function applyTheme(doc: Document) {
  const dark = theme === "dark" || (theme === "system" && systemTheme.matches);
  doc.documentElement.classList.toggle("dark", dark);
  doc
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute("content", dark ? "#09090b" : "#f8fafc");
}

function updateThemeButtons() {
  document
    .querySelectorAll<HTMLButtonElement>("button[data-theme]")
    .forEach((button) => {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.theme === theme),
      );
    });
}

function setTheme(value: Theme) {
  theme = value;
  try {
    localStorage.setItem("theme", value);
  } catch {}
  applyTheme(document);
  updateThemeButtons();
}

function onScroll() {
  document.documentElement.classList.toggle("scrolled", window.scrollY > 0);
}

function clipboardLabels() {
  return document.documentElement.lang.toLowerCase().startsWith("zh")
    ? {
        code: "复制代码",
        heading: "复制章节链接",
        copied: "已复制",
        failed: "复制失败",
      }
    : {
        code: "Copy code",
        heading: "Copy section link",
        copied: "Copied",
        failed: "Copy failed",
      };
}

async function copyToClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const previousFocus = document.activeElement;
    const field = document.createElement("textarea");
    field.value = text;
    field.readOnly = true;
    field.className = "clipboard-field";
    document.body.append(field);
    field.select();

    try {
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      field.remove();
      if (previousFocus instanceof HTMLElement)
        previousFocus.focus({ preventScroll: true });
    }
  }
}

function showCopyFeedback(button: HTMLButtonElement, copied: boolean) {
  window.clearTimeout(copyTimers.get(button));
  const labels = clipboardLabels();
  const feedback = copied ? labels.copied : labels.failed;
  const text = button.querySelector<HTMLElement>("[data-copy-label]");
  const status = document.querySelector<HTMLElement>("#copy-status");
  const originalText = button.dataset.copyLabel;
  const originalAriaLabel = button.dataset.copyAriaLabel;
  if (status) status.textContent = feedback;
  if (text) text.textContent = feedback;
  if (originalAriaLabel) button.setAttribute("aria-label", feedback);
  button.dataset.copyState = copied ? "copied" : "failed";
  copyTimers.set(
    button,
    window.setTimeout(() => {
      if (text && originalText) text.textContent = originalText;
      if (originalAriaLabel)
        button.setAttribute("aria-label", originalAriaLabel);
      if (status?.textContent === feedback) status.textContent = "";
      delete button.dataset.copyState;
      copyTimers.delete(button);
    }, 1800),
  );
}

const codeIcon =
  '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
const checkIcon = '<span class="copy-check" aria-hidden="true">✓</span>';

function addCopyControls() {
  const labels = clipboardLabels();
  document
    .querySelectorAll<HTMLButtonElement>("[data-copy-page], [data-copy-btn]")
    .forEach((button) => {
      button.dataset.copyLabel =
        button.querySelector("[data-copy-label]")?.textContent ?? "";
      button.hidden = false;
    });

  for (const block of document.querySelectorAll<HTMLElement>(
    "article pre:not([data-copy-source])",
  )) {
    block.dataset.copySource = "";
    block.tabIndex = 0;
    const wrapper = document.createElement("div");
    wrapper.className = "relative";
    block.before(wrapper);
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.copyCode = "";
    button.dataset.copyAriaLabel = labels.code;
    button.setAttribute("aria-label", labels.code);
    button.className = "copy-code not-prose";
    button.innerHTML = `<span class="copy-icon">${codeIcon}</span>${checkIcon}`;
    wrapper.append(block, button);
  }

  for (const heading of document.querySelectorAll<HTMLElement>(
    "article h2[id], article h3[id]",
  )) {
    if (heading.querySelector("[data-copy-heading]")) continue;
    const label = `${labels.heading}: ${heading.textContent?.trim()}`;
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.copyHeading = heading.id;
    button.dataset.copyAriaLabel = label;
    button.setAttribute("aria-label", label);
    button.className = "copy-heading not-prose";
    button.innerHTML = `<span class="copy-icon" aria-hidden="true">#</span>${checkIcon}`;
    heading.append(" ", button);
  }
}

function setupScrollspy() {
  const nav = document.querySelector("[data-toc-nav]");
  if (!nav || typeof IntersectionObserver === "undefined") return;
  tocObserver?.disconnect();

  const end = document.querySelector("[data-toc-end]");
  const sections = Array.from(
    nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'),
  )
    .flatMap((link) => {
      const heading = document.getElementById(
        decodeURIComponent(link.hash.slice(1)),
      );
      return heading ? [{ heading, link }] : [];
    })
    .reverse();
  let previous: HTMLAnchorElement | undefined;
  const padding =
    Number.parseFloat(
      getComputedStyle(document.documentElement).scrollPaddingTop,
    ) || 0;
  const offset = padding + 12;
  const update = () => {
    const endTop = end?.getBoundingClientRect().top ?? Infinity;
    const current = (
      endTop >= offset && endTop < window.innerHeight
        ? sections[0]
        : sections.find(
            ({ heading }) => heading.getBoundingClientRect().top <= offset,
          )
    )?.link;
    if (current === previous) return;
    previous?.removeAttribute("aria-current");
    current?.setAttribute("aria-current", "location");
    previous = current;
  };

  tocObserver = new IntersectionObserver(update, {
    rootMargin: `-${offset}px 0px 0px 0px`,
    threshold: [0, 1],
  });
  for (const { heading } of sections) tocObserver.observe(heading);
  if (end) tocObserver.observe(end);
  update();
}

async function handleCopy(button: HTMLButtonElement) {
  const version = pageVersion;
  const url = new URL(location.href);
  url.hash = button.dataset.copyHeading ?? "";
  const code =
    button.parentElement?.querySelector<HTMLElement>("pre")?.innerText;
  const text = button.hasAttribute("data-copy-code")
    ? code
    : (button.dataset.copyText ?? url.href);
  if (!text) return;

  const copied = await copyToClipboard(text);
  if (version !== pageVersion || !button.isConnected) return;
  if (copied && button.dataset.copyHeading) {
    if (location.hash !== url.hash)
      history.replaceState(history.state, "", url.href);
    document.getElementById(button.dataset.copyHeading)?.scrollIntoView({
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  }
  showCopyFeedback(button, copied);
}

function initPage() {
  updateThemeButtons();
  onScroll();
  addCopyControls();
  setupScrollspy();
}

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const themeButton = target.closest<HTMLButtonElement>("button[data-theme]");
  if (themeButton) {
    setTheme(themeButton.dataset.theme as Theme);
  } else if (target.closest("#header-theme-toggle")) {
    setTheme(
      document.documentElement.classList.contains("dark") ? "light" : "dark",
    );
  } else if (target.closest("#back-to-top")) {
    window.scrollTo({
      top: 0,
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  }

  if (!target.closest("#lang-menu"))
    document.getElementById("lang-menu")?.removeAttribute("open");
  target
    .closest("[data-mobile-toc] a")
    ?.closest("[data-mobile-toc]")
    ?.removeAttribute("open");

  const copyButton = target.closest<HTMLButtonElement>(
    "button[data-copy-page], button[data-copy-btn], button[data-copy-code], button[data-copy-heading]",
  );
  if (copyButton) void handleCopy(copyButton);
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || document.querySelector("#search-dialog[open]"))
    return;
  const menu = document.querySelector<HTMLDetailsElement>("#lang-menu[open]");
  if (menu && menu.contains(document.activeElement)) {
    menu.open = false;
    menu.querySelector("summary")?.focus();
  }
});

systemTheme.addEventListener("change", () => {
  if (theme === "system") applyTheme(document);
});
document.addEventListener("scroll", onScroll, { passive: true });
document.addEventListener("astro:before-swap", (event) => {
  pageVersion++;
  applyTheme(event.newDocument);
  tocObserver?.disconnect();
  tocObserver = undefined;
  for (const timer of copyTimers.values()) window.clearTimeout(timer);
  copyTimers.clear();
});
document.addEventListener("astro:page-load", initPage);
