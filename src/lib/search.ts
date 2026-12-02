interface PagefindOptions {
  element: HTMLElement;
  bundlePath: string;
  language: string;
  showImages: boolean;
  excerptLength: number;
  resetStyles: boolean;
}

interface PagefindInstance {
  destroy(): void;
}

type SearchDialog = HTMLDialogElement & { dataset: { searchLanguage: string } };
type PagefindWindow = Window & {
  PagefindUI?: new (options: PagefindOptions) => PagefindInstance;
};

const base = "/pagefind/";
const persistAttribute = "data-astro-transition-persist";
const assets = new Map<string, Promise<void>>();
let active:
  | { dialog: SearchDialog; restoreFocus: HTMLElement | null; openId: number }
  | undefined;
let mounted:
  | { dialog: SearchDialog; ui: PagefindInstance; observer: MutationObserver }
  | undefined;
let openId = 0;
let engineId = 0;

function loadAsset(file: string, kind: "link" | "script") {
  const existing = assets.get(file);
  if (existing) return existing;

  const element = document.createElement(kind);
  element.setAttribute(persistAttribute, file);
  if (element instanceof HTMLLinkElement) {
    element.rel = "stylesheet";
    element.href = base + file;
  } else {
    element.src = base + file;
    element.dataset.astroExec = "";
  }

  const ready = new Promise<void>((resolve, reject) => {
    function finish(error?: Error) {
      window.clearTimeout(timeout);
      element.onload = element.onerror = null;
      if (error) {
        element.remove();
        assets.delete(file);
        reject(error);
      } else {
        resolve();
      }
    }

    const timeout = window.setTimeout(
      () => finish(new Error(`Timed out loading ${file}`)),
      8000,
    );
    element.onload = () => finish();
    element.onerror = () => finish(new Error(`Failed to load ${file}`));
  });
  assets.set(file, ready);
  document.head.append(element);
  return ready;
}

async function mountSearch(dialog: SearchDialog, id: number) {
  const search = dialog.querySelector<HTMLElement>("#search")!;
  if (mounted?.dialog === dialog) {
    search.querySelector("input")?.focus();
    return;
  }

  const loading = dialog.querySelector<HTMLElement>("[data-search-loading]")!;
  const error = dialog.querySelector<HTMLElement>("[data-search-error]")!;
  const language = dialog.dataset.searchLanguage;
  error.hidden = true;
  loading.hidden = false;

  // PagefindUI appends pagefind.js to bundlePath. A locale-specific module fragment
  // isolates its singleton and still lets import.meta.url resolve assets in /pagefind/.
  const bundlePath = `${base}pagefind.js#${language}-${++engineId}-`;
  const engineURL = `${bundlePath}pagefind.js`;

  try {
    const [, , response] = await Promise.all([
      loadAsset("pagefind-ui.css", "link"),
      loadAsset("pagefind-ui.js", "script"),
      fetch(`${base}pagefind-entry.json`, {
        signal: AbortSignal.timeout(8000),
      }),
    ]);
    if (!response.ok) throw new Error("Search index unavailable");
    const entry = (await response.json()) as {
      languages?: Record<string, { hash: string; wasm: string | null }>;
    };
    const index = entry.languages?.[language];
    if (!index) throw new Error("Search language unavailable");

    if (active?.openId !== id || !dialog.open) return;
    await Promise.all([
      import(/* @vite-ignore */ engineURL),
      ...[
        `pagefind.${index.hash}.pf_meta`,
        `wasm.${index.wasm ?? "unknown"}.pagefind`,
      ].map(async (file) => {
        const asset = await fetch(base + file, {
          signal: AbortSignal.timeout(8000),
        });
        if (
          !asset.ok ||
          asset.headers.get("content-type")?.startsWith("text/html")
        ) {
          throw new Error("Search index asset unavailable");
        }
        await asset.arrayBuffer();
      }),
    ]);
    if (active?.openId !== id || !dialog.open) return;

    const UI = (window as PagefindWindow).PagefindUI;
    if (!UI) throw new Error("Search UI unavailable");
    const addButtonTypes = () => {
      for (const button of search.querySelectorAll<HTMLButtonElement>(
        "button:not([type])",
      )) {
        button.type = "button";
      }
    };
    const ui = new UI({
      element: search,
      bundlePath,
      language,
      showImages: false,
      excerptLength: 18,
      resetStyles: false,
    });
    const observer = new MutationObserver(addButtonTypes);
    observer.observe(search, { childList: true, subtree: true });
    addButtonTypes();
    mounted = { dialog, ui, observer };
    loading.hidden = true;
    if (
      document.activeElement === dialog.querySelector("[data-search-close]")
    ) {
      search.querySelector("input")?.focus();
    }
  } catch {
    if (active?.openId !== id || !dialog.open) return;
    loading.hidden = true;
    error.hidden = false;
    if (
      document.activeElement === dialog.querySelector("[data-search-close]")
    ) {
      error.querySelector("button")?.focus();
    }
  }
}

