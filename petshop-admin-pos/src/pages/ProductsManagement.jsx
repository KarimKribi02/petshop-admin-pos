import React, { useState, useEffect, useCallback } from 'react';
import axios, { getImageUrl } from '../api/axios';
import { useBarcodeScanner } from '../hooks/useBarcodeScanner';
import BarcodeSticker from '../components/BarcodeSticker';
import CameraBarcodeScannerModal from '../components/CameraBarcodeScannerModal';
import ProductImagePicker from '../components/ProductImagePicker';
import { 
  Package, 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  Barcode, 
  AlertTriangle, 
  X, 
  Loader2, 
  CheckCircle2, 
  Filter,
  Sparkles,
  Printer,
  Upload,
  Scale,
  Camera
} from 'lucide-react';

export default function ProductsManagement() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedBrand, setSelectedBrand] = useState('');
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [isCameraScannerOpen, setIsCameraScannerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  // 1. Add Image states inside ProductsManagement.jsx Modal:
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');

  // Multi-source Image Change Handler (File upload, Camera photo capture, Image URL):
  const handleImageChange = ({ file, url, preview }) => {
    setImageFile(file || null);
    setImagePreview(preview || '');
    setFormData((prev) => ({
      ...prev,
      image: url !== undefined ? url : (file ? '' : prev.image),
    }));
  };

  // Weight & Price Calculation Helpers (Sacs / Pièces × Kg, Prix du Sac vs Prix au Kg)
  const [piecesCount, setPiecesCount] = useState('');
  const [weightPerPiece, setWeightPerPiece] = useState('');
  const [buyPricePerPiece, setBuyPricePerPiece] = useState('');
  const [sellPricePerPiece, setSellPricePerPiece] = useState('');

  // Sticker Print Modal State
  const [stickerProduct, setStickerProduct] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    category_id: '',
    brand_id: '',
    barcode: '',
    title: '',
    description: '',
    unit_type: 'PIECE', // 'PIECE' or 'WEIGHT'
    price_buy: '',
    price_sell: '',
    stock_quantity: 0,
    min_stock_alert: 5,
    is_active: true,
  });

  // Function to generate a guaranteed unique sequential 12-digit barcode from backend API
  const generateBarcode = async () => {
    try {
      const res = await axios.get('/admin/products/generate-barcode');
      if (res.data?.barcode) {
        setFormData((prev) => ({ ...prev, barcode: res.data.barcode }));
        return;
      }
    } catch (err) {
      console.error('Error fetching unique barcode from API, falling back to local generator:', err);
    }

    // Local fallback if API call fails
    const prefix = '200';
    const randomDigits = Math.floor(100000000 + Math.random() * 900000000).toString();
    const generatedCode = prefix + randomDigits;
    setFormData((prev) => ({ ...prev, barcode: generatedCode }));
  };

  // 1. Fetch Products, Categories & Brands
  const fetchData = async () => {
    setLoading(true);
    try {
      const [resProducts, resCategories, resBrands] = await Promise.all([
        axios.get('/admin/products?per_page=100'),
        axios.get('/admin/categories'),
        axios.get('/admin/brands'),
      ]);
      
      const prodList = resProducts.data?.data?.data || resProducts.data?.data || resProducts.data || [];
      const catList = resCategories.data?.data || resCategories.data || [];
      const brandList = resBrands.data?.data || resBrands.data || [];
      
      setProducts(Array.isArray(prodList) ? prodList : []);
      setCategories(Array.isArray(catList) ? catList : []);
      setBrands(Array.isArray(brandList) ? brandList : []);
    } catch (err) {
      console.error('Error fetching products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // 2. Hardware Barcode Scanner Support for Form Modal
  const handleHardwareScan = useCallback((scannedBarcode) => {
    if (isModalOpen) {
      setFormData((prev) => ({ ...prev, barcode: scannedBarcode }));
    }
  }, [isModalOpen]);

  useBarcodeScanner(handleHardwareScan);

  // Open Modal for Create or Edit
  const handleOpenModal = (product = null) => {
    setFeedback({ type: '', message: '' });
    setImageFile(null);
    setPiecesCount('');
    setWeightPerPiece('');
    setBuyPricePerPiece('');
    setSellPricePerPiece('');
    if (product) {
      setEditingProduct(product);
      setImagePreview(product.image || '');
      setFormData({
        category_id: product.category_id || '',
        brand_id: product.brand_id || '',
        barcode: product.barcode || '',
        title: product.title || '',
        description: product.description || '',
        unit_type: product.unit_type || 'PIECE',
        price_buy: product.price_buy || '',
        price_sell: product.price_sell || '',
        stock_quantity: product.stock_quantity ?? 0,
        min_stock_alert: product.min_stock_alert || 5,
        is_active: product.is_active ?? true,
      });
    } else {
      setEditingProduct(null);
      setImagePreview('');
      setFormData({
        category_id: categories[0]?.id || '',
        brand_id: '',
        barcode: '',
        title: '',
        description: '',
        unit_type: 'PIECE',
        price_buy: '',
        price_sell: '',
        stock_quantity: 0,
        min_stock_alert: 5,
        is_active: true,
      });
    }
    setIsModalOpen(true);
  };

  // 3. Submit Form (Create / Update)
  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      if (editingProduct) {
        // Update
        if (imageFile) {
          const dataToSend = new FormData();
          Object.keys(formData).forEach((key) => {
            if (formData[key] !== null && formData[key] !== undefined) {
              if (key === 'is_active') {
                dataToSend.append('is_active', formData.is_active ? '1' : '0');
              } else {
                dataToSend.append(key, formData[key]);
              }
            }
          });
          dataToSend.append('image_file', imageFile);
          dataToSend.append('_method', 'PUT');
          await axios.post(`/admin/products/${editingProduct.id}`, dataToSend, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } else {
          await axios.put(`/admin/products/${editingProduct.id}`, {
            ...formData,
            image: formData.image !== undefined ? formData.image : (imagePreview || null),
            is_active: formData.is_active ? true : false,
          });
        }
        setFeedback({ type: 'success', message: 'Produit modifié avec succès!' });
      } else {
        // Create
        if (imageFile) {
          const dataToSend = new FormData();
          Object.keys(formData).forEach((key) => {
            if (formData[key] !== null && formData[key] !== undefined) {
              if (key === 'is_active') {
                dataToSend.append('is_active', formData.is_active ? '1' : '0');
              } else {
                dataToSend.append(key, formData[key]);
              }
            }
          });
          dataToSend.append('image_file', imageFile);
          await axios.post('/admin/products', dataToSend, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } else {
          await axios.post('/admin/products', {
            ...formData,
            image: formData.image || imagePreview || null,
            is_active: formData.is_active ? true : false,
          });
        }
        setFeedback({ type: 'success', message: 'Produit ajouté au catalogue avec succès!' });
      }

      fetchData();
      setTimeout(() => setIsModalOpen(false), 1200);
    } catch (err) {
      console.error('Submit Error:', err);
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Erreur lors de l\'enregistrement du produit.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // 4. Delete Product
  const handleDelete = async (id) => {
    if (!window.confirm('Êtes-vous sûr de vouloir supprimer ce produit?')) return;
    try {
      await axios.delete(`/admin/products/${id}`);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur lors de la suppression.');
    }
  };

  // Filter products by Search Term, Category & Brand
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      (p.title && p.title.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (p.barcode && p.barcode.includes(searchTerm));
    
    const matchesCategory =
      !selectedCategory || String(p.category_id) === String(selectedCategory);

    const matchesBrand =
      !selectedBrand || String(p.brand_id) === String(selectedBrand);

    return matchesSearch && matchesCategory && matchesBrand;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <Package className="w-7 h-7 text-purple-600 dark:text-purple-400" />
            Gestion du Catalogue Produits
          </h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-1">
            Ajoutez, modifiez ou gérez les prix, codes-barres et stickers thermiques de vos articles.
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 px-5 py-3 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-sm transition shadow-lg shadow-purple-500/20"
        >
          <Plus className="w-5 h-5" />
          Nouveau Produit
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700 flex flex-col md:flex-row items-center gap-4">
        {/* Search Input */}
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Rechercher par Nom du produit ou Code-barres..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:bg-white dark:focus:bg-slate-900 focus:ring-2 focus:ring-purple-500 text-sm text-gray-800 dark:text-white transition"
          />
        </div>

        {/* Category Filter Dropdown */}
        <div className="relative w-full md:w-56">
          <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 text-sm text-gray-800 dark:text-white transition font-medium"
          >
            <option value="">Toutes les catégories</option>
            {categories
              .filter((c) => !c.parent_id)
              .map((parent) => {
                const children = categories.filter((c) => String(c.parent_id) === String(parent.id));
                if (children.length > 0) {
                  return (
                    <optgroup key={parent.id} label={parent.name}>
                      <option value={parent.id}>{parent.name} (Principale)</option>
                      {children.map((child) => (
                        <option key={child.id} value={child.id}>
                          &nbsp;&nbsp;└─ {child.name}
                        </option>
                      ))}
                    </optgroup>
                  );
                }
                return (
                  <option key={parent.id} value={parent.id}>
                    {parent.name}
                  </option>
                );
              })}
          </select>
        </div>

        {/* Brand Filter Dropdown */}
        <div className="relative w-full md:w-56">
          <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-4 h-4" />
          <select
            value={selectedBrand}
            onChange={(e) => setSelectedBrand(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 text-sm text-gray-800 dark:text-white transition font-medium"
          >
            <option value="">Toutes les marques</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Products Data Table */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-12 flex justify-center items-center gap-3 text-gray-500">
            <Loader2 className="w-6 h-6 animate-spin text-purple-600" />
            <span>Chargement des produits...</span>
          </div>
        ) : (
          <>
            {/* Desktop View Table (hidden on mobile) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 dark:bg-slate-900 text-gray-400 text-xs font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-3.5 px-6">Produit</th>
                    <th className="py-3.5 px-6">Code-barres</th>
                    <th className="py-3.5 px-6">Catégorie</th>
                    <th className="py-3.5 px-6 text-center">Stock Magasin</th>
                    <th className="py-3.5 px-6 text-right">Prix Achat</th>
                    <th className="py-3.5 px-6 text-right">Prix Vente POS</th>
                    <th className="py-3.5 px-6 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                  {filteredProducts.length === 0 ? (
                    <tr>
                      <td colSpan="7" className="py-8 text-center text-gray-400">
                        Aucun produit trouvé.
                      </td>
                    </tr>
                  ) : (
                    filteredProducts.map((product) => (
                      <tr key={product.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-700/50 transition">
                        <td className="py-4 px-6 font-bold text-gray-900 dark:text-white">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-xl bg-gray-100 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 flex items-center justify-center overflow-hidden flex-shrink-0 shadow-xs">
                              {getImageUrl(product.image || product.image_url) ? (
                                <img 
                                  src={getImageUrl(product.image || product.image_url)} 
                                  alt={product.title} 
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                    if (e.currentTarget.nextElementSibling) {
                                      e.currentTarget.nextElementSibling.style.display = 'block';
                                    }
                                  }}
                                />
                              ) : null}
                              <Package 
                                className={`w-5 h-5 text-gray-400 ${getImageUrl(product.image || product.image_url) ? 'hidden' : 'block'}`} 
                              />
                            </div>
                            <div>
                              <span className="block font-bold">{product.title}</span>
                              {product.description && (
                                <p className="text-[11px] text-gray-400 font-normal truncate max-w-xs">{product.description}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-4 px-6 font-mono text-xs text-gray-500 dark:text-gray-400">{product.barcode}</td>
                        <td className="py-4 px-6">
                          <div className="flex flex-col gap-1 items-start">
                            <span className="text-xs font-semibold bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-300 px-2.5 py-1 rounded-md">
                              {product.category?.name || 'Général'}
                            </span>
                            {product.brand?.name && (
                              <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                                {product.brand.name}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-6 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <span className={`font-bold px-2.5 py-1 rounded-lg text-xs ${
                              product.stock_quantity <= product.min_stock_alert 
                                ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/50' 
                                : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                            }`}>
                              Total: {product.stock_quantity} {product.unit_type === 'WEIGHT' || product.unit_type === 'kg' ? 'Kg' : 'pcs'}
                            </span>
                            {product.stores && product.stores.length > 0 && (
                              <div className="flex flex-wrap gap-1 justify-center max-w-[170px] mt-0.5">
                                {product.stores.map((st) => (
                                  <span 
                                    key={st.id} 
                                    className="text-[10px] font-mono px-1.5 py-0.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded border border-slate-200 dark:border-slate-600 font-semibold"
                                    title={`${st.name}: ${st.pivot?.quantity || 0}`}
                                  >
                                    {st.code || st.name.split(' ')[0]}: <strong className="text-slate-900 dark:text-white">{parseFloat(st.pivot?.quantity || 0)} {product.unit_type === 'WEIGHT' || product.unit_type === 'kg' ? 'Kg' : ''}</strong>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-6 text-right text-gray-500 dark:text-gray-400">{parseFloat(product.price_buy || 0).toFixed(2)} DH</td>
                        <td className="py-4 px-6 text-right font-bold text-gray-900 dark:text-white">
                          {parseFloat(product.price_sell || 0).toFixed(2)} DH
                          {product.unit_type === 'WEIGHT' || product.unit_type === 'kg' ? (
                            <span className="block text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">/ 1 Kg</span>
                          ) : null}
                        </td>
                        <td className="py-4 px-6 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setStickerProduct(product)}
                              className="p-2 text-purple-600 hover:bg-purple-50 dark:hover:bg-slate-700 rounded-lg transition"
                              title="Imprimer Étiquette (Sticker)"
                            >
                              <Printer className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => handleOpenModal(product)}
                              className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700 rounded-lg transition"
                              title="Modifier"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => handleDelete(product.id)}
                              className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700 rounded-lg transition"
                              title="Supprimer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* 📱 Mobile Card Layout (Visible on mobile < md) */}
            <div className="block md:hidden space-y-3">
              {filteredProducts.length === 0 ? (
                <div className="py-8 text-center text-gray-400 bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700">
                  Aucun produit trouvé.
                </div>
              ) : (
                filteredProducts.map((product) => (
                  <div 
                    key={product.id} 
                    className="bg-white dark:bg-slate-800 p-4 rounded-2xl border border-gray-200 dark:border-slate-700 shadow-xs space-y-3"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-14 h-14 rounded-xl bg-gray-100 dark:bg-slate-700 border border-gray-200 dark:border-slate-600 flex items-center justify-center overflow-hidden shrink-0">
                        {getImageUrl(product.image || product.image_url) ? (
                          <img 
                            src={getImageUrl(product.image || product.image_url)} 
                            alt={product.title} 
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                              if (e.currentTarget.nextElementSibling) {
                                e.currentTarget.nextElementSibling.style.display = 'block';
                              }
                            }}
                          />
                        ) : null}
                        <Package className={`w-6 h-6 text-gray-400 ${getImageUrl(product.image || product.image_url) ? 'hidden' : 'block'}`} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-sm text-gray-900 dark:text-white truncate">{product.title}</h4>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span className="font-mono text-xs text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-slate-700 px-2 py-0.5 rounded-md font-semibold">
                            {product.barcode}
                          </span>
                          <span className="text-[10px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-md border border-blue-200 dark:border-blue-800">
                            {product.category?.name || 'Général'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-slate-700 text-xs">
                      <div>
                        <span className="text-[10px] text-gray-400 uppercase font-bold block">Stock Magasin</span>
                        <span className={`font-bold inline-block px-2.5 py-0.5 rounded-lg text-xs mt-0.5 ${
                          product.stock_quantity <= product.min_stock_alert 
                            ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-900/50' 
                            : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300'
                        }`}>
                          {product.stock_quantity} {product.unit_type === 'WEIGHT' || product.unit_type === 'kg' ? 'Kg' : 'pcs'}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-gray-400 uppercase font-bold block">Prix Vente</span>
                        <span className="font-extrabold text-sm text-gray-900 dark:text-white">
                          {parseFloat(product.price_sell || 0).toFixed(2)} DH
                          {product.unit_type === 'WEIGHT' || product.unit_type === 'kg' ? (
                            <span className="text-[10px] text-emerald-600 block">/ 1 Kg</span>
                          ) : null}
                        </span>
                      </div>
                    </div>

                    {/* Mobile Touch Action Buttons */}
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 dark:border-slate-700">
                      <button
                        onClick={() => setStickerProduct(product)}
                        className="px-3 py-2 bg-purple-50 hover:bg-purple-100 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Étiquette</span>
                      </button>

                      <button
                        onClick={() => handleOpenModal(product)}
                        className="px-3 py-2 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Modifier</span>
                      </button>

                      <button
                        onClick={() => handleDelete(product.id)}
                        className="p-2 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition cursor-pointer"
                        title="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {/* 📦 Modal: Add / Edit Product */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in duration-200 border border-gray-100 dark:border-slate-700">
            
            {/* Modal Header */}
            <div className="p-6 bg-slate-900 text-white flex justify-between items-center sticky top-0 z-10">
              <div>
                <h3 className="text-xl font-bold">
                  {editingProduct ? 'Modifier le Produit' : 'Ajouter un Nouveau Produit'}
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  Scannez le code-barres ou saisissez manuellement les informations.
                </p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-white rounded-lg transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body / Form */}
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              
              {feedback.message && (
                <div className={`p-3.5 rounded-xl text-xs font-medium flex items-center gap-2 ${
                  feedback.type === 'success' 
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' 
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}>
                  {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-rose-600" />}
                  {feedback.message}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                
                {/* Barcode Field with Auto-Scanner & Generator */}
                <div className="sm:col-span-2">
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300">
                      Code-barres (Barcode) *
                    </label>
                    <button
                      type="button"
                      onClick={generateBarcode}
                      className="text-xs font-semibold text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-300 flex items-center gap-1 transition underline"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Générer un Code-Barres Unique
                    </button>
                  </div>
                  
                  <div className="relative">
                    <Barcode className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                    <input
                      type="text"
                      required
                      placeholder="Scannez ou saisissez le code-barres..."
                      value={formData.barcode}
                      onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
                      className="w-full pl-11 pr-52 py-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 font-mono text-sm font-bold text-gray-900 dark:text-white"
                    />
                    
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsCameraScannerOpen(true)}
                        className="px-2.5 py-1.5 bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-900/40 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-300 text-xs font-bold rounded-lg transition flex items-center gap-1 cursor-pointer"
                        title="Scanner avec la caméra du smartphone"
                      >
                        <Camera className="w-3.5 h-3.5" />
                        <span>Scanner</span>
                      </button>
                      <button
                        type="button"
                        onClick={generateBarcode}
                        className="px-2.5 py-1.5 bg-purple-100 hover:bg-purple-200 dark:bg-purple-900/40 dark:hover:bg-purple-900/70 text-purple-800 dark:text-purple-300 text-xs font-bold rounded-lg transition cursor-pointer"
                      >
                        Générer ⚡
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-gray-400 dark:text-gray-400 mt-1">
                    Scannez avec la douchette, la caméra du smartphone, ou cliquez sur "Générer".
                  </p>
                </div>

                {/* Title */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                    Titre du Produit *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ex: Croquettes Chat Royal Canin 5kg"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 text-sm font-semibold text-gray-800 dark:text-white"
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                    Catégorie
                  </label>
                  <select
                    value={formData.category_id}
                    onChange={(e) => setFormData({ ...formData, category_id: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 text-sm text-gray-800 dark:text-white font-medium"
                  >
                    <option value="">Sélectionner une catégorie</option>
                    {categories
                      .filter((c) => !c.parent_id)
                      .map((parent) => {
                        const children = categories.filter((c) => String(c.parent_id) === String(parent.id));
                        if (children.length > 0) {
                          return (
                            <optgroup key={parent.id} label={parent.name}>
                              <option value={parent.id}>{parent.name} (Principale)</option>
                              {children.map((child) => (
                                <option key={child.id} value={child.id}>
                                  &nbsp;&nbsp;└─ {child.name}
                                </option>
                              ))}
                            </optgroup>
                          );
                        }
                        return (
                          <option key={parent.id} value={parent.id}>
                            {parent.name}
                          </option>
                        );
                      })}
                  </select>
                </div>

                {/* Brand */}
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                    Marque
                  </label>
                  <select
                    value={formData.brand_id}
                    onChange={(e) => setFormData({ ...formData, brand_id: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 text-sm text-gray-800 dark:text-white font-medium"
                  >
                    <option value="">Sélectionner une marque</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>

                {/* Unité de Vente Toggle Choice */}
                <div className="sm:col-span-2 space-y-2 pt-2 border-t border-gray-100 dark:border-slate-700">
                  <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300">
                    Type de Vente *
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, unit_type: 'PIECE' })}
                      className={`py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 border transition cursor-pointer ${
                        formData.unit_type === 'PIECE'
                          ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm'
                          : 'bg-gray-50 dark:bg-slate-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Package className="w-4 h-4" /> Vente par Pièce (Unité)
                    </button>

                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, unit_type: 'WEIGHT' })}
                      className={`py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 border transition cursor-pointer ${
                        formData.unit_type === 'WEIGHT'
                          ? 'bg-emerald-800 text-white border-emerald-800 shadow-sm'
                          : 'bg-gray-50 dark:bg-slate-900 text-gray-600 dark:text-gray-300 border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Scale className="w-4 h-4" /> Vente au Poids (Kg / Gramme)
                    </button>
                  </div>
                </div>

                {/* Saisie du Stock avec Calcul automatique (Pièces × Poids unitaire en Kg) */}
                {formData.unit_type === 'WEIGHT' ? (
                  <div className="sm:col-span-2 p-4 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-emerald-900 dark:text-emerald-200 uppercase flex items-center gap-1.5">
                        <Scale className="w-4 h-4 text-emerald-700" />
                        Calculateur de Stock au Poids (Pièces/Sacs × Kg)
                      </span>
                      <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                        Ex : 60 sacs de 5 Kg = 300 Kg
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold uppercase text-gray-700 dark:text-gray-300 mb-1">
                          Nombre de Pièces / Sacs en Stock
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="Ex: 60 (sacs)"
                          value={piecesCount}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPiecesCount(val);
                            const p = parseFloat(val) || 0;
                            const w = parseFloat(weightPerPiece) || 0;
                            if (p > 0 && w > 0) {
                              setFormData((prev) => ({ ...prev, stock_quantity: Number((p * w).toFixed(2)) }));
                            }
                          }}
                          className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase text-gray-700 dark:text-gray-300 mb-1">
                          Poids d'un Sac / Pièce (en Kg)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="Ex: 5 (Kg)"
                          value={weightPerPiece}
                          onChange={(e) => {
                            const val = e.target.value;
                            setWeightPerPiece(val);
                            const p = parseFloat(piecesCount) || 0;
                            const w = parseFloat(val) || 0;
                            if (p > 0 && w > 0) {
                              setFormData((prev) => ({ ...prev, stock_quantity: Number((p * w).toFixed(2)) }));
                            }
                            const bp = parseFloat(buyPricePerPiece) || 0;
                            if (bp > 0 && w > 0) {
                              setFormData((prev) => ({ ...prev, price_buy: (bp / w).toFixed(2) }));
                            }
                            const sp = parseFloat(sellPricePerPiece) || 0;
                            if (sp > 0 && w > 0) {
                              setFormData((prev) => ({ ...prev, price_sell: (sp / w).toFixed(2) }));
                            }
                          }}
                          className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-xl text-sm font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>

                    {/* Total Stock in Kg */}
                    <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/40 flex items-center justify-between gap-3">
                      <div className="flex-1">
                        <label className="block text-xs font-black uppercase text-emerald-950 dark:text-emerald-200 mb-1">
                          Stock Total en Stock (en Kg) *
                        </label>
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            required
                            value={formData.stock_quantity}
                            onChange={(e) => setFormData({ ...formData, stock_quantity: e.target.value })}
                            className="w-full pl-4 pr-12 py-2.5 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-xl font-mono text-base font-black text-emerald-950 dark:text-white focus:ring-2 focus:ring-emerald-600"
                          />
                          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                            Kg
                          </span>
                        </div>
                      </div>

                      {parseFloat(piecesCount) > 0 && parseFloat(weightPerPiece) > 0 && (
                        <div className="px-3.5 py-2 bg-white dark:bg-slate-900 rounded-xl border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-800 dark:text-emerald-300 shrink-0 self-end mb-0.5">
                          {piecesCount} sacs × {weightPerPiece} Kg = <strong>{Number((parseFloat(piecesCount) * parseFloat(weightPerPiece)).toFixed(2))} Kg</strong>
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                      Stock Initial (Unités / Pièces) *
                    </label>
                    <input
                      type="number"
                      min="0"
                      required
                      value={formData.stock_quantity}
                      onChange={(e) => setFormData({ ...formData, stock_quantity: e.target.value })}
                      className="w-full px-4 py-2.5 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 text-sm font-bold text-gray-900 dark:text-white"
                    />
                  </div>
                )}

                {/* Pricing: Buy & Sell Prices */}
                {formData.unit_type === 'WEIGHT' ? (
                  <div className="sm:col-span-2 p-4 bg-purple-50/70 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800/60 rounded-2xl space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black text-purple-900 dark:text-purple-200 uppercase flex items-center gap-1.5">
                        <Scale className="w-4 h-4 text-purple-700 dark:text-purple-400" />
                        Tarification au Poids (Calcul automatique Sac ➔ 1 Kg)
                      </span>
                      {parseFloat(weightPerPiece) > 0 && (
                        <span className="text-[11px] font-bold text-purple-700 dark:text-purple-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded-lg border border-purple-200 dark:border-purple-800">
                          1 sac = {weightPerPiece} Kg
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {/* PRIX D'ACHAT */}
                      <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-purple-100 dark:border-slate-700 space-y-2.5 shadow-2xs">
                        <span className="text-[11px] font-bold uppercase text-gray-700 dark:text-gray-300 block">
                          🛒 Prix d'Achat
                        </span>

                        {/* Input Prix d'Achat du Sac */}
                        <div>
                          <label className="block text-[10px] font-semibold text-gray-500 dark:text-gray-400 mb-1">
                            Prix d'Achat du Sac / Pièce ({parseFloat(weightPerPiece) > 0 ? `${weightPerPiece} Kg` : '1 Sac'}) :
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="Ex: 50.00 (DH / sac)"
                              value={buyPricePerPiece}
                              onChange={(e) => {
                                const val = e.target.value;
                                setBuyPricePerPiece(val);
                                const p = parseFloat(val) || 0;
                                const w = parseFloat(weightPerPiece) || 0;
                                if (p > 0 && w > 0) {
                                  setFormData((prev) => ({ ...prev, price_buy: (p / w).toFixed(2) }));
                                }
                              }}
                              className="w-full pl-3 pr-10 py-1.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">
                              DH
                            </span>
                          </div>
                        </div>

                        {/* Prix d'Achat par 1 Kg (Enregistré en Base) */}
                        <div>
                          <label className="block text-[11px] font-black uppercase text-purple-950 dark:text-purple-200 mb-1">
                            PRIX D'ACHAT PAR 1 KG (DH) *
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              required
                              placeholder="Ex: 10.00 DH / Kg"
                              value={formData.price_buy}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFormData((prev) => ({ ...prev, price_buy: val }));
                                const p = parseFloat(val) || 0;
                                const w = parseFloat(weightPerPiece) || 0;
                                if (p > 0 && w > 0) {
                                  setBuyPricePerPiece((p * w).toFixed(2));
                                }
                              }}
                              className="w-full pl-3 pr-16 py-2 bg-purple-50/50 dark:bg-slate-800 border border-purple-300 dark:border-purple-700 rounded-lg font-mono text-sm font-black text-purple-950 dark:text-white focus:ring-2 focus:ring-purple-500"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-purple-700 dark:text-purple-300">
                              DH / Kg
                            </span>
                          </div>
                        </div>

                        {parseFloat(buyPricePerPiece) > 0 && parseFloat(weightPerPiece) > 0 && (
                          <p className="text-[10px] text-purple-800 dark:text-purple-300 font-semibold">
                            ⚡ {buyPricePerPiece} DH pour {weightPerPiece} Kg = <strong>{(parseFloat(buyPricePerPiece) / parseFloat(weightPerPiece)).toFixed(2)} DH / 1 Kg</strong>
                          </p>
                        )}
                      </div>

                      {/* PRIX DE VENTE */}
                      <div className="p-3.5 bg-white dark:bg-slate-900 rounded-xl border border-purple-100 dark:border-slate-700 space-y-2.5 shadow-2xs">
                        <span className="text-[11px] font-bold uppercase text-gray-700 dark:text-gray-300 block">
                          💰 Prix de Vente
                        </span>

                        {/* Input Prix de Vente du Sac */}
                        <div>
                          <label className="block text-[10px] font-semibold text-gray-500 dark:text-gray-400 mb-1">
                            Prix de Vente du Sac / Pièce ({parseFloat(weightPerPiece) > 0 ? `${weightPerPiece} Kg` : '1 Sac'}) :
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              placeholder="Ex: 75.00 (DH / sac)"
                              value={sellPricePerPiece}
                              onChange={(e) => {
                                const val = e.target.value;
                                setSellPricePerPiece(val);
                                const p = parseFloat(val) || 0;
                                const w = parseFloat(weightPerPiece) || 0;
                                if (p > 0 && w > 0) {
                                  setFormData((prev) => ({ ...prev, price_sell: (p / w).toFixed(2) }));
                                }
                              }}
                              className="w-full pl-3 pr-10 py-1.5 bg-gray-50 dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-lg text-xs font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-bold text-gray-400">
                              DH
                            </span>
                          </div>
                        </div>

                        {/* Prix de Vente par 1 Kg (Enregistré en Base) */}
                        <div>
                          <label className="block text-[11px] font-black uppercase text-purple-950 dark:text-purple-200 mb-1">
                            PRIX DE VENTE PAR 1 KG (DH) *
                          </label>
                          <div className="relative">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              required
                              placeholder="Ex: 15.00 DH / Kg"
                              value={formData.price_sell}
                              onChange={(e) => {
                                const val = e.target.value;
                                setFormData((prev) => ({ ...prev, price_sell: val }));
                                const p = parseFloat(val) || 0;
                                const w = parseFloat(weightPerPiece) || 0;
                                if (p > 0 && w > 0) {
                                  setSellPricePerPiece((p * w).toFixed(2));
                                }
                              }}
                              className="w-full pl-3 pr-16 py-2 bg-purple-50/50 dark:bg-slate-800 border border-purple-300 dark:border-purple-700 rounded-lg font-mono text-sm font-black text-purple-950 dark:text-white focus:ring-2 focus:ring-purple-500"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-purple-700 dark:text-purple-300">
                              DH / Kg
                            </span>
                          </div>
                        </div>

                        {parseFloat(sellPricePerPiece) > 0 && parseFloat(weightPerPiece) > 0 && (
                          <p className="text-[10px] text-purple-800 dark:text-purple-300 font-semibold">
                            ⚡ {sellPricePerPiece} DH pour {weightPerPiece} Kg = <strong>{(parseFloat(sellPricePerPiece) / parseFloat(weightPerPiece)).toFixed(2)} DH / 1 Kg</strong>
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Price Buy (Standard Piece) */}
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                        Prix d'Achat Unitaire (DH) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        placeholder="150.00"
                        value={formData.price_buy}
                        onChange={(e) => setFormData({ ...formData, price_buy: e.target.value })}
                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 text-sm font-semibold text-gray-800 dark:text-white"
                      />
                    </div>

                    {/* Price Sell (Standard Piece) */}
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                        Prix de Vente Unitaire (DH) *
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        required
                        placeholder="Ex: 150.00 DH"
                        value={formData.price_sell}
                        onChange={(e) => setFormData({ ...formData, price_sell: e.target.value })}
                        className="w-full px-4 py-2.5 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 text-sm font-bold text-gray-900 dark:text-white"
                      />
                    </div>
                  </>
                )}

                {/* Min Stock Alert */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">
                    Alerte Stock Minimum
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.min_stock_alert}
                    onChange={(e) => setFormData({ ...formData, min_stock_alert: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl focus:ring-2 focus:ring-purple-500 text-sm font-semibold text-gray-800 dark:text-white"
                  />
                </div>

              </div>

              {/* IMAGE DU PRODUIT (Caisse, Magasinier & E-Commerce) */}
              <div className="space-y-2 pt-2 border-t border-gray-100 dark:border-slate-700">
                <div className="flex justify-between items-center">
                  <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300">
                    Image du Produit (Caisse, Magasinier & E-Commerce)
                  </label>
                  <span className="text-[11px] text-gray-400">JPG, PNG, WEBP (Max 3 Mo)</span>
                </div>

                <ProductImagePicker
                  imagePreview={imagePreview}
                  imageFile={imageFile}
                  imageUrl={formData.image}
                  onImageChange={handleImageChange}
                  disabled={submitting}
                />
              </div>

              {/* Real Visual Barcode Lines & Thermal Sticker Preview in Modal */}
              {formData.barcode && (
                <div className="pt-4 border-t border-gray-100 dark:border-slate-700">
                  <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-2">
                    Aperçu de l'Étiquette & Code-Barres Visuel
                  </label>
                  <BarcodeSticker
                    productTitle={formData.title}
                    price={formData.price_sell}
                    barcode={formData.barcode}
                  />
                </div>
              )}

              {/* Modal Footer */}
              <div className="pt-4 border-t border-gray-100 dark:border-slate-700 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 text-gray-700 dark:text-gray-200 font-semibold rounded-xl text-sm transition"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-bold rounded-xl text-sm transition shadow-lg shadow-purple-500/20 flex items-center gap-2 disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Enregistrer le Produit'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* 🖨️ Standalone Sticker Print Modal */}
      {stickerProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden p-6 border border-gray-100 dark:border-slate-700 space-y-4">
            <div className="flex justify-between items-center border-b pb-3 border-gray-100 dark:border-slate-700">
              <h3 className="font-bold text-lg text-gray-900 dark:text-white flex items-center gap-2">
                <Printer className="w-5 h-5 text-purple-600" />
                Imprimer l'Étiquette
              </h3>
              <button
                onClick={() => setStickerProduct(null)}
                className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-white rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <BarcodeSticker
              productTitle={stickerProduct.title}
              price={stickerProduct.price_sell}
              barcode={stickerProduct.barcode}
            />

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setStickerProduct(null)}
                className="px-4 py-2 bg-gray-100 dark:bg-slate-700 hover:bg-gray-200 dark:hover:bg-slate-600 text-gray-700 dark:text-gray-200 font-semibold rounded-xl text-xs transition"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Smartphone Camera Barcode Scanner Modal */}
      <CameraBarcodeScannerModal
        isOpen={isCameraScannerOpen}
        onClose={() => setIsCameraScannerOpen(false)}
        onScan={(scannedCode) => {
          setFormData((prev) => ({ ...prev, barcode: scannedCode }));
        }}
        title="Scanner le code-barres du produit"
        continuous={false}
      />

    </div>
  );
}
