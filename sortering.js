async function visSanger() {
  const tabell = document.getElementById("liste");
  const status = document.getElementById("status");
  if (!tabell ||!status) return;

  const bokstav = (new URLSearchParams(location.search).get("bokstav") || "A")
    .trim().normalize("NFC").toLocaleUpperCase("nb-NO");

  document.getElementById("overskrift").textContent = `Artister på ${bokstav}`;

  try {
    const svar = await fetch("./alfabetisk.htm");
    if (!svar.ok) throw new Error("Kunne ikke hente alfabetisk.htm.");

    const data = await svar.arrayBuffer();
    let html;
    try {
      html = new TextDecoder("utf-8", { fatal: true }).decode(data);
    } catch {
      // Eldre HTML-eksporter fra Excel kan bruke Windows-1252.
      html = new TextDecoder("windows-1252").decode(data);
    }

    const kilde = new DOMParser().parseFromString(html, "text/html");
    const tekst = celle => (celle?.textContent?? "").trim();
    const rader = Array.from(kilde.querySelectorAll("tr"));
    const overskrift = rader.find(rad => {
      const felt = Array.from(rad.cells, c => tekst(c).toLowerCase());
      return felt.includes("artist") && felt.includes("song");
    });
    if (!overskrift) throw new Error("Fant ikke kolonnene Artist og Song i alfabetisk.htm.");

    const felt = Array.from(overskrift.cells, c => tekst(c).toLowerCase());
    const artistKol = felt.indexOf("artist");
    const sangKol = felt.indexOf("song");
    const kildetabell = overskrift.closest("table");
    const treff = document.createDocumentFragment();
    let antall = 0;

    for (const rad of rader.slice(rader.indexOf(overskrift) + 1)) {
      if (rad.closest("table")!== kildetabell) continue;
      const artist = tekst(rad.cells[artistKol]);
      const sang = tekst(rad.cells[sangKol]);
      const navn = artist.normalize("NFC").toLocaleUpperCase("nb-NO");
      if (!sang ||!navn.startsWith(bokstav)) continue;

      const nyRad = document.createElement("tr");
      for (const verdi of [artist, sang]) {
        nyRad.insertCell().textContent = verdi;
      }
      treff.append(nyRad);
      antall++;
    }

    tabell.tBodies[0].replaceChildren(treff);
    tabell.hidden = antall === 0;
    status.textContent = antall? `${antall} sanger`: `Ingen sanger på ${bokstav}.`;
  } catch (feil) {
    status.textContent = feil.message;
  }
}

visSanger();
