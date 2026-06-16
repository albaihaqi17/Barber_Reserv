const galleryImages = [
  {
    src: "https://images.unsplash.com/photo-1511929825537-516974a61fcb?auto=format&fit=crop&w=1400&q=80",
    alt: "Barbers working on clients in a busy shop",
  },
  {
    src: "https://images.unsplash.com/photo-1506620195489-7839a9f670e9?auto=format&fit=crop&w=1400&q=80",
    alt: "Premium barber tools neatly arranged on a workstation",
  },
  {
    src: "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=1400&q=80",
    alt: "Barber perfecting a clean cut on a client",
  },
]

function AboutSection() {
  return (
    <section
      id="about"
      className="grid gap-8 rounded-3xl border border-white/10 bg-gradient-to-r from-slate-900/90 to-slate-800/60 p-6 sm:p-8 xl:p-10 lg:grid-cols-[1.1fr_0.9fr]"
    >
      <div className="space-y-4">
        <p className="text-sm uppercase tracking-[0.3em] text-amber-300/80">About</p>
        <h2 className="text-3xl font-bold text-white">A modern studio with timeless barber values.</h2>
        <p className="text-white/70">
          Six's Seven Barbershop was founded by Haqi with a singular mission: elevate grooming into a
          story worth telling. He combined meticulous craft, curated atmosphere, and thoughtful tech
          so every guest journey - from booking to the final style - feels cinematic. Absolute cinema.
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-3xl font-bold text-amber-300">98%</p>
            <p className="text-sm text-white/70">Monthly client satisfaction score.</p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <p className="text-3xl font-bold text-amber-300">150+</p>
            <p className="text-sm text-white/70">Reservations coordinated every week.</p>
          </div>
        </div>
      </div>
      <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
        <p className="text-sm font-semibold uppercase tracking-widest text-amber-300/80">
          Latest Review
        </p>
        <blockquote className="mt-4 text-lg italic text-white/90">
          "This studio goes far beyond a regular barbershop. The hygiene, attention to detail, and
          seamless digital experience keep me coming back every month."
        </blockquote>
        <p className="mt-4 text-sm text-white/70">- Naufal Prakoso, Creative Director</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {galleryImages.map((image) => (
            <div
              key={image.src}
              className="group relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/40 shadow-lg shadow-amber-400/5"
            >
              <img
                alt={image.alt}
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                src={image.src}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/70 via-slate-950/20 to-transparent opacity-80" />
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

export default AboutSection
