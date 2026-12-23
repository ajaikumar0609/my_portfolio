import Portrait from '@/components/about/Portrait'
import Statement from '@/components/about/Statement'
import Facts from '@/components/about/Facts'

// WHO IS AJAI? Editorial composition: the statement sits behind the portrait, facts stay quiet.
export default function AboutSection() {
  return (
    <section
      id="about"
      data-nav="about"
      aria-label="About"
      className="relative w-full overflow-x-clip px-[6vw] pb-[12svh] pt-[10svh] md:min-h-[112svh] md:px-[7vw]"
      style={{ borderTop: '1px solid var(--border)' }}
    >
      <h2 className="m-0 mt-3 text-[18px] font-medium text-[#F4F1EA]">
        Who is Ajai?
      </h2>

      <div data-field="galaxy" aria-hidden="true" className="pointer-events-none absolute right-[-10vw] top-[12svh] h-[56svh] w-[110vw] md:right-[-15vw] md:top-[16svh] md:h-[80svh] md:w-[64vw]" />
      <Portrait />

      <div className="relative mx-auto mt-[44svh] max-w-[1400px] md:mt-[9svh]">
        <Statement />
        <div className="relative z-30 mt-10 md:mt-[9svh] md:max-w-[50%]">
          <Facts />
        </div>
      </div>
    </section>
  )
}
