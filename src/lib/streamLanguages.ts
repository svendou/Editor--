import { StreamLanguage, type StringStream } from '@codemirror/language'

export const yamlLanguage = StreamLanguage.define({
  token(stream: StringStream): string | null {
    if (stream.sol()) {
      if (stream.match(/^(?:---|\.\.\.)(?=\s|$)/)) return 'meta'
    }
    if (stream.eatSpace()) return null

    // Comments
    if (stream.peek() === '#') {
      stream.skipToEnd()
      return 'comment'
    }

    // Quoted strings
    if (stream.peek() === '"' || stream.peek() === "'") {
      const quote = stream.next()
      let escaped = false
      while (!stream.eol()) {
        const ch = stream.next()
        if (escaped) {
          escaped = false
        } else if (ch === '\\' && quote === '"') {
          escaped = true
        } else if (ch === quote) {
          break
        }
      }
      return 'string'
    }

    // Environment variable interpolation ${VAR:-default}
    if (stream.match(/^\$\{[^}]+\}/)) return 'variable-2'

    // Anchors & aliases (&app, *app) and tags (!tag)
    if (stream.match(/^[&*][A-Za-z0-9_.-]+/)) return 'type'
    if (stream.match(/^![A-Za-z0-9_./:-]+/)) return 'meta'

    // List item dash or block scalar indicators
    if (stream.match(/^-(?=\s|$)/)) return 'operator'
    if (stream.match(/^[|>][+-]?(?=\s|$)/)) return 'operator'

    // Mapping key (key:)
    if (stream.match(/^[A-Za-z0-9_.-]+(?=\s*:(?:\s|$))/)) return 'property'

    // Colon separator
    if (stream.eat(':')) return 'operator'

    // Booleans / null
    if (stream.match(/^(?:true|false|yes|no|on|off|null|~)(?=\s|$|[,\]}])/i)) return 'atom'

    // Numbers
    if (stream.match(/^-?(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)(?=\s|$|[,\]}])/)) {
      return 'number'
    }

    // Brackets / punctuation
    if (stream.match(/^[\[\]{},]/)) return 'operator'

    stream.next()
    return null
  },
})

