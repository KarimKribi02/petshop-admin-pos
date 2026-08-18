import React, { useEffect, useRef, useState, useCallback } from 'react';
import { 
  X, 
  Camera, 
  RotateCw, 
  Flashlight, 
  Check, 
  RefreshCw, 
  AlertCircle, 
  ShieldAlert,
  Image as ImageIcon
} from 'lucide-react';

export default function CameraPhotoCaptureModal({
  isOpen,
  onClose,
  onCapture,
  title = 'Prendre une photo du produit',
}) {
  const [stream, setStream] = useState(null);
  const [cameras, setCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState(null);
  const [isTorchSupported, setIsTorchSupported] = useState(false);
  const [isTorchOn, setIsTorchOn] = useState(false);
  const [capturedPhotoUrl, setCapturedPhotoUrl] = useState(null);
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [cameraState, setCameraState] = useState('initializing'); // 'initializing' | 'streaming' | 'captured' | 'permission_denied' | 'error'
  const [errorMessage, setErrorMessage] = useState('');
  const [errorDetails, setErrorDetails] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  // Stop camera tracks and clean up
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStream(null);
    setIsTorchOn(false);
    setIsTorchSupported(false);
  }, []);

  // Discover connected cameras
  const discoverCameras = useCallback(async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.enumerateDevices) {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter((d) => d.kind === 'videoinput');
        setCameras(videoDevices);
        return videoDevices;
      }
    } catch (err) {
      console.warn('Could not enumerate cameras:', err);
    }
    return [];
  }, []);

  // Start camera stream
  const startCamera = useCallback(async (forcedDeviceId = null) => {
    stopCamera();
    setCameraState('initializing');
    setErrorMessage('');
    setErrorDetails('');
    setCapturedPhotoUrl(null);
    setCapturedBlob(null);

    const isSecure = typeof window !== 'undefined' && (
      window.isSecureContext || 
      window.location.hostname === 'localhost' || 
      window.location.hostname === '127.0.0.1' ||
      window.location.protocol === 'https:'
    );

    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (!isSecure) {
        setCameraState('error');
        setErrorMessage("L'accès à la caméra requiert une connexion HTTPS sécurisée.");
        setErrorDetails("Sur smartphone / réseau local, ouvrez le site via https:// ou configurez l'origine autorisée.");
        return;
      }
      setCameraState('error');
      setErrorMessage("La caméra n'est pas prise en charge par ce navigateur.");
      return;
    }

    try {
      const devices = await discoverCameras();
      
      let constraints = {
        video: {
          width: { ideal: 1920, max: 2560 },
          height: { ideal: 1080, max: 1440 },
        },
        audio: false,
      };

      if (forcedDeviceId) {
        constraints.video.deviceId = { exact: forcedDeviceId };
      } else if (devices && devices.length > 0) {
        // Try to pick rear / environment camera first
        const backCamera = devices.find(
          (d) => d.label.toLowerCase().includes('back') || 
                 d.label.toLowerCase().includes('rear') || 
                 d.label.toLowerCase().includes('arrière') ||
                 d.label.toLowerCase().includes('environment')
        );
        if (backCamera) {
          constraints.video.deviceId = { exact: backCamera.id };
          setSelectedCameraId(backCamera.id);
        } else {
          constraints.video.facingMode = { ideal: 'environment' };
        }
      } else {
        constraints.video.facingMode = { ideal: 'environment' };
      }

      let mediaStream = null;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (firstErr) {
        console.warn('Initial camera constraint failed, retrying with generic constraints:', firstErr);
        // Fallback to generic video
        mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }

      streamRef.current = mediaStream;
      setStream(mediaStream);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
      }

      // Check for torch capability
      const videoTrack = mediaStream.getVideoTracks()[0];
      if (videoTrack && typeof videoTrack.getCapabilities === 'function') {
        const capabilities = videoTrack.getCapabilities();
        if (capabilities.torch) {
          setIsTorchSupported(true);
        }
      }

      setCameraState('streaming');

    } catch (err) {
      console.error('getUserMedia error:', err);
      const errStr = err?.toString() || '';

      if (errStr.includes('NotAllowedError') || errStr.includes('Permission denied') || errStr.includes('permission')) {
        setCameraState('permission_denied');
        setErrorMessage("Accès à la caméra refusé");
        setErrorDetails("Autorisez l'accès à la caméra dans les paramètres de votre navigateur.");
      } else if (errStr.includes('NotFoundError') || errStr.includes('DevicesNotFoundError')) {
        setCameraState('error');
        setErrorMessage("Aucune caméra détectée");
        setErrorDetails("Vérifiez qu'une caméra ou webcam est bien connectée à cet appareil.");
      } else {
        setCameraState('error');
        setErrorMessage("Impossible d'accéder à la caméra");
        setErrorDetails("Vérifiez que la caméra n'est pas utilisée par une autre application.");
      }
    }
  }, [stopCamera, discoverCameras]);

  // Capture frame from video to Canvas and create JPEG File
  const handleTakePhoto = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;

    const videoWidth = video.videoWidth || 1280;
    const videoHeight = video.videoHeight || 720;

    const canvas = document.createElement('canvas');
    canvas.width = videoWidth;
    canvas.height = videoHeight;

    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, videoWidth, videoHeight);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const previewUrl = URL.createObjectURL(blob);
      setCapturedBlob(blob);
      setCapturedPhotoUrl(previewUrl);
      setCameraState('captured');
      // Pause stream while in review mode
      stopCamera();
    }, 'image/jpeg', 0.92);
  };

  // Re-take photo (restart camera)
  const handleRetake = () => {
    if (capturedPhotoUrl) {
      URL.revokeObjectURL(capturedPhotoUrl);
    }
    setCapturedPhotoUrl(null);
    setCapturedBlob(null);
    startCamera(selectedCameraId);
  };

  // Use captured photo
  const handleUsePhoto = () => {
    if (!capturedBlob) return;
    const filename = `photo_produit_${Date.now()}.jpg`;
    const file = new File([capturedBlob], filename, { type: 'image/jpeg' });
    
    if (onCapture) {
      onCapture(file, capturedPhotoUrl);
    }

    stopCamera();
    onClose();
  };

  // Switch between cameras
  const handleSwitchCamera = async () => {
    if (cameras.length <= 1) return;
    const currentIndex = cameras.findIndex((c) => c.deviceId === selectedCameraId || c.id === selectedCameraId);
    const nextIndex = (currentIndex + 1) % cameras.length;
    const nextCamera = cameras[nextIndex];
    setSelectedCameraId(nextCamera.deviceId || nextCamera.id);
    await startCamera(nextCamera.deviceId || nextCamera.id);
  };

  // Toggle torch / flash
  const handleToggleTorch = async () => {
    if (!streamRef.current || !isTorchSupported) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;

    try {
      const nextState = !isTorchOn;
      await track.applyConstraints({
        advanced: [{ torch: nextState }],
      });
      setIsTorchOn(nextState);
    } catch (err) {
      console.warn('Could not toggle torch:', err);
    }
  };

  // Handle modal close
  const handleClose = () => {
    if (capturedPhotoUrl) {
      URL.revokeObjectURL(capturedPhotoUrl);
    }
    stopCamera();
    onClose();
  };

  // Lifecycle
  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        startCamera();
      }, 100);
      return () => {
        clearTimeout(timer);
        stopCamera();
      };
    } else {
      stopCamera();
      setCapturedPhotoUrl(null);
      setCapturedBlob(null);
    }
  }, [isOpen, startCamera, stopCamera]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 md:p-4 bg-black/85 backdrop-blur-sm animate-in fade-in duration-200">
      
      {/* Modal Container: Fullscreen on mobile (100dvh), rounded card on desktop */}
      <div className="relative w-full h-[100dvh] md:h-auto md:max-h-[90vh] md:max-w-lg bg-slate-950 text-white md:rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-800">
        
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900/90 backdrop-blur-md border-b border-slate-800 shrink-0 z-20">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">{title}</h2>
              <p className="text-xs text-slate-400">
                {cameraState === 'captured' ? 'Aperçu de la photo' : 'Cadrez le produit'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Flashlight button */}
            {isTorchSupported && cameraState === 'streaming' && (
              <button
                type="button"
                onClick={handleToggleTorch}
                title="Lampe torche"
                className={`p-2 rounded-xl transition cursor-pointer ${
                  isTorchOn 
                    ? 'bg-amber-500/30 text-amber-300 ring-2 ring-amber-400/50' 
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Flashlight className="w-5 h-5" />
              </button>
            )}

            {/* Switch camera button */}
            {cameras.length > 1 && cameraState === 'streaming' && (
              <button
                type="button"
                onClick={handleSwitchCamera}
                title="Changer de caméra"
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition cursor-pointer"
              >
                <RotateCw className="w-5 h-5" />
              </button>
            )}

            {/* Close button */}
            <button
              type="button"
              onClick={handleClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-rose-500/20 hover:text-rose-300 rounded-xl transition ml-1 cursor-pointer"
              aria-label="Fermer"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>

        {/* Viewport: Live Stream or Captured Photo */}
        <div className="relative flex-1 bg-black flex items-center justify-center overflow-hidden min-h-[320px]">
          
          {/* Live Video Preview */}
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            className={`w-full h-full object-cover ${cameraState === 'streaming' ? 'block' : 'hidden'}`}
          />

          {/* Captured Photo Preview */}
          {cameraState === 'captured' && capturedPhotoUrl && (
            <div className="relative w-full h-full flex items-center justify-center p-4 bg-slate-950">
              <img
                src={capturedPhotoUrl}
                alt="Aperçu photo"
                className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl border border-slate-700"
              />
            </div>
          )}

          {/* Camera Frame Guide (Reticle) while streaming */}
          {cameraState === 'streaming' && (
            <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center p-6">
              <div className="w-[85%] max-w-[340px] aspect-square rounded-3xl border-2 border-dashed border-white/40 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] flex items-center justify-center">
                <span className="text-[11px] font-medium text-white/80 bg-black/60 px-3 py-1 rounded-full">
                  Centrez le produit
                </span>
              </div>
            </div>
          )}

          {/* Initializing State */}
          {cameraState === 'initializing' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950/90 text-center p-6">
              <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin" />
              <p className="text-sm font-semibold text-slate-200">Démarrage de la caméra...</p>
              <p className="text-xs text-slate-400 max-w-xs">Connexion au capteur photo arrière...</p>
            </div>
          )}

          {/* Permission Denied State */}
          {cameraState === 'permission_denied' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950 text-center p-6">
              <div className="p-4 bg-rose-500/20 text-rose-400 rounded-2xl">
                <ShieldAlert className="w-10 h-10" />
              </div>
              <h3 className="text-base font-bold text-white">{errorMessage}</h3>
              <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                {errorDetails || "Autorisez l'accès à la caméra dans les paramètres de votre navigateur."}
              </p>
              <button
                type="button"
                onClick={() => startCamera(selectedCameraId)}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer mt-1"
              >
                <RefreshCw className="w-4 h-4" /> Réessayer
              </button>
            </div>
          )}

          {/* Generic Error State */}
          {cameraState === 'error' && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950 text-center p-6">
              <div className="p-4 bg-amber-500/20 text-amber-400 rounded-2xl">
                <AlertCircle className="w-10 h-10" />
              </div>
              <h3 className="text-base font-bold text-white">{errorMessage || "Impossible d'accéder à la caméra"}</h3>
              <p className="text-xs text-slate-300 max-w-xs leading-relaxed">
                {errorDetails || "Vérifiez que votre navigateur dispose de l'autorisation d'utiliser la caméra."}
              </p>
              <button
                type="button"
                onClick={() => startCamera(selectedCameraId)}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl flex items-center gap-2 shadow-lg transition cursor-pointer mt-1"
              >
                <RefreshCw className="w-4 h-4" /> Réessayer
              </button>
            </div>
          )}
        </div>

        {/* Bottom Actions Bar */}
        <div className="p-4 bg-slate-900 border-t border-slate-800 shrink-0 z-20">
          {cameraState === 'captured' ? (
            /* Review Captured Photo Controls */
            <div className="flex gap-3">
              <button
                type="button"
                onClick={handleRetake}
                className="flex-1 py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-bold rounded-xl flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <RotateCw className="w-4 h-4" /> Reprendre
              </button>
              <button
                type="button"
                onClick={handleUsePhoto}
                className="flex-1 py-3 px-4 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-xl flex items-center justify-center gap-2 shadow-lg shadow-emerald-900/30 transition cursor-pointer"
              >
                <Check className="w-4 h-4" /> Utiliser cette photo
              </button>
            </div>
          ) : (
            /* Live Camera Capture Trigger Button */
            <div className="flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={handleClose}
                className="px-4 py-2.5 text-xs font-semibold text-slate-400 hover:text-slate-200 transition cursor-pointer"
              >
                Annuler
              </button>

              {/* Shutter Button */}
              <button
                type="button"
                disabled={cameraState !== 'streaming'}
                onClick={handleTakePhoto}
                className="w-16 h-16 rounded-full bg-white text-slate-950 p-1.5 flex items-center justify-center shadow-2xl ring-4 ring-emerald-500/40 hover:scale-105 active:scale-95 disabled:opacity-40 disabled:pointer-events-none transition cursor-pointer"
                title="Prendre la photo"
                aria-label="Prendre la photo"
              >
                <div className="w-full h-full rounded-full border-2 border-slate-900 bg-emerald-500 flex items-center justify-center">
                  <Camera className="w-6 h-6 text-white" />
                </div>
              </button>

              <div className="w-16 text-right">
                {cameras.length > 1 && (
                  <button
                    type="button"
                    onClick={handleSwitchCamera}
                    className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-slate-800 transition cursor-pointer"
                    title="Changer de caméra"
                  >
                    <RotateCw className="w-5 h-5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
