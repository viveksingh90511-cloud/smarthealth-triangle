import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import DashboardLayout from "./components/layout/DashboardLayout.jsx";
import ProtectedRoute from "./components/layout/ProtectedRoute.jsx";
import PublicLayout from "./components/layout/PublicLayout.jsx";
import ToastContainer from "./components/ui/ToastContainer.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";

// Public & Auth pages
import AboutPage from "./pages/public/AboutPage.jsx";
import ForgotPasswordPage from "./pages/public/ForgotPasswordPage.jsx";
import LandingPage from "./pages/public/LandingPage.jsx";
import LoginPage from "./pages/public/LoginPage.jsx";
import RegisterPage from "./pages/public/RegisterPage.jsx";
import ResetPasswordPage from "./pages/public/ResetPasswordPage.jsx";
import ResetPasswordSuccessPage from "./pages/public/ResetPasswordSuccessPage.jsx";
import VerifyEmailOtpPage from "./pages/public/VerifyEmailOtpPage.jsx";
import VerifyPhoneOtpPage from "./pages/public/VerifyPhoneOtpPage.jsx";

// Patient pages
import AppointmentBookingPage from "./pages/patient/AppointmentBookingPage.jsx";
import DoctorProfilePage from "./pages/patient/DoctorProfilePage.jsx";
import DoctorsListPage from "./pages/patient/DoctorsListPage.jsx";
import MedicalReportsPage from "./pages/patient/MedicalReportsPage.jsx";
import MyAppointmentsPage from "./pages/patient/MyAppointmentsPage.jsx";
import NewTriagePage from "./pages/patient/NewTriagePage.jsx";
import PatientDashboard from "./pages/patient/PatientDashboard.jsx";
import PatientProfilePage from "./pages/patient/PatientProfilePage.jsx";
import PatientSettingsPage from "./pages/patient/PatientSettingsPage.jsx";
import TriageChatPage from "./pages/patient/TriageChatPage.jsx";
import TriageResultsPage from "./pages/patient/TriageResultsPage.jsx";

// Doctor pages
import AvailabilityPage from "./pages/doctor/AvailabilityPage.jsx";
import ConsultationNotesPage from "./pages/doctor/ConsultationNotesPage.jsx";
import DoctorAppointmentsPage from "./pages/doctor/DoctorAppointmentsPage.jsx";
import DoctorDashboard from "./pages/doctor/DoctorDashboard.jsx";
import DoctorProfileSettingsPage from "./pages/doctor/DoctorProfileSettingsPage.jsx";
import PatientSummaryPage from "./pages/doctor/PatientSummaryPage.jsx";

// Admin pages
import AdminDashboard from "./pages/admin/AdminDashboard.jsx";
import AppointmentManagementPage from "./pages/admin/AppointmentManagementPage.jsx";
import DoctorVerificationPage from "./pages/admin/DoctorVerificationPage.jsx";
import SpecializationManagementPage from "./pages/admin/SpecializationManagementPage.jsx";
import UserManagementPage from "./pages/admin/UserManagementPage.jsx";

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <Routes>
          {/* Public & Authentication Routes */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<LandingPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/verify-email" element={<VerifyEmailOtpPage />} />
            <Route path="/verify-phone" element={<VerifyPhoneOtpPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/reset-password-success" element={<ResetPasswordSuccessPage />} />
          </Route>

          {/* Patient Portal Routes */}
          <Route element={<ProtectedRoute allowedRoles={["PATIENT"]} />}>
            <Route path="/patient" element={<DashboardLayout />}>
              <Route index element={<Navigate to="/patient/dashboard" replace />} />
              <Route path="dashboard" element={<PatientDashboard />} />
              <Route path="triage/new" element={<NewTriagePage />} />
              <Route path="triage/chat" element={<TriageChatPage />} />
              <Route path="triage/results" element={<TriageResultsPage />} />
              <Route path="triage/results/:id" element={<TriageResultsPage />} />
              <Route path="doctors" element={<DoctorsListPage />} />
              <Route path="doctors/:id" element={<DoctorProfilePage />} />
              <Route path="appointments/book" element={<AppointmentBookingPage />} />
              <Route path="appointments/book/:doctorId" element={<AppointmentBookingPage />} />
              <Route path="appointments" element={<MyAppointmentsPage />} />
              <Route path="reports" element={<MedicalReportsPage />} />
              <Route path="profile" element={<PatientProfilePage />} />
              <Route path="settings" element={<PatientSettingsPage />} />
            </Route>
          </Route>

          {/* Doctor Portal Routes */}
          <Route element={<ProtectedRoute allowedRoles={["DOCTOR"]} />}>
            <Route path="/doctor" element={<DashboardLayout />}>
              <Route index element={<Navigate to="/doctor/dashboard" replace />} />
              <Route path="dashboard" element={<DoctorDashboard />} />
              <Route path="appointments" element={<DoctorAppointmentsPage />} />
              <Route path="patients" element={<PatientSummaryPage />} />
              <Route path="patients/:sessionId" element={<PatientSummaryPage />} />
              <Route path="availability" element={<AvailabilityPage />} />
              <Route path="profile" element={<DoctorProfileSettingsPage />} />
              <Route path="notes" element={<ConsultationNotesPage />} />
            </Route>
          </Route>

          {/* Admin Portal Routes */}
          <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
            <Route path="/admin" element={<DashboardLayout />}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="users" element={<UserManagementPage />} />
              <Route path="doctors" element={<DoctorVerificationPage />} />
              <Route path="appointments" element={<AppointmentManagementPage />} />
              <Route path="specializations" element={<SpecializationManagementPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastContainer />
      </AuthProvider>
    </ToastProvider>
  );
}
