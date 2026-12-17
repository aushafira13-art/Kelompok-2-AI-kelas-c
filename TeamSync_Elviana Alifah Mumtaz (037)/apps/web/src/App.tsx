import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { ProtectedRoute } from "@/features/auth/ProtectedRoute";

const LandingPage = lazy(() =>
  import("@/pages/public/LandingPage").then((module) => ({ default: module.LandingPage })),
);
const FeaturesPage = lazy(() =>
  import("@/pages/public/FeaturesPage").then((module) => ({ default: module.FeaturesPage })),
);
const PricingPage = lazy(() =>
  import("@/pages/public/PricingPage").then((module) => ({ default: module.PricingPage })),
);
const FaqPage = lazy(() =>
  import("@/pages/public/FaqPage").then((module) => ({ default: module.FaqPage })),
);
const LoginPage = lazy(() =>
  import("@/pages/public/LoginPage").then((module) => ({ default: module.LoginPage })),
);
const RegisterPage = lazy(() =>
  import("@/pages/public/RegisterPage").then((module) => ({ default: module.RegisterPage })),
);
const ForgotPasswordPage = lazy(() =>
  import("@/pages/public/ForgotPasswordPage").then((module) => ({ default: module.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import("@/pages/public/ResetPasswordPage").then((module) => ({ default: module.ResetPasswordPage })),
);
const AppLayout = lazy(() =>
  import("@/pages/app/AppLayout").then((module) => ({ default: module.AppLayout })),
);
const WorkspacesPage = lazy(() =>
  import("@/pages/app/WorkspacesPage").then((module) => ({ default: module.WorkspacesPage })),
);
const WorkspaceLayout = lazy(() =>
  import("@/pages/app/WorkspaceLayout").then((module) => ({ default: module.WorkspaceLayout })),
);
const OverviewPage = lazy(() =>
  import("@/pages/app/OverviewPage").then((module) => ({ default: module.OverviewPage })),
);
const ProjectsPage = lazy(() =>
  import("@/pages/app/ProjectsPage").then((module) => ({ default: module.ProjectsPage })),
);
const ProjectBoardPage = lazy(() =>
  import("@/pages/app/ProjectBoardPage").then((module) => ({ default: module.ProjectBoardPage })),
);
const CalendarPage = lazy(() =>
  import("@/pages/app/CalendarPage").then((module) => ({ default: module.CalendarPage })),
);
const MembersPage = lazy(() =>
  import("@/pages/app/MembersPage").then((module) => ({ default: module.MembersPage })),
);
const SettingsPage = lazy(() =>
  import("@/pages/app/SettingsPage").then((module) => ({ default: module.SettingsPage })),
);
const InviteAcceptPage = lazy(() =>
  import("@/pages/app/InviteAcceptPage").then((module) => ({ default: module.InviteAcceptPage })),
);
const NotFoundPage = lazy(() =>
  import("@/pages/public/NotFoundPage").then((module) => ({ default: module.NotFoundPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function PageFallback() {
  return (
    <div className="container-page flex min-h-[50vh] items-center justify-center py-20" role="status">
      <span className="size-8 animate-spin rounded-full border-2 border-primary-200 border-t-primary-500" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route element={<PublicLayout />}>
                <Route index element={<LandingPage />} />
                <Route path="features" element={<FeaturesPage />} />
                <Route path="pricing" element={<PricingPage />} />
                <Route path="faq" element={<FaqPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
              <Route path="login" element={<LoginPage />} />
              <Route path="register" element={<RegisterPage />} />
              <Route path="forgot-password" element={<ForgotPasswordPage />} />
              <Route path="reset-password" element={<ResetPasswordPage />} />
              <Route path="invite/:token" element={<InviteAcceptPage />} />
              <Route
                path="app"
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<WorkspacesPage />} />
                <Route path="w/:workspaceId" element={<WorkspaceLayout />}>
                  <Route index element={<OverviewPage />} />
                  <Route path="projects" element={<ProjectsPage />} />
                  <Route path="projects/:projectId" element={<ProjectBoardPage />} />
                  <Route path="calendar" element={<CalendarPage />} />
                  <Route path="members" element={<MembersPage />} />
                  <Route path="settings" element={<SettingsPage />} />
                </Route>
              </Route>
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
      <Toaster position="top-right" richColors closeButton />
    </QueryClientProvider>
  );
}
