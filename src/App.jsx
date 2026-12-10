import { useEffect, useRef, useState } from 'react'
import { LANGS, L } from './languages'
import { canListen, listen, speak, stopSpeaking, unlockSpeech, hasVoiceFor } from './speech'
import { Icon } from './icons'
import { Art } from './art'

const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? { ...d, ...JSON.parse(v) } : d } catch { return d } }
const loadArr = k => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : [] } catch { return [] } }
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* ignore */ } }

const other = s => (s === 'top' ? 'bottom' : 'top')
const HOLD_MS = 350 // oltre questa durata la pressione è "tieni premuto"
const MERGE_MS = 3000 // finestra per accodare il nuovo parlato alla frase precedente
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

function MicIcon({ manual, listening, armed }) {
  if (!listening) return <Icon.mic size={30} />
  if (manual) return armed ? <Icon.send size={30} /> : <Icon.mic size={30} />
  return <Icon.stop size={30} />
}

function MicButton({ listening, manual, armed, mic }) {
  return (
    <button className={`mic ${listening ? 'on' : ''}`} {...mic}
      onContextMenu={e => e.preventDefault()}
      aria-label={listening ? (manual ? 'Invia' : 'Stop') : 'Parla'}>
      <MicIcon manual={manual} listening={listening} armed={armed} />
    </button>
  )
}

// Selettore a riquadri affiancati (titolo, illustrazione, descrizione).
function Choice({ value, options, onChange }) {
  return (
    <div className="choice">
      {options.map(o => {
        const A = Art[o.value]
        return (
          <button key={o.value} className={`card ${value === o.value ? 'sel' : ''}`}
            onClick={() => onChange(o.value)} aria-pressed={value === o.value}>
            <span className="card-title">{o.title}</span>
            <span className="card-art"><A /></span>
            <span className="card-desc">{o.desc}</span>
          </button>
        )
      })}
    </div>
  )
}

const SCREEN_OPTS = [
  { value: 'face', title: 'Faccia a faccia', desc: 'Telefono sul tavolo, schermo diviso' },
  { value: 'solo', title: 'Passa il telefono', desc: 'Un solo schermo da passarsi' },
]
const MIC_OPTS = [
  { value: 'manual', title: 'Manuale', desc: 'Tieni premuto o ripremi per inviare' },
  { value: 'auto', title: 'Automatica', desc: 'Si ferma da solo quando taci' },
]

// La prima lingua (langs.bottom) parla a destra in ciano, la seconda a sinistra in rosa.
function Bubble({ mine, last, live, label, out, src, onClick }) {
  return (
    <div className={`bubble ${mine ? 'mine' : 'theirs'} ${last ? 'last' : ''} ${live ? 'live' : ''}`}
      onClick={onClick} role={onClick ? 'button' : undefined}>
      {label && <div className="b-label">{label}</div>}
      {out === null ? <div className="dots"><i /><i /><i /></div> : <div className="b-out">{out || '…'}</div>}
      {src && <div className="b-src">{src}</div>}
    </div>
  )
}

function Half({ side, lang, state, listening, manual, armed, mic, onPick, onRepeat, onSettings }) {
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
        <MicButton listening={listening} manual={manual} armed={armed} mic={mic} />
      </div>
    </section>
  )
}