function toggleSearch(trigger?: HTMLElement) {
  const dialog = document.querySelector<SearchDialog>("#search-dialog");
  if (!dialog) return;
  if (dialog.open) {
    dialog.close();
    return;
  }

  const focused =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  const restoreFocus =
    trigger ??
    (focused && focused !== document.body && !dialog.contains(focused)
      ? focused
      : document.getElementById("magnifying-glass"));
  active = { dialog, restoreFocus, openId: ++openId };
  dialog.showModal();
  document.documentElement.classList.add("search-open");
  void mountSearch(dialog, openId);
}

document.addEventListener(
  "close",
  (event) => {
    if (!active || event.target !== active.dialog || active.dialog.open) return;
    const { restoreFocus } = active;
    active = undefined;
    document.documentElement.classList.remove("search-open");
    if (restoreFocus?.isConnected) restoreFocus.focus({ preventScroll: true });
  },
  true,
);

document.addEventListener("click", (event) => {
  const target = event.target;
  if (!(target instanceof Element)) return;

  const trigger = target.closest<HTMLElement>("#magnifying-glass");
  if (trigger) {
    toggleSearch(trigger);
    return;
  }

  if (!active) return;
  const { dialog } = active;
  if (target === dialog && event instanceof MouseEvent) {
    const bounds = dialog.getBoundingClientRect();
    if (
      event.clientX < bounds.left ||
      event.clientX >= bounds.right ||
      event.clientY < bounds.top ||
      event.clientY >= bounds.bottom
    )
      dialog.close();
  } else if (target.closest("[data-search-close], .pagefind-ui__result-link")) {
    dialog.close();
  } else if (target.closest("[data-search-retry]")) {
    dialog.querySelector<HTMLButtonElement>("[data-search-close]")?.focus();
    active.openId = ++openId;
    void mountSearch(dialog, openId);
  }
});

document.addEventListener("keydown", (event) => {
  if (
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "k"
  ) {
    event.preventDefault();
    if (!event.repeat) toggleSearch();
  }
});

document.addEventListener(
  "cancel",
  (event) => {
    if (!active || event.target !== active.dialog) return;
    event.preventDefault();
    active.dialog.close();
  },
  true,
);

document.addEventListener("astro:before-swap", (event) => {
  if (active) {
    active.dialog.close();
    active = undefined;
  }
  document.documentElement.classList.remove("search-open");
  const nextDialog =
    event.newDocument.querySelector<SearchDialog>("#search-dialog");
  if (
    mounted &&
    mounted.dialog.dataset.searchLanguage !== nextDialog?.dataset.searchLanguage
  ) {
    mounted.observer.disconnect();
    mounted.ui.destroy();
    mounted = undefined;
  }

  // Astro retains head elements with matching persistence markers in the new document.
  for (const file of assets.keys()) {
    const marker = event.newDocument.createElement("meta");
    marker.setAttribute(persistAttribute, file);
    event.newDocument.head.append(marker);
  }
});
