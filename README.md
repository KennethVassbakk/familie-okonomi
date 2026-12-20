# Familieøkonomi

En enkel side for å holde styr på familiens økonomi: inntekter, faste utgifter, forbruk, budsjett, lån, sparing, felleskontoer og hvem som bidrar med hva. Den består av vanlige HTML-, CSS- og JavaScript-filer og kjører i nettleseren uten server og uten byggesteg.

## Slik er det bygget

- **`index.html`** – sidens skjelett. Laster stilarket og skriptene i rekkefølge.
- **`css/style.css`** – all styling.
- **`js/`** – koden, delt etter oppgave. Filene er vanlige skript (ikke moduler) som deler samme globale omfang, så rekkefølgen i `index.html` betyr noe:
  - `grunnlag.js` – hjelpefunksjoner, konstanter og ikoner
  - `data.js` – datamodell og lagring
  - `beregninger.js` – summer, perioder og saldoer
  - `navigasjon.js` – faner og tilstand for visning
  - `visninger/` – én fil per skjerm (oversikt, lister, sparing, bidrag, budsjett, formue, årsoversikt, rapporter, transaksjoner)
  - `import.js` – import fra nettbank
  - `innstillinger.js`, `skjema.js`, `ui.js`, `synk.js`, `tegning.js`
  - `main.js` – hendelser og oppstart. Må lastes sist.
- **`icon.png`** – ikon for fane og hjem-skjerm.
- Ingen avhengigheter. `index.html` kan fortsatt åpnes direkte fra disken.
- **`apps-script.gs`** – valgfri lagring i Google Sheets, slik at flere enheter deler data.
- Data lagres i nettleseren (localStorage). Med Google Sheets synkes det rad for rad mellom enhetene.
- Siden inneholder ingen ekte data. Ekte tall ligger bare i nettleseren og i deres eget regneark.

## Publisere med GitHub Pages

1. Repoet må være offentlig på GitHubs gratisplan.
2. Gå til **Settings → Pages**.
3. Under **Build and deployment**, velg **Deploy from a branch**, branch `main` og mappe `/ (root)`. Lagre.
4. Etter et minutt eller to ligger siden på `https://<brukernavn>.github.io/<repo>/`.
5. Hver endring som merges til `main`, publiseres automatisk.

Siden har `noindex`, så den vises ikke i søkemotorer.

## Tester

Testene i `tests/` bruker Playwright og åpner `index.html` direkte:

```
pip install playwright && playwright install chromium
python3 tests/test_periods.py
```

`tests/test_faktura.py` trenger i tillegg pdf.js lokalt (`npm i pdfjs-dist@3.11.174`, sett `PDFJS_DIR` til `node_modules/pdfjs-dist/build`) og en tekstbasert kortfaktura i PDF (`FAKTURA_PDF`).

## Koble til Google Sheets

1. Lag et nytt, tomt Google-regneark.
2. Velg **Utvidelser → Apps Script**, slett innholdet og lim inn `apps-script.gs`.
3. Bytt ut `TOKEN` med en lang, tilfeldig tekst (minst 20 tegn) og lagre.
4. Velg **Implementer → Ny implementering → Nettapp**. Sett «Kjør som» til **meg** og «Hvem har tilgang» til **Alle**. Godkjenn tilgangen.
5. Kopier nettapp-URL-en (slutter på `/exec`).
6. I appen: **Mer → Innstillinger → Synkronisering**. Lim inn URL og nøkkel, og trykk **Lagre til Sheets**.
7. På den andre enheten: lim inn samme URL og nøkkel, og trykk **Hent fra Sheets**.

Endrer du skriptet senere: **Implementer → Administrer implementeringer → rediger → Ny versjon**. URL-en forblir den samme.

## Sikkerhet

- **Nøkkelen og URL-en** til Apps Script gir tilgang til dataene. De lagres bare i nettleseren på hver enhet, aldri i dette repoet. Ikke del dem.
- **Slå på totrinnsbekreftelse** på GitHub-kontoen og Google-kontoen som eier regnearket. Den som kan endre repoet, kan endre appen.
- **Innlogging foran siden** er ikke nødvendig, fordi siden ikke inneholder data.

## Første gang

Appen starter med eksempeldata. Trykk **Start med tomt oppsett** og følg «Kom i gang» på oversikten.

## Begrensninger

- Endrer to enheter samme rad samtidig, vinner den siste endringen. Ulike rader slås sammen.
- Beregnet kontosaldo er et anslag. Avstem mot banken av og til under **Formue → Kontoer**.
- Renter og BSU i årsoversikten bygger på det som er registrert. Bruk årsoppgaven fra banken som fasit.
- Hjem-skjerm-versjonen på iPhone har egne lagrede data, adskilt fra Safari. Med Google Sheets spiller det ingen rolle.
