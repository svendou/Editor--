function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const SYMBOLS: Record<string, { tag: 'mi' | 'mo' | 'mn'; ch: string; movable?: boolean; stretchy?: boolean }> = {
  // Lowercase Greek
  alpha: { tag: 'mi', ch: 'α' },
  beta: { tag: 'mi', ch: 'β' },
  gamma: { tag: 'mi', ch: 'γ' },
  delta: { tag: 'mi', ch: 'δ' },
  epsilon: { tag: 'mi', ch: 'ϵ' },
  varepsilon: { tag: 'mi', ch: 'ε' },
  zeta: { tag: 'mi', ch: 'ζ' },
  eta: { tag: 'mi', ch: 'η' },
  theta: { tag: 'mi', ch: 'θ' },
  vartheta: { tag: 'mi', ch: 'ϑ' },
  iota: { tag: 'mi', ch: 'ι' },
  kappa: { tag: 'mi', ch: 'κ' },
  lambda: { tag: 'mi', ch: 'λ' },
  mu: { tag: 'mi', ch: 'μ' },
  nu: { tag: 'mi', ch: 'ν' },
  xi: { tag: 'mi', ch: 'ξ' },
  pi: { tag: 'mi', ch: 'π' },
  varpi: { tag: 'mi', ch: 'ϖ' },
  rho: { tag: 'mi', ch: 'ρ' },
  varrho: { tag: 'mi', ch: 'ϱ' },
  sigma: { tag: 'mi', ch: 'σ' },
  varsigma: { tag: 'mi', ch: 'ς' },
  tau: { tag: 'mi', ch: 'τ' },
  upsilon: { tag: 'mi', ch: 'υ' },
  phi: { tag: 'mi', ch: 'ϕ' },
  varphi: { tag: 'mi', ch: 'φ' },
  chi: { tag: 'mi', ch: 'χ' },
  psi: { tag: 'mi', ch: 'ψ' },
  omega: { tag: 'mi', ch: 'ω' },
  // Uppercase Greek
  Gamma: { tag: 'mi', ch: 'Γ' },
  Delta: { tag: 'mi', ch: 'Δ' },
  Theta: { tag: 'mi', ch: 'Θ' },
  Lambda: { tag: 'mi', ch: 'Λ' },
  Xi: { tag: 'mi', ch: 'Ξ' },
  Pi: { tag: 'mi', ch: 'Π' },
  Sigma: { tag: 'mi', ch: 'Σ' },
  Upsilon: { tag: 'mi', ch: 'Υ' },
  Phi: { tag: 'mi', ch: 'Φ' },
  Psi: { tag: 'mi', ch: 'Ψ' },
  Omega: { tag: 'mi', ch: 'Ω' },
  // Big Operators
  sum: { tag: 'mo', ch: '∑', movable: true },
  prod: { tag: 'mo', ch: '∏', movable: true },
  coprod: { tag: 'mo', ch: '∐', movable: true },
  int: { tag: 'mo', ch: '∫' },
  iint: { tag: 'mo', ch: '∬' },
  iiint: { tag: 'mo', ch: '∭' },
  oint: { tag: 'mo', ch: '∮' },
  bigcup: { tag: 'mo', ch: '⋃', movable: true },
  bigcap: { tag: 'mo', ch: '⋂', movable: true },
  bigoplus: { tag: 'mo', ch: '⨁', movable: true },
  bigotimes: { tag: 'mo', ch: '⨂', movable: true },
  bigsqcup: { tag: 'mo', ch: '⨆', movable: true },
  bigvee: { tag: 'mo', ch: '⋁', movable: true },
  bigwedge: { tag: 'mo', ch: '⋀', movable: true },
  // Binary operators & relations
  cdot: { tag: 'mo', ch: '⋅' },
  times: { tag: 'mo', ch: '×' },
  div: { tag: 'mo', ch: '÷' },
  pm: { tag: 'mo', ch: '±' },
  mp: { tag: 'mo', ch: '∓' },
  ast: { tag: 'mo', ch: '∗' },
  star: { tag: 'mo', ch: '⋆' },
  circ: { tag: 'mo', ch: '∘' },
  bullet: { tag: 'mo', ch: '∙' },
  oplus: { tag: 'mo', ch: '⊕' },
  ominus: { tag: 'mo', ch: '⊖' },
  otimes: { tag: 'mo', ch: '⊗' },
  odot: { tag: 'mo', ch: '⊙' },
  leq: { tag: 'mo', ch: '≤' },
  le: { tag: 'mo', ch: '≤' },
  geq: { tag: 'mo', ch: '≥' },
  ge: { tag: 'mo', ch: '≥' },
  neq: { tag: 'mo', ch: '≠' },
  ne: { tag: 'mo', ch: '≠' },
  approx: { tag: 'mo', ch: '≈' },
  equiv: { tag: 'mo', ch: '≡' },
  cong: { tag: 'mo', ch: '≅' },
  sim: { tag: 'mo', ch: '∼' },
  simeq: { tag: 'mo', ch: '≃' },
  propto: { tag: 'mo', ch: '∝' },
  ll: { tag: 'mo', ch: '≪' },
  gg: { tag: 'mo', ch: '≫' },
  prec: { tag: 'mo', ch: '≺' },
  succ: { tag: 'mo', ch: '≻' },
  preceq: { tag: 'mo', ch: '⪯' },
  succeq: { tag: 'mo', ch: '⪰' },
  // Sets & logic
  in: { tag: 'mo', ch: '∈' },
  notin: { tag: 'mo', ch: '∉' },
  ni: { tag: 'mo', ch: '∋' },
  subset: { tag: 'mo', ch: '⊂' },
  subseteq: { tag: 'mo', ch: '⊆' },
  supset: { tag: 'mo', ch: '⊃' },
  supseteq: { tag: 'mo', ch: '⊇' },
  cup: { tag: 'mo', ch: '∪' },
  cap: { tag: 'mo', ch: '∩' },
  setminus: { tag: 'mo', ch: '∖' },
  emptyset: { tag: 'mi', ch: '∅' },
  varnothing: { tag: 'mi', ch: '∅' },
  forall: { tag: 'mo', ch: '∀' },
  exists: { tag: 'mo', ch: '∃' },
  nexists: { tag: 'mo', ch: '∄' },
  neg: { tag: 'mo', ch: '¬' },
  lnot: { tag: 'mo', ch: '¬' },
  land: { tag: 'mo', ch: '∧' },
  wedge: { tag: 'mo', ch: '∧' },
  lor: { tag: 'mo', ch: '∨' },
  vee: { tag: 'mo', ch: '∨' },
  top: { tag: 'mi', ch: '⊤' },
  bot: { tag: 'mi', ch: '⊥' },
  perp: { tag: 'mo', ch: '⊥' },
  parallel: { tag: 'mo', ch: '∥' },
  mid: { tag: 'mo', ch: '∣' },
  nmid: { tag: 'mo', ch: '∤' },
  vdash: { tag: 'mo', ch: '⊢' },
  models: { tag: 'mo', ch: '⊨' },
  // Arrows
  to: { tag: 'mo', ch: '→' },
  rightarrow: { tag: 'mo', ch: '→' },
  leftarrow: { tag: 'mo', ch: '←' },
  gets: { tag: 'mo', ch: '←' },
  leftrightarrow: { tag: 'mo', ch: '↔' },
  Rightarrow: { tag: 'mo', ch: '⇒' },
  Leftarrow: { tag: 'mo', ch: '⇐' },
  Leftrightarrow: { tag: 'mo', ch: '⇔' },
  implies: { tag: 'mo', ch: '⟹' },
  impliedby: { tag: 'mo', ch: '⟸' },
  iff: { tag: 'mo', ch: '⟺' },
  mapsto: { tag: 'mo', ch: '↦' },
  longmapsto: { tag: 'mo', ch: '⟼' },
  longrightarrow: { tag: 'mo', ch: '⟶' },
  longleftarrow: { tag: 'mo', ch: '⟵' },
  Longrightarrow: { tag: 'mo', ch: '⟹' },
  Longleftarrow: { tag: 'mo', ch: '⟸' },
  Longleftrightarrow: { tag: 'mo', ch: '⟺' },
  uparrow: { tag: 'mo', ch: '↑' },
  downarrow: { tag: 'mo', ch: '↓' },
  updownarrow: { tag: 'mo', ch: '↕' },
  Uparrow: { tag: 'mo', ch: '⇑' },
  Downarrow: { tag: 'mo', ch: '⇓' },
  nearrow: { tag: 'mo', ch: '↗' },
  searrow: { tag: 'mo', ch: '↘' },
  // Misc math symbols
  infty: { tag: 'mi', ch: '∞' },
  partial: { tag: 'mi', ch: '∂' },
  nabla: { tag: 'mi', ch: '∇' },
  ell: { tag: 'mi', ch: 'ℓ' },
  hbar: { tag: 'mi', ch: 'ℏ' },
  Re: { tag: 'mi', ch: 'ℜ' },
  Im: { tag: 'mi', ch: 'ℑ' },
  wp: { tag: 'mi', ch: '℘' },
  aleph: { tag: 'mi', ch: 'ℵ' },
  dots: { tag: 'mo', ch: '…' },
  ldots: { tag: 'mo', ch: '…' },
  cdots: { tag: 'mo', ch: '⋯' },
  vdots: { tag: 'mo', ch: '⋮' },
  ddots: { tag: 'mo', ch: '⋱' },
  prime: { tag: 'mo', ch: '′' },
  angle: { tag: 'mi', ch: '∠' },
  triangle: { tag: 'mi', ch: '△' },
  triangledown: { tag: 'mi', ch: '▽' },
  square: { tag: 'mi', ch: '□' },
  diamond: { tag: 'mo', ch: '⋄' },
  checkmark: { tag: 'mi', ch: '✓' },
  dagger: { tag: 'mo', ch: '†' },
  ddagger: { tag: 'mo', ch: '‡' },
  colon: { tag: 'mo', ch: ':' },
  backslash: { tag: 'mo', ch: '\\' },
  langle: { tag: 'mo', ch: '⟨', stretchy: false },
  rangle: { tag: 'mo', ch: '⟩', stretchy: false },
  lfloor: { tag: 'mo', ch: '⌊', stretchy: false },
  rfloor: { tag: 'mo', ch: '⌋', stretchy: false },
  lceil: { tag: 'mo', ch: '⌈', stretchy: false },
  rceil: { tag: 'mo', ch: '⌉', stretchy: false },
  vert: { tag: 'mo', ch: '|', stretchy: false },
  Vert: { tag: 'mo', ch: '‖', stretchy: false },
}

