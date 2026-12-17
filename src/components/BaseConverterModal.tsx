import React, { useEffect, useMemo, useState } from 'react'
import { Binary, Copy, X } from 'lucide-react'
import { convertNumberBase, textToUtf8Hex } from '../lib/cryptoBase'

interface BaseConverterModalProps {
  open: boolean
  locale: 'zh' | 'en'
  initialText: string
  onNotify: (msg: string) => void
  onClose: () => void
}

async function digestHex(algo: 'SHA-256' | 'SHA-384' | 'SHA-512', text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const hash = await crypto.subtle.digest(algo, buf)
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('')
}

export const BaseConverterModal = React.memo(function BaseConverterModal({
  open,
  locale,
  initialText,
  onNotify,
  onClose,
}: BaseConverterModalProps) {
  const zh = locale === 'zh'
  const [tab, setTab] = useState<'base' | 'hash'>('base')
  const [numRaw, setNumRaw] = useState('255')
  const [radix, setRadix] = useState<2 | 8 | 10 | 16>(10)
  const [hashInput, setHashInput] = useState('')
  const [hashes, setHashes] = useState<{ sha256: string; sha384: string; sha512: string } | null>(null)

  useEffect(() => {
    if (open && initialText.trim()) {
      const trimmed = initialText.trim()
      if (/^-?(?:0x)?[0-9a-fA-F_]+$/.test(trimmed) && trimmed.length <= 40) {
        setNumRaw(trimmed)
        if (trimmed.toLowerCase().startsWith('0x')) setRadix(16)
      }
      setHashInput(trimmed.slice(0, 10000))
    }
  }, [open, initialText])

  useEffect(() => {
    if (!open || tab !== 'hash') return
    if (!hashInput) {
      setHashes(null)
      return
    }
    let cancelled = false
    void Promise.all([
      digestHex('SHA-256', hashInput),
      digestHex('SHA-384', hashInput),
      digestHex('SHA-512', hashInput),
    ]).then(([sha256, sha384, sha512]) => {
      if (!cancelled) setHashes({ sha256, sha384, sha512 })
    })
    return () => {
      cancelled = true
    }
  }, [open, tab, hashInput])

  const baseRes = useMemo(() => convertNumberBase(numRaw, radix), [numRaw, radix])
  const utf8Hex = useMemo(() => (tab === 'hash' ? textToUtf8Hex(hashInput.slice(0, 256)) : ''), [tab, hashInput])

  if (!open) return null

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal-card glass-float clip-modal"
        onMouseDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            onClose()
          }
        }}
      >
        <div className="modal-head-row">
          <div className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
            <Binary size={15} />
            <span>{zh ? '进制转换 & 哈希校验工作台' : 'Base Converter & Hash Studio'}</span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div className="md-mode-group" style={{ alignSelf: 'flex-start' }}>
          <button type="button" className={tab === 'base' ? 'active' : ''} onClick={() => setTab('base')}>
            {zh ? '大整数进制互转' : 'Base Converter'}
          </button>
          <button type="button" className={tab === 'hash' ? 'active' : ''} onClick={() => setTab('hash')}>
            {zh ? 'SHA 哈希 & UTF-8 Hex' : 'SHA Hash & UTF-8'}
          </button>
        </div>

        {tab === 'base' ? (
          <>
            <div className="log-controls-row">
              <input
                className="modal-input"
                style={{ flex: 1, fontFamily: 'var(--font-mono, monospace)' }}
                value={numRaw}
                onChange={(e) => setNumRaw(e.target.value)}
                placeholder="255 / 0xFF / 0b11111111"
              />
              {([10, 16, 2, 8] as const).map((r) => (
                <button key={r} type="button" className={'lg-chip' + (radix === r ? ' active' : '')} onClick={() => setRadix(r)}>
                  {r === 10 ? 'DEC' : r === 16 ? 'HEX' : r === 2 ? 'BIN' : 'OCT'}
                </button>
              ))}
            </div>
            {baseRes.error ? (
              <div className="log-err-bar">{baseRes.error}</div>
            ) : (
              <div className="health-diag">
                {[
                  ['DEC (10)', baseRes.dec],
                  ['HEX (16)', baseRes.hex],
                  ['BIN (2)', baseRes.bin],
                  ['OCT (8)', baseRes.oct],
                ].map(([label, val]) => (
                  <div key={label} className="health-diag-row">
                    <span>{label}</span>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <code style={{ fontSize: 12 }}>{val}</code>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={async () => {
                          await navigator.clipboard.writeText(val)
                          onNotify(`${zh ? '已复制' : 'Copied'} ${val}`)
                        }}
                      >
                        <Copy size={11} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <textarea
              className="modal-input"
              rows={3}
              style={{ fontFamily: 'var(--font-mono, monospace)', fontSize: 12 }}
              value={hashInput}
              onChange={(e) => setHashInput(e.target.value)}
              placeholder={zh ? '输入任意文本计算 SHA-256 / SHA-384 / SHA-512…' : 'Enter text to hash…'}
            />
            {!hashInput ? (
              <div className="clip-empty">
                {zh ? '输入任意文本后实时计算 SHA-256 / SHA-384 / SHA-512 与 UTF-8 Hex' : 'Type text above to compute SHA hashes & UTF-8 Hex'}
              </div>
            ) : hashes && (
              <div className="health-diag" style={{ gap: 8 }}>
                {[
                  ['SHA-256', hashes.sha256],
                  ['SHA-384', hashes.sha384],
                  ['SHA-512', hashes.sha512],
                  ['UTF-8 Hex', utf8Hex],
                ].map(([label, val]) => (
                  <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div className="health-diag-row">
                      <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{label}</span>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={async () => {
                          await navigator.clipboard.writeText(val)
                          onNotify(`${zh ? '已复制' : 'Copied'} ${label}`)
                        }}
                      >
                        <Copy size={11} />
                      </button>
                    </div>
                    <code style={{ fontSize: 11, wordBreak: 'break-all' }}>{val}</code>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
})