export const shellLanguage = StreamLanguage.define({
  token(stream: StringStream): string | null {
    if (stream.eatSpace()) return null
    if (stream.peek() === '#') {
      stream.skipToEnd()
      return 'comment'
    }
    if (stream.peek() === '"' || stream.peek() === "'") {
      const q = stream.next()
      let esc = false
      while (!stream.eol()) {
        const ch = stream.next()
        if (esc) esc = false
        else if (ch === '\\' && q === '"') esc = true
        else if (ch === q) break
      }
      return 'string'
    }
    if (stream.match(/^\$(?:\{[^}]+\}|[A-Za-z_][A-Za-z0-9_]*|[0-9?*#@!$-])/)) return 'variable-2'
    if (stream.match(/^[A-Za-z_][A-Za-z0-9_]*(?==)/)) return 'property'
    if (
      stream.match(
        /^(?:if|then|else|elif|fi|for|in|do|done|while|until|case|esac|function|return|exit|export|local|readonly|unset|source|set|shift|echo|printf|cd|pwd|FROM|RUN|CMD|ENTRYPOINT|COPY|ADD|WORKDIR|ENV|ARG|EXPOSE|VOLUME|USER|LABEL|HEALTHCHECK)\b/
      )
    ) {
      return 'keyword'
    }
    if (stream.match(/^--?[A-Za-z0-9_-]+/)) return 'atom'
    if (stream.match(/^\d+(?:\.\d+)?\b/)) return 'number'
    if (stream.match(/^(?:&&|\|\||>>|<<|[|&;<>()=])/)) return 'operator'
    stream.next()
    return null
  },
})

export const tomlLanguage = StreamLanguage.define({
  token(stream: StringStream): string | null {
    if (stream.eatSpace()) return null
    if (stream.peek() === '#' || stream.peek() === ';') {
      stream.skipToEnd()
      return 'comment'
    }
    if (stream.sol() && stream.match(/^\[\[?[^\]]+\]?\]/)) return 'meta'
    if (stream.peek() === '"' || stream.peek() === "'") {
      const q = stream.next()
      let esc = false
      while (!stream.eol()) {
        const ch = stream.next()
        if (esc) esc = false
        else if (ch === '\\' && q === '"') esc = true
        else if (ch === q) break
      }
      return 'string'
    }
    if (stream.match(/^[A-Za-z0-9_.-]+(?=\s*=)/)) return 'property'
    if (stream.match(/^(?:true|false|null)\b/i)) return 'atom'
    if (stream.match(/^-?\d+(?:\.\d+)?\b/)) return 'number'
    if (stream.match(/^[=,\[\]{}]/)) return 'operator'
    stream.next()
    return null
  },
})

export const sqlLanguage = StreamLanguage.define({
  token(stream: StringStream): string | null {
    if (stream.eatSpace()) return null
    if (stream.match(/^--.*/)) return 'comment'
    if (stream.match(/^\/\*[\s\S]*?\*\//)) return 'comment'
    if (stream.peek() === "'" || stream.peek() === '"' || stream.peek() === '`') {
      const q = stream.next()
      while (!stream.eol()) {
        const ch = stream.next()
        if (ch === q) break
      }
      return 'string'
    }
    if (
      stream.match(
        /^(?:SELECT|FROM|WHERE|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|ALTER|DROP|TABLE|INDEX|VIEW|DATABASE|JOIN|INNER|LEFT|RIGHT|OUTER|ON|AS|AND|OR|NOT|NULL|IS|IN|LIKE|BETWEEN|ORDER|BY|GROUP|HAVING|LIMIT|OFFSET|DISTINCT|UNION|ALL|CASE|WHEN|THEN|ELSE|END|PRIMARY|KEY|FOREIGN|REFERENCES|DEFAULT|UNIQUE|CHECK|CONSTRAINT|COUNT|SUM|AVG|MIN|MAX)\b/i
      )
    ) {
      return 'keyword'
    }
    if (stream.match(/^(?:INT|INTEGER|BIGINT|SMALLINT|VARCHAR|CHAR|TEXT|BOOLEAN|BOOL|DATE|DATETIME|TIMESTAMP|FLOAT|DOUBLE|DECIMAL|NUMERIC|JSON|JSONB|BLOB)\b/i)) {
      return 'type'
    }
    if (stream.match(/^\d+(?:\.\d+)?\b/)) return 'number'
    if (stream.match(/^[=<>!+-/*(),;.]+/)) return 'operator'
    stream.next()
    return null
  },
})

function createCLikeLanguage(keywords: RegExp, types: RegExp) {
  return StreamLanguage.define({
    token(stream: StringStream): string | null {
      if (stream.eatSpace()) return null
      if (stream.match(/^\/\/.*/)) return 'comment'
      if (stream.match(/^\/\*[\s\S]*?\*\//)) return 'comment'
      if (stream.sol() && stream.match(/^#\s*[a-zA-Z_]+/)) return 'meta'
      if (stream.match(/^@[A-Za-z_][A-Za-z0-9_]*/)) return 'meta'
      if (stream.peek() === '"' || stream.peek() === "'" || stream.peek() === '`') {
        const q = stream.next()
        let esc = false
        while (!stream.eol()) {
          const ch = stream.next()
          if (esc) esc = false
          else if (ch === '\\' && q !== '`') esc = true
          else if (ch === q) break
        }
        return 'string'
      }
      if (stream.match(keywords)) return 'keyword'
      if (stream.match(types)) return 'type'
      if (stream.match(/^(?:true|false|null|nil|nullptr)\b/)) return 'atom'
      if (stream.match(/^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)\b/)) return 'number'
      if (stream.match(/^[=<>!+-/*%&|^~?:.,;()[\]{}]+/)) return 'operator'
      stream.next()
      return null
    },
  })
}

export const goLanguage = createCLikeLanguage(
  /^(?:package|import|func|return|var|const|type|struct|interface|map|chan|go|defer|if|else|switch|case|default|for|range|break|continue|select|fallthrough)\b/,
  /^(?:string|bool|byte|rune|error|any|int|int8|int16|int32|int64|uint|uint8|uint16|uint32|uint64|float32|float64)\b/
)

export const javaLanguage = createCLikeLanguage(
  /^(?:package|import|public|private|protected|class|interface|enum|record|extends|implements|static|final|abstract|void|return|new|this|super|if|else|switch|case|default|for|while|do|try|catch|finally|throw|throws|break|continue|synchronized|volatile|instanceof)\b/,
  /^(?:String|Object|Integer|Long|Double|Boolean|List|Map|Set|Optional|int|long|short|byte|char|float|double|boolean|var)\b/
)

export const cppLanguage = createCLikeLanguage(
  /^(?:auto|break|case|catch|class|const|constexpr|continue|default|delete|do|else|enum|explicit|extern|for|friend|goto|if|inline|namespace|new|noexcept|operator|private|protected|public|return|sizeof|static|struct|switch|template|this|throw|try|typedef|typename|union|using|virtual|volatile|while)\b/,
  /^(?:void|bool|char|short|int|long|float|double|signed|unsigned|size_t|uint8_t|uint16_t|uint32_t|uint64_t|int32_t|int64_t|std|string|vector|map|unordered_map|shared_ptr|unique_ptr)\b/
)

export const swiftLanguage = createCLikeLanguage(
  /^(?:import|class|struct|enum|protocol|extension|func|init|deinit|let|var|return|if|else|guard|switch|case|default|for|in|while|repeat|do|try|catch|throw|throws|async|await|public|private|internal|fileprivate|open|static|final|override|mutating|weak|unowned|self|super)\b/,
  /^(?:String|Int|Double|Float|Bool|Array|Dictionary|Set|Optional|Any|Void|Error|URL|Data|Date)\b/
)


export const logLanguage = StreamLanguage.define({
  token(stream: StringStream): string | null {
    if (stream.eatSpace()) return null
    if (stream.match(/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|[+-]\d{2}:?\d{2})?/)) {
      return 'number'
    }
    if (stream.match(/^\b(?:ERROR|FATAL|CRITICAL|CRIT|PANIC|EXCEPTION|SEVERE|FAIL|FAILED)\b/i)) {
      return 'invalid'
    }
    if (stream.match(/^\b(?:WARN|WARNING|ALERT)\b/i)) {
      return 'keyword'
    }
    if (stream.match(/^\b(?:INFO|NOTICE|OK|SUCCESS|READY)\b/i)) {
      return 'meta'
    }
    if (stream.match(/^\b(?:DEBUG|TRACE|VERBOSE)\b/i)) {
      return 'comment'
    }
    if (stream.match(/^\b(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?\b/)) {
      return 'atom'
    }
    if (stream.match(/^https?:\/\/[^\s"'<>()]+/)) {
      return 'string'
    }
    if (stream.peek() === '"' || stream.peek() === "'") {
      const q = stream.next()
      while (!stream.eol()) {
        const ch = stream.next()
        if (ch === '\\') stream.next()
        else if (ch === q) break
      }
      return 'string'
    }
    if (stream.match(/^\[[A-Za-z0-9_.:/-]+\]/)) {
      return 'type'
    }
    if (stream.match(/^\b(?:GET|POST|PUT|DELETE|PATCH|HEAD|OPTIONS)\b/)) {
      return 'keyword'
    }
    if (stream.match(/^\b\d+(?:\.\d+)?(?:ms|s|kb|mb|gb|%)?\b/i)) {
      return 'number'
    }
    stream.next()
    return null
  },
})
