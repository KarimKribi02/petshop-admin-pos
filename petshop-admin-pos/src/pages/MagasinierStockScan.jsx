import { useState, useCallback, useEffect, useRef } from 'react';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { useAuth } from '../context/AuthContext';
import axios, { getImageUrl } from '../api/axios';
import CameraBarcodeScannerModal from '../components/CameraBarcodeScannerModal';
import { 
  Barcode, 
  PackagePlus, 
  CheckCircle2, 
  AlertTriangle, 
  Search, 
  Loader2,
  Truck,
  FileText,
  Store,
  Camera,
  Plus,
  Minus
} from 'lucide-react';

export default function MagasinierStockScan() {
  const { user } = useAuth();
  const searchInputRef = useRef(null);
  const [barcodeInput, setBarcodeInput] = useState('');
  const [scannedProduct, setScannedProduct] = useState(null);
  const [quantityToAdd, setQuantityToAdd] = useState(1);
  const [unitType, setUnitType] = useState('PIECE'); // 'PIECE' or 'WEIGHT'
  const [supplierId, setSupplierId] = useState('');
  const [blNumber, setBlNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [suppliers, setSuppliers] = useState([]);
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // Auto-focus on input upon load
  useEffect(() => {
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, []);

  // Fetch Suppliers List for Dropdown
  useEffect(() => {
    const fetchSuppliers = async () => {
      try {
        const res = await axios.get('/suppliers/list');
        setSuppliers(res.data?.data || res.data || []);
      } catch (err) {
        console.error('Error fetching suppliers list:', err);
      }
    };
    fetchSuppliers();
  }, []);

  // 1. Fetch Product details from API when barcode is scanned or entered manually
  const fetchProduct = async (code) => {
    if (!code) return;
    setLoading(true);
    setFeedback({ type: '', message: '' });

    try {
      const response = await axios.get(`/stock/barcode/${code}`);
      if (response.data.status === 'not_found' || !response.data.data) {
        setScannedProduct(null);
        setFeedback({
          type: 'error',
          message: response.data.message || `Aucun produit trouvé avec le code: ${code}`,
        });
      } else {
        const prod = response.data.data;
        setScannedProduct(prod);
        setBarcodeInput(code);
        setQuantityToAdd(1);
        setUnitType(prod.unit_type || 'PIECE');
      }
    } catch (err) {
      setScannedProduct(null);
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || `Aucun produit trouvé avec le code: ${code}`,
      });
    } finally {
      setLoading(false);
    }
  };

  // 2. Global Scanner Hardware Listener (Auto-triggers on Scanner "BIP")
  const handleHardwareScan = useCallback((scannedBarcode) => {
    fetchProduct(scannedBarcode);
  }, []);

  useBarcodeScanner(handleHardwareScan);

  // 3. Submit Scan-In Stock Entry to Backend (MySQL DB Transaction)
  const handleStockSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!scannedProduct || Number(quantityToAdd) <= 0) return;

    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      const response = await axios.post('/stock/scan-in', {
        barcode: scannedProduct.barcode,
        quantity: parseFloat(quantityToAdd),
        unit_type: unitType,
        supplier_id: supplierId || null,
        bl_number: blNumber || null,
        notes: notes || 'Entrée de stock via Magasinier Mobile App',
      });

      const updatedProduct = response.data.data?.product || response.data.data;

      // Update Local State with New Stock Quantity
      setScannedProduct((prev) => ({
        ...prev,
        ...updatedProduct,
      }));
      setFeedback({
        type: 'success',
        message: `+${quantityToAdd} ${unitType === 'WEIGHT' ? 'kg' : 'unités'} ajoutées avec succès! Nouveau stock: ${updatedProduct?.stock_quantity ?? (scannedProduct.stock_quantity + Number(quantityToAdd))}`,
      });

      // Reset Form fields for next scan and refocus search
      setNotes('');
      setBlNumber('');
      setQuantityToAdd(1);
      setTimeout(() => {
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        }
      }, 300);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Erreur lors de la mise à jour du stock.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Quick Quantity Presets Helper
  const handleQuickAddQty = (val) => {
    setQuantityToAdd((prev) => Math.max(1, (Number(prev) || 0) + val));
  };

  return (
    <div className="p-3 sm:p-6 max-w-5xl mx-auto space-y-4 sm:space-y-6 pb-28 md:pb-6">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-white dark:bg-slate-800 p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2.5">
            <PackagePlus className="w-7 h-7 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>Entrée de Stock (Magasinier)</span>
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm mt-0.5">
            Scannez le code-barres pour ajuster et enregistrer les entrées de stock.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          {user?.store && (
            <div className="flex items-center gap-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 px-3 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800 font-bold text-xs">
              <Store className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              <span>Magasin: <strong>{user.store.name} ({user.store.code})</strong></span>
            </div>
          )}
          <div className="flex items-center gap-1.5 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-3 py-1.5 rounded-xl border border-blue-100 dark:border-blue-900/40 font-medium text-xs">
            <Barcode className="w-4 h-4 animate-pulse" />
            <span>Scanner Matériel Actif ⚡</span>
          </div>
        </div>
      </div>

      {/* Barcode Search, Camera Scanner Integration & Alerts */}
      <div className="bg-white dark:bg-slate-800 p-4 sm:p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 space-y-3">
        <form 
          onSubmit={(e) => { e.preventDefault(); fetchProduct(barcodeInput); }} 
          className="flex flex-col sm:flex-row gap-2.5"
        >
          {/* Touch-Friendly Code-barres Input with embedded search icon */}
          <div className="relative flex-1">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Scanner ou saisir un Code-Barres..."
              value={barcodeInput}
              onChange={(e) => setBarcodeInput(e.target.value)}
              className="w-full pl-12 pr-12 h-14 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-blue-500 font-mono text-base text-gray-900 dark:text-white transition"
            />
            {barcodeInput && (
              <button
                type="button"
                onClick={() => { setBarcodeInput(''); searchInputRef.current?.focus(); }}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 p-1"
              >
                ✕
              </button>
            )}
          </div>

          <div className="flex gap-2">
            {/* Direct Camera Scanner Trigger Button (44px+ touch target) */}
            <button
              type="button"
              onClick={() => setIsCameraScannerOpen(true)}
              className="flex-1 sm:flex-initial h-14 px-4 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-xl font-bold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer text-sm"
              title="Scanner avec la caméra du smartphone"
            >
              <Camera className="w-5 h-5 text-emerald-200 shrink-0" />
              <span>Caméra</span>
            </button>

            <button
              type="submit"
              disabled={loading}
              className="h-14 px-6 bg-slate-900 dark:bg-indigo-600 hover:bg-black dark:hover:bg-indigo-500 text-white rounded-xl font-bold flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer text-sm shrink-0"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Rechercher'}
            </button>
          </div>
        </form>

        {/* Global Feedback Alert Toast */}
        {feedback.message && (
          <div className={`p-3.5 rounded-xl flex items-start gap-3 text-sm font-medium animate-in fade-in duration-150 ${
            feedback.type === 'success' 
              ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900/40' 
              : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-900/40'
          }`}>
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            )}
            <div>{feedback.message}</div>
          </div>
        )}
      </div>

      {/* Scanned Product Info & Stock Add Form */}
      {scannedProduct && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 overflow-hidden grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-100 dark:divide-slate-700">
          
          {/* Left Column: Product Details & Live Stock Badge */}
          <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 bg-gray-50/50 dark:bg-slate-900/50">
            <div className="flex items-start gap-3.5">
              <div className="w-16 h-16 rounded-xl bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                {getImageUrl(scannedProduct.image || scannedProduct.image_url) ? (
                  <img 
                    src={getImageUrl(scannedProduct.image || scannedProduct.image_url)} 
                    alt={scannedProduct.title} 
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      if (e.currentTarget.nextElementSibling) {
                        e.currentTarget.nextElementSibling.style.display = 'block';
                      }
                    }}
                  />
                ) : null}
                <PackagePlus 
                  className={`w-8 h-8 text-blue-400 ${getImageUrl(scannedProduct.image || scannedProduct.image_url) ? 'hidden' : 'block'}`} 
                />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 bg-blue-100/70 dark:bg-blue-950/70 px-2.5 py-0.5 rounded-full">
                  {scannedProduct.category?.name || 'Général'}
                </span>
                <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white mt-1 truncate">{scannedProduct.title}</h2>
                <p className="text-xs font-mono text-gray-500 dark:text-gray-400 mt-0.5">Code-barres: {scannedProduct.barcode}</p>
              </div>
            </div>

            {/* Live Stock Counter Widget */}
            <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-gray-200 dark:border-slate-700 shadow-xs space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                  Stock actuel {user?.store ? `(${user.store.code || user.store.name})` : 'Magasin'}
                </span>
                {scannedProduct.stock_quantity <= scannedProduct.min_stock_alert && (
                  <span className="flex items-center gap-1 text-[11px] font-semibold bg-amber-100 text-amber-800 px-2 py-0.5 rounded-md">
                    <AlertTriangle className="w-3 h-3" /> Stock Bas
                  </span>
                )}
              </div>

              <div className="flex items-baseline justify-between">
                <span className={`text-3xl sm:text-4xl font-black ${
                  (scannedProduct.store_stock_quantity !== undefined ? scannedProduct.store_stock_quantity : scannedProduct.stock_quantity) <= scannedProduct.min_stock_alert 
                    ? 'text-amber-500' 
                    : 'text-gray-900 dark:text-white'
                }`}>
                  {scannedProduct.store_stock_quantity !== undefined ? scannedProduct.store_stock_quantity : scannedProduct.stock_quantity} <span className="text-xs sm:text-sm font-normal text-gray-500 dark:text-gray-400">{scannedProduct.unit_type === 'WEIGHT' ? 'kg' : 'unités'}</span>
                </span>
                
                {scannedProduct.store_stock_quantity !== undefined && (
                  <span className="text-[11px] font-bold text-slate-500 bg-slate-100 dark:bg-slate-700 px-2.5 py-1 rounded-lg">
                    Global: {scannedProduct.stock_quantity}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-gray-200 dark:border-slate-700">
                <span className="text-gray-400 block text-[10px] uppercase font-bold">Prix d'Achat</span>
                <span className="font-bold text-sm text-gray-900 dark:text-white">{scannedProduct.price_buy} DH</span>
              </div>
              <div className="bg-white dark:bg-slate-800 p-3 rounded-xl border border-gray-200 dark:border-slate-700">
                <span className="text-gray-400 block text-[10px] uppercase font-bold">Prix Vente POS</span>
                <span className="font-bold text-sm text-gray-900 dark:text-white">{scannedProduct.price_sell} DH</span>
              </div>
            </div>
          </div>

          {/* Right Column: Single-Handed Mobile Restock Form */}
          <div className="p-4 sm:p-6">
            <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
              <PackagePlus className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              Ajouter au Stock
            </h3>

            <form onSubmit={handleStockSubmit} className="space-y-4">
              
              {/* Unit Selector Segmented Touch Pills */}
              <div>
                <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1.5">
                  Unité de Gestion
                </label>
                <div className="flex bg-gray-100 dark:bg-slate-900 p-1 rounded-xl border border-gray-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setUnitType('PIECE')}
                    className={`flex-1 py-2.5 text-xs font-bold rounded-lg transition ${
                      unitType === 'PIECE'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    📦 PIÈCE
                  </button>
                  <button
                    type="button"
                    onClick={() => setUnitType('WEIGHT')}
                    className={`flex-1 py-2.5 text-xs font-bold rounded-lg transition ${
                      unitType === 'WEIGHT'
                        ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-xs'
                        : 'text-gray-500 dark:text-gray-400'
                    }`}
                  >
                    ⚖️ KG / VRAC
                  </button>
                </div>
              </div>

              {/* Quantity Input with Touch Increments */}
              <div>
                <div className="flex justify-between items-center mb-1.5">
                  <label className="block text-xs font-bold uppercase text-gray-700 dark:text-gray-300">
                    Quantité à Ajouter (+) *
                  </label>
                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                    {unitType === 'WEIGHT' ? 'Poids en KG' : 'Nombre de Pièces'}
                  </span>
                </div>

                <div className="flex gap-2 items-center">
                  <button
                    type="button"
                    onClick={() => handleQuickAddQty(-1)}
                    className="w-12 h-14 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 text-gray-800 dark:text-white font-black text-xl rounded-xl flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition"
                  >
                    <Minus className="w-5 h-5" />
                  </button>
                  
                  <input
                    type="number"
                    step={unitType === 'WEIGHT' ? '0.01' : '1'}
                    min="0.01"
                    inputMode="decimal"
                    required
                    value={quantityToAdd}
                    onChange={(e) => setQuantityToAdd(e.target.value)}
                    className="w-full h-14 px-4 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl focus:ring-2 focus:ring-blue-500 font-extrabold text-xl text-center text-gray-900 dark:text-white"
                  />

                  <button
                    type="button"
                    onClick={() => handleQuickAddQty(1)}
                    className="w-12 h-14 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 text-gray-800 dark:text-white font-black text-xl rounded-xl flex items-center justify-center shrink-0 cursor-pointer active:scale-95 transition"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>

                {/* Quick Add Pills */}
                <div className="flex gap-1.5 mt-2 overflow-x-auto pb-1">
                  {[1, 5, 10, 25, 50].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => handleQuickAddQty(num)}
                      className="px-3 py-1.5 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-bold rounded-lg border border-blue-200 dark:border-blue-800 shrink-0 cursor-pointer active:scale-95 transition"
                    >
                      +{num}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fournisseur Dropdown */}
              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  Fournisseur (Optionnel)
                </label>
                <select
                  value={supplierId}
                  onChange={(e) => setSupplierId(e.target.value)}
                  className="w-full h-12 px-3 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl focus:ring-2 focus:ring-blue-500 text-base text-gray-800 dark:text-white font-medium"
                >
                  <option value="">Sélectionner un fournisseur</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.company_name} {s.contact_name ? `(${s.contact_name})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {/* N° Bon de Livraison (BL) */}
              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 dark:text-gray-300 mb-1 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                  N° Bon de Livraison (BL)
                </label>
                <input
                  type="text"
                  placeholder="Ex: BL-2026-99"
                  value={blNumber}
                  onChange={(e) => setBlNumber(e.target.value)}
                  className="w-full h-12 px-3 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl focus:ring-2 focus:ring-blue-500 text-base font-mono text-gray-800 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-700 dark:text-gray-300 mb-1">
                  Remarques (Optionnel)
                </label>
                <textarea
                  rows="2"
                  placeholder="Ex: Arrivage carton / sachet d'alimentation..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-3 border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-xl focus:ring-2 focus:ring-blue-500 text-base text-gray-800 dark:text-white resize-none"
                />
              </div>

              {/* Sticky / Full Width Primary Submit CTA */}
              <div className="sm:static fixed bottom-14 left-0 right-0 p-3 sm:p-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 sm:border-0 z-30">
                <button
                  type="submit"
                  disabled={submitting || Number(quantityToAdd) <= 0}
                  className="w-full h-14 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-extrabold rounded-xl text-base transition shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Enregistrement...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      Enregistrer l'entrée (+ Stock)
                    </>
                  )}
                </button>
              </div>

            </form>
          </div>

        </div>
      )}

      {/* Smartphone Camera Barcode Scanner Modal */}
      <CameraBarcodeScannerModal
        isOpen={isCameraScannerOpen}
        onClose={() => setIsCameraScannerOpen(false)}
        onScan={(code) => {
          fetchProduct(code);
        }}
        title="Entrée Stock - Scanner un produit"
        continuous={false}
      />

    </div>
  );
}

