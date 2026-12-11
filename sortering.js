async function visSanger() {
  const tabell = document.getElementById("liste");
  const status = document.getElementById("status");
  const overskrift = document.getElementById("overskrift");

  // Filen kan også lastes på sortering.htm uten å gjøre noe der.
  if (!tabell ||!status ||!overskrift) return;

  const parametere = new URLSearchParams(window.location.search);
  const bokstav = (parametere.get("bokstav") || "A")
    .trim()
    .normalize("NFC")
    .toLocaleUpperCase("nb-NO");

  const erTall = bokstav === "0";

  tabell.hidden = true;

  if (!/^[A-ZÆØÅ0]$/.test(bokstav)) {
    status.textContent = "Velg en gyldig bokstav i bokstavmenyen.";
    return;
  }

  overskrift.textContent = erTall
    ? "Artister som begynner med tall"
    : `Artister på ${bokstav}`;

  try {
    const svar = await fetch("./alfabetisk.htm");
    if (!svar.ok) {
      throw new Error("Kunne ikke hente alfabetisk.htm. Sjekk at filen ligger i samme mappe.");
    }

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
    const kolonnenavn = rad =>
      Array.from(rad.cells, celle => tekst(celle).toLowerCase());

    const overskriftsrad = rader.find(rad => {
      const navn = kolonnenavn(rad);
      return navn.includes("artist") && navn.includes("song");
    });

    if (!overskriftsrad) {
      throw new Error("Fant ikke kolonnene Artist og Song i alfabetisk.htm.");
    }

    const kolonner = kolonnenavn(overskriftsrad);
    const artistKol = kolonner.indexOf("artist");
    const sangKol = kolonner.indexOf("song");
    const kildetabell = overskriftsrad.closest("table");
    const treff = document.createDocumentFragment();
    let antall = 0;

    for (const rad of rader.slice(rader.indexOf(overskriftsrad) + 1)) {
      if (rad.closest("table")!== kildetabell) continue;

      const artist = tekst(rad.cells[artistKol]);
      const sang = tekst(rad.cells[sangKol]);
      if (!artist ||!sang) continue;

      const navn = artist.normalize("NFC").toLocaleUpperCase("nb-NO");
      const passer = erTall? /^[0-9]/.test(navn): navn.startsWith(bokstav);
      if (!passer) continue;

      const nyRad = document.createElement("tr");
      nyRad.insertCell().textContent = artist;
      nyRad.insertCell().textContent = sang;
      treff.append(nyRad);
      antall++;
    }

    const tabellkropp = tabell.tBodies[0] || tabell.createTBody();
    tabellkropp.replaceChildren(treff);
    tabell.hidden = antall === 0;

    status.textContent = antall > 0
      ? `${antall} ${antall === 1? "sang": "sanger"}`
      : erTall
        ? "Fant ingen artister som begynner med tall."
        : `Fant ingen artister på ${bokstav}.`;
  } catch (feil) {
    status.textContent = feil.message;
  }
}

visSanger();
