// Ogni lingua: codice, locale per voce/riconoscimento, nomi e testi dell'interfaccia.
export const LANGS = [
  { code: 'th', speech: 'th-TH', name: 'Thai', native: 'ไทย', word: 'แปลภาษา', said: 'อีกฝ่ายพูดว่า', you: 'คุณพูดว่า', listening: 'กำลังฟัง…', tap: 'แตะไมค์แล้วพูดได้เลย', translating: 'กำลังแปล…' },
  { code: 'it', speech: 'it-IT', name: 'Italian', native: 'Italiano', word: 'TRADUCI', said: 'Ti ha detto', you: 'Hai detto', listening: 'Ti ascolto…', tap: 'Tocca il microfono e parla', translating: 'Traduco…' },
  { code: 'en', speech: 'en-US', name: 'English', native: 'English', word: 'TRANSLATE', said: 'They said', you: 'You said', listening: 'Listening…', tap: 'Tap the mic and speak', translating: 'Translating…' },
  { code: 'de', speech: 'de-DE', name: 'German', native: 'Deutsch', word: 'ÜBERSETZEN', said: 'Dir wurde gesagt', you: 'Du hast gesagt', listening: 'Ich höre zu…', tap: 'Tippe aufs Mikro und sprich', translating: 'Übersetze…' },
  { code: 'fr', speech: 'fr-FR', name: 'French', native: 'Français', word: 'TRADUIRE', said: 'On vous a dit', you: 'Vous avez dit', listening: 'J’écoute…', tap: 'Touchez le micro et parlez', translating: 'Traduction…' },
  { code: 'es', speech: 'es-ES', name: 'Spanish', native: 'Español', word: 'TRADUCIR', said: 'Te ha dicho', you: 'Has dicho', listening: 'Escuchando…', tap: 'Toca el micrófono y habla', translating: 'Traduciendo…' },
  { code: 'pt', speech: 'pt-BR', name: 'Portuguese', native: 'Português', word: 'TRADUZIR', said: 'Disseram', you: 'Você disse', listening: 'Ouvindo…', tap: 'Toque no microfone e fale', translating: 'Traduzindo…' },
  { code: 'zh', speech: 'zh-CN', name: 'Chinese', native: '中文', word: '翻译', said: '对方说', you: '你说', listening: '正在听…', tap: '点击麦克风开始说话', translating: '翻译中…' },
  { code: 'ja', speech: 'ja-JP', name: 'Japanese', native: '日本語', word: '翻訳', said: '相手の発言', you: 'あなたの発言', listening: '聞いています…', tap: 'マイクをタップして話してください', translating: '翻訳中…' },
  { code: 'ko', speech: 'ko-KR', name: 'Korean', native: '한국어', word: '번역', said: '상대방의 말', you: '내가 한 말', listening: '듣는 중…', tap: '마이크를 누르고 말하세요', translating: '번역 중…' },
  { code: 'vi', speech: 'vi-VN', name: 'Vietnamese', native: 'Tiếng Việt', word: 'DỊCH', said: 'Họ nói', you: 'Bạn nói', listening: 'Đang nghe…', tap: 'Chạm vào micro và nói', translating: 'Đang dịch…' },
  { code: 'ru', speech: 'ru-RU', name: 'Russian', native: 'Русский', word: 'ПЕРЕВОД', said: 'Вам сказали', you: 'Вы сказали', listening: 'Слушаю…', tap: 'Нажмите на микрофон и говорите', translating: 'Перевожу…' },
  { code: 'id', speech: 'id-ID', name: 'Indonesian', native: 'Bahasa Indonesia', word: 'TERJEMAH', said: 'Mereka bilang', you: 'Kamu bilang', listening: 'Mendengarkan…', tap: 'Ketuk mikrofon dan bicara', translating: 'Menerjemahkan…' },
]

const BY_CODE = Object.fromEntries(LANGS.map(l => [l.code, l]))
export const L = code => BY_CODE[code] || BY_CODE.en
