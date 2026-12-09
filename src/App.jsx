import { useEffect, useRef, useState } from 'react'
import { LANGS, L } from './languages'
import { canListen, listen, speak, stopSpeaking, unlockSpeech, hasVoiceFor } from './speech'
import { Icon } from './icons'

const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? { ...d, ...JSON.parse(v) } : d } catch { return d } }
const loadArr = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : [] } catch { return [] } }
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* ignore */ } }

const other = s => (s === 'top' ? 'bottom' : 'top')
const IDLE = { kind: 'idle', text: '' }

const ERRORS = {
  'not-allowed': 'Microfono non autorizzato · Microphone blocked',
  'service-not-allowed': 'Microfono non autorizzato · Microphone blocked',
  'audio-capture': 'Nessun microfono trovato · No microphone',
  network: 'Serve connessione internet · Network needed',
  'language-not-supported': 'Lingua non supportata dal telefono · Language not supported',
}

async function translate(payload) {
  const r = await fetch('/api/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.error || 'Traduzione non riuscita')
  return d.translation
}

function textSize(t = '') {
  const n = t.length
  if (n < 50) return 30
  if (n < 110) return 24
  if (n < 200) return 20
  return 17
}

function Logo() {
  const [ok, setOk] = useState(true)
  return ok
    ? <img src="/logo/wisi-logo.png" alt="WISI" className="logo" onError={() => setOk(false)} />
    : <span className="logo-txt">WISI</span>
}

function Half({ side, lang, state, listening, onMic, onPick, onRepeat, onSettings }) {
  const t = L(lang)
  const labels = { listening: t.listening, you: t.you, said: t.said, translating: t.translating }
  const label = labels[state.kind]
  const body = state.kind === 'idle' ? t.tap : state.text

  return (
    <section className={`half ${side}`}>
      <header className="half-head">
        <button className="chip" onClick={onPick}>{t.native} <Icon.chev /></button>
        <div className="head-actions">
          {state.kind === 'said' && (
            <button className="ghost" onClick={onRepeat} aria-label="Ripeti"><Icon.vol /></button>
          )}
          {side === 'bottom' && (
            <button className="ghost" onClick={onSettings} aria-label="Impostazioni"><Icon.gear /></button>
          )}
        </div>
      </header>

      <div className="msg">
        {label && <div className="label">{label}</div>}
        {state.kind === 'translating'
          ? <div className="dots"><i /><i /><i /></div>
          : <div className={`text ${state.kind}`} style={{ fontSize: textSize(body) }}>{body || '…'}</div>}
        {state.kind === 'said' && state.src && <div className="src">{state.src}</div>}
      </div>

      <div className="mic-row">
        <button className={`mic ${listening ? 'on' : ''}`} onClick={onMic}
          aria-label={listening ? 'Stop' : 'Parla'}>
          {listening ? <Icon.stop size={30} /> : <Icon.mic size={30} />}
        </button>
      </div>
    </section>
  )
}

export default function App() {
  const [langs, setLangs] = useState(() => load('wt_langs', { top: 'th', bottom: 'it' }))
  const [settings, setSettings] = useState(() => load('wt_settings', { autoplay: true, rate: 1, gender: { top: '', bottom: '' } }))
  const [history, setHistory] = useState(() => loadArr('wt_history'))
  const [view, setView] = useState({ top: IDLE, bottom: IDLE })
  const [listening, setListening] = useState(null)
  const [picker, setPicker] = useState(null)
  const [showSettings, setShowSettings] = useState(false)
  const recRef = useRef(null)
  const unlocked = useRef(false)

  useEffect(() => save('wt_langs', langs), [langs])
  useEffect(() => save('wt_settings', settings), [settings])
  useEffect(() => save('wt_history', history), [history])

  const setSide = (s, v) => setView(p => ({ ...p, [s]: v }))

  function firstTouch() {
    if (unlocked.current) return
    unlocked.current = true
    unlockSpeech()
    navigator.wakeLock?.request('screen').catch(() => {})
  }

  function onMic(side) {
    firstTouch()
    if (listening) {
      recRef.current?.stop()
      return
    }
    if (!canListen) return
    stopSpeaking()

    const from = langs[side]
    const to = langs[other(side)]
    setListening(side)
    setSide(side, { kind: 'listening', text: '' })

    try {
      recRef.current = listen(L(from).speech, {
        onInterim: t => setSide(side, { kind: 'listening', text: t }),
        onError: err => setSide(side, { kind: 'error', text: ERRORS[err] || `Errore microfono (${err})` }),
        onEnd: async text => {
          setListening(null)
          recRef.current = null
          if (!text) {
            setView(p => (p[side].kind === 'error' ? p : { ...p, [side]: IDLE }))
            return
          }
          setSide(side, { kind: 'you', text })
          setSide(other(side), { kind: 'translating', text: '' })
          try {
            const out = await translate({
              text, from, to,
              speakerGender: settings.gender[side],
              context: history.slice(0, 6).map(h => ({ src: h.src, out: h.out })),
            })
            setSide(other(side), { kind: 'said', text: out, src: text })
            if (settings.autoplay) speak(out, L(to).speech, settings.rate)
            setHistory(h => [{ id: Date.now(), from, to, src: text, out }, ...h].slice(0, 60))
          } catch (e) {
            setSide(other(side), { kind: 'error', text: e.message })
          }
        },
      })
    } catch {
      setListening(null)
      setSide(side, { kind: 'error', text: 'Microfono non disponibile' })
    }
  }

  function stopAll() {
    recRef.current?.abort?.()
    recRef.current = null
    setListening(null)
    stopSpeaking()
  }

  function swap() {
    stopAll()
    setLangs(p => ({ top: p.bottom, bottom: p.top }))
    setSettings(s => ({ ...s, gender: { top: s.gender.bottom, bottom: s.gender.top } }))
    setView({ top: IDLE, bottom: IDLE })
  }

  function pickLang(code) {
    stopAll()
    setLangs(p => ({ ...p, [picker]: code }))
    setView({ top: IDLE, bottom: IDLE })
    setPicker(null)
  }

  function repeat(side) {
    firstTouch()
    const v = view[side]
    if (v.kind === 'said') speak(v.text, L(langs[side]).speech, settings.rate)
  }

  const setGender = (side, g) => setSettings(s => ({ ...s, gender: { ...s.gender, [side]: g } }))

  return (
    <div className="app">
      <Half side="top" lang={langs.top} state={view.top} listening={listening === 'top'}
        onMic={() => onMic('top')} onPick={() => setPicker('top')} onRepeat={() => repeat('top')} />

      <div className="bar">
        <div className="bar-row flip">
          <Logo /><span className="word">{L(langs.top).word}</span>
        </div>
        <div className="bar-row">
          <Logo /><span className="word">{L(langs.bottom).word}</span>
          <button className="ghost swap" onClick={swap} aria-label="Scambia lingue"><Icon.swap /></button>
        </div>
      </div>

      <Half side="bottom" lang={langs.bottom} state={view.bottom} listening={listening === 'bottom'}
        onMic={() => onMic('bottom')} onPick={() => setPicker('bottom')} onRepeat={() => repeat('bottom')}
        onSettings={() => setShowSettings(true)} />

      {!canListen && (
        <div className="toast">
          Il riconoscimento vocale non funziona in questo browser. Usa Chrome su Android o Safari su iPhone.
        </div>
      )}

      {picker && (
        <div className={`overlay ${picker === 'top' ? 'flip' : ''}`} onClick={() => setPicker(null)}>
          <div className="sheet" onClick={e => e.stopPropagation()}>
            <div className="sheet-head">
              <span className="imp">{L(langs[picker]).word}</span>
              <button className="ghost" onClick={() => setPicker(null)} aria-label="Chiudi"><Icon.x /></button>
            </div>
            <div className="lang-list">
              {LANGS.map(l => (
                <button key={l.code} className={`lang ${langs[picker] === l.code ? 'sel' : ''}`} onClick={() => pickLang(l.code)}>
                  <span>{l.native}</span>
                  <small>{l.name}{!hasVoiceFor(l.speech) ? ' · no voice' : ''}</small>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <div className="overlay" onClick={() => setShowSettings(false)}>
          <div className="sheet" onClick={e => e.stopPropagation()}>
            <div className="sheet-head">
              <span className="imp">IMPOSTAZIONI</span>
              <button className="ghost" onClick={() => setShowSettings(false)} aria-label="Chiudi"><Icon.x /></button>
            </div>

            <div className="set-row">
              <span>Leggi ad alta voce la traduzione</span>
              <button className={`switch ${settings.autoplay ? 'on' : ''}`}
                onClick={() => setSettings(s => ({ ...s, autoplay: !s.autoplay }))} aria-label="Lettura automatica"><i /></button>
            </div>

            <div className="set-row col">
              <span>Velocità voce · {settings.rate.toFixed(1)}×</span>
              <input type="range" min="0.6" max="1.4" step="0.1" value={settings.rate}
                onChange={e => setSettings(s => ({ ...s, rate: Number(e.target.value) }))} />
            </div>

            {['bottom', 'top'].map(side => (
              <div className="set-row col" key={side}>
                <span>{side === 'bottom' ? 'Chi parla da questo lato' : 'Chi parla dal lato di fronte'} ({L(langs[side]).native})</span>
                <div className="seg">
                  {[['', '—'], ['m', 'Uomo'], ['f', 'Donna']].map(([g, lab]) => (
                    <button key={g} className={settings.gender[side] === g ? 'sel' : ''} onClick={() => setGender(side, g)}>{lab}</button>
                  ))}
                </div>
              </div>
            ))}
            <p className="hint">Serve per le particelle di cortesia thailandesi (ครับ / ค่ะ) e per il genere grammaticale.</p>

            <div className="hist-head">
              <span className="imp">CRONOLOGIA</span>
              {history.length > 0 && (
                <button className="ghost" onClick={() => setHistory([])} aria-label="Cancella cronologia"><Icon.trash /></button>
              )}
            </div>
            <div className="hist">
              {history.length === 0 && <p className="hint">Le frasi tradotte compariranno qui.</p>}
              {history.map(h => (
                <div className="hist-item" key={h.id}>
                  <div>
                    <div className="h-src">{h.src}</div>
                    <div className="h-out">{h.out}</div>
                    <small>{L(h.from).native} → {L(h.to).native}</small>
                  </div>
                  <button className="ghost" onClick={() => speak(h.out, L(h.to).speech, settings.rate)} aria-label="Riascolta"><Icon.play /></button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