const FUNC_NAMES: Record<string, boolean> = {
  sin: false,
  cos: false,
  tan: false,
  cot: false,
  sec: false,
  csc: false,
  arcsin: false,
  arccos: false,
  arctan: false,
  sinh: false,
  cosh: false,
  tanh: false,
  coth: false,
  ln: false,
  log: false,
  lg: false,
  exp: false,
  deg: false,
  dim: false,
  ker: false,
  hom: false,
  arg: false,
  sgn: false,
  tr: false,
  rank: false,
  diag: false,
  cov: false,
  var: false,
  Var: false,
  Cov: false,
  lim: true,
  limsup: true,
  liminf: true,
  sup: true,
  inf: true,
  max: true,
  min: true,
  det: true,
  Pr: true,
  gcd: true,
}

const DOUBLE_STRUCK: Record<string, string> = {
  C: 'ℂ',
  H: 'ℍ',
  N: 'ℕ',
  P: 'ℙ',
  Q: 'ℚ',
  R: 'ℝ',
  Z: 'ℤ',
  A: '𝔸',
  B: '𝔹',
  D: '𝔻',
  E: '𝔼',
  F: '𝔽',
  G: '𝔾',
  I: '𝕀',
  J: '𝕁',
  K: '𝕂',
  L: '𝕃',
  M: '𝕄',
  O: '𝕆',
  S: '𝕊',
  T: '𝕋',
  U: '𝕌',
  V: '𝕍',
  W: '𝕎',
  X: '𝕏',
  Y: '𝕐',
  '1': '𝟙',
  '0': '𝟘',
}

