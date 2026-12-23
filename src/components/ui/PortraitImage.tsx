import Image from 'next/image'

// Cropped head to hips from the original cutout by scripts/portrait.py, at twice its size. It is served as it is:
// the image optimiser's extra compression made the face look soft.
const WIN_W = 560
const WIN_H = 900

export default function PortraitImage({ className = '', eager = false }: { className?: string; eager?: boolean }) {
  return (
    <div className={`relative overflow-hidden ${className}`} style={{ aspectRatio: `${WIN_W} / ${WIN_H}` }}>
      <Image
        src="/portrait/ajai-kumar-2x.webp"
        alt="Portrait of Ajai Kumar N"
        width={WIN_W * 2}
        height={WIN_H * 2}
        unoptimized
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={eager ? 'high' : 'auto'}
        className="absolute inset-0 h-full w-full max-w-none"
        style={{ filter: 'brightness(1.08) contrast(1.04)' }}
      />
    </div>
  )
}
