(() => {
  const source = new URL("alfabetisk.htm", document.currentScript.src);

  async function load(url, followFrames = true) {
    const response = await fetch(url, { cache: "no-cache" });
    if (!response.ok) throw new Error("Finner ikke artistlisten.");

    const bytes = await response.arrayBuffer();
    const head = new TextDecoder("windows-1252").decode(bytes.slice(0, 8192));
    const charset = head.match(/charset\s*=\s*["']?([\w-]+)/i)?.[1];
    let html;
    try {
      html = new TextDecoder(charset || "utf-8", { fatal: true }).decode(bytes);
    } catch {
      html = new TextDecoder("windows-1252").decode(bytes);
    }

    const page = new DOMParser().parseFromString(html, "text/html");
    let best = null;
    for (const table of page.querySelectorAll("table")) {
      let artist = -1, song = -1;
      const rows = [];
      for (const row of table.rows) {
        const cells = Array.from(row.cells, cell => cell.textContent.trim());
        const labels = cells.map(value => value.toLowerCase());
        const a = labels.indexOf("artist");
        const s = labels.findIndex(value => value === "song" || value === "sang");
        if (a >= 0 && s >= 0) {
          artist = a;
          song = s;
        } else if (artist >= 0 && cells[artist] && cells[song]) {
          rows.push([cells[artist], cells[song]]);
        }
      }
      if (artist >= 0 && (!best || rows.length > best.length)) best = rows;
    }
    if (best) return best;

    if (followFrames) {
      for (const frame of page.querySelectorAll("frame[src], iframe[src]")) {
        const child = new URL(frame.getAttribute("src"), url);
        if (child.origin === url.origin &&
            child.pathname.startsWith(new URL(".", url).pathname)) {
          try { return await load(child, false); } catch { /* Prøv neste ramme. */ }
        }
      }
    }
    throw new Error("Fant ikke kolonnene Artist og Song.");
  }

  function start() {
    const root = document.getElementById("lyttekveld-sortering") || document.body;
    const add = (parent, tag, text = "") => {
      const element = document.createElement(tag);
      element.textContent = text;
      parent.append(element);
      return element;
    };

    root.style.cssText = "max-width:70rem;margin:2rem auto;padding:0 1rem;font:1rem/1.5 system-ui";
    add(root, "a", "Til forsiden").href = new URL("./", source).href;
    add(root, "h1", "2. Sortering");
    const menu = add(root, "div");
    menu.style.cssText = "display:flex;flex-wrap:wrap;gap:.4rem";
    const status = add(root, "p", "Henter artist- og sanglisten …");
    status.setAttribute("role", "status");
    const table = add(root, "table");
    table.hidden = true;
    const header = table.createTHead().insertRow();
    for (const label of ["Artist", "Sang"]) {
      const cell = add(header, "th", label);
      cell.scope = "col";
      cell.style.textAlign = "left";
    }
    const body = table.createTBody();
    const buttons = new Map();
    let rows = [];

    function show(letter) {
      body.replaceChildren();
      for (const [label, button] of buttons) {
        button.setAttribute("aria-pressed", String(label === letter));
        button.style.fontWeight = label === letter? "bold": "normal";
      }
      let count = 0;
      for (const [artist, song] of rows) {
        const first = artist.normalize("NFC").toLocaleUpperCase("nb").charAt(0);
        const group = /^[0-9]$/.test(first)? "0–9"
          : /^[ÆØÅ]$/.test(first)? first
          : first.normalize("NFD").replace(/\p{M}/gu, "");
        if (group!== letter) continue;
        const row = body.insertRow();
        row.insertCell().textContent = artist;
        row.insertCell().textContent = song;
        count++;
      }
      table.hidden = count === 0;
      status.textContent = count? `${letter}: ${count} treff`: `${letter}: Ingen treff`;
    }

    for (const letter of [..."ABCDEFGHIJKLMNOPQRSTUVWXYZÆØÅ", "0–9"]) {
      const button = add(menu, "button", letter);
      button.type = "button";
      button.disabled = true;
      button.style.padding = ".5rem";
      button.addEventListener("click", () => show(letter));
      buttons.set(letter, button);
    }

    load(source).then(data => {
      const order = new Intl.Collator("nb", { numeric: true });
      rows = data.sort((a, b) => order.compare(a[0], b[0]) || order.compare(a[1], b[1]));
      for (const button of buttons.values()) button.disabled = false;
      show("A");
    }).catch(() => {
      status.textContent = "Kunne ikke lese artistlisten. Sjekk at alfabetisk.htm ligger i samme mappe, og åpne siden via GitHub Pages.";
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
