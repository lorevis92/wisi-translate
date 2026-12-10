# Wisi Translate

Traduttore vocale istantaneo a schermo diviso. Il telefono sta sul tavolo tra le due persone: la metà in alto è capovolta per chi ti sta di fronte. Ognuno tocca il proprio microfono e parla, e la traduzione compare e viene letta ad alta voce nella metà dell'altro.

- 13 lingue: thailandese, italiano, inglese, tedesco, francese, spagnolo, portoghese, cinese, giapponese, coreano, vietnamita, russo, indonesiano
- Riconoscimento vocale e voce del telefono (Web Speech API), traduzione con Claude (Anthropic)
- Nessun login, nessun database
- Modalità schermo (Impostazioni): **Passa il telefono** (default) = schermo unico a chat, con un microfono per lingua; **Faccia a faccia** = schermo diviso con la metà alta capovolta. Lingue e cronologia sono condivise tra le due.
- Modalità microfono (Impostazioni): **Manuale** (default) = tieni premuto e parla, oppure tocco breve e ritocco sull'icona invio; **Automatica** = si ferma da solo quando smetti di parlare. Se riprendi a parlare entro 3 secondi, la frase si allunga e viene ritradotta.
- React + Vite, funzione serverless `api/translate.js` su Vercel

## Logo
Metti il logo in `public/logo/wisi-logo.png`, possibilmente PNG trasparente e quadrato. Finché il file manca, l'app mostra la scritta "WISI".

## Deploy su Vercel
1. Crea il repo su GitHub e fai il push di questa cartella.
2. Su Vercel scegli **Add New → Project** e importa il repo. Vite viene rilevato da solo.
3. In **Settings → Environment Variables** aggiungi:
   - `ANTHROPIC_API_KEY` = la tua chiave Anthropic (obbligatoria)
   - `ANTHROPIC_MODEL` (facoltativa): il default è `claude-haiku-5-5`, il più veloce. Puoi mettere `claude-sonnet-5-5` per traduzioni ancora più fini, ma più lente.
4. Fai il deploy. Se aggiungi la variabile dopo il primo deploy, fai un redeploy.

## Uso dal telefono
- **Android:** apri il link in Chrome, poi menu ⋮ → "Aggiungi a schermata Home".
- **iPhone:** apri il link in Safari, poi Condividi → "Aggiungi alla schermata Home".
- Al primo tocco del microfono consenti l'accesso al microfono.
- Se una lingua è segnata "no voice", il telefono non ha installata quella voce. Puoi aggiungerla dalle impostazioni di sintesi vocale del sistema: la traduzione scritta funziona comunque.

## Sviluppo locale
`npm install` e poi `npx vercel dev`, così gira anche la funzione `/api`. Metti la chiave in `.env.local` (vedi `.env.example`).