const SCRIPT_MAP: Record<string, string> = {
  A: '𝒜',
  B: 'ℬ',
  C: '𝒞',
  D: '𝒟',
  E: 'ℰ',
  F: 'ℱ',
  G: '𝒢',
  H: 'ℋ',
  I: 'ℐ',
  J: '𝒥',
  K: '𝒦',
  L: 'ℒ',
  M: 'ℳ',
  N: '𝒩',
  O: '𝒪',
  P: '𝒫',
  Q: '𝒬',
  R: 'ℛ',
  S: '𝒮',
  T: '𝒯',
  U: '𝒰',
  V: '𝒱',
  W: '𝒲',
  X: '𝒳',
  Y: '𝒴',
  Z: '𝒵',
}

const ACCENTS: Record<string, { ch: string; under?: boolean }> = {
  hat: { ch: '^' },
  widehat: { ch: '^' },
  bar: { ch: '¯' },
  overline: { ch: '¯' },
  underline: { ch: '_', under: true },
  tilde: { ch: '~' },
  widetilde: { ch: '~' },
  vec: { ch: '→' },
  overrightarrow: { ch: '→' },
  overleftarrow: { ch: '←' },
  dot: { ch: '˙' },
  ddot: { ch: '¨' },
  check: { ch: 'ˇ' },
  breve: { ch: '˘' },
  overbrace: { ch: '⏞' },
  underbrace: { ch: '⏟', under: true },
}

const SPACES: Record<string, string> = {
  ',': '0.17em',
  ':': '0.22em',
  ';': '0.28em',
  ' ': '0.33em',
  quad: '1em',
  qquad: '2em',
  enspace: '0.5em',
  thinspace: '0.17em',
   '!': '-0.12em',
}

type FontVariant = 'default' | 'normal' | 'bold' | 'italic' | 'bb' | 'cal' | 'tt' | 'sf'

interface AtomResult {
  mml: string
  movable?: boolean
  overunder?: boolean
}

class LatexParser {
  private s: string
  private pos = 0
  private display: boolean

  constructor(src: string, display: boolean) {
    this.s = src
    this.display = display
  }

  private eof(): boolean {
    return this.pos >= this.s.length
  }

  private peek(): string {
    return this.s[this.pos] ?? ''
  }

  private skipSpaces(): void {
    while (!this.eof()) {
      const c = this.s[this.pos]
      if (c === ' ' || c === '\t' || c === '\n' || c === '\r') {
        this.pos += 1
      } else if (c === '%') {
        while (!this.eof() && this.s[this.pos] !== '\n') this.pos += 1
      } else {
        break
      }
    }
  }

  private readCommandName(): string {
    // Assumes current char is '\'
    this.pos += 1
    if (this.eof()) return ''
    const first = this.s[this.pos]
    if (!/[A-Za-z]/.test(first)) {
      this.pos += 1
      return first
    }
    const start = this.pos
    while (!this.eof() && /[A-Za-z]/.test(this.s[this.pos])) {
      this.pos += 1
    }
    let name = this.s.slice(start, this.pos)
    if ((name === 'operatorname' || name === 'hspace' || name === 'vspace') && this.peek() === '*') {
      this.pos += 1
      name += '*'
    }
    return name
  }

  private readVerbatimBraced(): string {
    this.skipSpaces()
    if (this.peek() !== '{') {
      if (this.eof()) return ''
      const ch = this.s[this.pos]
      this.pos += 1
      return ch
    }
    this.pos += 1
    let depth = 1
    let out = ''
    while (!this.eof() && depth > 0) {
      const c = this.s[this.pos]
      if (c === '\\' && this.pos + 1 < this.s.length) {
        const nxt = this.s[this.pos + 1]
        if (nxt === '{' || nxt === '}' || nxt === '_' || nxt === '%' || nxt === '$' || nxt === '&' || nxt === '#') {
          out += nxt
          this.pos += 2
          continue
        }
        if (nxt === ' ') {
          out += ' '
          this.pos += 2
          continue
        }
      }
      if (c === '{') {
        depth += 1
        out += c
      } else if (c === '}') {
        depth -= 1
        if (depth > 0) out += c
      } else {
        out += c
      }
      this.pos += 1
    }
    return out
  }

