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

export function listen(lang, { onInterim, onEnd, onError }) {
  const rec = new SR()
  rec.lang = lang
  rec.interimResults = true
  rec.continuous = false
  rec.maxAlternatives = 1

  let finalText = ''
  let latest = ''
  let errored = false

  rec.onresult = e => {
    let interim = ''
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript
      if (e.results[i].isFinal) finalText += t
      else interim += t
    }
    latest = (finalText + interim).trim()
    onInterim?.(latest)
  }
  rec.onerror = e => {
    if (e.error === 'no-speech' || e.error === 'aborted') return
    errored = true
    onError?.(e.error)
  }
  rec.onend = () => onEnd?.(errored ? '' : (finalText.trim() || latest))

  rec.start()
  return rec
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
