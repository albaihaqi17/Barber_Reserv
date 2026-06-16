import AboutSection from "../components/AboutSection"
import Footer from "../components/Footer"
import HeroSection from "../components/HeroSection"
import Navbar from "../components/Navbar"
import ReservationSection from "../components/ReservationSection"
import ServicesSection from "../components/ServicesSection"

const BRAND_NAME = "Six's Seven Barbershop"

function HomePage() {
  return (
    <div
      id="top"
      className="min-h-screen bg-slate-950 text-white selection:bg-amber-400 selection:text-slate-900"
    >
      <div className="absolute inset-0 overflow-hidden">
        <div className="noise-overlay" />
      </div>

      <div className="relative z-10 mx-auto flex w-full max-w-screen-2xl flex-col gap-12 px-4 pb-16 pt-8 sm:px-6 lg:px-10 xl:px-14 2xl:px-20">
        <Navbar brandName={BRAND_NAME} />

        <main className="space-y-16">
          <HeroSection />
          <ReservationSection />
          <ServicesSection />
          <AboutSection />
        </main>

        <Footer brandName={BRAND_NAME} />
      </div>
    </div>
  )
}

export default HomePage