  private readOptionalBracket(font: FontVariant): string | null {
    this.skipSpaces()
    if (this.peek() !== '[') return null
    this.pos += 1
    const inner = this.parseList([']'], font)
    if (this.peek() === ']') this.pos += 1
    return inner
  }

  private readDelimiter(): string {
    this.skipSpaces()
    if (this.eof()) return ''
    const c = this.s[this.pos]
    if (c === '\\') {
      const save = this.pos
      const cmd = this.readCommandName()
      if (cmd === '{' || cmd === 'lbrace') return '{'
      if (cmd === '}' || cmd === 'rbrace') return '}'
      if (cmd === '|' || cmd === 'Vert') return '‖'
      if (cmd === 'vert') return '|'
      if (cmd === 'langle') return '⟨'
      if (cmd === 'rangle') return '⟩'
      if (cmd === 'lfloor') return '⌊'
      if (cmd === 'rfloor') return '⌋'
      if (cmd === 'lceil') return '⌈'
      if (cmd === 'rceil') return '⌉'
      if (cmd === 'backslash') return '\\'
      if (cmd === 'uparrow') return '↑'
      if (cmd === 'downarrow') return '↓'
      this.pos = save
      return ''
    }
    this.pos += 1
    if (c === '.') return ''
    return c
  }

  private parseArg(font: FontVariant = 'default'): string {
    this.skipSpaces()
    if (this.eof()) return '<mrow></mrow>'
    if (this.peek() === '{') {
      this.pos += 1
      const inner = this.parseList(['}'], font)
      if (this.peek() === '}') this.pos += 1
      return inner
    }
    const atom = this.parsePrimary(font)
    return atom ? atom.mml : '<mrow></mrow>'
  }

  public parseRoot(): string {
    const body = this.parseList([], 'default')
    const disp = this.display ? ' display="block"' : ''
    return `<math xmlns="http://www.w3.org/1998/Math/MathML"${disp}>${body}</math>`
  }

  private parseList(stopTokens: string[], font: FontVariant, stopOnRight = false): string {
    const items: string[] = []
    let splitOver: { before: string[]; kind: 'over' | 'choose' } | null = null

    // Combine multi-letter upright words inside \mathrm{round}
    while (!this.eof()) {
      this.skipSpaces()
      if (this.eof()) break
      const pk = this.peek()
      if (stopTokens.indexOf(pk) !== -1) break

      if (pk === '\\') {
        const save = this.pos
        const cmd = this.readCommandName()
        if (stopOnRight && cmd === 'right') {
          this.pos = save
          break
        }
        if (cmd === 'middle') {
          const d = this.readDelimiter()
          if (d) items.push(`<mo stretchy="true">${escapeXml(d)}</mo>`)
          continue
        }
        if (cmd === 'over' || cmd === 'choose') {
          splitOver = { before: items.splice(0, items.length), kind: cmd }
          continue
        }
        if (cmd === 'end') {
          this.pos = save
          break
        }
        this.pos = save
      }

      if (font === 'normal' && /[A-Za-z]/.test(pk)) {
        const start = this.pos
        while (!this.eof() && /[A-Za-z]/.test(this.s[this.pos])) {
          this.pos += 1
        }
        const word = this.s.slice(start, this.pos)
        const base: AtomResult = {
          mml: `<mi mathvariant="normal" style="font-style:normal">${escapeXml(word)}</mi>`,
        }
        items.push(this.attachScripts(base, font))
        continue
      }

      const atom = this.parseAtomWithScripts(font)
      if (!atom) break
      items.push(atom)
    }

    if (splitOver) {
      const lhs = splitOver.before.length === 1 ? splitOver.before[0] : `<mrow>${splitOver.before.join('')}</mrow>`
      const rhs = items.length === 1 ? items[0] : `<mrow>${items.join('')}</mrow>`
      if (splitOver.kind === 'choose') {
        return `<mrow><mo stretchy="true" fence="true">(</mo><mfrac linethickness="0">${lhs}${rhs}</mfrac><mo stretchy="true" fence="true">)</mo></mrow>`
      }
      return `<mfrac>${lhs}${rhs}</mfrac>`
    }

    if (items.length === 0) return '<mrow></mrow>'
    if (items.length === 1) return items[0]
    return `<mrow>${items.join('')}</mrow>`
  }

  private parseAtomWithScripts(font: FontVariant): string | null {
    const base = this.parsePrimary(font)
    if (!base) return null
    return this.attachScripts(base, font)
  }

