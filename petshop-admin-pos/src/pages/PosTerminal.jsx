import React, { useState, useEffect, useCallback } from 'react';
import axios, { getImageUrl } from '../api/axios';
import PosReceipt from '../components/PosReceipt';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import { useAuth } from '../context/AuthContext';
import CameraBarcodeScannerModal from '../components/CameraBarcodeScannerModal';
import { 
  Search, 
  Plus, 
  Minus, 
  Trash2, 
  ShoppingBag, 
  Banknote, 
  CreditCard, 
  CheckCircle, 
  Loader2, 
  X, 
  Package, 
  Scale, 
  Grid,
  AlertCircle,
  Store,
  Camera
} from 'lucide-react';

export default function PosTerminal() {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('CASH'); // 'CASH' or 'TPE'
  const [amountReceived, setAmountReceived] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [successOrder, setSuccessOrder] = useState(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptNumber] = useState(() => Date.now().toString().slice(-6));

  // Calculate Change / Rendu Monnaie
  const changeAmount = () => {
    const received = parseFloat(amountReceived) || 0;
    return Math.max(0, received - totalAmount);
  };

  // Weight Modal State (pour Vente au Kilo)
  const [weightProduct, setWeightProduct] = useState(null);
  const [enteredGrams, setEnteredGrams] = useState('');

  // Fetch Products & Categories
  const fetchPosData = async () => {
    try {
      const [prodRes, catRes] = await Promise.all([
        axios.get('/pos/products').catch(() => axios.get('/admin/products')),
        axios.get('/pos/categories')
          .catch(() => axios.get('/categories'))
          .catch(() => axios.get('/shop/categories'))
          .catch(() => axios.get('/admin/categories'))
          .catch(() => ({ data: [] }))
      ]);
      setProducts(prodRes.data?.data?.data || prodRes.data?.data || []);
      setCategories(catRes.data?.data || catRes.data || []);
    } catch (err) {
      console.error('Error fetching POS data:', err);
    }
  };

  useEffect(() => {
    fetchPosData();
  }, []);

  // Helper to get available stock specifically for the Cashier's assigned store
  const getProductStoreStock = (product) => {
    if (!product) return 0;

    // 1. If product has per-store breakdown and user is assigned to a store
    if (user?.store_id && Array.isArray(product.stores) && product.stores.length > 0) {
      const storeObj = product.stores.find((s) => Number(s.id) === Number(user.store_id));
      if (storeObj && storeObj.pivot?.quantity !== undefined && storeObj.pivot?.quantity !== null) {
        return parseFloat(storeObj.pivot.quantity);
      }
    }

    // 2. Specific store stock alias fields
    if (product.store_stock_quantity !== undefined && product.store_stock_quantity !== null) {
      return parseFloat(product.store_stock_quantity);
    }
    if (product.quantity_stock !== undefined && product.quantity_stock !== null) {
      return parseFloat(product.quantity_stock);
    }
    if (product.quantity !== undefined && product.quantity !== null) {
      return parseFloat(product.quantity);
    }
    if (product.stock_quantity !== undefined && product.stock_quantity !== null) {
      return parseFloat(product.stock_quantity);
    }

    return 0;
  };

  // Handle Add to Cart (Manual Click or Scanner)
  const handleAddToCart = (product) => {
    setError(null);
    if (!product) return;

    if (
      product.unit_type === 'WEIGHT' ||
      product.unit_type === 'kg' ||
      product.unit_type === 'g'
    ) {
      setWeightProduct(product);
      setEnteredGrams('1000');
      return;
    }

    const availableStock = getProductStoreStock(product);

    setCart((prevCart) => {
      const existing = prevCart.find((item) => item.id === product.id);
      if (existing) {
        if (existing.quantity + 1 > availableStock) {
          setError(`Stock insuffisant en magasin pour "${product.title}" (${availableStock} dispo)`);
          return prevCart;
        }
        return prevCart.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1, stock_quantity: availableStock, quantity_stock: availableStock }
            : item
        );
      }

      if (availableStock < 1) {
        setError(`"${product.title}" est en rupture de stock dans votre magasin!`);
        return prevCart;
      }

      return [...prevCart, { 
        ...product, 
        quantity: 1, 
        stock_quantity: availableStock, 
        quantity_stock: availableStock 
      }];
    });
  };

  // Confirm Weight Item (Vente au Kilo)
  const confirmWeightItem = () => {
    const grams = parseFloat(enteredGrams);
    if (!grams || grams <= 0 || !weightProduct) return;

    const pricePerKg = parseFloat(weightProduct.price_sell);
    const calculatedPrice = (grams / 1000) * pricePerKg;
    const kgQty = grams / 1000;

    const cartItem = {
      ...weightProduct,
      cart_id: `${weightProduct.id}-${Date.now()}`,
      quantity: kgQty,
      is_weight: true,
      unit_type: 'WEIGHT',
      display_title: `${weightProduct.title} (${grams >= 1000 ? (grams / 1000).toFixed(2) + ' Kg' : grams + ' g'})`,
      weight_label: grams >= 1000 ? `${(grams / 1000).toFixed(2)} Kg` : `${grams} g`,
      price_sell: pricePerKg,
      total_item_price: calculatedPrice,
    };

    setCart((prev) => [...prev, cartItem]);
    setWeightProduct(null);
    setEnteredGrams('');
  };

  // Hardware Scanner Listener
  const handleBarcodeScanned = useCallback((scannedBarcode) => {
    if (!scannedBarcode) return;
    const trimmed = scannedBarcode.trim();
    const found = products.find((p) => p.barcode && p.barcode.toString().trim() === trimmed);
    if (found) {
      handleAddToCart(found);
    } else {
      // Fallback API lookup if not in preloaded products
      axios.get(`/stock/barcode/${trimmed}`)
        .then((res) => {
          if (res.data?.data) {
            handleAddToCart(res.data.data);
          } else {
            setError(`Produit non trouvé pour code-barres: ${trimmed}`);
          }
        })
        .catch(() => {
          setError(`Produit non trouvé pour code-barres: ${trimmed}`);
        });
    }
  }, [products]);

  useBarcodeScanner(handleBarcodeScanned);

  // 1. Auto-Scan & Add to Cart Effect (Auto-Detector)
  useEffect(() => {
    if (!searchTerm || searchTerm.trim() === '') return;

    const trimmed = searchTerm.trim();
    // Search for EXACT Barcode match
    const matchedProduct = products.find(
      (p) => p.barcode && p.barcode.toString().trim() === trimmed
    );

    if (matchedProduct) {
      // Automatically trigger Add to Cart
      handleAddToCart(matchedProduct);

      // Clear Search Input immediately for the next scan!
      setSearchTerm('');
    }
  }, [searchTerm, products]);

  // 2. Handle KeyDown (Enter Key from Barcode Scanner)
  const handleSearchKeyDown = async (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = searchTerm.trim();
      if (!trimmed) return;

      const matchedProduct = products.find(
        (p) => p.barcode && p.barcode.toString().trim() === trimmed
      );
      if (matchedProduct) {
        handleAddToCart(matchedProduct);
        setSearchTerm('');
      } else {
        try {
          const res = await axios.get(`/stock/barcode/${trimmed}`);
          if (res.data?.data) {
            handleAddToCart(res.data.data);
            setSearchTerm('');
          } else {
            setError(`Produit non trouvé pour code-barres: ${trimmed}`);
          }
        } catch {
          setError(`Produit non trouvé pour code-barres: ${trimmed}`);
        }
      }
    }
  };

  // Quantity Change Handlers
  const handleQuantityInput = (cartId, val, maxStock) => {
    const qty = parseInt(val, 10);
    if (isNaN(qty) || qty <= 0) return;
    const limit = maxStock !== undefined ? maxStock : 9999;
    setCart((prev) =>
      prev.map((item) =>
        (item.cart_id || item.id) === cartId
          ? { ...item, quantity: Math.min(qty, limit) }
          : item
      )
    );
  };

  const updateQty = (cartId, delta, maxStock) => {
    const limit = maxStock !== undefined ? maxStock : 9999;
    setCart((prev) =>
      prev
        .map((item) => {
          if ((item.cart_id || item.id) === cartId) {
            const nextQty = item.quantity + delta;
            if (nextQty <= 0) return null;
            return { ...item, quantity: Math.min(nextQty, limit) };
          }
          return item;
        })
        .filter(Boolean)
    );
  };

  const removeItem = (cartId) => {
    setCart((prev) => prev.filter((item) => (item.cart_id || item.id) !== cartId));
  };

  // Filtered Products for Visual Grid
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      (p.title && p.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.barcode && p.barcode.includes(searchTerm));
    const matchesCategory =
      selectedCategory === 'ALL' || String(p.category_id) === String(selectedCategory);
    return matchesSearch && matchesCategory;
  });

  // Calculate Totals
  const totalAmount = cart.reduce((sum, item) => {
    const price = item.is_weight
      ? (item.total_item_price || (item.quantity * parseFloat(item.price_sell)))
      : item.quantity * parseFloat(item.price_sell);
    return sum + price;
  }, 0);

  // Checkout Handler
  const handleCheckout = async () => {
    if (cart.length === 0 || submitting) return;

    setSubmitting(true);
    setError(null);
    setSuccessOrder(null);

    const payload = {
      payment_method: paymentMethod,
      items: cart.map((item) => ({
        barcode: item.barcode,
        quantity: item.quantity,
      })),
    };

    try {
      const response = await axios.post('/pos/checkout', payload);
      const orderResult = response.data?.data;

      const received = parseFloat(amountReceived) || 0;
      const change = changeAmount();

      setSuccessOrder({
        ...orderResult,
        order: {
          ...(orderResult?.order || {}),
          amount_received: received > 0 ? received : (orderResult?.order?.total_amount || totalAmount),
          change_amount: change,
        },
        amount_received: received > 0 ? received : (orderResult?.order?.total_amount || totalAmount),
        change_amount: change,
      });
      setShowReceipt(true);
      setCart([]);
      setAmountReceived('');
    } catch (err) {
      console.error('Checkout Error:', err);
      setError(err.response?.data?.message || 'Erreur lors de la validation de la commande.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1600px] mx-auto font-sans">
      
      {/* 🖨️ Thermal Receipt Printer Modal */}
      {showReceipt && successOrder && (
        <PosReceipt
          orderData={successOrder}
          onClose={() => setShowReceipt(false)}
        />
      )}

      {/* Error / Alert Toast */}
      {error && (
        <div className="mb-4 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-rose-800 dark:text-rose-300 p-4 rounded-2xl flex items-center justify-between shadow-sm animate-fade-in">
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 flex-shrink-0" />
            <span className="text-xs font-bold">{error}</span>
          </div>
          <button onClick={() => setError(null)} className="text-rose-400 hover:text-rose-600 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Layout Grid: Left (Products Grid 65%) | Right (Panier / Checkout 35%) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        
        {/* 🛍️ LEFT SECTION: Products Visual Catalogue & Search (8 Cols) */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-4 sm:space-y-5">
          
          {/* Top Search Bar & Category Pills */}
          <div className="bg-white dark:bg-slate-800 p-3.5 sm:p-4 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-700 shadow-sm space-y-3 sm:space-y-4">
            
            {/* Cashier Assigned Store Banner */}
            {user?.store && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 rounded-xl sm:rounded-2xl border border-emerald-200 dark:border-emerald-800/80 text-xs font-bold w-full sm:w-fit">
                <Store className="w-4 h-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
                <span className="truncate">Caisse : <strong>{user.store.name} ({user.store.code})</strong></span>
              </div>
            )}

            {/* Search Input & Mobile Camera Scanner Button */}
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4 sm:w-5 sm:h-5" />
                <input
                  type="text"
                  autoFocus
                  placeholder="Rechercher un produit ou scanner..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleSearchKeyDown}
                  className="w-full pl-10 sm:pl-12 pr-4 py-2.5 sm:py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700 rounded-xl sm:rounded-2xl text-sm font-semibold text-slate-800 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-600 focus:bg-white dark:focus:bg-slate-900 transition"
                />
              </div>
              <button
                type="button"
                onClick={() => setIsCameraScannerOpen(true)}
                className="px-4 py-2.5 sm:py-3 bg-emerald-700 hover:bg-emerald-800 active:bg-emerald-900 text-white rounded-xl sm:rounded-2xl text-xs font-bold flex items-center justify-center gap-2 shadow-sm transition shrink-0 cursor-pointer"
                title="Scanner un code-barres avec la caméra"
              >
                <Camera className="w-4 h-4 text-emerald-200" />
                <span>Scanner avec la caméra</span>
              </button>
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              <button
                type="button"
                onClick={() => setSelectedCategory('ALL')}
                className={`px-3.5 sm:px-4 py-2 rounded-xl sm:rounded-2xl text-xs font-extrabold flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                  selectedCategory === 'ALL'
                    ? 'bg-emerald-700 text-white shadow-md shadow-emerald-700/20'
                    : 'bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                }`}
              >
                <Grid className="w-3.5 h-3.5" /> Tous
              </button>

              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id.toString())}
                  className={`px-3.5 sm:px-4 py-2 rounded-xl sm:rounded-2xl text-xs font-extrabold transition whitespace-nowrap cursor-pointer ${
                    selectedCategory === cat.id.toString()
                      ? 'bg-emerald-700 text-white shadow-md shadow-emerald-700/20'
                      : 'bg-slate-100 dark:bg-slate-700/70 text-slate-600 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

          </div>

          {/* 📦 Products Visual Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {filteredProducts.length === 0 ? (
              <div className="col-span-full py-16 text-center text-slate-400 space-y-2 bg-white dark:bg-slate-800 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-700">
                <Package className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-sm font-bold text-slate-600 dark:text-slate-300">Aucun produit trouvé</p>
                <p className="text-xs text-slate-400">Essayez un autre mot-clé ou catégorie.</p>
              </div>
            ) : (
              filteredProducts.map((product) => {
                const stock = getProductStoreStock(product);
                const displayImg = getImageUrl(product.image || product.image_url);

                return (
                  <div
                    key={product.id}
                    className="bg-white dark:bg-slate-800 p-3 sm:p-4 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-700 shadow-sm hover:shadow-md transition duration-200 flex flex-col justify-between group"
                  >
                    {/* Product Thumbnail */}
                    <div className="w-full h-24 sm:h-28 bg-slate-50 dark:bg-slate-900/70 rounded-xl sm:rounded-2xl mb-2.5 sm:mb-3 flex items-center justify-center p-2 overflow-hidden border border-slate-100 dark:border-slate-700/60 group-hover:scale-105 transition duration-200">
                      {displayImg ? (
                        <img 
                          src={displayImg} 
                          alt={product.title} 
                          className="w-full h-full object-contain"
                          onError={(e) => { e.target.onerror = null; e.target.style.display = 'none'; }}
                        />
                      ) : (
                        <Package className="w-9 h-9 sm:w-10 sm:h-10 text-slate-300 dark:text-slate-600" />
                      )}
                    </div>

                    {/* Info & Price */}
                    <div className="space-y-1">
                      <h4 className="font-extrabold text-slate-900 dark:text-white text-xs truncate" title={product.title}>
                        {product.title}
                      </h4>
                      <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400 block">
                        {product.unit_type === 'WEIGHT' 
                          ? `${parseFloat(product.price_sell).toFixed(2)} DH / Kg` 
                          : `${parseFloat(product.price_sell).toFixed(2)} DH`}
                      </span>
                    </div>

                    {/* Add Button (+) */}
                    <div className="mt-2.5 sm:mt-3 flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/80">
                      <span className={`text-[10px] font-extrabold px-2 py-1 rounded-lg truncate min-w-0 ${
                        stock <= 0 
                          ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400' 
                          : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60'
                      }`}>
                        Stock: {stock}
                        {user?.store && (
                          <span className="hidden sm:inline"> ({user.store.code || user.store.name.split(' ')[0]})</span>
                        )}
                      </span>

                      <button
                        type="button"
                        onClick={() => handleAddToCart(product)}
                        className="w-8 h-8 shrink-0 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white flex items-center justify-center transition shadow-md active:scale-95 cursor-pointer"
                        title="Ajouter au panier"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

        </div>

        {/* 🛒 RIGHT SECTION: Receipt / Order Sidebar (4 Cols) */}
        <div className="lg:col-span-5 xl:col-span-4 bg-white dark:bg-slate-800 rounded-2xl sm:rounded-3xl border border-slate-200/80 dark:border-slate-700 shadow-lg p-4 sm:p-6 space-y-5 sm:space-y-6 lg:sticky lg:top-6">
          
          {/* Header Receipt Info */}
          <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-700 pb-4">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase block tracking-wider">Ticket de caisse</span>
              <h3 className="text-base font-black text-slate-900 dark:text-white">#{receiptNumber}</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                setCart([]);
                setAmountReceived('');
              }}
              className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-xl hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
              title="Vider le panier"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>

          {/* Cart Items List */}
          <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
            {cart.length === 0 ? (
              <div className="py-10 sm:py-12 text-center text-slate-400 space-y-2">
                <ShoppingBag className="w-10 h-10 mx-auto text-slate-300 dark:text-slate-600" />
                <p className="text-xs font-bold text-slate-600 dark:text-slate-300">Le panier est vide.</p>
                <p className="text-[11px]">Cliquez sur un produit pour l'ajouter.</p>
              </div>
            ) : (
              cart.map((item) => {
                const itemId = item.cart_id || item.id;
                const itemPrice = item.is_weight
                  ? (item.total_item_price || (item.quantity * parseFloat(item.price_sell)))
                  : item.quantity * parseFloat(item.price_sell);
                const stockLimit = item.quantity_stock !== undefined ? item.quantity_stock : (item.stock_quantity !== undefined ? item.stock_quantity : (item.quantity !== undefined ? item.quantity : 999));
                const itemImg = getImageUrl(item.image || item.image_url);

                return (
                  <div key={itemId} className="p-3 bg-slate-50 dark:bg-slate-900/70 rounded-2xl border border-slate-100 dark:border-slate-700/70 flex items-center justify-between gap-3">
                    
                    {/* Item Thumbnail & Title */}
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 p-1 flex-shrink-0 flex items-center justify-center overflow-hidden">
                        {itemImg ? (
                          <img src={itemImg} alt={item.title} className="w-full h-full object-contain" />
                        ) : (
                          <Package className="w-5 h-5 text-slate-300 dark:text-slate-600" />
                        )}
                      </div>
                      <div className="truncate">
                        <h5 className="font-extrabold text-slate-900 dark:text-white text-xs truncate">
                          {item.display_title || item.title}
                        </h5>
                        <span className="text-[10px] font-bold text-slate-400 block">
                          {item.is_weight ? `${item.weight_label}` : `${parseFloat(item.price_sell).toFixed(2)} DH / u`}
                        </span>
                      </div>
                    </div>

                    {/* Controls & Price */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {!item.is_weight ? (
                        <div className="flex items-center bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden shadow-sm">
                          <button
                            type="button"
                            onClick={() => updateQty(itemId, -1, stockLimit)}
                            className="px-2 py-1 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 font-bold cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          
                          <input
                            type="number"
                            min="1"
                            value={item.quantity}
                            onChange={(e) => handleQuantityInput(itemId, e.target.value, stockLimit)}
                            className="w-10 text-center font-black text-xs text-slate-900 dark:text-white bg-transparent py-0.5 focus:outline-none"
                          />

                          <button
                            type="button"
                            onClick={() => updateQty(itemId, 1, stockLimit)}
                            className="px-2 py-1 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 font-bold cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => removeItem(itemId)}
                          className="p-1 text-slate-400 hover:text-rose-500 transition cursor-pointer"
                          title="Supprimer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <span className="font-black text-xs text-slate-900 dark:text-white min-w-[60px] text-right">
                        {itemPrice.toFixed(2)} DH
                      </span>
                    </div>

                  </div>
                );
              })
            )}
          </div>

          {/* Payment Method Selector */}
          <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-700">
            <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider block">Mode de Paiement</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('CASH')}
                className={`py-2.5 px-3 rounded-xl sm:rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 border transition cursor-pointer ${
                  paymentMethod === 'CASH'
                    ? 'bg-emerald-700 border-emerald-700 text-white shadow-md'
                    : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Banknote className="w-4 h-4" /> Espèces
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('TPE')}
                className={`py-2.5 px-3 rounded-xl sm:rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 border transition cursor-pointer ${
                  paymentMethod === 'TPE'
                    ? 'bg-blue-600 border-blue-600 text-white shadow-md'
                    : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <CreditCard className="w-4 h-4" /> Carte / TPE
              </button>
            </div>
          </div>

          {/* Cash Change Calculator (Montant Reçu & Rendu Monnaie) */}
          {paymentMethod === 'CASH' && (
            <div className="p-3.5 sm:p-4 bg-slate-50 dark:bg-slate-900/70 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex justify-between items-center gap-2">
                <label className="text-xs font-extrabold text-slate-600 dark:text-slate-300 uppercase">Montant Reçu (DH)</label>
                <span className="text-[10px] text-slate-400 font-bold">Calculateur de Rendu</span>
              </div>

              <div className="relative">
                <input
                  type="number"
                  step="0.5"
                  placeholder={`Ex: ${Math.ceil(totalAmount / 50) * 50 || 100}`}
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(e.target.value)}
                  className="w-full px-4 py-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-black text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/25 focus:border-emerald-600"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">DH</span>
              </div>

              {/* Big Clear Change Display */}
              {parseFloat(amountReceived) > 0 && (
                <div className="flex justify-between items-center pt-2 border-t border-slate-200 dark:border-slate-700">
                  <span className="text-xs font-black text-slate-500 dark:text-slate-400 uppercase">RENDU MONNAIE:</span>
                  <span className={`text-base font-black ${parseFloat(amountReceived) >= totalAmount ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {changeAmount().toFixed(2)} DH
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Total & Checkout */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-700 space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-xs font-extrabold text-slate-500 dark:text-slate-400 uppercase">Total Net</span>
              <span className="text-2xl font-black text-emerald-700 dark:text-emerald-400">
                {totalAmount.toFixed(2)} <span className="text-xs font-bold text-slate-400">DH</span>
              </span>
            </div>

            <button
              type="button"
              disabled={cart.length === 0 || submitting}
              onClick={handleCheckout}
              className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-black text-xs uppercase tracking-wider rounded-2xl transition shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  Valider la vente — {totalAmount.toFixed(2)} DH
                </>
              )}
            </button>
          </div>

        </div>

      </div>

      {/* ⚖️ Weight Input Modal (Vente au Kilo / Gramme) */}
      {weightProduct && (() => {
        const liveGrams = parseFloat(enteredGrams) || 0;
        const livePricePerKg = parseFloat(weightProduct.price_sell) || 0;
        const liveTotal = (liveGrams / 1000) * livePricePerKg;

        return (
          <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md p-5 sm:p-6 space-y-5">
              <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-700 pb-3">
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base flex items-center gap-2">
                  <Scale className="w-5 h-5 text-emerald-700 dark:text-emerald-400" /> Saisie du Poids (Grammes)
                </h3>
                <button 
                  type="button"
                  onClick={() => setWeightProduct(null)} 
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/50 rounded-2xl border border-emerald-100 dark:border-emerald-800/70 space-y-1">
                <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300 block uppercase">{weightProduct.title}</span>
                <div className="flex justify-between text-xs font-black text-slate-900 dark:text-white">
                  <span>Tarif : {livePricePerKg.toFixed(2)} DH / 1 Kg</span>
                  <span className="text-emerald-700 dark:text-emerald-400">{(livePricePerKg / 10).toFixed(2)} DH / 100g</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-slate-300">Poids pesé (en Grammes)</label>
                <div className="relative">
                  <input
                    type="number"
                    autoFocus
                    placeholder="Ex: 250 pour 250g"
                    value={enteredGrams}
                    onChange={(e) => setEnteredGrams(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        confirmWeightItem();
                      }
                    }}
                    className="w-full pl-4 pr-16 py-3 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xl font-black text-slate-900 dark:text-white focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600/25"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">
                    grammes
                  </span>
                </div>

                {/* Quick Presets */}
                <div className="flex items-center gap-1.5 flex-wrap pt-1">
                  {[100, 250, 500, 1000, 2000, 5000].map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setEnteredGrams(w.toString())}
                      className={`px-2.5 py-1 text-xs font-bold rounded-xl transition cursor-pointer border ${
                        enteredGrams === w.toString()
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {w >= 1000 ? `${w / 1000} Kg` : `${w}g`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Calculated Total Box */}
              <div className="p-3.5 bg-slate-50 dark:bg-slate-900/70 rounded-2xl border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Total calculé ({liveGrams}g / {(liveGrams / 1000).toFixed(2)} Kg) :
                </span>
                <span className="text-lg font-black text-emerald-700 dark:text-emerald-400">
                  {liveTotal.toFixed(2)} <span className="text-xs font-bold text-slate-500">DH</span>
                </span>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button 
                  type="button"
                  onClick={() => setWeightProduct(null)} 
                  className="px-5 py-2.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold rounded-xl text-xs uppercase cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-600 transition"
                >
                  Annuler
                </button>
                <button 
                  type="button"
                  onClick={confirmWeightItem} 
                  disabled={!liveGrams || liveGrams <= 0}
                  className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed text-white font-bold rounded-xl text-xs uppercase cursor-pointer shadow-md transition"
                >
                  Ajouter au ticket ({liveTotal.toFixed(2)} DH)
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Smartphone Camera Barcode Scanner Modal */}
      <CameraBarcodeScannerModal
        isOpen={isCameraScannerOpen}
        onClose={() => setIsCameraScannerOpen(false)}
        onScan={handleBarcodeScanned}
        title="POS - Scanner un produit"
        continuous={true}
      />

    </div>
  );
}
