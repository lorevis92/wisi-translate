// Piccole illustrazioni schematiche per i selettori delle Impostazioni.
const C = { line: '#3A3A46', muted: '#8A8F9C', cyan: '#19E6D0', pink: '#FF4F7B' }

const Svg = ({ children }) => (
  <svg viewBox="0 0 100 64" width="100%" height="64" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
)

const Phone = () => <rect x="31" y="3" width="38" height="58" rx="7" stroke={C.muted} strokeWidth="1.6" />

export const Art = {
  // Telefono diviso: metà alta capovolta (rosa), metà bassa (ciano).
  face: () => (
    <Svg>
      <Phone />
      <path d="M31 32h38" stroke={C.line} strokeWidth="1.4" />
      <circle cx="50" cy="11" r="3.5" fill={C.pink} />
      <path d="M41 20h18M45 25h10" stroke={C.pink} strokeOpacity=".45" strokeWidth="2" />
      <path d="M41 39h18M45 44h10" stroke={C.cyan} strokeOpacity=".45" strokeWidth="2" />
      <circle cx="50" cy="53" r="3.5" fill={C.cyan} />
    </Svg>
  ),
  // Schermo unico: bolle alternate e due microfoni in basso.
  solo: () => (
    <Svg>
      <Phone />
      <rect x="47" y="9" width="17" height="7" rx="3.5" fill={C.cyan} fillOpacity=".35" stroke={C.cyan} strokeWidth="1" />
      <rect x="36" y="19" width="17" height="7" rx="3.5" fill={C.pink} fillOpacity=".35" stroke={C.pink} strokeWidth="1" />
      <rect x="47" y="29" width="17" height="7" rx="3.5" fill={C.cyan} fillOpacity=".35" stroke={C.cyan} strokeWidth="1" />
      <path d="M31 44h38" stroke={C.line} strokeWidth="1.2" />
      <circle cx="42" cy="52" r="4" fill={C.pink} />
      <circle cx="58" cy="52" r="4" fill={C.cyan} />
    </Svg>
  ),
  // Microfono → aeroplanino.
  manual: () => (
    <Svg>
      <g stroke={C.cyan} strokeWidth="2">
        <rect x="18" y="14" width="10" height="20" rx="5" />
        <path d="M13 28a10 10 0 0 0 20 0M23 38v6" />
      </g>
      <path d="M42 30h14M51 25l5 5-5 5" stroke={C.muted} strokeWidth="1.8" />
      <g stroke={C.cyan} strokeWidth="2">
        <path d="M88 15L72 31" />
        <path d="M88 15l-9 26-7-10-10-7z" />
      </g>
    </Svg>
  ),
  // Onda sonora che si spegne in una linea piatta.
  auto: () => (
    <Svg>
      {[10, 22, 30, 18, 26, 14, 8, 4].map((h, i) => (
        <path key={i} d={`M${14 + i * 7} ${32 - h / 2}v${h}`} stroke={C.cyan} strokeWidth="3"
          strokeOpacity={1 - i * 0.09} />
      ))}
      <path d="M68 32h20" stroke={C.muted} strokeWidth="2" strokeDasharray="0.1 5" />
      <rect x="84" y="27" width="10" height="10" rx="2" stroke={C.muted} strokeWidth="1.6" />
    </Svg>
  ),
}