  private attachScripts(base: AtomResult, font: FontVariant): string {
    let sub: string | null = null
    let sup: string | null = null
    let limitsOverride: 'limits' | 'nolimits' | null = null

    while (!this.eof()) {
      this.skipSpaces()
      const c = this.peek()
      if (c === '\\') {
        const save = this.pos
        const cmd = this.readCommandName()
        if (cmd === 'limits') {
          limitsOverride = 'limits'
          continue
        }
        if (cmd === 'nolimits') {
          limitsOverride = 'nolimits'
          continue
        }
        this.pos = save
        break
      }
      if (c === '\'' && sup === null) {
        let primes = ''
        while (this.peek() === '\'') {
          primes += '′'
          this.pos += 1
        }
        sup = `<mo>${primes}</mo>`
        continue
      }
      if (c === '_' && sub === null) {
        this.pos += 1
        sub = this.parseArg(font)
        continue
      }
      if (c === '^' && sup === null) {
        this.pos += 1
        sup = this.parseArg(font)
        continue
      }
      break
    }

    if (sub === null && sup === null) return base.mml

    const useUnderOver =
      base.overunder === true ||
      limitsOverride === 'limits' ||
      (Boolean(base.movable) && this.display && limitsOverride !== 'nolimits')

    if (sub !== null && sup !== null) {
      return useUnderOver
        ? `<munderover>${base.mml}${sub}${sup}</munderover>`
        : `<msubsup>${base.mml}${sub}${sup}</msubsup>`
    }
    if (sub !== null) {
      return useUnderOver ? `<munder>${base.mml}${sub}</munder>` : `<msub>${base.mml}${sub}</msub>`
    }
    return useUnderOver ? `<mover>${base.mml}${sup!}</mover>` : `<msup>${base.mml}${sup!}</msup>`
  }

  private formatIdentifierChar(ch: string, font: FontVariant): string {
    if (font === 'bb') {
      const mapped = DOUBLE_STRUCK[ch]
      if (mapped) return `<mi>${mapped}</mi>`
    }
    if (font === 'cal') {
      const mapped = SCRIPT_MAP[ch]
      if (mapped) return `<mi>${mapped}</mi>`
    }
    if (font === 'bold') {
      return `<mi style="font-weight:700">${escapeXml(ch)}</mi>`
    }
    if (font === 'normal') {
      return `<mi mathvariant="normal" style="font-style:normal">${escapeXml(ch)}</mi>`
    }
    if (font === 'tt') {
      return `<mi style="font-family:var(--mono-font,monospace);font-style:normal">${escapeXml(ch)}</mi>`
    }
    if (font === 'sf') {
      return `<mi style="font-family:sans-serif;font-style:normal">${escapeXml(ch)}</mi>`
    }
    return `<mi>${escapeXml(ch)}</mi>`
  }

  private parsePrimary(font: FontVariant): AtomResult | null {
    this.skipSpaces()
    if (this.eof()) return null
    const c = this.peek()

    if (c === '{') {
      this.pos += 1
      const inner = this.parseList(['}'], font)
      if (this.peek() === '}') this.pos += 1
      return { mml: inner }
    }

    if (c === '}') {
      this.pos += 1
      return null
    }

    // Numbers
    if (/[0-9]/.test(c)) {
      const start = this.pos
      while (!this.eof() && /[0-9.]/.test(this.s[this.pos])) {
        if (this.s[this.pos] === '.' && (this.pos + 1 >= this.s.length || !/[0-9]/.test(this.s[this.pos + 1]))) {
          break
        }
        this.pos += 1
      }
      const num = this.s.slice(start, this.pos)
      if (font === 'bold') return { mml: `<mn style="font-weight:700">${num}</mn>` }
      if (font === 'bb' && DOUBLE_STRUCK[num]) return { mml: `<mn>${DOUBLE_STRUCK[num]}</mn>` }
      return { mml: `<mn>${num}</mn>` }
    }

    // ASCII letter
    if (/[A-Za-z]/.test(c)) {
      this.pos += 1
      return { mml: this.formatIdentifierChar(c, font) }
    }

    // Command
    if (c === '\\') {
      return this.parseCommand(font)
    }

    // Operators & punctuation
    this.pos += 1
    if (c === '-') return { mml: '<mo>−</mo>' }
    if (c === '+' || c === '=' || c === '<' || c === '>' || c === '*' || c === '/' || c === ':' || c === ',' || c === ';' || c === '!') {
      return { mml: `<mo>${escapeXml(c)}</mo>` }
    }
    if (c === '(' || c === ')' || c === '[' || c === ']' || c === '|') {
      return { mml: `<mo stretchy="false">${escapeXml(c)}</mo>` }
    }
    if (c === '~') {
      return { mml: '<mspace width="0.33em" />' }
    }
    if (c === '&') {
      return { mml: '<mspace width="0.8em" />' }
    }

    // CJK or other Unicode characters: merge consecutive non-ASCII text
    if (c.charCodeAt(0) > 127) {
      let buf = c
      while (!this.eof() && this.s.charCodeAt(this.pos) > 127) {
        buf += this.s[this.pos]
        this.pos += 1
      }
      return { mml: `<mtext>${escapeXml(buf)}</mtext>` }
    }

    return { mml: `<mo>${escapeXml(c)}</mo>` }
  }

