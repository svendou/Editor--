import React, { useMemo, useState } from 'react'
import { Copy, Pipette, X } from 'lucide-react'
import { contrastRatio, parseHexColor, rgbToHex, rgbToHsl } from '../lib/colorTools'

interface ColorStudioModalProps {
  open: boolean
  locale: 'zh' | 'en'
  onInsert: (text: string) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

export const ColorStudioModal = React.memo(function ColorStudioModal({
  open,
  locale,
  onInsert,
  onNotify,
  onClose,
}: ColorStudioModalProps) {
  const zh = locale === 'zh'
  const [fgHex, setFgHex] = useState('#38BDF8')
  const [bgHex, setBgHex] = useState('#0F172A')

  const fgRgb = useMemo(() => parseHexColor(fgHex) ?? { r: 56, g: 189, b: 248 }, [fgHex])
  const bgRgb = useMemo(() => parseHexColor(bgHex) ?? { r: 15, g: 23, b: 42 }, [bgHex])
  const hsl = useMemo(() => rgbToHsl(fgRgb), [fgRgb])
  const ratio = useMemo(() => contrastRatio(fgRgb, bgRgb), [fgRgb, bgRgb])

  if (!open) return null

  const hexNorm = rgbToHex(fgRgb)
  const rgbStr = `rgb(${fgRgb.r}, ${fgRgb.g}, ${fgRgb.b})`
  const hslStr = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`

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
            <Pipette size={15} />
            <span>{zh ? '颜色工作室 & WCAG 对比度检测' : 'Color Studio & WCAG Contrast'}</span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div
          style={{
            background: bgHex,
            color: fgHex,
            borderRadius: 12,
            padding: '18px 16px',
            border: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>{zh ? '示例文字 Preview Aa' : 'Sample Text Preview Aa'}</div>
            <div style={{ fontSize: 12, opacity: 0.85 }}>Contrast Ratio {ratio}:1</div>
          </div>
          <div style={{ display: 'flex', gap: 6 }}>
            <span className="clip-count-pill" style={{ background: ratio >= 4.5 ? '#10b98133' : '#ef444433', color: ratio >= 4.5 ? '#34d399' : '#f87171' }}>
              AA {ratio >= 4.5 ? 'PASS' : 'FAIL'}
            </span>
            <span className="clip-count-pill" style={{ background: ratio >= 7 ? '#10b98133' : '#ef444433', color: ratio >= 7 ? '#34d399' : '#f87171' }}>
              AAA {ratio >= 7 ? 'PASS' : 'FAIL'}
            </span>
          </div>
        </div>

        <div className="log-controls-row">
          <label className="col-num-field" style={{ flex: 1 }}>
            <span>{zh ? '前景色' : 'Foreground'}</span>
            <input type="color" value={hexNorm} onChange={(e) => setFgHex(e.target.value.toUpperCase())} style={{ width: 32, height: 28, padding: 0, border: 'none', background: 'none' }} />
            <input className="modal-input" style={{ flex: 1 }} value={fgHex} onChange={(e) => setFgHex(e.target.value)} />
          </label>
          <label className="col-num-field" style={{ flex: 1 }}>
            <span>{zh ? '背景色' : 'Background'}</span>
            <input type="color" value={rgbToHex(bgRgb)} onChange={(e) => setBgHex(e.target.value.toUpperCase())} style={{ width: 32, height: 28, padding: 0, border: 'none', background: 'none' }} />
            <input className="modal-input" style={{ flex: 1 }} value={bgHex} onChange={(e) => setBgHex(e.target.value)} />
          </label>
        </div>

        <div className="health-diag">
          {[
            ['HEX', hexNorm],
            ['RGB', rgbStr],
            ['HSL', hslStr],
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
                <button
                  type="button"
                  className="mini-action"
                  onClick={() => {
                    onInsert(val)
                    onClose()
                  }}
                >
                  {zh ? '插入' : 'Insert'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
})
