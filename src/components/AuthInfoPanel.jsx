const availabilitySlots = ["09:00", "11:30", "14:00", "16:30", "19:00"]
const perks = [
  "Priority access to master barbers",
  "Seamless rebook in under 30 seconds",
  "Personalized style history"
]

function AuthInfoPanel({ brandName }) {
  return (
    <div className="flex h-full flex-col gap-6 text-white">
      <div className="space-y-3">
        <p className="text-xs uppercase tracking-[0.4em] text-amber-200/80">Member Access</p>
        <h2 className="text-3xl font-semibold leading-snug">{brandName}</h2>
        <p className="text-sm text-white/75">
          The same cinematic lighting, signature hospitality, and amber glow from our main lounge.
          Manage bookings, perks, and preferences in a dashboard built for the modern gentleman.
        </p>
      </div>

      <div className="rounded-3xl border border-white/20 bg-white/10 p-5 text-white shadow-[0_15px_50px_rgba(0,0,0,0.35)] backdrop-blur">
        <div className="flex items-center justify-between text-sm text-white/80">
          <span>Next slot</span>
          <span className="text-2xl font-semibold text-white">11:30</span>
        </div>
        <p className="mt-2 text-xs uppercase tracking-[0.3em] text-amber-200">Rio Santoso</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {availabilitySlots.map((slot) => (
            <span
              key={slot}
              className="rounded-full border border-white/20 px-3 py-1 text-xs text-white/80"
            >
              {slot}
            </span>
          ))}
        </div>
      </div>

      <div className="rounded-3xl border border-white/15 bg-slate-950/50 p-5">
        <p className="text-xs uppercase tracking-[0.35em] text-amber-200/80">Member Perks</p>
        <ul className="mt-4 space-y-3 text-sm text-white/80">
          {perks.map((perk) => (
            <li key={perk} className="flex items-start gap-3">
              <span className="mt-1 h-2 w-2 rounded-full bg-amber-300" />
              <span>{perk}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-3xl border border-white/10 bg-white/5 p-5 text-sm text-white/80">
        <p className="text-xs uppercase tracking-[0.4em] text-white/60">Studio</p>
        <p className="mt-1 text-base text-white">Jl. Merdeka No. 17, Bandung</p>
        <p>Open daily 09.00 - 21.00</p>
        <p className="mt-3 font-semibold text-white">+62 812 3456 7890</p>
      </div>
    </div>
  )
}

export default AuthInfoPanel
