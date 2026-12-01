import { describe, expect, it, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nextProvider } from "react-i18next";
import i18n from "@/lib/i18n";
import { LandingPage } from "./LandingPage";

function renderLanding() {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <LandingPage />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe("landing page", () => {
  afterEach(async () => {
    await i18n.changeLanguage("en");
  });

  it("renders the hero in English by default", () => {
    renderLanding();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "One workspace. Better collaboration.",
    );
  });

  it("switches every visible string to Indonesian", async () => {
    renderLanding();
    await i18n.changeLanguage("id");
    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Satu ruang kerja. Kolaborasi lebih baik.",
      );
    });
    expect(document.documentElement.lang).toBe("id");
  });
});
