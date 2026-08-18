import React, { useState, useRef } from 'react';
import { 
  Upload, 
  Camera, 
  Link2, 
  Trash2, 
  Edit3, 
  Check, 
  X, 
  AlertCircle, 
  Loader2, 
  Package, 
  Image as ImageIcon 
} from 'lucide-react';
import CameraPhotoCaptureModal from './CameraPhotoCaptureModal';
import { getImageUrl } from '../api/axios';

/**
 * ProductImagePicker
 * Provides 3 distinct, robust image acquisition methods:
 * 1. "Importer une image" (File upload from device)
 * 2. "Prendre une photo" (Smartphone camera capture with live preview & rear lens)
 * 3. "Depuis une URL" (Remote image URL with load verification)
 *
 * Emits a unified output:
 * - onImageChange({ file: File | null, url: string | null, preview: string })
 */
export default function ProductImagePicker({
  imagePreview = '',
  imageFile = null,
  imageUrl = '',
  onImageChange,
  disabled = false,
}) {
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isUrlInputOpen, setIsUrlInputOpen] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [urlLoading, setUrlLoading] = useState(false);
  const [urlError, setUrlError] = useState('');
  const [urlPreviewSuccess, setUrlPreviewSuccess] = useState('');

  const fileInputRef = useRef(null);

  // Trigger standard file input
  const handleTriggerFileInput = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  // Handle local file selection
  const handleFileSelected = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type.toLowerCase())) {
      alert("Format de fichier non supporté. Veuillez choisir une image JPG, PNG ou WEBP.");
      return;
    }

    // Validate size (3MB)
    if (file.size > 3 * 1024 * 1024) {
      alert("L'image est trop volumineuse. Taille maximale : 3 Mo.");
      return;
    }

    const preview = URL.createObjectURL(file);
    setIsUrlInputOpen(false);
    setUrlError('');

    if (onImageChange) {
      onImageChange({
        file: file,
        url: '',
        preview: preview,
      });
    }

    // Reset input so same file can be re-selected if needed
    e.target.value = '';
  };

  // Handle camera photo capture
  const handleCameraCapture = (file, previewUrl) => {
    setIsUrlInputOpen(false);
    setUrlError('');

    if (onImageChange) {
      onImageChange({
        file: file,
        url: '',
        preview: previewUrl || URL.createObjectURL(file),
      });
    }
  };

  // Validate and apply URL image
  const handleVerifyAndApplyUrl = (e) => {
    if (e) e.preventDefault();
    const trimmed = urlInput.trim();
    setUrlError('');

    if (!trimmed) {
      setUrlError("Veuillez saisir une URL d'image.");
      return;
    }

    // Validate protocol
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      setUrlError("URL d'image invalide (doit commencer par https:// ou http://).");
      return;
    }

    setUrlLoading(true);

    // Test image loading
    const testImg = new Image();
    testImg.onload = () => {
      setUrlLoading(false);
      setUrlPreviewSuccess(trimmed);
      if (onImageChange) {
        onImageChange({
          file: null,
          url: trimmed,
          preview: trimmed,
        });
      }
      setIsUrlInputOpen(false);
      setUrlInput('');
    };

    testImg.onerror = () => {
      setUrlLoading(false);
      setUrlError("Impossible de charger cette image. Vérifiez que l'URL est accessible.");
    };

    testImg.src = trimmed;
  };

  // Remove image
  const handleRemoveImage = () => {
    if (onImageChange) {
      onImageChange({
        file: null,
        url: null,
        preview: '',
      });
    }
    setUrlInput('');
    setUrlError('');
    setUrlPreviewSuccess('');
    setIsUrlInputOpen(false);
  };

  // Determine current active preview source
  const resolvedPreview = imagePreview 
    ? getImageUrl(imagePreview) 
    : (imageUrl ? getImageUrl(imageUrl) : '');

  const hasImage = Boolean(resolvedPreview);

  return (
    <div className="space-y-3">
      {/* Hidden File Input for "Importer une image" */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/jpg"
        onChange={handleFileSelected}
        className="hidden"
        disabled={disabled}
      />

      {/* Camera Capture Modal */}
      <CameraPhotoCaptureModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        onCapture={handleCameraCapture}
        title="Prendre une photo du produit"
      />

      {/* SECTION A: Image is ALREADY selected -> Unified Preview & Actions */}
      {hasImage ? (
        <div className="bg-gray-50 dark:bg-slate-900/80 p-4 rounded-2xl border border-gray-200 dark:border-slate-700">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            
            {/* Image Preview Box */}
            <div className="relative w-24 h-24 sm:w-28 sm:h-28 bg-white dark:bg-slate-800 rounded-2xl border-2 border-dashed border-emerald-500/40 p-1 flex items-center justify-center overflow-hidden shrink-0 shadow-sm">
              <img
                src={resolvedPreview}
                alt="Aperçu produit"
                className="w-full h-full object-contain rounded-xl"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                  if (e.currentTarget.nextElementSibling) {
                    e.currentTarget.nextElementSibling.style.display = 'flex';
                  }
                }}
              />
              <div className="hidden w-full h-full flex-col items-center justify-center text-gray-400">
                <AlertCircle className="w-6 h-6 text-amber-500 mb-1" />
                <span className="text-[10px]">Erreur image</span>
              </div>
            </div>

            {/* Information & Action Buttons */}
            <div className="flex-1 text-center sm:text-left space-y-2 w-full">
              <div>
                <p className="text-xs font-bold text-gray-800 dark:text-gray-200">
                  {imageFile 
                    ? `Fichier : ${imageFile.name || 'Photo prise'}` 
                    : (imageUrl ? 'Image depuis une URL' : 'Image actuelle')}
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {imageFile 
                    ? `${(imageFile.size / 1024).toFixed(0)} Ko • Prête à être enregistrée` 
                    : 'Image active du produit'}
                </p>
              </div>

              {/* Action Buttons: Modifier / Supprimer */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    handleRemoveImage();
                  }}
                  className="px-3 py-1.5 bg-gray-200 dark:bg-slate-700 hover:bg-gray-300 dark:hover:bg-slate-600 text-gray-700 dark:text-gray-200 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Modifier l'image
                </button>
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="px-3 py-1.5 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-bold rounded-xl border border-rose-200 dark:border-rose-800/50 transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Supprimer l'image
                </button>
              </div>
            </div>

          </div>
        </div>
      ) : (
        /* SECTION B: NO image selected -> 3 Clear Option Cards */
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            
            {/* OPTION 1: Importer une image */}
            <button
              type="button"
              onClick={handleTriggerFileInput}
              disabled={disabled}
              className="p-3.5 bg-white dark:bg-slate-800 hover:bg-emerald-50/50 dark:hover:bg-slate-700/80 border border-gray-200 dark:border-slate-700 hover:border-emerald-500/50 rounded-2xl transition flex sm:flex-col items-center justify-start sm:justify-center gap-3 text-left sm:text-center group shadow-sm cursor-pointer"
            >
              <div className="p-2.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 rounded-xl group-hover:scale-110 transition shrink-0">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-xs font-bold text-gray-900 dark:text-white">
                  Importer une image
                </span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400">
                  JPG, PNG ou WEBP
                </span>
              </div>
            </button>

            {/* OPTION 2: Prendre une photo */}
            <button
              type="button"
              onClick={() => setIsCameraModalOpen(true)}
              disabled={disabled}
              className="p-3.5 bg-white dark:bg-slate-800 hover:bg-indigo-50/50 dark:hover:bg-slate-700/80 border border-gray-200 dark:border-slate-700 hover:border-indigo-500/50 rounded-2xl transition flex sm:flex-col items-center justify-start sm:justify-center gap-3 text-left sm:text-center group shadow-sm cursor-pointer"
            >
              <div className="p-2.5 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 rounded-xl group-hover:scale-110 transition shrink-0">
                <Camera className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-xs font-bold text-gray-900 dark:text-white">
                  Prendre une photo
                </span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400">
                  Caméra smartphone
                </span>
              </div>
            </button>

            {/* OPTION 3: Depuis une URL */}
            <button
              type="button"
              onClick={() => {
                setIsUrlInputOpen((prev) => !prev);
                setUrlError('');
              }}
              disabled={disabled}
              className={`p-3.5 bg-white dark:bg-slate-800 hover:bg-purple-50/50 dark:hover:bg-slate-700/80 border rounded-2xl transition flex sm:flex-col items-center justify-start sm:justify-center gap-3 text-left sm:text-center group shadow-sm cursor-pointer ${
                isUrlInputOpen 
                  ? 'border-purple-500 ring-2 ring-purple-500/20 bg-purple-50/30 dark:bg-purple-950/20' 
                  : 'border-gray-200 dark:border-slate-700 hover:border-purple-500/50'
              }`}
            >
              <div className="p-2.5 bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 rounded-xl group-hover:scale-110 transition shrink-0">
                <Link2 className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-xs font-bold text-gray-900 dark:text-white">
                  Depuis une URL
                </span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400">
                  Lien HTTPS direct
                </span>
              </div>
            </button>

          </div>

          {/* URL Input Dropdown Panel */}
          {isUrlInputOpen && (
            <div className="p-4 bg-gray-50 dark:bg-slate-900 rounded-2xl border border-purple-200 dark:border-purple-900/50 space-y-3 animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                  Ajouter une image depuis une URL
                </label>
                <button
                  type="button"
                  onClick={() => setIsUrlInputOpen(false)}
                  className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleVerifyAndApplyUrl} className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  autoFocus
                  placeholder="https://example.com/produit.jpg"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  className="flex-1 px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-mono text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
                <button
                  type="submit"
                  disabled={urlLoading || !urlInput.trim()}
                  className="px-5 py-2.5 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                >
                  {urlLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Vérification...
                    </>
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      Ajouter
                    </>
                  )}
                </button>
              </form>

              {urlError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {urlError}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
