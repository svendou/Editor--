import { X } from 'lucide-react'

interface ShortcutsModalProps {
  open: boolean
  locale: 'zh' | 'en'
  mac: boolean
  onClose: () => void
}

export function ShortcutsModal({ open, locale, mac, onClose }: ShortcutsModalProps) {
  if (!open) return null
  const zh = locale === 'zh'
  const M = mac ? '⌘' : 'Ctrl+'
  const S = mac ? '⇧' : 'Shift+'
  const A = mac ? '⌥' : 'Alt+'

  const groups: Array<{ title: string; items: Array<[string, string]> }> = [
    {
      title: zh ? '文件与工作区' : 'Files & Workspace',
      items: [
        [zh ? '新建标签 / 独立窗口' : 'New Tab / Window', `${M}N / ${S}${M}N`],
        [zh ? '打开文件' : 'Open File', `${M}O`],
        [zh ? '快捷打开文件' : 'Quick Open File', `${M}P`],
        [zh ? '保存 / 另存为' : 'Save / Save As', `${M}S / ${S}${M}S`],
        [zh ? '全部保存' : 'Save All', `${A}${M}S`],
        [zh ? '关闭 / 恢复误关标签' : 'Close / Reopen Tab', `${M}W / ${S}${M}T`],
        [zh ? '切换文件树 / 大纲' : 'Toggle Sidebar', `${M}B`],
      ],
    },
    {
      title: zh ? '查找与导航' : 'Find & Navigation',
      items: [
        [zh ? '查找 / 替换' : 'Find / Replace', `${M}F / ${M}H`],
        [zh ? '文件中查找' : 'Find in Files', `${S}${M}F`],
        [zh ? '下一个 / 上一个匹配' : 'Next / Prev Match', `F3 / ${S}F3`],
        [zh ? '跳转到指定行' : 'Go to Line', `${M}G`],
        [zh ? '跳转到符号 / 标题' : 'Go to Symbol', `${M}R`],
        [zh ? '切换标签页' : 'Switch Tabs', `${M}1~9 / ${M}Tab`],
      ],
    },
    {
      title: zh ? 'Notepad++ 行编辑与书签' : 'Line Editing & Bookmarks',
      items: [
        [zh ? '复制当前行' : 'Duplicate Line', `${M}D`],
        [zh ? '删除当前行' : 'Delete Line', `${M}L / ${S}${M}K`],
        [zh ? '下/上方插入新行' : 'Insert Line Below/Above', `${M}↵ / ${S}${M}↵`],
        [zh ? '多光标选中下一个相同词' : 'Select Next Occurrence', `${A}J / ${S}${M}D`],
        [zh ? '列块多行选择' : 'Column / Box Select', `${A}Drag`],
        [zh ? '上下移动行' : 'Move Line Up/Down', `${S}${M}↑/↓`],
        [zh ? '切换行注释' : 'Toggle Comment', `${M}Q / ${M}/`],
        [zh ? '选中转小写 / 大写' : 'lower / UPPER', `${M}U / ${S}${M}U`],
        [zh ? '合并行 / 行过滤工具箱' : 'Join / Line Studio', `${M}J / ${S}${M}L`],
        [zh ? '智能格式化文档' : 'Format Document', `${A}${S}F`],
        [zh ? '插入日期时间' : 'Insert Date / Time', 'F5'],
        [zh ? '运行当前脚本' : 'Run Current Script', 'F6'],
        [zh ? '切换书签 / 跳转书签' : 'Toggle / Next Bookmark', `${M}F2 / F2`],
      ],
    },
    {
      title: zh ? '视图与效率' : 'View & Productivity',
      items: [
        [zh ? '命令面板' : 'Command Palette', `${S}${M}P / F1`],
        [zh ? '双栏分屏编辑' : 'Split Editor', `${M}\\`],
        [zh ? 'Markdown 三模式切换' : 'Markdown Mode', `${S}${M}V`],
        [zh ? '自动换行' : 'Word Wrap', `${A}Z`],
        [zh ? '禅模式（全屏专注）' : 'Zen Focus Mode', 'F11'],
        [zh ? '字号放大 / 缩小 / 重置' : 'Zoom In / Out / Reset', `${M}+ / - / 0`],
        [zh ? '偏好设置' : 'Preferences', `${M},`],
      ],
    },
  ]

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal-card shortcuts-modal glass-float" onMouseDown={(e) => e.stopPropagation()}>
        <div className="settings-head">
          <div className="modal-title">{zh ? '快捷键速查' : 'Keyboard Shortcuts'}</div>
          <button className="mini-btn" onClick={onClose}><X size={14} /></button>
        </div>
        <div className="shortcuts-grid">
          {groups.map((g) => (
            <div key={g.title} className="sc-group">
              <div className="sc-title">{g.title}</div>
              {g.items.map(([label, key]) => (
                <div key={label} className="sc-row">
                  <span>{label}</span>
                  <kbd>{key}</kbd>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
