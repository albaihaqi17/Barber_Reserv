const socialLinks = [
  { label: "Instagram", href: "https://www.instagram.com/felixgriskov/?next=%2F" },
  { label: "TikTok", href: "https://www.tiktok.com/@sungjinwoo923?_r=1&_t=ZS-923Eo8vznXT" },
  { label: "WhatsApp", href: "https://wa.me/60148020780" },
]

function Footer({ brandName }) {
  return (
    <footer className="rounded-3xl border border-white/10 bg-white/5 px-6 py-8 text-sm text-white/70">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p>Ac {new Date().getFullYear()} {brandName}. All rights reserved.</p>
        <div className="flex gap-6">
          {socialLinks.map(({ label, href }) => (
            <a
              key={label}
              className="nav-link text-xs text-white/70 hover:text-amber-300 transition-colors"
              href={href}
              rel="noreferrer"
              target="_blank"
            >
              {label}
            </a>
          ))}
        </div>
      </div>
    </footer>
  )
}

export default Footer
