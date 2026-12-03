/** Fixed, decorative page background: faint brand gradients and outlined triangles from the logo. */
export function BrandBackground() {
  return (
    <div className="brand-bg" aria-hidden>
      <svg viewBox="0 0 200 180" className="-right-24 -top-16 w-[28rem] md:w-[40rem]">
        <path d="M100 4 196 176H4Z" fill="none" stroke="#dc571e" strokeWidth="2" />
        <path d="M100 40 166 160H34Z" fill="none" stroke="#f7a31c" strokeWidth="2" />
      </svg>
      <svg viewBox="0 0 200 180" className="-bottom-24 -left-28 w-[24rem] rotate-12 md:w-[34rem]">
        <path d="M100 4 196 176H4Z" fill="#f7a31c" />
      </svg>
      <svg viewBox="0 0 200 180" className="left-[45%] top-[38%] hidden w-40 -rotate-12 lg:block">
        <path d="M100 4 196 176H4Z" fill="none" stroke="#dc571e" strokeWidth="3" />
      </svg>
    </div>
  )
}
