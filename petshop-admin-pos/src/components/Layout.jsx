import { useState, useEffect } from 'react';
import { Link, useLocation, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import axios, { getImageUrl } from '../api/axios';
import ChangePasswordModal from './ChangePasswordModal';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Globe,
  PackagePlus, 
  Package, 
  LogOut, 
  KeyRound,
  User, 
  Users as UsersIcon,
  Award,
  Truck,
  FileText,
  FolderTree,
  HelpCircle,
  Settings as SettingsIcon,
  Store, 
  Building2,
  Menu, 
  X 
} from 'lucide-react';

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [changePasswordOpen, setChangePasswordOpen] = useState(false);
  const [storeSettings, setStoreSettings] = useState(null);

  useEffect(() => {
    axios.get('/settings').then(res => {
      if (res.data?.data) {
        setStoreSettings(res.data.data);
      }
    }).catch(err => console.error('Error fetching settings for Layout:', err));
  }, []);

  const getLogoUrl = (url) => getImageUrl(url);

  const userRoles = Array.isArray(user?.roles)
    ? user.roles
    : user?.role
    ? [user.role]
    : [];

  const upperRoles = userRoles.map((r) => String(r).toUpperCase());
  const isAdmin = upperRoles.includes('ADMIN');
  const isCaissier = upperRoles.includes('CAISSIER');
  const isMagasinier = upperRoles.includes('MAGASINIER');

  const navItems = [
    {
      label: 'Tableau de bord',
      path: '/admin',
      icon: LayoutDashboard,
      show: isAdmin,
    },
    {
      label: 'Terminal POS (Caisse)',
      path: '/pos',
      icon: ShoppingCart,
      show: isCaissier || isAdmin,
    },
    {
      label: 'Commandes Web',
      path: '/web-orders',
      icon: Globe,
      show: isCaissier || isAdmin,
    },
    {
      label: 'Entrée Stock',
      path: '/stock-entry',
      icon: PackagePlus,
      show: isMagasinier || isAdmin,
    },
    {
      label: 'Liste des Produits',
      path: '/products',
      icon: Package,
      show: isAdmin,
    },
    {
      label: 'Catégories',
      path: '/categories',
      icon: FolderTree,
      show: isAdmin,
    },
    {
      label: 'Blog & Articles',
      path: '/blog',
      icon: FileText,
      show: isAdmin,
    },
    {
      label: 'Gestion FAQs',
      path: '/faqs',
      icon: HelpCircle,
      show: isAdmin,
    },
    {
      label: 'Gestion Personnel',
      path: '/users',
      icon: UsersIcon,
      show: isAdmin,
    },
    {
      label: 'Gestion Magasins',
      path: '/stores',
      icon: Building2,
      show: isAdmin,
    },
    {
      label: 'Gestion des Marques',
      path: '/brands',
      icon: Award,
      show: isAdmin,
    },
    {
      label: 'Fournisseurs',
      path: '/suppliers',
      icon: Truck,
      show: isMagasinier || isAdmin,
    },
    {
      label: 'Historique Ventes',
      path: '/sales-history',
      icon: ShoppingCart,
      show: isCaissier || isAdmin,
    },
    {
      label: 'Historique Achats',
      path: '/purchases-history',
      icon: FileText,
      show: isMagasinier || isAdmin,
    },
    {
      label: 'Paramètres',
      path: '/settings',
      icon: SettingsIcon,
      show: isAdmin,
    },
  ].filter((item) => item.show);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const primaryRole = upperRoles[0] || 'USER';

  const getRoleBadgeStyle = (role) => {
    switch (role) {
      case 'ADMIN':
        return 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800';
      case 'CAISSIER':
        return 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'MAGASINIER':
        return 'bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      default:
        return 'bg-gray-100 dark:bg-slate-700 text-gray-800 dark:text-gray-200 border-gray-200 dark:border-slate-600';
    }
  };

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-slate-900 text-gray-800 dark:text-gray-100 font-sans overflow-hidden">
      
      {/* Off-Canvas Mobile Drawer Backdrop Overlay */}
      {mobileMenuOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs md:hidden animate-in fade-in duration-200"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 bg-white dark:bg-slate-950 border-r border-slate-100 dark:border-slate-800 text-slate-800 dark:text-white flex flex-col justify-between transition-transform duration-300 ease-in-out md:static md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        <div>
          {/* Brand Logo */}
          <div className="flex items-center justify-between h-20 px-6 border-b border-slate-100 dark:border-slate-800/80">
            <Link to="/admin" className="flex items-center space-x-3 overflow-hidden">
              {storeSettings?.logo_url ? (
                <img 
                  src={getLogoUrl(storeSettings.logo_url)} 
                  alt={storeSettings.store_name || 'Logo'} 
                  className="h-10 max-w-[160px] object-contain"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              ) : (
                <div className="flex items-center space-x-3">
                  <div className="p-2.5 bg-emerald-800 rounded-2xl text-white shadow-sm">
                    <Store className="w-5 h-5" />
                  </div>
                  <span className="text-lg font-black tracking-tight text-slate-900 dark:text-white uppercase">
                    {storeSettings?.store_name || 'PETSHOP POS'}
                  </span>
                </div>
              )}
            </Link>
            <button
              type="button"
              className="md:hidden text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              onClick={() => setMobileMenuOpen(false)}
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="mt-6 px-4 space-y-1 overflow-y-auto max-h-[calc(100vh-220px)]">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center space-x-3 px-4 py-3 rounded-2xl text-xs font-bold transition-all duration-150 ${
                    isActive
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-black shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* User Card & Logout Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="p-3 bg-slate-50 dark:bg-slate-900 rounded-2xl flex items-center space-x-3 border border-slate-100 dark:border-slate-800">
            <div className="w-9 h-9 rounded-full bg-emerald-200 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-black flex items-center justify-center text-xs shrink-0 border border-emerald-300 dark:border-emerald-800">
              {user?.name?.substring(0, 2).toUpperCase() || 'AP'}
            </div>
            <div className="flex-1 min-w-0">
              <span className="block text-xs font-bold text-slate-900 dark:text-white truncate">{user?.name || 'Admin Principal'}</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-400 block truncate">{primaryRole}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              setChangePasswordOpen(true);
            }}
            className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>Changer mot de passe</span>
          </button>

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-colors border border-rose-100 dark:border-rose-900/30 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Déconnexion</span>
          </button>
        </div>
      </aside>

      {/* Main Content & Top Navbar */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        
        {/* Top Navbar */}
        <header className="h-14 sm:h-16 shrink-0 bg-white dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 flex items-center justify-between gap-2 px-3 sm:px-6 shadow-sm">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0 flex-1">
            <button
              type="button"
              className="md:hidden shrink-0 p-1.5 -ml-1 rounded-lg text-gray-600 dark:text-gray-300 hover:bg-slate-100 dark:hover:bg-slate-700 focus:outline-none cursor-pointer"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
            </button>
            <h1 className="text-sm sm:text-lg md:text-xl font-bold text-gray-900 dark:text-white truncate">
              {navItems.find((i) => i.path === location.pathname)?.label || 'Petshop Management'}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            {/* User Info & Role Badge */}
            <div className="flex items-center gap-2 sm:gap-3">
              <span className="text-sm font-semibold text-gray-800 dark:text-gray-200 hidden sm:inline-block">
                {user?.name}
              </span>
              <span className={`px-2 sm:px-2.5 py-1 text-[10px] sm:text-xs font-black rounded-lg border uppercase whitespace-nowrap ${getRoleBadgeStyle(primaryRole)}`}>
                {primaryRole}
              </span>
            </div>

            {/* Top Change Password Button */}
            <button
              type="button"
              onClick={() => setChangePasswordOpen(true)}
              className="flex items-center justify-center gap-1.5 p-2 sm:px-3 sm:py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700/70 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition border border-slate-200 dark:border-slate-600 cursor-pointer"
              title="Changer le mot de passe"
            >
              <KeyRound className="w-4 h-4" />
              <span className="hidden md:inline">Mot de passe</span>
            </button>

            {/* Top Logout Button */}
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-1.5 p-2 sm:px-3 sm:py-1.5 text-xs font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 rounded-lg transition border border-rose-200 dark:border-rose-900/40 cursor-pointer"
              title="Déconnexion"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </header>

        {/* Dynamic Route Content */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-6 pb-24 md:pb-6 bg-gray-50 dark:bg-slate-900">
          <Outlet />
        </main>
      </div>

      {/* 📱 Mobile Bottom Navigation Bar (Thumb Zone Access) */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 flex items-center justify-around px-1.5 py-2 shadow-lg pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
        {isMagasinier ? (
          <>
            <Link
              to="/products"
              className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
                location.pathname === '/products'
                  ? 'text-blue-600 dark:text-blue-400 font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Package className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Stock</span>
            </Link>
            <Link
              to="/stock-entry"
              className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
                location.pathname === '/stock-entry'
                  ? 'text-blue-600 dark:text-blue-400 font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <PackagePlus className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Entrée</span>
            </Link>
            <Link
              to="/purchases-history"
              className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition ${
                location.pathname === '/purchases-history'
                  ? 'text-blue-600 dark:text-blue-400 font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <FileText className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Historique</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center py-1 px-2.5 rounded-xl text-slate-500 dark:text-slate-400"
            >
              <Menu className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Plus</span>
            </button>
          </>
        ) : isCaissier ? (
          <>
            <Link
              to="/pos"
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition ${
                location.pathname === '/pos'
                  ? 'text-emerald-600 dark:text-emerald-400 font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <ShoppingCart className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Caisse POS</span>
            </Link>
            <Link
              to="/web-orders"
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition ${
                location.pathname === '/web-orders'
                  ? 'text-emerald-600 dark:text-emerald-400 font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Globe className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Commandes</span>
            </Link>
            <Link
              to="/sales-history"
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition ${
                location.pathname === '/sales-history'
                  ? 'text-emerald-600 dark:text-emerald-400 font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <FileText className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Ventes</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center py-1 px-2 rounded-xl text-slate-500 dark:text-slate-400"
            >
              <Menu className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Plus</span>
            </button>
          </>
        ) : (
          <>
            <Link
              to="/admin"
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition ${
                location.pathname === '/admin'
                  ? 'text-indigo-600 dark:text-indigo-400 font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <LayoutDashboard className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Dashboard</span>
            </Link>
            <Link
              to="/products"
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition ${
                location.pathname === '/products'
                  ? 'text-indigo-600 dark:text-indigo-400 font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Package className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Stock</span>
            </Link>
            <Link
              to="/stock-entry"
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition ${
                location.pathname === '/stock-entry'
                  ? 'text-indigo-600 dark:text-indigo-400 font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <PackagePlus className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Entrée</span>
            </Link>
            <Link
              to="/pos"
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-xl transition ${
                location.pathname === '/pos'
                  ? 'text-indigo-600 dark:text-indigo-400 font-black'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <ShoppingCart className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">POS</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center py-1 px-2 rounded-xl text-slate-500 dark:text-slate-400"
            >
              <Menu className="w-5 h-5 mb-0.5" />
              <span className="text-[10px] font-bold">Plus</span>
            </button>
          </>
        )}
      </nav>

      {/* Change Password Modal (All Authenticated Roles) */}
      <ChangePasswordModal
        isOpen={changePasswordOpen}
        onClose={() => setChangePasswordOpen(false)}
        user={user}
      />

    </div>
  );
}
