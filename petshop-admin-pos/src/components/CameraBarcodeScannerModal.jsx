import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  MultiFormatReader,
  BarcodeFormat,
  DecodeHintType,
  RGBLuminanceSource,
  BinaryBitmap,
  HybridBinarizer,
} from '@zxing/library';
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
    osc.frequency.setValueAtTime(1046.5, audioCtx.currentTime); // C6 pleasant beep
    gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start();
    osc.stop(audioCtx.currentTime + 0.12);
  } catch {
    // Ignore audio autoplay restrictions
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

/**
 * Initialize ZXing MultiFormatReader with 1D/2D formats
 */
const createZxingReader = () => {
  const hints = new Map();
  hints.set(DecodeHintType.POSSIBLE_FORMATS, [
    BarcodeFormat.EAN_13,
    BarcodeFormat.EAN_8,
    BarcodeFormat.UPC_A,
    BarcodeFormat.UPC_E,
    BarcodeFormat.CODE_128,
    BarcodeFormat.CODE_39,
    BarcodeFormat.ITF,
    BarcodeFormat.QR_CODE,
  ]);
  hints.set(DecodeHintType.TRY_HARDER, true);

  const reader = new MultiFormatReader();
  reader.setHints(hints);
  return reader;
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
  const [selectedCameraIndex, setSelectedCameraIndex] = useState(0);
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

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const animationFrameIdRef = useRef(null);
  const lastFrameProcessTimeRef = useRef(0);
  const lastScanTimestampRef = useRef(0);
  const lastScannedBarcodeRef = useRef('');
  const isScanningActiveRef = useRef(false);
  const offscreenCanvasRef = useRef(null);
  const nativeDetectorRef = useRef(null);
  const zxingReaderRef = useRef(null);

  // Stop camera stream & frame decoding loop cleanly
  const stopScanner = useCallback(() => {
    isScanningActiveRef.current = false;

    if (animationFrameIdRef.current) {
      cancelAnimationFrame(animationFrameIdRef.current);
      animationFrameIdRef.current = null;
    }

    if (streamRef.current) {
      try {
        streamRef.current.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {
            // ignore
          }
        });
      } catch {
        // ignore
      }
      streamRef.current = null;
    }

    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {
        // ignore
      }
    }

    setIsTorchOn(false);
    setIsTorchSupported(false);
  }, []);

  // Handle detected barcode with duplicate cooldown & validation
  const handleDecodedText = useCallback((decodedText) => {
    if (!decodedText) return;
    const trimmed = String(decodedText).trim();
    if (!trimmed) return;

    const now = Date.now();
    const isSameAsLast = lastScannedBarcodeRef.current === trimmed;
    const timeSinceLastScan = now - lastScanTimestampRef.current;

    // Cooldown check for duplicate scans
    if (isSameAsLast && timeSinceLastScan < cooldownMs) {
      return;
    }

    lastScanTimestampRef.current = now;
    lastScannedBarcodeRef.current = trimmed;

    // Feedback: Audio + Haptic
    if (soundEnabled) {
      playScanBeep();
    }
    triggerVibration();

    setLastScannedCode(trimmed);
    setScanCount((prev) => prev + 1);

    // Trigger existing product lookup / scan handler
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

  // Decode video frame: Native BarcodeDetector (Android/Chrome) -> ZXing JS (iOS Safari/Chrome)
  const decodeVideoFrame = useCallback(async () => {
    if (!isScanningActiveRef.current || !videoRef.current) return;

    const video = videoRef.current;
    if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      if (isScanningActiveRef.current) {
        animationFrameIdRef.current = requestAnimationFrame(decodeVideoFrame);
      }
      return;
    }

    const now = performance.now();
    // Throttle frame decoding to ~14-16 fps (every 65ms) for battery efficiency
    if (now - lastFrameProcessTimeRef.current < 65) {
      if (isScanningActiveRef.current) {
        animationFrameIdRef.current = requestAnimationFrame(decodeVideoFrame);
      }
      return;
    }
    lastFrameProcessTimeRef.current = now;

    let detected = false;

    // Strategy A: Native BarcodeDetector if available and supports 1D barcodes
    if (nativeDetectorRef.current) {
      try {
        const barcodes = await nativeDetectorRef.current.detect(video);
        if (barcodes && barcodes.length > 0) {
          const rawValue = barcodes[0].rawValue || barcodes[0].displayValue;
          if (rawValue) {
            handleDecodedText(rawValue);
            detected = true;
          }
        }
      } catch {
        // Fallback to ZXing on next frame if native fails
      }
    }

    // Strategy B: ZXing MultiFormatReader (iOS Safari, Firefox, or when native detector misses)
    if (!detected && zxingReaderRef.current) {
      try {
        const width = video.videoWidth;
        const height = video.videoHeight;

        if (!offscreenCanvasRef.current) {
          offscreenCanvasRef.current = document.createElement('canvas');
        }
        const canvas = offscreenCanvasRef.current;
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (ctx) {
          ctx.drawImage(video, 0, 0, width, height);
          const imageData = ctx.getImageData(0, 0, width, height);
          const luminanceSource = new RGBLuminanceSource(imageData.data, width, height);
          const binaryBitmap = new BinaryBitmap(new HybridBinarizer(luminanceSource));
          const result = zxingReaderRef.current.decode(binaryBitmap);

          if (result && result.getText()) {
            handleDecodedText(result.getText());
            detected = true;
          }
        }
      } catch {
        // NotFoundException is normal when no barcode is in current frame
      }
    }

    if (isScanningActiveRef.current) {
      animationFrameIdRef.current = requestAnimationFrame(decodeVideoFrame);
    }
  }, [handleDecodedText]);

  // Start scanner with camera stream and initialize decoders
  const startScanner = useCallback(async (cameraIndex = 0) => {
    if (!isOpen) return;

    setScannerState('initializing');
    setErrorMessage('');
    setErrorDetails('');
    setIsTorchOn(false);
    setIsTorchSupported(false);

    // 1. Check secure context (HTTPS / localhost)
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
        setErrorDetails("Sur smartphone / iOS, Safari et Chrome exigent une connexion HTTPS pour autoriser la caméra.");
        setShowManualInput(true);
        return;
      }
    }

    try {
      stopScanner();

      // 2. Initialize ZXing reader (iOS/Universal fallback)
      if (!zxingReaderRef.current) {
        zxingReaderRef.current = createZxingReader();
      }

      // 3. Test for usable Native BarcodeDetector (Android Chrome / Edge)
      nativeDetectorRef.current = null;
      if (typeof window !== 'undefined' && 'BarcodeDetector' in window) {
        try {
          const supportedFormats = await window.BarcodeDetector.getSupportedFormats();
          const has1D = supportedFormats.some((fmt) => 
            ['ean_13', 'ean-13', 'upc_a', 'code_128'].includes(String(fmt).toLowerCase())
          );
          if (has1D) {
            nativeDetectorRef.current = new window.BarcodeDetector({
              formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128', 'code_39', 'qr_code', 'itf']
            });
          }
        } catch {
          // Native detector not usable for 1D barcodes
        }
      }

      // 4. Enumerate camera devices
      let videoDevices = [];
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        videoDevices = devices.filter((d) => d.kind === 'videoinput');
        setCameras(videoDevices);
      } catch (enumErr) {
        console.warn('Camera enumeration note:', enumErr);
      }

      // 5. Select constraints (rear camera priority)
      const constraintsList = [];

      if (videoDevices.length > 0 && cameraIndex < videoDevices.length) {
        constraintsList.push({
          video: {
            deviceId: { exact: videoDevices[cameraIndex].deviceId },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      }

      // Environment / back lens preferred
      constraintsList.push({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      // User / front lens fallback
      constraintsList.push({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      // Generic video constraint
      constraintsList.push({
        video: true,
        audio: false,
      });

      let stream = null;
      let lastErr = null;

      for (const constraints of constraintsList) {
        try {
          stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (stream) break;
        } catch (attemptErr) {
          lastErr = attemptErr;
        }
      }

      if (!stream) {
        throw lastErr || new Error("Impossible d'accéder au capteur vidéo.");
      }

      streamRef.current = stream;

      // 6. Attach to video element
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true'); // Critical for iOS Safari
        videoRef.current.setAttribute('autoplay', 'true');
        videoRef.current.setAttribute('muted', 'true');

        await videoRef.current.play().catch(() => {});
      }

      // 7. Check torch / flashlight support
      try {
        const track = stream.getVideoTracks()[0];
        if (track && typeof track.getCapabilities === 'function') {
          const capabilities = track.getCapabilities();
          if (capabilities.torch) {
            setIsTorchSupported(true);
          }
        }
      } catch {
        // Torch capability check
      }

      // 8. Start frame decoding loop
      isScanningActiveRef.current = true;
      setScannerState('running');
      animationFrameIdRef.current = requestAnimationFrame(decodeVideoFrame);

    } catch (err) {
      console.error('Camera Scanner Error:', err);
      const errStr = err?.toString() || '';

      if (errStr.includes('NotAllowedError') || errStr.includes('Permission denied') || errStr.includes('permission')) {
        setScannerState('permission_denied');
        setErrorMessage("Accès à la caméra refusé.");
        setErrorDetails("Autorisez l'accès à la caméra dans les paramètres de Safari / Chrome pour utiliser le scan.");
      } else if (errStr.includes('NotFoundError') || errStr.includes('DevicesNotFoundError') || errStr.includes('Requested device not found')) {
        setScannerState('no_camera');
        setErrorMessage("Aucune caméra détectée sur cet appareil.");
        setErrorDetails("Cet ordinateur ou appareil ne dispose pas de webcam connectée. Vous pouvez utiliser la douchette scanner USB ou la saisie manuelle.");
        setShowManualInput(true);
      } else if (errStr.includes('NotReadableError') || errStr.includes('TrackStartError')) {
        setScannerState('error');
        setErrorMessage("La caméra est déjà utilisée par une autre application.");
        setErrorDetails("Fermez les autres applications utilisant la caméra puis réessayez.");
      } else {
        setScannerState('error');
        setErrorMessage("Impossible d'ouvrir la caméra.");
        setErrorDetails(!isSecure 
          ? "Sur smartphone / iOS, l'accès à la caméra requiert une connexion HTTPS."
          : "Vérifiez les autorisations de caméra dans votre navigateur."
        );
        setShowManualInput(true);
      }
    }
  }, [isOpen, stopScanner, decodeVideoFrame]);

  // Toggle torch / flashlight
  const handleToggleTorch = async () => {
    if (!streamRef.current || !isTorchSupported) return;
    try {
      const track = streamRef.current.getVideoTracks()[0];
      const nextState = !isTorchOn;
      await track.applyConstraints({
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
    const nextIndex = (selectedCameraIndex + 1) % cameras.length;
    setSelectedCameraIndex(nextIndex);
    await startScanner(nextIndex);
  };

  // Manual code submission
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
        startScanner(selectedCameraIndex);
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
  }, [isOpen, startScanner, stopScanner, selectedCameraIndex]);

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
                {scannerState === 'running' ? 'Caméra smartphone active' : 'Scanner de code-barres'}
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

            {/* Flashlight toggle */}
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

            {/* Camera Switch */}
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
          
          {/* Direct HTML5 Video Element with iOS Safari playsinline support */}
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />

          {/* Scanning Overlay Visual (Reticle & Laser Beam) */}
          {scannerState === 'running' && (
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
              {/* Semi-transparent vignette */}
              <div className="absolute inset-0 bg-black/30" />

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
              <p className="text-xs text-slate-400 max-w-xs">Initialisation du capteur vidéo et du décodeur...</p>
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
                {errorDetails || "Autorisez l'accès à la caméra dans les paramètres de Safari / Chrome pour utiliser le scan."}
              </p>
              <button
                type="button"
                onClick={() => startScanner(selectedCameraIndex)}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer mt-1"
              >
                <RefreshCw className="w-4 h-4" /> Réessayer
              </button>
            </div>
          )}

          {/* No Camera Detected State */}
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
                  onClick={() => startScanner(selectedCameraIndex)}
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
                  onClick={() => startScanner(selectedCameraIndex)}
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