  private parseCommand(font: FontVariant): AtomResult {
    const cmd = this.readCommandName()

    // Escaped literals
    if (cmd === '{' || cmd === 'lbrace') return { mml: '<mo stretchy="false">{</mo>' }
    if (cmd === '}' || cmd === 'rbrace') return { mml: '<mo stretchy="false">}</mo>' }
    if (cmd === '%' || cmd === '$' || cmd === '&' || cmd === '#' || cmd === '_') {
      return { mml: `<mtext>${escapeXml(cmd)}</mtext>` }
    }
    if (cmd === '|') return { mml: '<mo stretchy="false">‖</mo>' }
    if (cmd === '\\') return { mml: '<mspace linebreak="newline" />' }

    // Spaces
    if (Object.prototype.hasOwnProperty.call(SPACES, cmd)) {
      const w = SPACES[cmd]
      if (w.indexOf('-') === 0) return { mml: '<mrow></mrow>' }
      return { mml: `<mspace width="${w}" />` }
    }

    // Displaystyle / textstyle switches (no-op modifiers)
    if (cmd === 'displaystyle' || cmd === 'textstyle' || cmd === 'scriptstyle' || cmd === 'scriptscriptstyle' || cmd === 'noindent') {
      return { mml: '<mrow></mrow>' }
    }

    // Verbatim text commands
    if (
      cmd === 'text' ||
      cmd === 'textrm' ||
      cmd === 'textup' ||
      cmd === 'textbf' ||
      cmd === 'textit' ||
      cmd === 'texttt' ||
      cmd === 'textsf' ||
      cmd === 'mbox' ||
      cmd === 'hbox'
    ) {
      const txt = this.readVerbatimBraced()
      let style = ''
      if (cmd === 'textbf') style = ' style="font-weight:700"'
      else if (cmd === 'textit') style = ' style="font-style:italic"'
      else if (cmd === 'texttt') style = ' style="font-family:var(--mono-font,monospace)"'
      return { mml: `<mtext${style}>${escapeXml(txt)}</mtext>` }
    }

    // Operator name
    if (cmd === 'operatorname' || cmd === 'operatorname*') {
      const txt = this.readVerbatimBraced()
      return {
        mml: `<mi mathvariant="normal" style="font-style:normal">${escapeXml(txt)}</mi>`,
        movable: cmd === 'operatorname*',
      }
    }

    // Font variant wrappers
    if (cmd === 'mathrm') return { mml: this.parseArg('normal') }
    if (cmd === 'mathbf' || cmd === 'boldsymbol' || cmd === 'bm') return { mml: this.parseArg('bold') }
    if (cmd === 'mathit') return { mml: this.parseArg('italic') }
    if (cmd === 'mathbb') return { mml: this.parseArg('bb') }
    if (cmd === 'mathcal' || cmd === 'mathscr') return { mml: this.parseArg('cal') }
    if (cmd === 'mathtt') return { mml: this.parseArg('tt') }
    if (cmd === 'mathsf') return { mml: this.parseArg('sf') }
    if (cmd === 'mathfrak') return { mml: this.parseArg('bold') }

    // Fractions & binomials
    if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac' || cmd === 'cfrac') {
      const num = this.parseArg(font)
      const den = this.parseArg(font)
      const frac = `<mfrac>${num}${den}</mfrac>`
      if (cmd === 'dfrac' || cmd === 'cfrac') return { mml: `<mstyle displaystyle="true">${frac}</mstyle>` }
      if (cmd === 'tfrac') return { mml: `<mstyle displaystyle="false">${frac}</mstyle>` }
      return { mml: frac }
    }
    if (cmd === 'binom' || cmd === 'dbinom' || cmd === 'tbinom') {
      const top = this.parseArg(font)
      const bot = this.parseArg(font)
      return {
        mml: `<mrow><mo stretchy="true" fence="true">(</mo><mfrac linethickness="0">${top}${bot}</mfrac><mo stretchy="true" fence="true">)</mo></mrow>`,
      }
    }

    // Roots
    if (cmd === 'sqrt') {
      const deg = this.readOptionalBracket(font)
      const rad = this.parseArg(font)
      return { mml: deg ? `<mroot>${rad}${deg}</mroot>` : `<msqrt>${rad}</msqrt>` }
    }

    // Stretchy \left ... \right
    if (cmd === 'left') {
      const leftD = this.readDelimiter()
      const inner = this.parseList([], font, true)
      let rightD = ''
      this.skipSpaces()
      if (this.peek() === '\\') {
        const save = this.pos
        const rcmd = this.readCommandName()
        if (rcmd === 'right') {
          rightD = this.readDelimiter()
        } else {
          this.pos = save
        }
      }
      const openMml = leftD ? `<mo stretchy="true" fence="true" form="prefix">${escapeXml(leftD)}</mo>` : ''
      const closeMml = rightD ? `<mo stretchy="true" fence="true" form="postfix">${escapeXml(rightD)}</mo>` : ''
      return { mml: `<mrow>${openMml}${inner}${closeMml}</mrow>` }
    }

    // Manual sizing \big, \Big, \bigg, \Bigg (+ l/r/m)
    const bigMatch = /^(big|Big|bigg|Bigg)[lrm]?$/.exec(cmd)
    if (bigMatch) {
      const sizeMap: Record<string, string> = { big: '1.2em', Big: '1.6em', bigg: '2.1em', Bigg: '2.6em' }
      const sz = sizeMap[bigMatch[1]] ?? '1.4em'
      const d = this.readDelimiter()
      return { mml: d ? `<mo stretchy="true" minsize="${sz}" maxsize="${sz}">${escapeXml(d)}</mo>` : '<mrow></mrow>' }
    }

