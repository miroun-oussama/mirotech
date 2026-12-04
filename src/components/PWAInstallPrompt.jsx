import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Download, X } from "lucide-react";
import { LOGO, imgProps } from "../lib/img";
import "./pwa-install-prompt.css";

const DISMISS_KEY = "mirotech-pwa-dismissed-until";
const INSTALLED_KEY = "mirotech-pwa-installed";
const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Le navigateur peut bloquer le stockage, notamment dans une application intégrée.
  }
}

function getPlatform() {
  const { userAgent, platform, maxTouchPoints } = navigator;
  const ios = /iPhone|iPad|iPod/i.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1);
  const inApp = /Instagram|FBAN|FBAV|FB_IAB|FB4A|FBIOS/i.test(userAgent);
  const safari = /Safari\//i.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(userAgent);
  return {
    mobile: ios || inApp || /Android|Mobile/i.test(userAgent),
    manual: inApp ? (ios ? "external-ios" : "external-android") : ios ? (safari ? "safari" : "external-ios") : null,
  };
}

const instructions = {
  safari: <>Dans Safari, touchez <strong>Partager</strong>, puis <strong>Sur l’écran d’accueil</strong> et confirmez avec <strong>Ajouter</strong>.</>,
  "external-ios": <>Ouvrez le menu de ce navigateur et choisissez <strong>Ouvrir dans Safari</strong>. Dans Safari, touchez ensuite <strong>Partager → Sur l’écran d’accueil</strong>.</>,
  "external-android": <>Ouvrez le menu de ce navigateur et choisissez <strong>Ouvrir dans Chrome</strong>. Dans Chrome, ouvrez le menu <strong>⋮</strong> et choisissez <strong>Installer l’application</strong>.</>,
  android: <>Dans Chrome, ouvrez le menu <strong>⋮</strong> et cherchez <strong>Installer l’application</strong> ou <strong>Ajouter à l’écran d’accueil</strong>.</>,
};

export default function PWAInstallPrompt({ admin = false, pathname, blocked, automaticAllowed, menuOpen, closeMenu, restoreFocus }) {
  const [platform, setPlatform] = useState(null);
  const [nativePrompt, setNativePrompt] = useState(null);
  const [standalone, setStandalone] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [bottomReached, setBottomReached] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const dialogRef = useRef(null);
  const dismissKey = admin ? DISMISS_KEY + "-admin" : DISMISS_KEY;
  const installedKey = admin ? INSTALLED_KEY + "-admin" : INSTALLED_KEY;

  useEffect(() => {
    const device = getPlatform();
    setPlatform(device);
    if (!device.mobile && !admin) return undefined;

    const display = window.matchMedia("(display-mode: standalone)");
    const updateDisplay = () => setStandalone(display.matches || navigator.standalone === true);
    updateDisplay();
    setNativePrompt(null);
    setInstalled(readStorage(installedKey) === "true");
    setDismissed(Number(readStorage(dismissKey)) > Date.now());

    const onPrompt = (event) => {
      event.preventDefault();
      // Un nouvel événement peut indiquer que l’application a été désinstallée.
      writeStorage(installedKey, "false");
      setInstalled(false);
      setNativePrompt(event);
    };
    const onInstalled = () => {
      writeStorage(installedKey, "true");
      setInstalled(true);
      setNativePrompt(null);
    };
    display.addEventListener("change", updateDisplay);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      display.removeEventListener("change", updateDisplay);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [admin, dismissKey, installedKey]);

  useEffect(() => {
    setBottomReached(false);
    if (!automaticAllowed || !platform?.mobile) return undefined;
    const onScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = document.scrollingElement ?? document.documentElement;
      if (scrollTop > 0 && scrollHeight - scrollTop - clientHeight <= 24) setBottomReached(true);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [automaticAllowed, pathname, platform]);

  const available = (platform?.mobile || (admin && nativePrompt)) && !standalone && !installed;
  const automatic = (admin || (automaticAllowed && bottomReached)) && !dismissed && (nativePrompt || platform?.manual);
  const visible = available && !blocked && !menuOpen && !prompting && (manualOpen || automatic);
  useEffect(() => {
    if (visible && manualOpen) dialogRef.current?.focus();
  }, [visible, manualOpen]);

  function dismiss() {
    if (manualOpen || dialogRef.current?.contains(document.activeElement)) restoreFocus();
    writeStorage(dismissKey, String(Date.now() + SEVEN_DAYS));
    setDismissed(true);
    setManualOpen(false);
    setShowInstructions(false);
  }

  async function install() {
    if (!nativePrompt || platform.manual) {
      setShowInstructions(true);
      return;
    }
    setNativePrompt(null);
    setPrompting(true);
    try {
      await nativePrompt.prompt();
      const { outcome } = await nativePrompt.userChoice;
      if (outcome === "accepted") {
        writeStorage(installedKey, "true");
        setInstalled(true);
        if (manualOpen) restoreFocus();
      } else dismiss();
    } catch {
      setManualOpen(true);
      setShowInstructions(true);
    } finally {
      setPrompting(false);
    }
  }

  if (!available) return null;

  const method = platform.manual || "android";
  return (
    <>
      <button type="button" className={`pwa-menu-trigger${admin ? " pwa-menu-trigger-admin" : ""}`} disabled={blocked} onClick={() => {
        setManualOpen(true);
        closeMenu();
      }}>
        <Download size={18} aria-hidden="true" />
        Installer l’application
      </button>
      {visible && createPortal(
        <section
          ref={dialogRef}
          tabIndex={-1}
          className="pwa-install-prompt"
          role="dialog"
          aria-labelledby="pwa-install-title"
          aria-describedby="pwa-install-description"
          onKeyDown={(event) => {
            if (event.key === "Escape") dismiss();
          }}
        >
          <button className="pwa-install-close" type="button" aria-label="Fermer" onClick={dismiss}>
            <X size={20} aria-hidden="true" />
          </button>
          <img {...imgProps(LOGO, "118px", { fallbackWidth: 270 })} alt="MIROTECH" />
          <h2 id="pwa-install-title">{admin ? "Installer MIROTECH Admin" : "Installer MIROTECH"}</h2>
          <p id="pwa-install-description">
            {platform.manual?.startsWith("external")
              ? `Ouvrez MIROTECH dans ${method === "external-ios" ? "Safari" : "Chrome"} pour installer l’application.`
              : method === "safari"
                ? "Dans Safari, touchez Partager → Sur l’écran d’accueil."
                : admin
                  ? "Ouvrez directement l’espace admin depuis votre écran d’accueil."
                  : "Retrouvez la boutique directement sur votre écran d’accueil."}
          </p>
          {showInstructions && <p role="status">{instructions[method]}</p>}
          <div className="pwa-install-actions">
            <button type="button" className="pwa-install-primary" onClick={install} disabled={showInstructions}>Installer</button>
            <button type="button" onClick={dismiss}>Plus tard</button>
          </div>
        </section>,
        document.body,
      )}
    </>
  );
}
