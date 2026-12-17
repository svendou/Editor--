import React, { useState } from 'react'
import { Lock, Unlock, X } from 'lucide-react'
import { decryptTextAesGcm, encryptTextAesGcm, isEncryptedBlock } from '../lib/cryptoVault'

interface VaultModalProps {
  open: boolean
  locale: 'zh' | 'en'
  content: string
  onApply: (nextText: string) => void
  onNotify: (msg: string) => void
  onClose: () => void
}

export const VaultModal = React.memo(function VaultModal({
  open,
  locale,
  content,
  onApply,
  onNotify,
  onClose,
}: VaultModalProps) {
  const zh = locale === 'zh'
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  const encrypted = isEncryptedBlock(content)

  const handleAction = async (mode: 'encrypt' | 'decrypt') => {
    if (!password) return
    setBusy(true)
    setError('')
    try {
      const result =
        mode === 'encrypt'
          ? await encryptTextAesGcm(content, password)
          : await decryptTextAesGcm(content, password)
      onApply(result)
      setPassword('')
      onNotify(mode === 'encrypt' ? (zh ? '已使用 AES-256-GCM 加密当前文档' : 'Encrypted document') : (zh ? '已解密当前文档' : 'Decrypted document'))
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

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
            {encrypted ? <Unlock size={15} /> : <Lock size={15} />}
            <span>{zh ? '本地 AES-256-GCM 加密锁' : 'Local AES-256-GCM Vault'}</span>
          </div>
          <button type="button" className="mini-btn" onClick={onClose}>
            <X size={14} />
          </button>
        </div>

        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
          {encrypted
            ? zh
              ? '检测到当前文档为加密块，输入密码即可在本地无损解密。'
              : 'Encrypted block detected. Enter password to decrypt locally.'
            : zh
              ? '使用 PBKDF2 + AES-256-GCM 纯本地加密当前文档（密码不会上传或保存，请牢记）。'
              : 'Encrypt current document locally with PBKDF2 + AES-256-GCM.'}
        </div>

        <input
          type="password"
          className="modal-input"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && password && !busy) {
              e.preventDefault()
              void handleAction(encrypted ? 'decrypt' : 'encrypt')
            }
          }}
          placeholder={zh ? '输入加密/解密密码…' : 'Enter passphrase…'}
        />

        {error && <div className="log-err-bar">{error}</div>}

        <div className="modal-actions">
          <button type="button" className="lg-act-btn" onClick={onClose}>
            {zh ? '取消' : 'Cancel'}
          </button>
          {!encrypted && (
            <button type="button" className="lg-act-btn primary" disabled={!password || busy} onClick={() => void handleAction('encrypt')}>
              <Lock size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
              {zh ? '加密当前文档' : 'Encrypt'}
            </button>
          )}
          {encrypted && (
            <button type="button" className="lg-act-btn primary" disabled={!password || busy} onClick={() => void handleAction('decrypt')}>
              <Unlock size={13} style={{ marginRight: 5, verticalAlign: '-2px' }} />
              {zh ? '解密当前文档' : 'Decrypt'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
})