    // Accents & over/under braces
    if (Object.prototype.hasOwnProperty.call(ACCENTS, cmd)) {
      const info = ACCENTS[cmd]
      const base = this.parseArg(font)
      const isBrace = cmd === 'overbrace' || cmd === 'underbrace'
      const tag = info.under ? 'munder' : 'mover'
      const accAttr = !info.under && !isBrace ? ' accent="true"' : ''
      return {
        mml: `<${tag}${accAttr}>${base}<mo stretchy="${isBrace ? 'true' : 'false'}">${escapeXml(info.ch)}</mo></${tag}>`,
        overunder: isBrace,
      }
    }

    // \overset / \underset / \stackrel
    if (cmd === 'overset' || cmd === 'stackrel') {
      const top = this.parseArg(font)
      const base = this.parseArg(font)
      return { mml: `<mover>${base}${top}</mover>` }
    }
    if (cmd === 'underset') {
      const bot = this.parseArg(font)
      const base = this.parseArg(font)
      return { mml: `<munder>${base}${bot}</munder>` }
    }

    // Extensible arrows
    if (cmd === 'xrightarrow' || cmd === 'xleftarrow' || cmd === 'xRightarrow' || cmd === 'xLeftarrow') {
      const sub = this.readOptionalBracket(font)
      const sup = this.parseArg(font)
      const arrowMap: Record<string, string> = {
        xrightarrow: '⟶',
        xleftarrow: '⟵',
        xRightarrow: '⟹',
        xLeftarrow: '⟸',
      }
      const arr = `<mo stretchy="true">${arrowMap[cmd]}</mo>`
      return {
        mml: sub ? `<munderover>${arr}${sub}${sup}</munderover>` : `<mover>${arr}${sup}</mover>`,
      }
    }

