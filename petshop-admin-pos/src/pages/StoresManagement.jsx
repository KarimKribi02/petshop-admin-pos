import React, { useState, useEffect } from 'react';
import axios from '../api/axios';
import { 
  Store, 
  Plus, 
  Edit3, 
  Trash2, 
  X, 
  Loader2, 
  CheckCircle2, 
  AlertTriangle, 
  MapPin, 
  Phone, 
  Building2, 
  Users, 
  ShoppingBag,
  RefreshCw
} from 'lucide-react';

export default function StoresManagement() {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingStore, setEditingStore] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    address: '',
    phone: '',
    is_active: true,
  });

  const fetchStores = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/stores');
      setStores(res.data?.data || []);
    } catch (err) {
      console.error('Error fetching stores:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStores();
  }, []);

  const handleOpenModal = (store = null) => {
    setFeedback({ type: '', message: '' });
    if (store) {
      setEditingStore(store);
      setFormData({
        name: store.name || '',
        code: store.code || '',
        address: store.address || '',
        phone: store.phone || '',
        is_active: store.is_active ?? true,
      });
    } else {
      setEditingStore(null);
      setFormData({
        name: '',
        code: '',
        address: '',
        phone: '',
        is_active: true,
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    try {
      if (editingStore) {
        await axios.put(`/admin/stores/${editingStore.id}`, formData);
        setFeedback({ type: 'success', message: 'Magasin mis à jour avec succès!' });
      } else {
        await axios.post('/admin/stores', formData);
        setFeedback({ type: 'success', message: 'Nouveau magasin créé avec succès!' });
      }

      fetchStores();
      setTimeout(() => setIsModalOpen(false), 1200);
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err.response?.data?.message || 'Erreur lors de l\'enregistrement.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (store) => {
    if (!window.confirm(`Voulez-vous supprimer ou désactiver le magasin ${store.name} ?`)) return;
    try {
      const res = await axios.delete(`/admin/stores/${store.id}`);
      alert(res.data?.message || 'Magasin supprimé avec succès.');
      fetchStores();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur de suppression.');
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 bg-slate-50/50 dark:bg-slate-900 min-h-screen">
      
      {/* Header Banner */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white dark:bg-slate-800 p-6 rounded-3xl shadow-sm border border-slate-100 dark:border-slate-700">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-3 tracking-tight">
            <Building2 className="w-7 h-7 text-emerald-800 dark:text-emerald-400" />
            Gestion des Magasins (Multi-Boutiques)
          </h1>
          <p className="text-slate-500 dark:text-gray-400 text-xs mt-1">
            Gérez vos différentes branches (Store A - Gueliz, Store B - Agdal) et leur inventaire dédié.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchStores}
            disabled={loading}
            className="p-2.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-slate-700 dark:text-gray-200 rounded-2xl transition shadow-sm cursor-pointer"
            title="Actualiser"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-800' : ''}`} />
          </button>
          <button
            onClick={() => handleOpenModal()}
            className="flex items-center gap-2 px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-2xl text-xs transition shadow-lg shadow-emerald-800/20 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nouveau Magasin
          </button>
        </div>
      </div>

      {/* Stores Grid / Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {loading ? (
          <div className="col-span-full py-16 text-center text-slate-400 flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-emerald-800" />
            <span className="text-xs font-bold">Chargement des magasins...</span>
          </div>
        ) : stores.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700">
            Aucun magasin configuré. Cliquez sur "Nouveau Magasin" pour commencer.
          </div>
        ) : (
          stores.map((store) => (
            <div 
              key={store.id} 
              className="bg-white dark:bg-slate-800 rounded-3xl p-6 border border-slate-100 dark:border-slate-700 shadow-sm hover:shadow-md transition space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex justify-between items-start">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold border border-emerald-100 dark:border-emerald-800">
                      <Store className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-slate-900 dark:text-white text-base leading-tight">{store.name}</h3>
                      <span className="font-mono text-[11px] font-bold text-slate-400">{store.code}</span>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                    store.is_active 
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300' 
                      : 'bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}>
                    {store.is_active ? 'Actif' : 'Inactif'}
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-slate-600 dark:text-gray-300 pt-2 border-t border-slate-100 dark:border-slate-700">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{store.address || 'Adresse non renseignée'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="font-mono">{store.phone || 'Non renseigné'}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2">
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-900 rounded-2xl text-center border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center justify-center gap-1">
                      <Users className="w-3 h-3" /> Personnel
                    </span>
                    <span className="text-sm font-black text-slate-900 dark:text-white mt-0.5 block">
                      {store.users_count ?? '-'}
                    </span>
                  </div>
                  <div className="p-2.5 bg-slate-50 dark:bg-slate-900 rounded-2xl text-center border border-slate-100 dark:border-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center justify-center gap-1">
                      <ShoppingBag className="w-3 h-3" /> Ventes POS
                    </span>
                    <span className="text-sm font-black text-slate-900 dark:text-white mt-0.5 block">
                      {store.orders_count ?? '-'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-2">
                <button
                  onClick={() => handleOpenModal(store)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-gray-200 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" /> Modifier
                </button>
                <button
                  onClick={() => handleDelete(store)}
                  className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Supprimer
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Modal: Add / Edit Store */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-150 border border-slate-100 dark:border-slate-700">
            
            <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="text-base font-bold flex items-center gap-2">
                <Store className="w-5 h-5 text-emerald-400" />
                {editingStore ? 'Modifier le Magasin' : 'Ajouter un Nouveau Magasin'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              
              {feedback.message && (
                <div className={`p-3 rounded-2xl text-xs font-medium flex items-center gap-2 ${
                  feedback.type === 'success' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}>
                  {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <AlertTriangle className="w-4 h-4 text-rose-600" />}
                  {feedback.message}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-gray-300 mb-1">
                  Nom du Magasin *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Store A (Gueliz)"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-gray-300 mb-1">
                  Code Unique *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: STORE_A, GUELIZ_01"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase().replace(/\s+/g, '_') })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-mono font-bold text-slate-900 dark:text-white uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-gray-300 mb-1">
                  Adresse de la Branche
                </label>
                <input
                  type="text"
                  placeholder="Ex: Av. Mohammed V, Guéliz, Marrakech"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-gray-300 mb-1">
                  Téléphone
                </label>
                <input
                  type="text"
                  placeholder="Ex: +212 5 24 43 00 00"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-mono font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="rounded text-emerald-800 focus:ring-emerald-700"
                />
                <label htmlFor="is_active" className="text-xs font-bold text-slate-700 dark:text-gray-300 cursor-pointer">
                  Magasin Actif & Opérationnel
                </label>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-700 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-gray-200 font-bold rounded-2xl text-xs hover:bg-slate-200 dark:hover:bg-slate-600 transition cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white font-bold rounded-2xl text-xs flex items-center gap-2 transition cursor-pointer disabled:opacity-50 shadow-md"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Enregistrer'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

    </div>
  );
}
