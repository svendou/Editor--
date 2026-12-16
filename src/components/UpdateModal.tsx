import React from 'react'

export interface UpdateInfo {
  tag: string
  url: string
  body?: string
  assetUrl?: string
  assetName?: string
  assetSize?: number
}

interface UpdateModalProps {
  open: boolean
  appVersion: string
  updateInfo: UpdateInfo | null
  updating: boolean
  progress: { downloaded: number; total: number }
  labels: {
    title: string
    current: string
    latest: string
    installing: string
    downloading: string
    openBrowser: string
    cancel: string
    updateNow: string
    updating: string
  }
  onClose: () => void
  onOpenBrowser: () => void
  onStartUpdate: () => void
}

export const UpdateModal = React.memo(function UpdateModal({
  open,
  appVersion,
  updateInfo,
  updating,
  progress,
  labels,
  onClose,
  onOpenBrowser,
  onStartUpdate,
}: UpdateModalProps) {
  if (!open || !updateInfo) return null

  const pct =
    progress.total > 0 ? Math.min(100, Math.round((progress.downloaded / progress.total) * 100)) : 35

  return (
    <div
      className="modal-backdrop"
      onMouseDown={() => {
        if (!updating) onClose()
      }}
    >
      <div className="modal-card update-modal glass-float" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-title">{labels.title}</div>
        <div className="update-ver-row">
          <span>
            {labels.current}: <b>v{appVersion}</b>
          </span>
          <span>→</span>
          <span className="ver-new">
            {labels.latest}: <b>{updateInfo.tag}</b>
          </span>
        </div>
        {updateInfo.body && <div className="update-notes">{updateInfo.body}</div>}
        {updating && (
          <div className="progress-wrap">
            <div className="progress-meta">
              <span>
                {progress.total > 0 && progress.downloaded >= progress.total
                  ? labels.installing
                  : labels.downloading}
              </span>
              <span>
                {progress.total > 0
                  ? `${pct}% (${(progress.downloaded / 1048576).toFixed(1)} / ${(progress.total / 1048576).toFixed(1)} MB)`
                  : `${(progress.downloaded / 1048576).toFixed(1)} MB`}
              </span>
            </div>
            <div className="progress-track">
              <div className="progress-bar update-progress-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
        <div className="modal-actions">
          <button type="button" className="lg-act-btn" disabled={updating} onClick={onOpenBrowser}>
            {labels.openBrowser}
          </button>
          <button type="button" className="lg-act-btn" disabled={updating} onClick={onClose}>
            {labels.cancel}
          </button>
          <button type="button" className="lg-act-btn primary" disabled={updating} onClick={onStartUpdate}>
            {updating ? labels.updating : labels.updateNow}
          </button>
        </div>
      </div>
    </div>
  )
})
