import React, { useState, useEffect } from 'react';
import axios, { getImageUrl } from '../api/axios';
import {
  FolderTree,
  Plus,
  Search,
  Edit3,
  Trash2,
  Upload,
  X,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Package,
  Tag,
  LayoutGrid,
  List,
} from 'lucide-react';

export default function CategoriesManagement() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'

  const getCategoryImageUrl = (url) => getImageUrl(url);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    image_url: '',
    parent_id: '',
    is_active: true,
  });
  const [imageFile, setImageFile] = useState(null);

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/admin/categories');
      setCategories(res.data?.data || res.data || []);
    } catch (err) {
      console.error('Error fetching categories:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchCategories(); }, []);

  const handleOpenModal = (cat = null) => {
    setFeedback({ type: '', message: '' });
    setImageFile(null);
    if (cat) {
      setEditingCategory(cat);
      setFormData({
        name: cat.name || '',
        description: cat.description || '',
        image_url: cat.image || '',
        parent_id: cat.parent_id || '',
        is_active: cat.is_active ?? true,
      });
    } else {
      setEditingCategory(null);
      setFormData({ name: '', description: '', image_url: '', parent_id: '', is_active: true });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', message: '' });
    try {
      const data = new FormData();
      data.append('name', formData.name);
      data.append('description', formData.description);
      data.append('is_active', formData.is_active ? '1' : '0');
      if (formData.parent_id) data.append('parent_id', formData.parent_id);
      if (formData.image_url) data.append('image', formData.image_url);
      if (imageFile) data.append('image_file', imageFile);

      if (editingCategory) {
        data.append('_method', 'PUT');
        await axios.post(`/admin/categories/${editingCategory.id}`, data, { headers: { 'Content-Type': 'multipart/form-data' } });
        setFeedback({ type: 'success', message: 'Cat�gorie mise � jour !' });
      } else {
        await axios.post('/admin/categories', data, { headers: { 'Content-Type': 'multipart/form-data' } });
        setFeedback({ type: 'success', message: 'Nouvelle cat�gorie cr��e !' });
      }
      fetchCategories();
      setTimeout(() => setIsModalOpen(false), 1000);
    } catch (err) {
      setFeedback({ type: 'error', message: err.response?.data?.message || "Erreur lors de l'enregistrement." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (cat) => {
    if (!window.confirm(`Supprimer la cat�gorie "${cat.name}" ?`)) return;
    try {
      await axios.delete(`/admin/categories/${cat.id}`);
      fetchCategories();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur de suppression.');
    }
  };

  const filteredCategories = categories.filter(c =>
    c.name.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const parentOptions = categories.filter(c => !c.parent_id);

  // Gradient colors per index for cards without image
  const gradients = [
    'from-emerald-500 to-teal-600',
    'from-amber-400 to-orange-500',
    'from-purple-500 to-pink-500',
    'from-sky-400 to-blue-500',
    'from-rose-400 to-red-500',
    'from-cyan-400 to-teal-500',
    'from-indigo-400 to-violet-500',
    'from-lime-400 to-green-500',
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 flex items-center justify-center">
            <FolderTree className="w-6 h-6 text-emerald-800 dark:text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
              Gestion des Cat�gories
            </h1>
            <p className="text-gray-400 text-sm mt-0.5">
              {categories.length} cat�gorie{categories.length !== 1 ? 's' : ''} au total
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {/* View toggle */}
          <div className="flex items-center bg-gray-100 dark:bg-slate-700 rounded-xl p-1 gap-1">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-lg transition cursor-pointer ${viewMode === 'grid' ? 'bg-white dark:bg-slate-600 shadow text-emerald-700' : 'text-gray-400 hover:text-gray-600'}`}
              title="Vue grille"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-lg transition cursor-pointer ${viewMode === 'list' ? 'bg-white dark:bg-slate-600 shadow text-emerald-700' : 'text-gray-400 hover:text-gray-600'}`}
              title="Vue liste"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center gap-2 px-5 py-3 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl text-sm transition shadow-lg cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            Ajouter une Cat�gorie
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-2xl shadow-sm border border-gray-100 dark:border-slate-700">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Rechercher une cat�gorie..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-gray-50 dark:bg-slate-900 border border-gray-100 dark:border-slate-700 rounded-xl text-sm text-gray-800 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600"
          />
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-gray-400 gap-3">
          <Loader2 className="w-10 h-10 animate-spin text-emerald-700" />
          <span className="text-sm font-medium">Chargement des cat�gories...</span>
        </div>
      ) : filteredCategories.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center text-center bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700">
          <div className="w-16 h-16 rounded-2xl bg-gray-100 dark:bg-slate-700 flex items-center justify-center mb-4">
            <FolderTree className="w-8 h-8 text-gray-300 dark:text-slate-500" />
          </div>
          <p className="font-bold text-gray-500 dark:text-gray-400">Aucune catégorie trouvée</p>
          <p className="text-sm text-gray-400 mt-1">Ajoutez votre première catégorie ci-dessus.</p>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {filteredCategories.map((cat, idx) => {
            const imgSrc = cat.image ? getCategoryImageUrl(cat.image) : null;
            const grad = gradients[idx % gradients.length];
            const initials = cat.name.substring(0, 2).toUpperCase();

            return (
              <div
                key={cat.id}
                className="group bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-200 overflow-hidden flex flex-col"
              >
                {/* Card image/avatar */}
                <div className={`relative w-full aspect-square bg-gradient-to-br ${grad} flex items-center justify-center overflow-hidden`}>
                  {imgSrc ? (
                    <img
                      src={imgSrc}
                      alt={cat.name}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      onError={(e) => { e.target.onerror = null; e.target.style.display = 'none'; }}
                    />
                  ) : (
                    <span className="text-white text-3xl font-black opacity-80">{initials}</span>
                  )}

                  {/* Status badge top-right */}
                  <span className={`absolute top-2 right-2 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wide ${
                    cat.is_active
                      ? 'bg-emerald-500 text-white'
                      : 'bg-gray-400 text-white'
                  }`}>
                    {cat.is_active ? 'Actif' : 'Inactif'}
                  </span>

                  {/* Action buttons appear on hover */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-3">
                    <button
                      onClick={() => handleOpenModal(cat)}
                      className="p-2.5 bg-white/90 hover:bg-white text-gray-700 rounded-xl cursor-pointer shadow transition"
                      title="Modifier"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(cat)}
                      className="p-2.5 bg-white/90 hover:bg-rose-600 hover:text-white text-rose-500 rounded-xl cursor-pointer shadow transition"
                      title="Supprimer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Card footer info */}
                <div className="p-3 flex-1 flex flex-col gap-1">
                  <h3 className="font-bold text-sm text-gray-900 dark:text-white line-clamp-1">{cat.name}</h3>
                  {cat.description && (
                    <p className="text-[11px] text-gray-400 line-clamp-2">{cat.description}</p>
                  )}
                  <div className="mt-auto pt-2 flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                    <Package className="w-3.5 h-3.5" />
                    {cat.products_count || 0} produit{(cat.products_count || 0) !== 1 ? 's' : ''}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-100 dark:border-slate-700 shadow-sm overflow-hidden">
          
          {/* Desktop Table View (hidden on mobile) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 dark:bg-slate-900 text-gray-400 text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-4 px-6">Nom</th>
                  <th className="py-4 px-6">Description</th>
                  <th className="py-4 px-6">Produits</th>
                  <th className="py-4 px-6">Date</th>
                  <th className="py-4 px-6 text-center">Statut</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                {filteredCategories.map((cat, idx) => {
                  const imgSrc = cat.image ? getCategoryImageUrl(cat.image) : null;
                  const grad = gradients[idx % gradients.length];
                  return (
                    <tr key={cat.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-700/50 transition">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-gradient-to-br ${grad} flex items-center justify-center`}>
                            {imgSrc
                              ? <img src={imgSrc} alt={cat.name} className="w-full h-full object-cover" onError={(e) => { e.target.onerror = null; e.target.style.display = 'none'; }} />
                              : <span className="text-white text-xs font-black">{cat.name.substring(0, 2).toUpperCase()}</span>
                            }
                          </div>
                          <span className="font-bold text-gray-900 dark:text-white">{cat.name}</span>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-gray-400 text-xs max-w-xs truncate">{cat.description || '—'}</td>
                      <td className="py-4 px-6 font-bold text-gray-700 dark:text-gray-300 flex items-center gap-1.5">
                        <Package className="w-3.5 h-3.5 text-emerald-600" />
                        {cat.products_count || 0}
                      </td>
                      <td className="py-4 px-6 text-xs text-gray-400 font-mono">{new Date(cat.created_at).toLocaleDateString()}</td>
                      <td className="py-4 px-6 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${cat.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-400'}`}>
                          {cat.is_active ? 'Actif' : 'Inactif'}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => handleOpenModal(cat)} className="p-2 text-gray-400 hover:text-blue-600 rounded-lg cursor-pointer transition" title="Modifier"><Edit3 className="w-4 h-4" /></button>
                          <button onClick={() => handleDelete(cat)} className="p-2 text-gray-400 hover:text-rose-600 rounded-lg cursor-pointer transition" title="Supprimer"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* 📱 Mobile Cards View (Visible on mobile < md) */}
          <div className="block md:hidden divide-y divide-gray-100 dark:divide-slate-700">
            {filteredCategories.map((cat, idx) => {
              const imgSrc = cat.image ? getCategoryImageUrl(cat.image) : null;
              const grad = gradients[idx % gradients.length];
              return (
                <div key={cat.id} className="p-4 space-y-3">
                  <div className="flex justify-between items-center gap-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-xl overflow-hidden shrink-0 bg-gradient-to-br ${grad} flex items-center justify-center`}>
                        {imgSrc
                          ? <img src={imgSrc} alt={cat.name} className="w-full h-full object-cover" onError={(e) => { e.target.onerror = null; e.target.style.display = 'none'; }} />
                          : <span className="text-white text-xs font-black">{cat.name.substring(0, 2).toUpperCase()}</span>
                        }
                      </div>
                      <div>
                        <h4 className="font-bold text-sm text-gray-900 dark:text-white">{cat.name}</h4>
                        <span className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                          <Package className="w-3 h-3 text-emerald-600" /> {cat.products_count || 0} produits
                        </span>
                      </div>
                    </div>

                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${cat.is_active ? 'bg-emerald-100 text-emerald-700' : 'bg-gray-100 text-gray-400'}`}>
                      {cat.is_active ? 'Actif' : 'Inactif'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-slate-700 text-xs">
                    <span className="text-gray-400 font-mono text-[11px]">
                      {new Date(cat.created_at).toLocaleDateString()}
                    </span>

                    <div className="flex items-center gap-2">
                      <button onClick={() => handleOpenModal(cat)} className="px-3 py-1.5 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer">
                        <Edit3 className="w-3.5 h-3.5" /> Modifier
                      </button>
                      <button onClick={() => handleDelete(cat)} className="p-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition cursor-pointer" title="Supprimer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-gray-100 dark:border-slate-700">
            <div className="p-6 border-b border-gray-100 dark:border-slate-700 flex justify-between items-center">
              <div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                  {editingCategory ? 'Modifier la Cat�gorie' : 'Nouvelle Cat�gorie'}
                </h3>
                <p className="text-xs text-gray-400 mt-0.5">Configurez les d�tails de la cat�gorie.</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-white rounded-full cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {feedback.message && (
                <div className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
                  {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-rose-600" />}
                  {feedback.message}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">Nom de la Cat�gorie *</label>
                <input
                  type="text" required
                  placeholder="ex: Croquettes Chats, Accessoires..."
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">Description</label>
                <textarea
                  rows="3"
                  placeholder="D�crivez la cat�gorie..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-sm text-gray-800 dark:text-white resize-none focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">Image de la Cat�gorie</label>
                <div className="flex gap-2">
                  <input
                    type="url"
                    placeholder="https://..."
                    value={formData.image_url}
                    onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
                    className="w-full px-4 py-2.5 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-xs text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <label className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                    <Upload className="w-4 h-4" />
                    T�l�verser
                    <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files[0])} className="hidden" />
                  </label>
                </div>
                {imageFile && (
                  <p className="text-[11px] text-emerald-700 mt-1 font-medium">? Fichier s�lectionn� : {imageFile.name}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-600 dark:text-gray-300 mb-1">Cat�gorie Parente (optionnel)</label>
                <select
                  value={formData.parent_id}
                  onChange={(e) => setFormData({ ...formData, parent_id: e.target.value })}
                  className="w-full px-4 py-3 bg-gray-50 dark:bg-slate-900 border border-gray-200 dark:border-slate-700 rounded-xl text-sm font-semibold text-gray-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="">Aucune (Niveau sup�rieur)</option>
                  {parentOptions.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-slate-900 rounded-xl border border-gray-100 dark:border-slate-700">
                <div>
                  <span className="block text-xs font-bold text-gray-800 dark:text-gray-200">Statut Actif</span>
                  <span className="text-[11px] text-gray-400">Visible sur la boutique si actif.</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:bg-emerald-600 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-4 dark:bg-slate-600"></div>
                </label>
              </div>

              <div className="pt-4 border-t border-gray-100 dark:border-slate-700 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-3 bg-gray-100 dark:bg-slate-700 text-gray-700 dark:text-gray-200 font-bold rounded-xl text-xs hover:bg-gray-200 transition cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-xl text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : (editingCategory ? 'Enregistrer' : 'Cr�er la Cat�gorie')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
