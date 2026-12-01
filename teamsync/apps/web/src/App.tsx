import { lazy, Suspense } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { PublicLayout } from "@/components/layout/PublicLayout";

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
          </Routes>
        </Suspense>
      </BrowserRouter>
      <Toaster position="top-right" richColors closeButton />
    </QueryClientProvider>
  );
}
