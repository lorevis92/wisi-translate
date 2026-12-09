// Vercel serverless function: traduce una frase con l'API di Anthropic.
// La chiave resta sul server (variabile ANTHROPIC_API_KEY su Vercel).

const NAMES = {
  th: 'Thai', it: 'Italian', en: 'English', de: 'German', fr: 'French',
  es: 'Spanish', pt: 'Portuguese', zh: 'Simplified Chinese', ja: 'Japanese',
  ko: 'Korean', vi: 'Vietnamese', ru: 'Russian', id: 'Indonesian',
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const key = process.env.ANTHROPIC_API_KEY
  if (!key) return res.status(500).json({ error: 'ANTHROPIC_API_KEY non impostata su Vercel' })

  let body = req.body
  if (typeof body === 'string') {
    try { body = JSON.parse(body) } catch { body = {} }
  }
  const { text, from, to, speakerGender, context } = body || {}

  if (!text || typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Testo mancante' })
  }
  if (text.length > 2000) return res.status(400).json({ error: 'Frase troppo lunga' })
  if (!NAMES[from] || !NAMES[to]) return res.status(400).json({ error: 'Lingua non supportata' })

  const fromName = NAMES[from]
  const toName = NAMES[to]

  let politeness = ''
  if (to === 'th' && (speakerGender === 'm' || speakerGender === 'f')) {
    politeness = `- The speaker is ${speakerGender === 'm' ? 'a man' : 'a woman'}: end sentences with the polite particle ${speakerGender === 'm' ? 'ครับ' : 'ค่ะ/คะ'} where a native speaker naturally would.`
  } else if (speakerGender === 'm' || speakerGender === 'f') {
    politeness = `- The speaker is ${speakerGender === 'm' ? 'a man' : 'a woman'}: use the matching grammatical gender where the target language requires it.`
  }

  const system = [
    `You are a live voice interpreter between two people talking face to face.`,
    `Translate the speaker's utterance from ${fromName} into ${toName}.`,
    `Rules:`,
    `- Output ONLY the translation: no quotes, notes, explanations, romanization or alternatives.`,
    `- Use a natural, spoken, conversational register, exactly as a native ${toName} speaker would say it out loud.`,
    `- Keep meaning and tone; never add or drop content.`,
    `- The text comes from speech recognition and may contain errors or missing punctuation: infer the most likely intended meaning, using the recent conversation if given.`,
    `- If the utterance is already in ${toName}, return it unchanged.`,
    politeness,
  ].filter(Boolean).join('\n')

  let prompt = ''
  if (Array.isArray(context) && context.length) {
    const lines = context
      .slice(0, 6)
      .reverse()
      .filter(c => c && typeof c.src === 'string' && typeof c.out === 'string')
      .map(c => `- ${c.src} → ${c.out}`)
      .join('\n')
    if (lines) prompt += `Recent conversation (context only, do not translate):\n${lines}\n\n`
  }
  prompt += `Translate this ${fromName} utterance into ${toName}:\n${text.trim()}`

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5',
        max_tokens: 1024,
        system,
        messages: [{ role: 'user', content: prompt }],
      }),
    })

    const data = await r.json().catch(() => ({}))
    if (!r.ok) {
      const msg = data?.error?.message || `Errore API (${r.status})`
      return res.status(502).json({ error: msg })
    }

    const translation = (data.content || [])
      .filter(b => b.type === 'text')
      .map(b => b.text)
      .join('')
      .trim()

    if (!translation) return res.status(502).json({ error: 'Traduzione vuota' })
    return res.status(200).json({ translation })
  } catch (e) {
    return res.status(500).json({ error: 'Connessione non riuscita' })
  }
}
