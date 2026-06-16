import "./App.css"
import { Route, Routes } from "react-router-dom"
import HomePage from "./pages/HomePage"
import MemberLoginPage from "./pages/MemberLoginPage"
import MemberRegisterPage from "./pages/MemberRegisterPage"
import AdminLoginPage from "./pages/admin/AdminLoginPage"
import AdminDashboard from "./pages/admin/AdminDashboard"
import BarberManagementPage from "./pages/admin/BarberManagementPage"
import MemberManagementPage from "./pages/admin/MemberManagementPage"
import ReservationManagementPage from "./pages/admin/ReservationManagementPage"
import ReservationFlowPage from "./pages/ReservationFlowPage"
import MemberDashboardPage from "./pages/MemberDashboardPage"
import MembershipInfoPage from "./pages/MembershipInfoPage"
import MembershipPaymentPage from "./pages/MembershipPaymentPage"
import ReservationHistoryPage from "./pages/ReservationHistoryPage"
import MemberPaymentPage from "./pages/MemberPaymentPage"

function App() {
  return (
    <Routes>
      <Route element={<HomePage />} path="/" />
      <Route element={<MemberLoginPage />} path="/member" />
      <Route element={<MemberRegisterPage />} path="/member/register" />
      <Route element={<MemberDashboardPage />} path="/member/dashboard" />
      <Route element={<MembershipInfoPage />} path="/membership" />
      <Route element={<MembershipPaymentPage />} path="/membership/payment" />
      <Route element={<MemberPaymentPage />} path="/member/payment/:bookingId" />
      <Route element={<ReservationHistoryPage />} path="/reservations" />
      <Route element={<ReservationFlowPage />} path="/reserve" />
      <Route element={<AdminLoginPage />} path="/admin" />
      <Route element={<AdminDashboard />} path="/admin/dashboard" />
      <Route element={<ReservationManagementPage />} path="/admin/reservations" />
      <Route element={<BarberManagementPage />} path="/admin/barbers" />
      <Route element={<MemberManagementPage />} path="/admin/members" />
    </Routes>
  )
}

export default App
