import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import "@/lib/i18n";
import type { AuthContextValue } from "./auth-context";

const useAuthMock = vi.fn<() => Partial<AuthContextValue>>();

// The real module reads VITE_* values from a local .env; pin the flag so this
// test keeps checking the unconfigured branch on any machine.
vi.mock("@/lib/env", () => ({
  isSupabaseConfigured: false,
  env: { supabaseUrl: "", supabaseAnonKey: "", apiBaseUrl: "" },
}));

vi.mock("./auth-context", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./auth-context")>();
  return { ...actual, useAuth: () => useAuthMock() };
});

const { ProtectedRoute } = await import("./ProtectedRoute");

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/login" element={<p>login screen</p>} />
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <p>private screen</p>
            </ProtectedRoute>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("ProtectedRoute", () => {
  it("explains missing credentials instead of pretending to sign in", () => {
    useAuthMock.mockReturnValue({ configured: false, loading: false, session: null });
    renderAt("/app");
    expect(screen.getByText(/Authentication is not connected yet/i)).toBeTruthy();
    expect(screen.queryByText("private screen")).toBeNull();
  });

  it("redirects signed-out visitors to the login screen", () => {
    useAuthMock.mockReturnValue({ configured: true, loading: false, session: null });
    renderAt("/app");
    expect(screen.getByText("login screen")).toBeTruthy();
  });

  it("renders the page for an authenticated session", () => {
    useAuthMock.mockReturnValue({
      configured: true,
      loading: false,
      session: { user: { id: "11111111-1111-1111-1111-111111111111" } } as AuthContextValue["session"],
    });
    renderAt("/app");
    expect(screen.getByText("private screen")).toBeTruthy();
  });
});
