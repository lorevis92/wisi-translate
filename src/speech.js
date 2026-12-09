// Riconoscimento vocale (Web Speech API) e lettura ad alta voce (speechSynthesis).

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
export const canListen = !!SR
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null

let voices = []
function loadVoices() {
  if (synth) voices = synth.getVoices()
}
if (synth) {
  loadVoices()
  synth.addEventListener?.('voiceschanged', loadVoices)
}

// Ascolta una frase.
// - automatico (manual = false): il riconoscimento si ferma da solo alla prima pausa.
// - manuale (manual = true): quando il browser si spegne da solo dopo un silenzio,
//   riparte subito tenendo il testo già riconosciuto, finché non si chiama stop().
// Restituisce { stop, abort }: stop() chiude la frase e chiama onEnd col testo,
// abort() annulla tutto senza chiamare onEnd.
export function listen(lang, { manual = false, onInterim, onEnd, onError }) {
  let committed = '' // testo delle sessioni precedenti (solo modalità manuale)
  let session = '' // testo della sessione in corso
  let rec = null
  let stopping = false
  let cancelled = false
  let errored = false
  let finished = false
  let pending = false // tra una sessione e la successiva
  let startedAt = 0

  const full = () => [committed, session].filter(Boolean).join(' ').trim()

  function finish() {
    if (finished) return
    finished = true
    // In manuale, dopo un errore teniamo comunque il testo già dettato.
    if (!cancelled) onEnd?.(errored && !manual ? '' : full())
  }

  function begin() {
    const r = new SR()
    r.lang = lang
    r.interimResults = true
    // Anche in manuale usiamo sessioni brevi e le riavviamo: "continuous" su Android
    // tende a duplicare il testo.
    r.continuous = false
    r.maxAlternatives = 1

    let finalText = ''
    session = ''

    r.onresult = e => {
      if (r !== rec) return
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript
        if (e.results[i].isFinal) finalText += t
        else interim += t
      }
      session = (finalText + interim).trim()
      onInterim?.(full())
    }
    r.onerror = e => {
      if (r !== rec) return
      if (e.error === 'no-speech' || e.error === 'aborted') return
      errored = true
      onError?.(e.error)
    }
    r.onend = () => {
      if (r !== rec) return
      if (manual && !stopping && !cancelled && !errored) {
        committed = full()
        session = ''
        // Evita un ciclo frenetico se il browser chiude le sessioni subito.
        const wait = Math.max(0, 300 - (Date.now() - startedAt))
        pending = true
        setTimeout(restart, wait)
        return
      }
      finish()
    }

    rec = r
    startedAt = Date.now()
    r.start()
  }

  function restart() {
    pending = false
    if (finished) return
    if (stopping || cancelled) return finish()
    try {
      begin()
    } catch {
      finish()
    }
  }

  begin()

  return {
    stop() {
      if (finished) return
      stopping = true
      if (pending) return finish()
      try { rec.stop() } catch { finish() }
    },
    abort() {
      if (finished) return
      cancelled = true
      stopping = true
      finished = true
      try { rec.abort() } catch { /* ignore */ }
    },
  }
}

function pickVoice(lang) {
  if (!voices.length) loadVoices()
  const norm = v => v.lang.replace('_', '-').toLowerCase()
  const want = lang.toLowerCase()
  const base = want.split('-')[0]
  return (
    voices.find(v => norm(v) === want && v.localService) ||
    voices.find(v => norm(v) === want) ||
    voices.find(v => norm(v).startsWith(base))
  )
}

export function speak(text, lang, rate = 1) {
  if (!synth || !text) return
  synth.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = lang
  u.rate = rate
  const v = pickVoice(lang)
  if (v) u.voice = v
  synth.speak(u)
}

export function stopSpeaking() {
  synth?.cancel()
}

// iOS sblocca la voce solo dopo un gesto dell'utente: la "scaldiamo" al primo tocco.
export function unlockSpeech() {
  if (!synth) return
  const u = new SpeechSynthesisUtterance(' ')
  u.volume = 0
  synth.speak(u)
}

export const hasVoiceFor = lang => !!pickVoice(lang)
