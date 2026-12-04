import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PWAInstallPrompt from "./PWAInstallPrompt";

const options = { blocked: false, automaticAllowed: true, menuOpen: false, closeMenu: vi.fn(), restoreFocus: vi.fn() };
const delay = () => act(() => vi.advanceTimersByTime(3000));
const safari = "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";

function setup(userAgent, overrides = {}) {
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(userAgent);
  return render(<PWAInstallPrompt {...options} {...overrides} />);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })));
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("Installation de MIROTECH", () => {
  it("attend trois secondes et laisse les instructions disponibles sur Safari", () => {
    setup(safari);
    act(() => vi.advanceTimersByTime(2999));
    expect(screen.queryByRole("dialog")).toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByRole("dialog", { name: "Installer MIROTECH" })).toBeVisible();
    expect(screen.getByText(/Partager → Sur l’écran d’accueil/)).toBeVisible();
  });

  it("attend le signal Android et appelle prompt seulement au clic", async () => {
    setup("Mozilla/5.0 (Linux; Android 15) Chrome/145 Mobile");
    delay();
    expect(screen.queryByRole("dialog")).toBeNull();
    const event = new Event("beforeinstallprompt", { cancelable: true });
    event.prompt = vi.fn().mockResolvedValue(undefined);
    event.userChoice = Promise.resolve({ outcome: "accepted" });
    act(() => window.dispatchEvent(event));
    expect(event.defaultPrevented).toBe(true);
    expect(event.prompt).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Installer", exact: true })));
    expect(event.prompt).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "Installer l’application" })).toBeNull();
  });

  it("mémorise le refus pendant sept jours et conserve l’accès depuis le menu", () => {
    const { unmount } = setup(safari);
    delay();
    fireEvent.click(screen.getByRole("button", { name: "Plus tard" }));
    const expires = Number(localStorage.getItem("mirotech-pwa-dismissed-until"));
    expect(expires - Date.now()).toBe(7 * 86400000);
    unmount();

    const second = render(<PWAInstallPrompt {...options} />);
    delay();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Installer l’application" }));
    expect(screen.getByRole("dialog")).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    second.unmount();
    vi.setSystemTime(expires + 4000);
    render(<PWAInstallPrompt {...options} />);
    delay();
    expect(screen.getByRole("dialog")).toBeVisible();
  });

  it.each([
    [safari + " Instagram 370", "Safari"],
    ["Mozilla/5.0 (Linux; Android 15) Mobile [FBAN/FB4A;FBAV/540]", "Chrome"],
  ])("guide vers le navigateur externe", (ua, browser) => {
    setup(ua);
    delay();
    expect(screen.getByText(new RegExp("Ouvrez MIROTECH dans " + browser))).toBeVisible();
  });

  it("masque l’invite pendant le panier, la commande ou le menu", () => {
    const { rerender } = setup(safari, { blocked: true });
    delay();
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<PWAInstallPrompt {...options} menuOpen />);
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<PWAInstallPrompt {...options} />);
    expect(screen.getByRole("dialog")).toBeVisible();
    rerender(<PWAInstallPrompt {...options} blocked />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("ne montre aucun contrôle si l’application tourne déjà en mode autonome", () => {
    window.matchMedia.mockReturnValue({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() });
    setup(safari);
    delay();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("button", { name: "Installer l’application" })).toBeNull();
  });
});
