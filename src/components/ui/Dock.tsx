'use client'

import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import Glass from '@/components/ui/Glass'

export type DockItemData = {
  icon: ReactNode
  label: string
  onClick: () => void
  active?: boolean
  shortcut?: string
  cursor?: string
}

export type DockSecondary = {
  href: string
  label: string
  icon: ReactNode
  cursor?: string
  shortcut?: string
}

const CELL = 'relative flex h-[54px] min-w-[46px] flex-col items-center justify-center gap-1 rounded-full px-1 text-[#F4F1EA] md:min-w-[76px]'
const LABEL = 'text-[11px] leading-none md:text-[12px]'

// The one navigation bar: a glass lens over the page, with a bubble that slides to the current section.
export default function Dock({ items, secondary }: { items: DockItemData[]; secondary?: DockSecondary }) {
  return (
    <motion.div layoutRoot className="dock pointer-events-none fixed inset-x-0 bottom-0 z-[900] flex justify-center px-2 pb-[max(16px,calc(env(safe-area-inset-bottom)+8px))]">
      <Glass as="nav" aria-label="Primary" className="pointer-events-auto flex items-center rounded-full p-[6px]">
        {items.map(item => (
          <button
            key={item.label}
            type="button"
            onClick={item.onClick}
            data-cursor={item.cursor}
            title={item.shortcut ? `${item.label} (${item.shortcut})` : item.label}
            aria-current={item.active ? 'location' : undefined}
            className={`${CELL} group bg-transparent`}
          >
            {item.active && (
              <motion.span
                layoutId="dock-bubble"
                aria-hidden="true"
                className="absolute inset-0 rounded-full"
                style={{ background: 'rgba(244,241,234,0.16)', boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.4), inset 0 0 10px rgba(255,255,255,0.1)' }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
            <span aria-hidden="true" className="relative transition-transform duration-300 group-hover:-translate-y-0.5">{item.icon}</span>
            <span className={`relative ${LABEL}`}>{item.label}</span>
          </button>
        ))}
        {secondary && (
          <a
            href={secondary.href}
            target="_blank"
            rel="noopener noreferrer"
            data-cursor={secondary.cursor}
            title={secondary.shortcut ? `${secondary.label} (${secondary.shortcut})` : secondary.label}
            className={`${CELL} group`}
          >
            <span aria-hidden="true" className="relative transition-transform duration-300 group-hover:-translate-y-0.5">{secondary.icon}</span>
            <span className={`relative ${LABEL}`}>{secondary.label}</span>
            <span className="sr-only">, opens in a new tab</span>
          </a>
        )}
      </Glass>
    </motion.div>
  )
}