    // \boxed, \color, \textcolor, \phantom, \cancel, \tag
    if (cmd === 'boxed') {
      const body = this.parseArg(font)
      return { mml: `<mrow style="border:1px solid currentColor;padding:3px 7px;border-radius:4px">${body}</mrow>` }
    }
    if (cmd === 'color' || cmd === 'textcolor') {
      const col = this.readVerbatimBraced().replace(/[^#a-zA-Z0-9(),.% -]/g, '')
      const body = cmd === 'textcolor' ? this.parseArg(font) : this.parseList(['}'], font)
      return { mml: `<mstyle style="color:${escapeXml(col)}">${body}</mstyle>` }
    }
    if (cmd === 'phantom' || cmd === 'hphantom' || cmd === 'vphantom') {
      const body = this.parseArg(font)
      return { mml: `<mphantom>${body}</mphantom>` }
    }
    if (cmd === 'tag' || cmd === 'tag*') {
      const label = this.readVerbatimBraced()
      const wrapped = cmd === 'tag*' ? label : `(${label})`
      return { mml: `<mspace width="1.2em" /><mtext style="opacity:0.78">${escapeXml(wrapped)}</mtext>` }
    }
    if (cmd === 'pmod') {
      const arg = this.parseArg(font)
      return { mml: `<mrow><mspace width="0.5em" /><mo stretchy="false">(</mo><mi mathvariant="normal" style="font-style:normal">mod</mi><mspace width="0.25em" />${arg}<mo stretchy="false">)</mo></mrow>` }
    }
    if (cmd === 'bmod' || cmd === 'mod') {
      return { mml: '<mrow><mspace width="0.3em" /><mi mathvariant="normal" style="font-style:normal">mod</mi><mspace width="0.3em" /></mrow>' }
    }

    // Negation \not
    if (cmd === 'not') {
      this.skipSpaces()
      if (this.peek() === '=') {
        this.pos += 1
        return { mml: '<mo>≠</mo>' }
      }
      if (this.peek() === '<') {
        this.pos += 1
        return { mml: '<mo>≮</mo>' }
      }
      if (this.peek() === '>') {
        this.pos += 1
        return { mml: '<mo>≯</mo>' }
      }
      if (this.peek() === '\\') {
        const sub = this.readCommandName()
        const negMap: Record<string, string> = {
          in: '∉',
          equiv: '≢',
          sim: '≁',
          approx: '≉',
          subset: '⊄',
          subseteq: '⊈',
          supset: '⊅',
          supseteq: '⊉',
          leq: '≰',
          le: '≰',
          geq: '≱',
          ge: '≱',
          mid: '∤',
          parallel: '∦',
          exists: '∄',
        }
        if (negMap[sub]) return { mml: `<mo>${negMap[sub]}</mo>` }
        const sym = SYMBOLS[sub]
        if (sym) return { mml: `<mo>${sym.ch}̸</mo>` }
      }
      return { mml: '<mo>¬</mo>' }
    }

    // Environments \begin{...} ... \end{...}
    if (cmd === 'begin') {
      return this.parseEnvironment(font)
    }

    // Standard upright functions (\sin, \lim, \max, ...)
    if (Object.prototype.hasOwnProperty.call(FUNC_NAMES, cmd)) {
      return {
        mml: `<mi mathvariant="normal" style="font-style:normal">${cmd}</mi>`,
        movable: FUNC_NAMES[cmd],
      }
    }

    // Known symbol table
    if (Object.prototype.hasOwnProperty.call(SYMBOLS, cmd)) {
      const sym = SYMBOLS[cmd]
      const stretchAttr = sym.stretchy === false ? ' stretchy="false"' : ''
      return {
        mml: `<${sym.tag}${stretchAttr}>${sym.ch}</${sym.tag}>`,
        movable: sym.movable,
      }
    }

    // Unknown command fallback: render cleanly as upright identifier
    return { mml: `<mi mathvariant="normal" style="font-style:normal">${escapeXml(cmd)}</mi>` }
  }

  private parseEnvironment(font: FontVariant): AtomResult {
    const env = this.readVerbatimBraced().trim()
    // Optional column spec for array/subarray e.g. \begin{array}{lcr}
    let colAligns: string[] = []
    if (env === 'array' || env === 'subarray') {
      this.skipSpaces()
      if (this.peek() === '{') {
        const spec = this.readVerbatimBraced()
        for (let i = 0; i < spec.length; i++) {
          const ch = spec[i]
          if (ch === 'l') colAligns.push('left')
          else if (ch === 'r') colAligns.push('right')
          else if (ch === 'c') colAligns.push('center')
        }
      }
    }

    // Scan until matching \end{env}
    const start = this.pos
    let depth = 1
    let endStart = this.s.length
    let afterEnd = this.s.length
    while (!this.eof()) {
      if (this.s[this.pos] === '\\') {
        const cmdPos = this.pos
        const cname = this.readCommandName()
        if (cname === 'begin') {
          this.readVerbatimBraced()
          depth += 1
          continue
        }
        if (cname === 'end') {
          const ename = this.readVerbatimBraced().trim()
          depth -= 1
          if (depth === 0 || ename === env) {
            endStart = cmdPos
            afterEnd = this.pos
            break
          }
          continue
        }
      } else {
        this.pos += 1
      }
    }
    const rawBody = this.s.slice(start, endStart)
    this.pos = afterEnd

    const rows = splitTopLevelLatex(rawBody, '\\\\')
    const isAlign = env === 'aligned' || env === 'align' || env === 'align*' || env === 'split' || env === 'eqnarray' || env === 'eqnarray*'
    const isCases = env === 'cases' || env === 'dcases' || env === 'rcases'

    const mtrList: string[] = []
    for (const r of rows) {
      const cleanedRow = r.replace(/\\hline/g, '').trim()
      if (!cleanedRow && rows.length > 1) continue
      const cells = splitTopLevelLatex(cleanedRow, '&')
      const mtdList = cells.map((cell, idx) => {
        const subParser = new LatexParser(cell.trim(), this.display && isCases)
        const cellMml = subParser.parseList([], font)
        let align = colAligns[idx] ?? ''
        if (!align) {
          if (isCases) align = 'left'
          else if (isAlign) align = idx % 2 === 0 ? 'right' : 'left'
        }
        const pad = isAlign ? (idx % 2 === 1 ? 'padding:2px 8px 2px 2px;' : 'padding:2px 2px 2px 8px;') : 'padding:2px 6px;'
        const styleAttr = align ? ` style="text-align:${align};${pad}"` : ` style="${pad}"`
        return `<mtd${styleAttr}>${cellMml}</mtd>`
      })
      mtrList.push(`<mtr>${mtdList.join('')}</mtr>`)
    }

    const table = `<mtable>${mtrList.join('')}</mtable>`
    const fences: Record<string, [string, string]> = {
      pmatrix: ['(', ')'],
      bmatrix: ['[', ']'],
      Bmatrix: ['{', '}'],
      vmatrix: ['|', '|'],
      Vmatrix: ['‖', '‖'],
      cases: ['{', ''],
      dcases: ['{', ''],
      rcases: ['', '}'],
    }
    const pair = fences[env]
    if (pair) {
      const open = pair[0] ? `<mo stretchy="true" fence="true" form="prefix">${pair[0]}</mo>` : ''
      const close = pair[1] ? `<mo stretchy="true" fence="true" form="postfix">${pair[1]}</mo>` : ''
      return { mml: `<mrow>${open}${table}${close}</mrow>` }
    }
    return { mml: table }
  }
}

function splitTopLevelLatex(src: string, sep: '\\\\' | '&'): string[] {
  const parts: string[] = []
  let braceDepth = 0
  let envDepth = 0
  let last = 0
  let i = 0
  while (i < src.length) {
    const c = src[i]
    if (c === '\\') {
      if (sep === '\\\\' && braceDepth === 0 && envDepth === 0 && src[i + 1] === '\\') {
        parts.push(src.slice(last, i))
        i += 2
        // Optional row spacing e.g. \\[4pt]
        while (i < src.length && (src[i] === ' ' || src[i] === '\t')) i += 1
        if (src[i] === '[') {
          while (i < src.length && src[i] !== ']') i += 1
          if (src[i] === ']') i += 1
        }
        last = i
        continue
      }
      const m = /^\\([A-Za-z]+)/.exec(src.slice(i))
      if (m) {
        if (m[1] === 'begin') envDepth += 1
        else if (m[1] === 'end' && envDepth > 0) envDepth -= 1
        i += m[0].length
        continue
      }
      i += 2
      continue
    }
    if (c === '{') braceDepth += 1
    else if (c === '}' && braceDepth > 0) braceDepth -= 1
    else if (sep === '&' && c === '&' && braceDepth === 0 && envDepth === 0) {
      parts.push(src.slice(last, i))
      i += 1
      last = i
      continue
    }
    i += 1
  }
  parts.push(src.slice(last))
  return parts
}

export function renderMathToMathML(tex: string, displayMode = false): string {
  const trimmed = tex.trim()
  if (!trimmed) return ''
  const parser = new LatexParser(trimmed, displayMode)
  return parser.parseRoot()
}
