import React from 'react';
import { AppProvider, useApp, getHomeDashboardForRole } from './context/AppContext.tsx';
import { ShellLayout } from './components/ShellLayout.tsx';
import { NamaaAiAgent } from './components/NamaaAiAgent.tsx';
import { Interactive3DCards } from './components/Interactive3DCards.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { LoginPage, RegisterPage, RoleSelectionPage } from './pages/AuthPages.tsx';
import { VerificationPage } from './pages/VerificationPage.tsx';
import {
  DonorDashboardPage,
  BeneficiaryDashboardPage,
  VolunteerDashboardPage,
} from './pages/RoleDashboards.tsx';
import {
  AddSurplusFoodPage,
  BrowseDonationsPage,
  DonationDetailsPage,
} from './pages/DonationsPages.tsx';
import { CommercialPartnersPage } from './pages/CommercialPartnersPage.tsx';
import { DonateWithUsPage } from './pages/DonateWithUsPage.tsx';
import { TodaysNeedsPage, DonationRequestsPage } from './pages/NeedsAndRequestsPages.tsx';
import { RescueOpportunityPage } from './pages/RescueOpportunityPage.tsx';
import { OrderTrackingPage, InternalChatPage } from './pages/OrdersAndChatPages.tsx';
import { InteractiveMapPage } from './pages/InteractiveMapPage.tsx';
import { TrustScorePage, ImpactDashboardPage } from './pages/TrustAndImpactPages.tsx';
import { AdminDashboardPage, AdminAuditLogPage } from './pages/AdminPages.tsx';
import {
  ProfilePage,
  NotificationsPage,
  FaqsPage,
  PrivacyPolicyPage,
  TermsPage,
} from './pages/UtilityPages.tsx';

function ProtectedGate({
  allowedRoles,
  children,
}: {
  allowedRoles?: string[];
  children: React.ReactNode;
}) {
  const { user, authLoading, lang, navigate } = useApp();

  if (authLoading) {
    return (
      <div className="max-w-[720px] mx-auto px-4 py-16 text-center text-sm text-[#6E7B71]">
        {lang === 'ar' ? 'جاري التحقق من الجلسة...' : 'Verifying session...'}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-16 text-center rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] my-8">
        <h2 className="text-lg font-bold font-display">
          {lang === 'ar' ? 'تسجيل الدخول مطلوب' : 'Sign In Required'}
        </h2>
        <p className="mt-2 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
          {lang === 'ar'
            ? 'يرجى تسجيل الدخول للوصول إلى هذه الصفحة وإدارة عمليات نَماء.'
            : 'Please sign in to access this NAMAA workspace page.'}
        </p>
        <button
          type="button"
          onClick={() => navigate('login')}
          className="mt-5 px-5 py-2.5 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer"
        >
          {lang === 'ar' ? 'الانتقال لتسجيل الدخول' : 'Go to Sign In'}
        </button>
      </div>
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="max-w-[520px] mx-auto px-4 py-16 text-center rounded-xl border border-[#E3E7DF] dark:border-[#223026] bg-white dark:bg-[#121B15] my-8">
        <h2 className="text-lg font-bold font-display">
          {lang === 'ar' ? 'صلاحية غير متوفرة لهذا الدور' : 'Role Access Restricted'}
        </h2>
        <p className="mt-2 text-sm text-[#4B574E] dark:text-[#B7C4BA]">
          {lang === 'ar'
            ? 'هذه الصفحة مخصصة لدور مختلف. يمكنك العودة للوحة التحكم الخاصة بك.'
            : 'This view is tailored to another NAMAA role. Return to your dashboard.'}
        </p>
        <button
          type="button"
          onClick={() => navigate(getHomeDashboardForRole(user.role))}
          className="mt-5 px-5 py-2.5 rounded-lg bg-[#166534] text-white text-sm font-semibold cursor-pointer"
        >
          {lang === 'ar' ? 'العودة للوحة التحكم' : 'Back to Dashboard'}
        </button>
      </div>
    );
  }

  return <>{children}</>;
}

function PageRouter() {
  const { page } = useApp();

  switch (page) {
    case 'landing':
      return <LandingPage />;
    case 'login':
      return <LoginPage />;
    case 'register':
      return <RegisterPage />;
    case 'role-select':
      return <RoleSelectionPage />;
    case 'verification':
      return (
        <ProtectedGate>
          <VerificationPage />
        </ProtectedGate>
      );
    case 'donor-dashboard':
      return (
        <ProtectedGate allowedRoles={['donor', 'admin']}>
          <DonorDashboardPage />
        </ProtectedGate>
      );
    case 'beneficiary-dashboard':
      return (
        <ProtectedGate allowedRoles={['beneficiary', 'admin']}>
          <BeneficiaryDashboardPage />
        </ProtectedGate>
      );
    case 'volunteer-dashboard':
      return (
        <ProtectedGate allowedRoles={['volunteer', 'admin']}>
          <VolunteerDashboardPage />
        </ProtectedGate>
      );
    case 'add-food':
      return (
        <ProtectedGate allowedRoles={['donor', 'admin']}>
          <AddSurplusFoodPage />
        </ProtectedGate>
      );
    case 'browse':
      return <BrowseDonationsPage />;
    case 'donate':
      return <DonateWithUsPage />;
    case 'partners':
      return <CommercialPartnersPage />;
    case 'donation-details':
      return <DonationDetailsPage />;
    case 'todays-needs':
      return <TodaysNeedsPage />;
    case 'rescue-opportunity':
      return <RescueOpportunityPage />;
    case 'requests':
      return (
        <ProtectedGate allowedRoles={['donor', 'beneficiary', 'admin']}>
          <DonationRequestsPage />
        </ProtectedGate>
      );
    case 'orders':
      return (
        <ProtectedGate>
          <OrderTrackingPage />
        </ProtectedGate>
      );
    case 'chat':
      return (
        <ProtectedGate>
          <InternalChatPage />
        </ProtectedGate>
      );
    case 'map':
      return <InteractiveMapPage />;
    case 'profile':
      return (
        <ProtectedGate>
          <ProfilePage />
        </ProtectedGate>
      );
    case 'trust-score':
      return (
        <ProtectedGate>
          <TrustScorePage />
        </ProtectedGate>
      );
    case 'impact':
      return <ImpactDashboardPage />;
    case 'notifications':
      return (
        <ProtectedGate>
          <NotificationsPage />
        </ProtectedGate>
      );
    case 'faqs':
      return <FaqsPage />;
    case 'admin':
      return (
        <ProtectedGate allowedRoles={['admin']}>
          <AdminDashboardPage />
        </ProtectedGate>
      );
    case 'audit-log':
      return (
        <ProtectedGate allowedRoles={['admin']}>
          <AdminAuditLogPage />
        </ProtectedGate>
      );
    case 'privacy':
      return <PrivacyPolicyPage />;
    case 'terms':
      return <TermsPage />;
    default:
      return <LandingPage />;
  }
}

function SmoothPageOutlet() {
  const { page, pageParam } = useApp();
  return (
    <div key={`${page}-${pageParam || ''}`} className="namaa-page-enter">
      <PageRouter />
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Interactive3DCards />
      <ShellLayout>
        <SmoothPageOutlet />
      </ShellLayout>
      <NamaaAiAgent />
    </AppProvider>
  );
}
