const $ = (s) => document.querySelector(s);
const state = { tools: [], category: "All", query: "" };

async function load() {
  // data/*.json is written by the cloud MCP server (see backend/).
  // The minute-level cache buster makes new tools show up right after a deploy.
  const v = Math.floor(Date.now() / 60000);
  const get = (name) => fetch(`data/${name}.json?v=${v}`).then((r) => r.json());
  const [site, tools] = await Promise.all([get("site"), get("tools")]);
  tools.sort(
    (a, b) => (b.featured === true) - (a.featured === true) || b.addedAt.localeCompare(a.addedAt)
  );
  renderProfile(site);
  state.tools = tools;

  // Deep links: ?q=AI42 or #tool-slug
  const params = new URLSearchParams(location.search);
  state.query = params.get("q") || "";
  $("#search").value = state.query;

  renderChips();
  renderList();

  if (location.hash) {
    const el = document.getElementById(location.hash.slice(1));
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("flash");
    }
  }
}

function renderProfile(site) {
  if (site.brand) {
    $("#brand").textContent = site.brand;
    document.title = `${site.brand} Toolkit`;
  }
  $("#tagline").textContent = site.tagline || "";
  const avatar = $("#avatar");
  if (site.avatarUrl) {
    const img = document.createElement("img");
    img.src = site.avatarUrl;
    img.alt = "";
    avatar.replaceChildren(img);
  } else {
    const span = document.createElement("span");
    span.textContent = (site.brand || "A")[0];
    avatar.replaceChildren(span);
  }
  const follow = $("#follow");
  if (site.instagram) {
    follow.href = `https://instagram.com/${site.instagram}`;
    follow.textContent = `Follow @${site.instagram}`;
  } else {
    follow.hidden = true;
  }
}

function renderChips() {
  const cats = ["All", ...new Set(state.tools.map((t) => t.category))];
  $("#chips").replaceChildren(
    ...cats.map((c) => {
      const b = document.createElement("button");
      b.className = "chip";
      b.type = "button";
      b.textContent = c;
      b.setAttribute("aria-pressed", c === state.category);
      b.onclick = () => {
        state.category = c;
        renderChips();
        renderList();
      };
      return b;
    })
  );
}

function matches(t, q) {
  if (!q) return true;
  return [t.name, t.description, t.category, t.reelCode, ...(t.tags || [])]
    .filter(Boolean)
    .some((v) => v.toLowerCase().includes(q));
}

function renderList() {
  const q = state.query.trim().toLowerCase();
  const items = state.tools.filter(
    (t) => (state.category === "All" || t.category === state.category) && matches(t, q)
  );
  // Exact reel-code match jumps to the top.
  items.sort((a, b) => (b.reelCode?.toLowerCase() === q) - (a.reelCode?.toLowerCase() === q));

  $("#count").textContent = `${items.length} tool${items.length === 1 ? "" : "s"}`;

  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = state.tools.length
      ? "No tools match that. Try another word or code."
      : "Tools are coming soon. Check back after the next reel!";
    $("#list").replaceChildren(empty);
    return;
  }
  $("#list").replaceChildren(...items.map(card));
}

function card(t) {
  const node = $("#card").content.firstElementChild.cloneNode(true);
  node.id = t.slug;
  if (t.featured) node.classList.add("featured");
  node.querySelector("h2").textContent = t.name;
  node.querySelector(".code").textContent = t.reelCode || "";
  node.querySelector(".desc").textContent = t.description;
  node.querySelector(".cat").textContent = t.category;
  const price = node.querySelector(".price");
  price.textContent = t.pricing;
  if (t.pricing === "Free" || t.pricing === "Open Source") price.classList.add("free");

  node.querySelector(".open").href = t.url;
  const reel = node.querySelector(".reel");
  if (t.reelUrl) reel.href = t.reelUrl;
  else reel.remove();

  node.querySelector(".share").onclick = async () => {
    const url = `${location.origin}${location.pathname}#${t.slug}`;
    if (navigator.share) {
      navigator.share({ title: t.name, text: t.description, url }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(url);
      const b = node.querySelector(".share");
      b.textContent = "Copied!";
      setTimeout(() => (b.textContent = "Share"), 1500);
    }
  };
  return node;
}

let debounce;
$("#search").addEventListener("input", (e) => {
  state.query = e.target.value;
  clearTimeout(debounce);
  debounce = setTimeout(() => {
    renderList();
    const url = new URL(location);
    state.query ? url.searchParams.set("q", state.query) : url.searchParams.delete("q");
    history.replaceState(null, "", url);
  }, 120);
});

load().catch(() => {
  $("#list").innerHTML = '<div class="empty">Could not load tools. Please refresh.</div>';
});
