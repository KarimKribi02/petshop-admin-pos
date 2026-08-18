import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import { 
  X, 
  Camera, 
  Flashlight, 
  RotateCw, 
  AlertCircle, 
  CheckCircle2, 
  Keyboard, 
  Volume2, 
  VolumeX,
  RefreshCw,
  ShieldAlert,
  HelpCircle
} from 'lucide-react';

/**
 * Web Audio API synthesizer for barcode scan confirmation beep
 */
const playScanBeep = () => {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const audioCtx = new AudioContextClass();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046.5, audioCtx.currentTime); // High pleasant C6 beep
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.12);
  } catch {
    // Ignore audio policy issues
  }
};

/**
 * Trigger mobile haptic vibration
 */
const triggerVibration = () => {
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([60]);
    }
  } catch {
    // Ignore vibration errors
  }
};

export default function CameraBarcodeScannerModal({
  isOpen,
  onClose,
  onScan,
  title = 'Scanner un code-barres',
  continuous = false,
  cooldownMs = 1200,
}) {
  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState(null);
  const [isTorchSupported, setIsTorchSupported] = useState(false);
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [scannerState, setScannerState] = useState('initializing'); // 'initializing' | 'running' | 'error' | 'permission_denied' | 'no_camera'
  const [errorMessage, setErrorMessage] = useState('');
  const [errorDetails, setErrorDetails] = useState('');
  const [lastScannedCode, setLastScannedCode] = useState(null);
  const [scanCount, setScanCount] = useState(0);
  const [manualCodeInput, setManualCodeInput] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);
  const [isContinuous, setIsContinuous] = useState(continuous);

  const scannerRef = useRef(null);
  const lastScanTimestampRef = useRef(0);
  const lastScannedBarcodeRef = useRef('');
  const isStoppingRef = useRef(false);
  const readerElementId = useRef(`camera-barcode-reader-${Math.random().toString(36).substring(2, 9)}`);

  // Stop scanner safely
  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      isStoppingRef.current = true;
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
      } catch (err) {
        console.warn('Error stopping scanner:', err);
      } finally {
        try {
          scannerRef.current.clear();
        } catch {
          // ignore
        }
        scannerRef.current = null;
        isStoppingRef.current = false;
      }
    }
  }, []);

  // Handle scanned barcode with duplicate cooldown & validation
  const handleDecodedText = useCallback((decodedText) => {
    if (!decodedText) return;
    const trimmed = decodedText.trim();
    if (!trimmed) return;

    const now = Date.now();
    const isSameAsLast = lastScannedBarcodeRef.current === trimmed;
    const timeSinceLastScan = now - lastScanTimestampRef.current;

    // Cooldown check for duplicate scans (800-1500ms)
    if (isSameAsLast && timeSinceLastScan < cooldownMs) {
      return;
    }

    lastScanTimestampRef.current = now;
    lastScannedBarcodeRef.current = trimmed;

    // Feedback
    if (soundEnabled) {
      playScanBeep();
    }
    triggerVibration();

    setLastScannedCode(trimmed);
    setScanCount((prev) => prev + 1);

    // Call external handler
    if (onScan) {
      onScan(trimmed);
    }

    // Auto-close if not in continuous mode
    if (!isContinuous) {
      setTimeout(() => {
        onClose();
      }, 400);
    }
  }, [cooldownMs, soundEnabled, isContinuous, onScan, onClose]);

  // Start scanner with multi-tier fallback (environment camera -> user camera -> any camera)
  const startScanner = useCallback(async (forcedCameraId = null) => {
    if (!isOpen) return;

    setScannerState('initializing');
    setErrorMessage('');
    setErrorDetails('');
    setIsTorchOn(false);
    setIsTorchSupported(false);

    // 1. Check if mediaDevices is supported in current context
    const isSecure = typeof window !== 'undefined' && (
      window.isSecureContext || 
      window.location.hostname === 'localhost' || 
      window.location.hostname === '127.0.0.1' ||
      window.location.protocol === 'https:'
    );

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (!isSecure) {
        setScannerState('error');
        setErrorMessage("L'accès à la caméra est bloqué par le navigateur sur les adresses HTTP non sécurisées.");
        setErrorDetails("Sur smartphone/réseau local, les navigateurs (Chrome, Safari) exigent une connexion HTTPS pour autoriser la caméra.");
        setShowManualInput(true);
        return;
      }
    }

    try {
      await stopScanner();

      const element = document.getElementById(readerElementId.current);
      if (!element) {
        setErrorMessage("Conteneur vidéo non prêt.");
        setScannerState('error');
        return;
      }

      const html5QrCode = new Html5Qrcode(readerElementId.current, {
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.ITF,
          Html5QrcodeSupportedFormats.QR_CODE,
        ],
        verbose: false,
      });

      scannerRef.current = html5QrCode;

      // Enumerate available cameras if possible
      let availableCameras = [];
      try {
        availableCameras = await Html5Qrcode.getCameras();
        setCameras(availableCameras || []);
      } catch (camErr) {
        console.warn('Camera enumeration note:', camErr);
      }

      const scanConfig = {
        fps: 15,
        qrbox: (viewfinderWidth, viewfinderHeight) => {
          const width = Math.min(viewfinderWidth * 0.85, 340);
          const height = Math.min(viewfinderHeight * 0.45, 180);
          return { width: Math.floor(width), height: Math.floor(height) };
        },
        aspectRatio: 1.0,
      };

      // Define candidate configurations to try in sequence
      const attemptConfigs = [];

      if (forcedCameraId) {
        attemptConfigs.push({ deviceId: { exact: forcedCameraId } });
      } else if (availableCameras && availableCameras.length > 0) {
        // Find back camera if available
        const backCamera = availableCameras.find(
          (c) => c.label.toLowerCase().includes('back') || 
                 c.label.toLowerCase().includes('rear') || 
                 c.label.toLowerCase().includes('arrière') ||
                 c.label.toLowerCase().includes('environment')
        );
        if (backCamera) {
          attemptConfigs.push({ deviceId: { exact: backCamera.id } });
        }
        // Then try each enumerated camera
        availableCameras.forEach((cam) => {
          if (!backCamera || cam.id !== backCamera.id) {
            attemptConfigs.push({ deviceId: { exact: cam.id } });
          }
        });
      }

      // Add facingMode fallback candidates
      attemptConfigs.push({ facingMode: 'environment' });
      attemptConfigs.push({ facingMode: 'user' });

      // Try starting scanner with fallback cascade
      let started = false;
      let lastError = null;

      for (const config of attemptConfigs) {
        try {
          await html5QrCode.start(
            config,
            scanConfig,
            (decodedText) => handleDecodedText(decodedText),
            () => {}
          );
          started = true;
          setScannerState('running');
          break;
        } catch (attemptErr) {
          lastError = attemptErr;
          console.warn('Camera start attempt failed with config:', config, attemptErr);
        }
      }

      if (!started) {
        throw lastError || new Error("Aucune caméra disponible.");
      }

      // Check torch capability
      try {
        const track = html5QrCode.getRunningTrackCameraCapabilities?.();
        if (track && track.torchFeature && track.torchFeature().isSupported()) {
          setIsTorchSupported(true);
        }
      } catch {
        // Torch capability check fallback
      }

    } catch (err) {
      console.error('Final Html5Qrcode error:', err);
      const errStr = err?.toString() || '';
      
      if (errStr.includes('NotAllowedError') || errStr.includes('Permission denied') || errStr.includes('permission')) {
        setScannerState('permission_denied');
        setErrorMessage("Accès à la caméra refusé.");
        setErrorDetails("Autorisez l'accès à la caméra dans les paramètres de votre navigateur pour utiliser le scan.");
      } else if (errStr.includes('NotFoundError') || errStr.includes('DevicesNotFoundError') || errStr.includes('Requested device not found')) {
        setScannerState('no_camera');
        setErrorMessage("Aucune caméra détectée sur cet appareil.");
        setErrorDetails("Cet ordinateur ou appareil ne dispose pas de webcam connectée. Vous pouvez utiliser la douchette scanner USB ou la saisie manuelle.");
        setShowManualInput(true); // Automatically expand manual input for fast usability!
      } else if (errStr.includes('NotReadableError') || errStr.includes('TrackStartError')) {
        setScannerState('error');
        setErrorMessage("La caméra est déjà utilisée par une autre application.");
        setErrorDetails("Fermez les autres applications utilisant la caméra (Zoom, Teams, etc.) puis réessayez.");
      } else {
        setScannerState('error');
        setErrorMessage("Impossible d'ouvrir la caméra sur cet appareil.");
        setErrorDetails(!isSecure 
          ? "Sur smartphone / réseau local, l'accès à la caméra requiert une connexion HTTPS."
          : "Vérifiez que votre navigateur dispose des autorisations nécessaires."
        );
        setShowManualInput(true);
      }
    }
  }, [isOpen, stopScanner, handleDecodedText]);

  // Toggle torch / flashlight
  const handleToggleTorch = async () => {
    if (!scannerRef.current || !isTorchSupported) return;
    try {
      const nextState = !isTorchOn;
      await scannerRef.current.applyVideoConstraints({
        advanced: [{ torch: nextState }],
      });
      setIsTorchOn(nextState);
    } catch (err) {
      console.warn('Torch toggle failed:', err);
    }
  };

  // Switch between cameras
  const handleSwitchCamera = async () => {
    if (cameras.length <= 1) return;
    const currentIndex = cameras.findIndex((c) => c.id === selectedCameraId);
    const nextIndex = (currentIndex + 1) % cameras.length;
    const nextCamera = cameras[nextIndex];
    setSelectedCameraId(nextCamera.id);
    await startScanner(nextCamera.id);
  };

  // Handle manual code submission from within modal
  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCodeInput.trim()) return;
    handleDecodedText(manualCodeInput.trim());
    setManualCodeInput('');
  };

  // Lifecycle
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        startScanner();
      }, 100);
      return () => {
        clearTimeout(timer);
        stopScanner();
      };
    } else {
      stopScanner();
      setLastScannedCode(null);
      setScanCount(0);
      setShowManualInput(false);
    }
  }, [isOpen, startScanner, stopScanner]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-4 bg-black/85 backdrop-blur-sm animate-fade-in">
      {/* Container: Fullscreen on mobile (100dvh), rounded centered modal on desktop */}
      <div className="relative w-full h-[100dvh] md:h-auto md:max-h-[90vh] md:max-w-lg bg-slate-950 text-white md:rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-800">
        
        {/* Top Navigation Bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 shrink-0 z-20">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">{title}</h2>
              <p className="text-xs text-slate-400">
                {scannerState === 'running' ? 'Caméra active' : 'Scanner de code-barres'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Sound toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              title={soundEnabled ? 'Désactiver le bip' : 'Activer le bip'}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-5 h-5 text-emerald-400" /> : <VolumeX className="w-5 h-5" />}
            </button>

            {/* Flashlight toggle (only if supported) */}
            {isTorchSupported && (
              <button
                type="button"
                onClick={handleToggleTorch}
                title="Activer/désactiver la lampe"
                className={`p-2 rounded-xl transition cursor-pointer ${
                  isTorchOn 
                    ? 'bg-amber-500/30 text-amber-300 ring-2 ring-amber-400/50' 
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Flashlight className="w-5 h-5" />
              </button>
            )}

            {/* Camera Switch (if multiple cameras detected) */}
            {cameras.length > 1 && (
              <button
                type="button"
                onClick={handleSwitchCamera}
                title="Changer de caméra"
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition cursor-pointer"
              >
                <RotateCw className="w-5 h-5" />
              </button>
            )}

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-rose-500/20 hover:text-rose-300 rounded-xl transition ml-1 cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Camera Viewport Area */}
        <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[300px]">
          
          {/* HTML5 QR Code Mount Node */}
          <div 
            id={readerElementId.current} 
            className="w-full h-full [&>video]:w-full [&>video]:h-full [&>video]:object-cover"
          />

          {/* Scanning Overlay Visual (Reticle & Guides) */}
          {scannerState === 'running' && (
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
              {/* Semi-transparent vignette */}
              <div className="absolute inset-0 bg-black/35" />

              {/* Barcode Frame Window */}
              <div className="relative z-10 w-[82%] max-w-[320px] h-[150px] sm:h-[170px] rounded-2xl border-2 border-emerald-400/60 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex flex-col justify-between p-3">
                {/* Corner markers */}
                <div className="absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-xl" />
                <div className="absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-xl" />
                <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-xl" />
                <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-xl" />

                {/* Laser scan line animation */}
                <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_8px_#10b981] animate-pulse" />
                
                <div className="text-center">
                  <span className="text-[11px] font-semibold text-emerald-300/90 bg-black/60 px-2.5 py-1 rounded-full">
                    Alignez le code-barres ici
                  </span>
                </div>
              </div>

              {/* Helper text under scan area */}
              <div className="relative z-10 mt-6 px-4 py-1.5 bg-slate-900/80 backdrop-blur-md rounded-full border border-slate-700/80 text-xs font-medium text-slate-200">
                Placez le code-barres dans le cadre
              </div>
            </div>
          )}

          {/* Initializing State */}
          {scannerState === 'initializing' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950/90 text-center p-6">
              <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin" />
              <p className="text-sm font-semibold text-slate-200">Démarrage de la caméra...</p>
              <p className="text-xs text-slate-400 max-w-xs">Détection et initialisation du capteur vidéo...</p>
            </div>
          )}

          {/* Permission Denied State */}
          {scannerState === 'permission_denied' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950 text-center p-6">
              <div className="p-4 bg-rose-500/20 text-rose-400 rounded-2xl">
                <ShieldAlert className="w-10 h-10" />
              </div>
              <h3 className="text-base font-bold text-white">Accès à la caméra refusé</h3>
              <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                {errorDetails || "Autorisez l'accès à la caméra dans les paramètres de votre navigateur pour utiliser le scan."}
              </p>
              <button
                type="button"
                onClick={() => startScanner(selectedCameraId)}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer mt-1"
              >
                <RefreshCw className="w-4 h-4" /> Réessayer
              </button>
            </div>
          )}

          {/* No Camera Detected State (e.g. Desktop PC without webcam) */}
          {scannerState === 'no_camera' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950 text-center p-6">
              <div className="p-4 bg-amber-500/20 text-amber-400 rounded-2xl">
                <Camera className="w-10 h-10 opacity-60" />
              </div>
              <h3 className="text-base font-bold text-white">Aucune caméra détectée</h3>
              <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                Cet ordinateur ne possède pas de webcam connectée. Utilisez votre smartphone ou la saisie manuelle ci-dessous.
              </p>
              <div className="flex gap-2 mt-2">
                <button
                  type="button"
                  onClick={() => startScanner(selectedCameraId)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Réessayer
                </button>
              </div>
            </div>
          )}

          {/* Generic Error State */}
          {scannerState === 'error' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950 text-center p-6">
              <div className="p-4 bg-amber-500/20 text-amber-400 rounded-2xl">
                <AlertCircle className="w-10 h-10" />
              </div>
              <h3 className="text-base font-bold text-white">{errorMessage || "Impossible d'accéder à la caméra"}</h3>
              <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                {errorDetails || "Vérifiez que votre navigateur dispose de l'autorisation d'utiliser la caméra."}
              </p>
              <div className="flex flex-wrap gap-2 justify-center mt-2">
                <button
                  type="button"
                  onClick={() => startScanner(selectedCameraId)}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Réessayer
                </button>
                <button
                  type="button"
                  onClick={() => setShowManualInput(true)}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Keyboard className="w-3.5 h-3.5" /> Saisie manuelle
                </button>
              </div>
            </div>
          )}

          {/* Success Flash Toast when a code is detected */}
          {lastScannedCode && (
            <div className="absolute top-4 left-4 right-4 z-40">
              <div className="flex items-center gap-3 bg-emerald-500 text-slate-950 px-4 py-2.5 rounded-2xl shadow-xl font-bold text-xs">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <div className="flex-1 truncate">
                  <span>Code scanné : </span>
                  <span className="font-mono bg-emerald-600/30 px-1.5 py-0.5 rounded text-black font-extrabold">{lastScannedCode}</span>
                </div>
                {isContinuous && (
                  <span className="text-[10px] bg-emerald-950/20 px-2 py-0.5 rounded-full font-mono">
                    #{scanCount}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Control & Status Panel */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 shrink-0 space-y-3 z-20">
          
          {/* Manual Input Form */}
          {showManualInput ? (
            <form onSubmit={handleManualSubmit} className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  autoFocus
                  placeholder="Ex: 3182550402323 ou douchette USB"
                  value={manualCodeInput}
                  onChange={(e) => setManualCodeInput(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-sm font-mono text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Valider
                </button>
              </div>
              <div className="flex justify-between items-center text-[11px] text-slate-400">
                <span>Le pistolet scanner USB fonctionne également directement.</span>
                <button
                  type="button"
                  onClick={() => setShowManualInput(false)}
                  className="text-slate-400 hover:text-white underline cursor-pointer"
                >
                  Masquer
                </button>
              </div>
            </form>
          ) : (
            <div className="flex items-center justify-between gap-3">
              {/* Continuous Scan Toggle */}
              <label className="flex items-center gap-2 text-xs font-medium text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={isContinuous}
                  onChange={(e) => setIsContinuous(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 bg-slate-800 border-slate-700"
                />
                <span>Scan continu</span>
              </label>

              {/* Manual Input Trigger */}
              <button
                type="button"
                onClick={() => setShowManualInput(true)}
                className="text-xs font-semibold text-slate-400 hover:text-emerald-400 flex items-center gap-1.5 transition cursor-pointer"
              >
                <Keyboard className="w-3.5 h-3.5" /> Saisie manuelle
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                Fermer
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
