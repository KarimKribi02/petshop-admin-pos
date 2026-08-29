import React, { useState, useEffect } from 'react';
import axios from '../api/axios';
import { 
  Users, 
  UserPlus, 
  ShieldCheck, 
  Edit3, 
  Trash2, 
  X, 
  Loader2, 
  CheckCircle2, 
  AlertTriangle, 
  KeyRound,
  Store,
  Building2
} from 'lucide-react';

export default function UsersManagement() {
  const [users, setUsers] = useState([]);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'CAISSIER',
    store_id: '',
  });

  const fetchData = async () => {
    setLoading(true);
    try {
      const [usersRes, storesRes] = await Promise.all([
        axios.get('/admin/users'),
        axios.get('/stores')
      ]);
      setUsers(usersRes.data?.data || usersRes.data || []);
      setStores(storesRes.data?.data || []);
    } catch (err) {
      console.error('Error fetching staff users & stores:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenModal = (user = null) => {
    setFeedback({ type: '', message: '' });
    if (user) {
      setEditingUser(user);
      setFormData({
        name: user.name || '',
        email: user.email || '',
        password: '', // Keep empty unless editing
        role: user.roles?.[0]?.name || user.role || 'CAISSIER',
        store_id: user.store_id || '',
      });
    } else {
      setEditingUser(null);
      setFormData({
        name: '',
        email: '',
        password: '',
        role: 'CAISSIER',
        store_id: '',
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: '', message: '' });

    const payload = {
      ...formData,
      store_id: formData.store_id ? formData.store_id : null,
    };

    try {
      if (editingUser) {
        await axios.put(`/admin/users/${editingUser.id}`, payload);
        setFeedback({ type: 'success', message: 'Utilisateur mis à jour avec succès!' });
      } else {
        await axios.post('/admin/users', payload);
        setFeedback({ type: 'success', message: 'Nouveau compte créé avec succès!' });
      }

      fetchData();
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

  const handleDelete = async (user) => {
    if (!window.confirm(`Voulez-vous supprimer le compte de ${user.name} ?`)) return;
    try {
      await axios.delete(`/admin/users/${user.id}`);
      fetchData();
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
            <Users className="w-7 h-7 text-indigo-600 dark:text-indigo-400" />
            Gestion du Personnel (Staff Multi-Magasins)
          </h1>
          <p className="text-slate-500 dark:text-gray-400 text-xs mt-1">
            Créez et affectez les Caissiers et Magasiniers à leurs branches respectives (Store A / Store B).
          </p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs transition shadow-lg shadow-indigo-500/20 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Ajouter un Employé
        </button>
      </div>

      {/* Users Table & Mobile Cards */}
      <div className="bg-white dark:bg-slate-800 rounded-3xl border border-slate-100 dark:border-slate-700 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-400 flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
            <span className="text-xs font-bold">Chargement des comptes...</span>
          </div>
        ) : (
          <>
            {/* Desktop View Table (hidden on mobile) */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-900 text-slate-400 text-xs font-bold uppercase tracking-wider">
                  <tr>
                    <th className="py-4 px-6">Employé</th>
                    <th className="py-4 px-6">Email</th>
                    <th className="py-4 px-6">Magasin / Branche</th>
                    <th className="py-4 px-6 text-center">Rôle & Accès</th>
                    <th className="py-4 px-6 text-center">Date de Création</th>
                    <th className="py-4 px-6 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="py-12 text-center text-slate-400 text-xs font-bold">
                        Aucun utilisateur trouvé.
                      </td>
                    </tr>
                  ) : (
                    users.map((user) => {
                      const roleName = user.roles?.[0]?.name || user.role || 'CAISSIER';
                      return (
                        <tr key={user.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-700/50 transition">
                          <td className="py-4 px-6 font-bold text-slate-900 dark:text-white flex items-center gap-3">
                            <div className="w-9 h-9 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-black text-xs">
                              {(user.name || 'U').charAt(0).toUpperCase()}
                            </div>
                            <span className="text-xs font-bold">{user.name}</span>
                          </td>
                          <td className="py-4 px-6 text-slate-600 dark:text-slate-300 font-mono text-xs">{user.email}</td>
                          <td className="py-4 px-6">
                            {user.store ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-extrabold text-[11px] rounded-xl border border-emerald-100 dark:border-emerald-800">
                                <Store className="w-3 h-3" />
                                {user.store.name}
                              </span>
                            ) : (
                              <span className="text-slate-400 text-xs font-semibold italic">
                                Tous les Magasins (Global)
                              </span>
                            )}
                          </td>
                          <td className="py-4 px-6 text-center">
                            <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase ${
                              roleName === 'ADMIN' 
                                ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300'
                                : roleName === 'CAISSIER'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                            }`}>
                              <ShieldCheck className="w-3.5 h-3.5" />
                              {roleName}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-center text-xs text-slate-400 font-mono">
                            {user.created_at ? new Date(user.created_at).toLocaleDateString('fr-FR') : '-'}
                          </td>
                          <td className="py-4 px-6 text-center">
                            <div className="flex items-center justify-center gap-2">
                              <button
                                onClick={() => handleOpenModal(user)}
                                className="p-2 text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-700 rounded-xl transition cursor-pointer"
                                title="Modifier"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDelete(user)}
                                className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-700 rounded-xl transition cursor-pointer"
                                title="Supprimer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* 📱 Mobile Card Layout (Visible on mobile < md) */}
            <div className="block md:hidden divide-y divide-slate-100 dark:divide-slate-700">
              {users.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs font-bold">
                  Aucun utilisateur trouvé.
                </div>
              ) : (
                users.map((user) => {
                  const roleName = user.roles?.[0]?.name || user.role || 'CAISSIER';
                  return (
                    <div key={user.id} className="p-4 space-y-3">
                      <div className="flex justify-between items-start gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-2xl bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-black text-sm shrink-0">
                            {(user.name || 'U').charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h4 className="font-bold text-sm text-slate-900 dark:text-white">{user.name}</h4>
                            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono block">{user.email}</span>
                          </div>
                        </div>

                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black uppercase shrink-0 ${
                          roleName === 'ADMIN' 
                            ? 'bg-purple-100 dark:bg-purple-950/60 text-purple-800 dark:text-purple-300'
                            : roleName === 'CAISSIER'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                            : 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300'
                        }`}>
                          <ShieldCheck className="w-3 h-3" />
                          {roleName}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-700 text-xs">
                        {user.store ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[11px] rounded-lg border border-emerald-100 dark:border-emerald-800">
                            <Store className="w-3 h-3" />
                            {user.store.name}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs font-medium italic">
                            Tous les Magasins (Global)
                          </span>
                        )}

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleOpenModal(user)}
                            className="px-3 py-1.5 bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Modifier
                          </button>
                          <button
                            onClick={() => handleDelete(user)}
                            className="p-1.5 bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 rounded-xl text-xs font-bold transition cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>

      {/* Modal: Add / Edit Staff User */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in duration-150 border border-slate-100 dark:border-slate-700">
            
            <div className="p-6 bg-slate-900 text-white flex justify-between items-center">
              <h3 className="text-base font-bold">
                {editingUser ? 'Modifier l\'Employé' : 'Ajouter un Nouveau Compte'}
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
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-gray-300 mb-1">Nom Complet *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Karim Benali"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-gray-300 mb-1">Email *</label>
                <input
                  type="email"
                  required
                  placeholder="caisse2@petshop.ma"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-mono text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-gray-300 mb-1">
                  Rôle & Permissions *
                </label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold text-slate-800 dark:text-white"
                >
                  <option value="CAISSIER">CAISSIER (Accès POS Terminal)</option>
                  <option value="MAGASINIER">MAGASINIER (Accès Entrée Stock)</option>
                  <option value="ADMIN">ADMIN (Accès Total Admin)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-gray-300 mb-1">
                  Magasin Assigné (Branche)
                </label>
                <select
                  value={formData.store_id}
                  onChange={(e) => setFormData({ ...formData, store_id: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs font-bold text-slate-800 dark:text-white"
                >
                  <option value="">Aucun / Tous les Magasins (Admin Global)</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-slate-600 dark:text-gray-300 mb-1">
                  {editingUser ? 'Nouveau Mot de passe (Laisser vide si inchangé)' : 'Mot de passe *'}
                </label>
                <div className="relative">
                  <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                  <input
                    type="password"
                    required={!editingUser}
                    placeholder="••••••••"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl text-xs text-slate-900 dark:text-white"
                  />
                </div>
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
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-2xl text-xs flex items-center gap-2 transition cursor-pointer disabled:opacity-50 shadow-md"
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