export default function App() {
  const [langs, setLangs] = useState(() => load('wt_langs', { top: 'th', bottom: 'it' }))
  const [settings, setSettings] = useState(() => {
    const s = load('wt_settings', { autoplay: true, rate: 1, micMode: 'manual', screen: 'solo', gender: { top: '', bottom: '' } })
    // Le versioni precedenti salvavano sempre screen: 'face' anche senza una scelta dell'utente:
    // vale solo se scelta davvero nelle Impostazioni (screenChosen), altrimenti si usa il default.
    return s.screenChosen ? s : { ...s, screen: 'solo' }
  })
  const [history, setHistory] = useState(() => loadArr('wt_history'))
  const [view, setView] = useState({ top: IDLE, bottom: IDLE })
  const [listening, setListening] = useState(null)
  const [armed, setArmed] = useState(null) // manuale, tocco breve: si attende il secondo tocco per inviare
  const [picker, setPicker] = useState(null)
  const [showSettings, setShowSettings] = useState(false)
  const recRef = useRef(null)
  const activeRef = useRef(null) // lato in ascolto, letto dentro le callback asincrone
  const pressRef = useRef(null) // pressione in corso sul pulsante (modalità manuale)
  const lastRef = useRef({ top: null, bottom: null }) // ultima frase inviata per lato, per l'accodamento
  const seqRef = useRef({ top: 0, bottom: 0 }) // scarta le traduzioni superate
  const unlocked = useRef(false)
  const manual = settings.micMode !== 'auto'
  const solo = settings.screen === 'solo'
  const chatRef = useRef(null)

  useEffect(() => save('wt_langs', langs), [langs])
  useEffect(() => save('wt_settings', settings), [settings])
  useEffect(() => save('wt_history', history), [history])
  // In "Passa il telefono" la chat resta sempre sull'ultima frase.
  useEffect(() => {
    const el = chatRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [history, view, solo])

  const setSide = (s, v) => setView(p => ({ ...p, [s]: v }))

  function firstTouch() {
    if (unlocked.current) return
    unlocked.current = true
    unlockSpeech()
    navigator.wakeLock?.request('screen').catch(() => {})
  }

  // Avvia l'ascolto su un lato. Se lo stesso lato aveva inviato una frase da meno di
  // MERGE_MS, il nuovo parlato si accoda a quella frase.
  function startListening(side) {
    if (!canListen || recRef.current) return false
    stopSpeaking()

    const from = langs[side]
    const to = langs[other(side)]
    const prev = lastRef.current[side]
    const merge = prev && prev.from === from && prev.to === to && Date.now() - prev.sentAt <= MERGE_MS ? prev : null
    const withPrev = t => (merge ? [merge.src, t].filter(Boolean).join(' ') : t)

    setListening(side)
    setArmed(null)
    activeRef.current = side
    setSide(side, { kind: 'listening', text: withPrev(''), mergeId: merge?.id })

    try {
      recRef.current = listen(L(from).speech, {
        manual,
        onInterim: t => setSide(side, { kind: 'listening', text: withPrev(t), mergeId: merge?.id }),
        onError: err => setSide(side, { kind: 'error', text: ERRORS[err] || `Errore microfono (${err})` }),
        onEnd: text => {
          setListening(null)
          setArmed(null)
          recRef.current = null
          activeRef.current = null
          pressRef.current = null
          if (!text) {
            const back = merge ? { kind: 'you', text: merge.src } : IDLE
            setView(p => (p[side].kind === 'error' ? p : { ...p, [side]: back }))
            return
          }
          send(side, from, to, withPrev(text), merge)
        },
      })
      return true
    } catch {
      setListening(null)
      activeRef.current = null
      setSide(side, { kind: 'error', text: 'Microfono non disponibile' })
      return false
    }
  }

  function finishListening() {
    setArmed(null)
    recRef.current?.stop()
  }

  async function send(side, from, to, src, merge) {
    const id = merge ? merge.id : Date.now()
    const seq = ++seqRef.current[side]
    lastRef.current = { ...lastRef.current, [side]: { id, src, from, to, sentAt: Date.now() }, [other(side)]: null }

    setSide(side, { kind: 'you', text: src, mergeId: merge?.id })
    setSide(other(side), { kind: 'translating', text: '' })
    try {
      const out = await translate({
        text: src, from, to,
        speakerGender: settings.gender[side],
        context: history.filter(h => h.id !== id).slice(0, 6).map(h => ({ src: h.src, out: h.out })),
      })
      if (seqRef.current[side] !== seq) return // nel frattempo la frase è stata ampliata
      setSide(other(side), { kind: 'said', text: out, src })
      // Non leggere ad alta voce mentre qualcuno sta parlando al microfono.
      if (settings.autoplay && !activeRef.current) speak(out, L(to).speech, settings.rate)
      const entry = { id, from, to, src, out }
      setHistory(h => (h.some(x => x.id === id)
        ? h.map(x => (x.id === id ? entry : x))
        : [entry, ...h].slice(0, 60)))
    } catch (e) {
      if (seqRef.current[side] !== seq) return
      setSide(other(side), { kind: 'error', text: e.message })
    }
  }

  // Modalità automatica: un tocco avvia, il riconoscimento si ferma da solo (o con un altro tocco).
  function onMicAuto(side) {
    firstTouch()
    if (recRef.current) finishListening()
    else startListening(side)
  }

  // Modalità manuale: tieni premuto per parlare, oppure tocco breve per avviare e
  // secondo tocco per inviare.
  function onPress(side, e) {
    if (e.button > 0) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    if (recRef.current) {
      pressRef.current = { side, send: true }
      return
    }
    if (startListening(side)) pressRef.current = { side, t: Date.now() }
  }

  function onRelease() {
    firstTouch()
    const p = pressRef.current
    pressRef.current = null
    if (!p || !recRef.current) return
    if (p.send || Date.now() - p.t >= HOLD_MS) finishListening()
    else setArmed(p.side)
  }

  // Da tastiera (click senza puntatore) in manuale si comporta come il tocco breve.
  function onKeyClick(side, e) {
    if (e.detail !== 0) return
    firstTouch()
    if (recRef.current) finishListening()
    else if (startListening(side)) setArmed(side)
  }

  const micProps = side => (manual
    ? {
        onPointerDown: e => onPress(side, e),
        onPointerUp: onRelease,
        onPointerCancel: onRelease,
        onClick: e => onKeyClick(side, e),
      }
    : { onClick: () => onMicAuto(side) })

  function stopAll() {
    recRef.current?.abort?.()
    recRef.current = null
    activeRef.current = null
    pressRef.current = null
    lastRef.current = { top: null, bottom: null }
    seqRef.current = { top: seqRef.current.top + 1, bottom: seqRef.current.bottom + 1 }
    setListening(null)
    setArmed(null)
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

  function replay(h) {
    firstTouch()
    speak(h.out, L(h.to).speech, settings.rate)
  }

  // Frase in corso (ascolto o traduzione), mostrata in chat come ultima bolla.
  const pending = ['bottom', 'top'].map(s => {
    const v = view[s]
    if (v.kind === 'listening') return { side: s, kind: 'listening', text: v.text, mergeId: v.mergeId }
    if (v.kind === 'you' && view[other(s)].kind === 'translating') return { side: s, kind: 'translating', text: v.text, mergeId: v.mergeId }
    return null
  }).find(Boolean)
  const errors = ['bottom', 'top'].filter(s => view[s].kind === 'error').map(s => view[s].text)
  const isMine = h => h.from === langs.bottom || (h.from !== langs.top && h.to === langs.top)
  const bubbles = [...history].reverse().filter(h => h.id !== pending?.mergeId)

  const settingsBtn = <button className="ghost" onClick={() => setShowSettings(true)} aria-label="Impostazioni"><Icon.gear /></button>

  const chatScreen = (
    <>
      <div className="bar">
        <div className="bar-row">
          <Logo /><span className="word">{L(langs.bottom).word}</span>
          <span className="swap">{settingsBtn}</span>
        </div>
      </div>

      <div className="chat" ref={chatRef}>
        {bubbles.length === 0 && !pending && (
          <div className="chat-empty">
            <p>{L(langs.bottom).tap}</p>
            <p>{L(langs.top).tap}</p>
          </div>
        )}
        {bubbles.map((h, i) => (
          <Bubble key={h.id} mine={isMine(h)} last={!pending && i === bubbles.length - 1}
            out={h.out} src={h.src} onClick={() => replay(h)} />
        ))}
        {pending && (
          <Bubble mine={pending.side === 'bottom'} last live
            label={L(langs[pending.side])[pending.kind === 'listening' ? 'listening' : 'translating']}
            out={pending.kind === 'listening' ? pending.text : null}
            src={pending.kind === 'translating' ? pending.text : ''} />
        )}
        {errors.map((e, i) => <div className="chat-err" key={i}>{e}</div>)}
      </div>

      <div className="dock">
        <div className="dock-langs">
          <button className="chip acc-pink" onClick={() => setPicker('top')}>{L(langs.top).native} <Icon.chev /></button>
          <button className="ghost" onClick={swap} aria-label="Scambia lingue"><Icon.swap /></button>
          <button className="chip acc-cyan" onClick={() => setPicker('bottom')}>{L(langs.bottom).native} <Icon.chev /></button>
        </div>
        <div className="dock-mics">
          {['top', 'bottom'].map(side => (
            <div className={`mic-col ${side === 'top' ? 'acc-pink' : 'acc-cyan'}`} key={side}>
              <MicButton listening={listening === side} manual={manual} armed={armed === side} mic={micProps(side)} />
              <small>{L(langs[side]).native}</small>
            </div>
          ))}
        </div>
      </div>
    </>
  )

  return (
    <div className={`app ${solo ? 'solo' : ''}`}>
      {solo ? chatScreen : <>
      <Half side="top" lang={langs.top} state={view.top} listening={listening === 'top'}
        manual={manual} armed={armed === 'top'} mic={micProps('top')} onPick={() => setPicker('top')} onRepeat={() => repeat('top')} />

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
        manual={manual} armed={armed === 'bottom'} mic={micProps('bottom')} onPick={() => setPicker('bottom')} onRepeat={() => repeat('bottom')}
        onSettings={() => setShowSettings(true)} />
      </>}

      {!canListen && (
        <div className="toast">
          Il riconoscimento vocale non funziona in questo browser. Usa Chrome su Android o Safari su iPhone.
        </div>
      )}

      {picker && (
        <div className={`overlay ${picker === 'top' && !solo ? 'flip' : ''}`} onClick={() => setPicker(null)}>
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

            <div className="set-row col">
              <span>Modalità schermo</span>
              <Choice value={solo ? 'solo' : 'face'} options={SCREEN_OPTS}
                onChange={v => setSettings(s => ({ ...s, screen: v, screenChosen: true }))} />
            </div>

            <div className="set-row col">
              <span>Modalità microfono</span>
              <Choice value={manual ? 'manual' : 'auto'} options={MIC_OPTS}
                onChange={v => setSettings(s => ({ ...s, micMode: v }))} />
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
                <span>{solo
                  ? `Chi parla in ${L(langs[side]).native}`
                  : `${side === 'bottom' ? 'Chi parla da questo lato' : 'Chi parla dal lato di fronte'} (${L(langs[side]).native})`}</span>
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
