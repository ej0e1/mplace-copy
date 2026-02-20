type LegalContentPageProps = {
  title: string
  content: string
}

export default function LegalContentPage({ title, content }: LegalContentPageProps) {
  return (
    <section className="mx-auto w-full max-w-5xl px-4 pb-16 pt-10 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-2xl border border-[#2a3a50] bg-[#111f33]/80 shadow-[0_18px_50px_rgba(0,0,0,0.35)]">
        <div className="border-b border-[#2a3a50] bg-gradient-to-r from-[#172840] via-[#192f4c] to-[#18304d] px-6 py-6 sm:px-8">
          <h1 className="text-2xl font-semibold tracking-tight text-[#e8f1ff] sm:text-3xl">
            {title}
          </h1>
        </div>

        <article
          className="legal-content-body px-6 py-7 text-[15px] leading-7 text-[#b8c7dd] sm:px-8"
          dangerouslySetInnerHTML={{ __html: content }}
        />
      </div>
    </section>
  )
}

