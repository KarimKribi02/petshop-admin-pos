import React, { useState, useEffect } from 'react';
import axios, { getImageUrl } from '../api/axios';
import {
  ChevronDown, 
  Globe, 
  Search, 
  CheckCircle, 
  XCircle, 
  Clock, 
  Eye, 
  RefreshCw, 
  MapPin, 
  Phone, 
  User, 
  Package,
  AlertCircle,
  Truck,
  Store,
  Building2,
  Printer,
  X
} from 'lucide-react';

export default function WebOrdersManagement() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [actionLoadingId, setActionLoadingId] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [storeSettings, setStoreSettings] = useState(null);

  // Fetch Store Settings for Receipts
  useEffect(() => {
    axios.get('/settings')
      .then((res) => {
        if (res.data?.data) {
          setStoreSettings(res.data.data);
        }
      })
      .catch((err) => console.error('Error fetching settings in WebOrders:', err));
  }, []);

  // Fetch Web Orders (source = WEB)
  const fetchWebOrders = async () => {
    setLoading(true);
    try {
      const res = await axios.get('/web-orders');
      const data = res.data?.data?.data || res.data?.data || [];
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error fetching web orders:', err);
      // Fallback attempt to /admin/web-orders if needed
      try {
        const fallbackRes = await axios.get('/admin/web-orders');
        const fallbackData = fallbackRes.data?.data?.data || fallbackRes.data?.data || [];
        setOrders(Array.isArray(fallbackData) ? fallbackData : []);
      } catch (fallbackErr) {
        console.error('Fallback error fetching web orders:', fallbackErr);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWebOrders();
  }, []);

  // 🖨️ Generate HTML Thermal Receipt for 80mm POS Printer
  const generateWebReceiptHtml = (order) => {
    const storeName = order.store?.name || storeSettings?.store_name || 'PETSHOP BOUTIQUE';
    const storePhone = order.store?.phone || storeSettings?.phone_number || '+212 6 00 00 00 00';
    const storeAddress = order.store?.address || storeSettings?.address || 'Marrakech, Maroc';
    const logoUrl = storeSettings?.logo_url ? getImageUrl(storeSettings.logo_url) : '';

    const dateStr = new Date(order?.created_at || Date.now()).toLocaleString('fr-FR', {
      dateStyle: 'short',
      timeStyle: 'short',
    });

    const items = order.order_items || order.items || [];
    const deliveryLabel = order.delivery_type === 'PICKUP_STORE' 
      ? 'Retrait en Magasin (Click & Collect)' 
      : 'Livraison à Domicile';

    const itemsRows = items.map((item) => {
      const title = item.product?.title || item.product_title || item.title || 'Article';
      const qty = item.quantity || 1;
      const price = parseFloat(item.unit_price || item.price_sell || 0).toFixed(2);
      const lineTotal = parseFloat(item.total || item.total_item_price || (qty * parseFloat(price))).toFixed(2);
      return `
        <tr>
          <td style="padding: 3px 0; font-weight: 700;">${title}</td>
          <td style="padding: 3px 0; text-align: center; font-weight: 700;">${qty}</td>
          <td style="padding: 3px 0; text-align: right; font-weight: 700;">${price}</td>
          <td style="padding: 3px 0; text-align: right; font-weight: 900;">${lineTotal}</td>
        </tr>
      `;
    }).join('');

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Ticket Commande #${order.id}</title>
          <style>
            @page { size: 80mm auto; margin: 0; }
            body {
              font-family: monospace, 'Arial', sans-serif;
              width: 72mm;
              margin: 0 auto;
              padding: 4px;
              font-size: 11px;
              font-weight: 700;
              background: #fff;
            }
            .text-center { text-align: center; }
            .flex { display: flex; }
            .justify-between { justify-content: space-between; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 6px; }
            th, td { padding: 2px 0; font-size: 10px; }
            .border-b { border-bottom: 1px solid #000; }
            .border-t { border-top: 1px solid #000; }
            .border-b-2 { border-bottom: 2px solid #000; }
            .border-t-2 { border-top: 2px solid #000; }
            .border-dashed { border-style: dashed; }
            .font-black { font-weight: 900; }
            .font-bold { font-weight: 700; }
            .uppercase { text-transform: uppercase; }
            img { max-width: 160px; max-height: 70px; display: block; margin: 0 auto 4px auto; filter: grayscale(100%); }
          </style>
        </head>
        <body>
          <div class="text-center border-b-2" style="padding-bottom: 4px; margin-bottom: 4px;">
            ${logoUrl ? `<img src="${logoUrl}" alt="Logo" />` : ''}
            <h2 class="uppercase font-black" style="margin: 2px 0; font-size: 13px;">${storeName}</h2>
            <p style="margin: 1px 0; font-size: 9px;">${storeAddress}</p>
            <p style="margin: 1px 0; font-size: 9px;">Tél: ${storePhone}</p>
          </div>

          <div class="border-b" style="padding-bottom: 4px; margin-bottom: 4px; font-size: 10px;">
            <div class="flex justify-between">
              <span>Commande Web:</span>
              <span class="font-black">#${order.id}</span>
            </div>
            <div class="flex justify-between">
              <span>Date:</span>
              <span>${dateStr}</span>
            </div>
            <div class="flex justify-between">
              <span>Client:</span>
              <span class="font-black">${order.customer_name || 'Client Web'}</span>
            </div>
            <div class="flex justify-between">
              <span>Téléphone:</span>
              <span>${order.phone || order.customer_phone || '-'}</span>
            </div>
            <div class="flex justify-between">
              <span>Mode:</span>
              <span class="font-black">${deliveryLabel}</span>
            </div>
            <div class="flex justify-between">
              <span>Paiement:</span>
              <span class="font-black">${order.payment_method || 'COD'}</span>
            </div>
          </div>

          <table>
            <thead>
              <tr class="border-b uppercase" style="font-size: 9px;">
                <th style="text-align: left; padding: 2px 0;">ARTICLE</th>
                <th style="text-align: center; padding: 2px 0;">QTÉ</th>
                <th style="text-align: right; padding: 2px 0;">P.U</th>
                <th style="text-align: right; padding: 2px 0;">TOTAL</th>
              </tr>
            </thead>
            <tbody>
              ${itemsRows}
            </tbody>
          </table>

          <div class="border-t-2" style="padding-top: 4px; margin-bottom: 6px;">
            ${order.shipping_fee !== undefined && order.shipping_fee !== null && parseFloat(order.shipping_fee) > 0 ? `
              <div class="flex justify-between" style="font-size: 10px; margin-bottom: 2px;">
                <span>Frais de livraison:</span>
                <span>${parseFloat(order.shipping_fee).toFixed(2)} DH</span>
              </div>
            ` : ''}
            <div class="flex justify-between items-center" style="font-size: 13px;">
              <span class="font-black">TOTAL NET:</span>
              <span class="font-black">${parseFloat(order.total_amount || 0).toFixed(2)} DH</span>
            </div>
          </div>

          <div class="text-center border-t border-dashed" style="padding-top: 4px; font-size: 9px;">
            <p class="font-black uppercase" style="margin: 2px 0;">MERCI DE VOTRE CONFIANCE !</p>
            <p style="margin: 1px 0;">Commande confirmée & encaissée</p>
          </div>
        </body>
      </html>
    `;
  };

  // 🖨️ Direct Thermal Printing Handler
  const printOrderReceipt = (order) => {
    const receiptHtml = generateWebReceiptHtml(order);

    if (typeof window !== 'undefined' && window.require) {
      try {
        const { ipcRenderer } = window.require('electron');
        ipcRenderer.send('direct-silent-print', receiptHtml);
        return;
      } catch (err) {
        console.warn('Electron IPC print failed, falling back to browser print:', err);
      }
    }

    // Clean iframe print for standard web browsers
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(receiptHtml);
    doc.close();

    iframe.contentWindow.focus();
    setTimeout(() => {
      iframe.contentWindow.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1000);
    }, 250);
  };

  // Validate & Print Web Order (Click & Collect)
  const handleValidateAndPrint = async (order) => {
    setActionLoadingId(order.id);
    setFeedback({ type: '', message: '' });
    try {
      let res;
      try {
        res = await axios.patch(`/orders/${order.id}/status`, { status: 'COMPLETED' });
      } catch (e) {
        res = await axios.patch(`/admin/orders/${order.id}/status`, { status: 'COMPLETED' });
      }

      if (res.data?.status === 'success') {
        const completedOrder = res.data.data || { ...order, status: 'COMPLETED' };
        setFeedback({ 
          type: 'success', 
          message: `Commande #${order.id} validée et ticket envoyé à l'impression !` 
        });
        fetchWebOrders(); // Refresh table & badge
        printOrderReceipt(completedOrder);
        if (selectedOrder?.id === order.id) {
          setSelectedOrder({ ...selectedOrder, status: 'COMPLETED' });
        }
      }
    } catch (err) {
      console.error('Error validating & printing web order:', err);
      setFeedback({ 
        type: 'error', 
        message: err.response?.data?.message || 'Erreur lors de la validation de la commande.' 
      });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Update Order Status (COMPLETED / CANCELLED / PENDING)
  const handleUpdateStatus = async (orderId, newStatus) => {
    setActionLoadingId(orderId);
    setFeedback({ type: '', message: '' });

    // Optimistic UI update
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );

    try {
      let res;
      try {
        res = await axios.patch(`/orders/${orderId}/status`, { status: newStatus });
      } catch (e) {
        res = await axios.patch(`/admin/orders/${orderId}/status`, { status: newStatus });
      }

      if (res.data?.status === 'success') {
        const labels = {
          PENDING: 'En Attente',
          PROCESSING: 'En Préparation',
          DELIVERED: 'En Livraison / Prête',
          COMPLETED: 'Livrée & Payée',
          CANCELLED: 'Annulée'
        };
        setFeedback({ 
          type: 'success', 
          message: `Statut de la commande #${orderId} mis à jour : ${labels[newStatus] || newStatus}.` 
        });
        fetchWebOrders();
        if (selectedOrder?.id === orderId) {
          setSelectedOrder({ ...selectedOrder, status: newStatus });
        }
      }
    } catch (err) {
      console.error('Error updating order status:', err);
      setFeedback({ 
        type: 'error', 
        message: err.response?.data?.message || 'Erreur lors de la mise à jour du statut.' 
      });
      fetchWebOrders();
    } finally {
      setActionLoadingId(null);
    }
  };

  // Filtered Orders List by Status & Search Term
  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;
    const term = searchTerm.toLowerCase().trim();
    const matchesSearch = !term || 
      String(o.id).includes(term) ||
      (o.customer_name && o.customer_name.toLowerCase().includes(term)) ||
      (o.phone && o.phone.toLowerCase().includes(term)) ||
      (o.city && o.city.toLowerCase().includes(term)) ||
      (o.address && o.address.toLowerCase().includes(term)) ||
      (o.store?.name && o.store.name.toLowerCase().includes(term)) ||
      (o.delivery_type && o.delivery_type.toLowerCase().includes(term));

    return matchesStatus && matchesSearch;
  });

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 bg-slate-50/50 min-h-screen">
      
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Globe className="w-6 h-6 text-emerald-800" /> Commandes Web (E-Commerce)
          </h1>
          <p className="text-slate-500 text-xs mt-1">
            Gérez les commandes reçues via le site web, confirmez les livraisons et validez le paiement.
          </p>
        </div>

        <button
          onClick={fetchWebOrders}
          disabled={loading}
          className="p-2.5 bg-white border border-slate-200 rounded-2xl text-slate-700 hover:bg-slate-50 transition shadow-sm flex items-center gap-2 text-xs font-bold cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-800' : ''}`} /> Actualiser
        </button>
      </div>

      {/* Feedback Toast */}
      {feedback.message && (
        <div className={`p-4 rounded-2xl border flex items-center justify-between text-xs font-bold shadow-sm ${
          feedback.type === 'success' 
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800' 
            : 'bg-rose-50 border-rose-200 text-rose-800'
        }`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <CheckCircle className="w-4 h-4 text-emerald-600" /> : <AlertCircle className="w-4 h-4 text-rose-600" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback({ type: '', message: '' })} className="p-1 hover:opacity-75">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search Bar & Filter Status Tabs */}
      <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Rechercher par N° CMD, client, magasin, ville..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-2xl text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-700/20 shadow-sm"
          />
        </div>

        {/* Filter Status Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {['ALL', 'PENDING', 'COMPLETED', 'CANCELLED'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold transition cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-emerald-800 text-white shadow-md'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {st === 'ALL' && 'Toutes les Commandes'}
              {st === 'PENDING' && 'En Attente (Pending)'}
              {st === 'COMPLETED' && 'Livrées & Payées (Completed)'}
              {st === 'CANCELLED' && 'Annulées (Cancelled)'}
            </button>
          ))}
        </div>
      </div>

      {/* Orders Table & Mobile Cards */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
        
        {/* Desktop View Table (hidden on mobile) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50/80 text-slate-400 text-xs font-bold uppercase tracking-wider border-b border-slate-100">
              <tr>
                <th className="py-4 px-6">CMD N°</th>
                <th className="py-4 px-6">MAGASIN</th>
                <th className="py-4 px-6">CLIENT & CONTACT</th>
                <th className="py-4 px-6">LIVRAISON / RETRAIT</th>
                <th className="py-4 px-6">MONTANT TOTAL</th>
                <th className="py-4 px-6">STATUT</th>
                <th className="py-4 px-6">DATE</th>
                <th className="py-4 px-6 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400 text-xs font-bold">
                    {loading ? 'Chargement des commandes...' : 'Aucune commande web trouvée pour ce filtre.'}
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50/50 transition">
                    
                    {/* ID */}
                    <td className="py-4 px-6 font-mono font-bold text-slate-900">
                      #{order.id.toString().padStart(4, '0')}
                    </td>

                    {/* Store Name Badge */}
                    <td className="py-4 px-6">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200">
                        <Store className="w-3.5 h-3.5 text-emerald-700" />
                        {order.store?.name || 'Magasin Principal'}
                      </span>
                    </td>

                    {/* Customer Info */}
                    <td className="py-4 px-6">
                      <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-slate-400" /> {order.customer_name}
                      </div>
                      <a href={`tel:${order.phone || order.customer_phone}`} className="text-[11px] font-mono text-slate-500 hover:text-emerald-700 mt-0.5 flex items-center gap-1.5">
                        <Phone className="w-3 h-3 text-slate-400" /> {order.phone || order.customer_phone}
                      </a>
                    </td>

                    {/* Delivery / Pickup Mode */}
                    <td className="py-4 px-6 max-w-xs">
                      <div className="flex items-center gap-1.5">
                        {order.delivery_type === 'PICKUP_STORE' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-amber-50 text-amber-800 border border-amber-200">
                            <Store className="w-3 h-3 text-amber-600" /> Retrait Magasin
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-blue-50 text-blue-800 border border-blue-200">
                            <Truck className="w-3 h-3 text-blue-600" /> Livraison
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate mt-1 flex items-center gap-1" title={order.address}>
                        <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{order.city || 'Marrakech'} - {order.address}</span>
                      </div>
                    </td>

                    {/* Total Amount */}
                    <td className="py-4 px-6 font-black text-slate-900">
                      {parseFloat(order.total_amount || 0).toFixed(2)} DH
                    </td>

                    {/* Status Select Dropdown */}
                    <td className="py-4 px-6">
                      <div className="relative inline-block">
                        <select
                          value={order.status || 'PENDING'}
                          disabled={actionLoadingId === order.id}
                          onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                          className={`appearance-none pl-3 pr-8 py-1.5 rounded-xl text-xs font-black border transition cursor-pointer focus:outline-none focus:ring-2 disabled:opacity-50 ${
                            order.status === 'COMPLETED'
                              ? 'bg-emerald-50 text-emerald-900 border-emerald-300 focus:ring-emerald-500/20'
                              : order.status === 'DELIVERED'
                              ? 'bg-blue-50 text-blue-900 border-blue-300 focus:ring-blue-500/20'
                              : order.status === 'PROCESSING'
                              ? 'bg-purple-50 text-purple-900 border-purple-300 focus:ring-purple-500/20'
                              : order.status === 'CANCELLED'
                              ? 'bg-rose-50 text-rose-900 border-rose-300 focus:ring-rose-500/20'
                              : 'bg-amber-50 text-amber-900 border-amber-300 focus:ring-amber-500/20'
                          }`}
                        >
                          <option value="PENDING">⏳ En Attente</option>
                          <option value="PROCESSING">⚙️ En Préparation</option>
                          <option value="DELIVERED">
                            {order.delivery_type === 'PICKUP_STORE' ? '🏪 Prête au Retrait' : '🚚 En Livraison'}
                          </option>
                          <option value="COMPLETED">
                            {order.delivery_type === 'PICKUP_STORE' ? '✅ Retirée (Payée)' : '✅ Livrée (Payée)'}
                          </option>
                          <option value="CANCELLED">❌ Annulée</option>
                        </select>
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2 text-slate-500">
                          <ChevronDown className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </td>

                    {/* Date */}
                    <td className="py-4 px-6 text-xs text-slate-400 font-mono">
                      {new Date(order.created_at).toLocaleDateString('fr-FR', {
                        day: '2-digit',
                        month: '2-digit',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </td>

                    {/* Action Buttons */}
                    <td className="py-4 px-6 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(order)}
                        className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition cursor-pointer"
                        title="Voir détails"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {order.status === 'PENDING' && (
                        <>
                          <button
                            type="button"
                            disabled={actionLoadingId === order.id}
                            onClick={() => handleValidateAndPrint(order)}
                            className="px-3.5 py-1.5 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition shadow-xs inline-flex items-center gap-1.5 cursor-pointer"
                            title="Valider la commande et imprimer le ticket"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            {actionLoadingId === order.id ? 'Validation...' : 'Valider & Imprimer Ticket'}
                          </button>
                          <button
                            type="button"
                            disabled={actionLoadingId === order.id}
                            onClick={() => handleUpdateStatus(order.id, 'CANCELLED')}
                            className="px-3 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 disabled:opacity-50 font-bold text-xs rounded-xl transition cursor-pointer"
                            title="Annuler commande"
                          >
                            {actionLoadingId === order.id ? '...' : 'Annuler'}
                          </button>
                        </>
                      )}

                      {order.status === 'COMPLETED' && (
                        <button
                          type="button"
                          onClick={() => printOrderReceipt(order)}
                          className="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl transition cursor-pointer inline-flex items-center"
                          title="Réimprimer le ticket de caisse"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      )}
                    </td>

                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* 📱 Mobile Cards View (Visible on mobile < md) */}
        <div className="block md:hidden divide-y divide-slate-100">
          {filteredOrders.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs font-bold">
              {loading ? 'Chargement des commandes...' : 'Aucune commande web trouvée pour ce filtre.'}
            </div>
          ) : (
            filteredOrders.map((order) => (
              <div key={order.id} className="p-4 space-y-3">
                
                {/* Header row: Order # & Status Select */}
                <div className="flex justify-between items-center gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-black text-sm text-slate-900">
                      #{order.id.toString().padStart(4, '0')}
                    </span>
                    <span className="text-[11px] font-bold text-slate-400">
                      {new Date(order.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>

                  <div className="relative">
                    <select
                      value={order.status || 'PENDING'}
                      disabled={actionLoadingId === order.id}
                      onChange={(e) => handleUpdateStatus(order.id, e.target.value)}
                      className={`appearance-none pl-2.5 pr-6 py-1 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                        order.status === 'COMPLETED'
                          ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                          : order.status === 'DELIVERED'
                          ? 'bg-blue-50 text-blue-900 border-blue-300'
                          : order.status === 'PROCESSING'
                          ? 'bg-purple-50 text-purple-900 border-purple-300'
                          : order.status === 'CANCELLED'
                          ? 'bg-rose-50 text-rose-900 border-rose-300'
                          : 'bg-amber-50 text-amber-900 border-amber-300'
                      }`}
                    >
                      <option value="PENDING">⏳ Attente</option>
                      <option value="PROCESSING">⚙️ En cours</option>
                      <option value="DELIVERED">🚚 En livr.</option>
                      <option value="COMPLETED">✅ Payée</option>
                      <option value="CANCELLED">❌ Annulée</option>
                    </select>
                  </div>
                </div>

                {/* Customer Details & Store */}
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-100 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-slate-400" /> {order.customer_name}
                    </span>
                    <a href={`tel:${order.phone || order.customer_phone}`} className="font-mono text-emerald-700 font-bold flex items-center gap-1 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                      <Phone className="w-3 h-3 text-emerald-600" /> {order.phone || order.customer_phone}
                    </a>
                  </div>

                  <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-200/60">
                    <span className="text-slate-500 truncate max-w-[200px]" title={order.address}>
                      📍 {order.city || 'Marrakech'} - {order.address}
                    </span>

                    {order.delivery_type === 'PICKUP_STORE' ? (
                      <span className="font-extrabold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Retrait
                      </span>
                    ) : (
                      <span className="font-extrabold text-blue-800 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                        Livraison
                      </span>
                    )}
                  </div>
                </div>

                {/* Amount & Touch Actions */}
                <div className="flex items-center justify-between pt-1">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold block">Montant Net</span>
                    <span className="text-base font-black text-slate-900">
                      {parseFloat(order.total_amount || 0).toFixed(2)} DH
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Détails</span>
                    </button>

                    {order.status === 'PENDING' && (
                      <button
                        type="button"
                        disabled={actionLoadingId === order.id}
                        onClick={() => handleValidateAndPrint(order)}
                        className="px-3 py-2 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white font-extrabold text-xs rounded-xl transition shadow-xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>Valider & Ticket</span>
                      </button>
                    )}

                    {order.status === 'COMPLETED' && (
                      <button
                        type="button"
                        onClick={() => printOrderReceipt(order)}
                        className="p-2 bg-emerald-50 text-emerald-800 rounded-xl text-xs font-bold transition cursor-pointer"
                        title="Imprimer ticket"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

              </div>
            ))
          )}
        </div>

      </div>

      {/* 📜 Order Details Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-lg p-6 space-y-5 animate-scale-up">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2">
                <Truck className="w-5 h-5 text-emerald-800" /> Détails Commande #{selectedOrder.id}
              </h3>
              <button 
                type="button"
                onClick={() => setSelectedOrder(null)} 
                className="text-slate-400 hover:text-slate-600 font-black cursor-pointer p-1"
              >
                ✕
              </button>
            </div>

            {/* Customer & Store Details Card */}
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between font-bold text-slate-900">
                <span className="flex items-center gap-1.5"><User className="w-3.5 h-3.5 text-slate-400" /> Client: {selectedOrder.customer_name}</span>
                <span className="flex items-center gap-1.5 font-mono"><Phone className="w-3.5 h-3.5 text-slate-400" /> {selectedOrder.phone || selectedOrder.customer_phone}</span>
              </div>
              <div className="flex items-center gap-2 pt-1 border-t border-slate-200">
                <span className="font-bold text-slate-700 flex items-center gap-1">
                  <Store className="w-3.5 h-3.5 text-emerald-700" /> Magasin assigné:
                </span>
                <span className="font-bold text-emerald-800">{selectedOrder.store?.name || 'Magasin Principal'}</span>
              </div>
              <div className="text-slate-500 pt-1 border-t border-slate-200">
                <span className="font-bold text-slate-700 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" /> Mode & Destination:
                </span>
                <p className="mt-0.5 pl-5">
                  <span className="font-semibold text-slate-800">
                    {selectedOrder.delivery_type === 'PICKUP_STORE' ? 'Retrait en Magasin (Click & Collect)' : 'Livraison à Domicile'}
                  </span> - {selectedOrder.address}, {selectedOrder.city}
                </p>
              </div>
              {selectedOrder.notes && (
                <div className="text-slate-500 pt-1 border-t border-slate-200">
                  <span className="font-bold text-slate-700">Notes:</span> {selectedOrder.notes}
                </div>
              )}
            </div>

            {/* Order Items List */}
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">Articles Commandés</span>
              {selectedOrder.order_items && selectedOrder.order_items.length > 0 ? (
                selectedOrder.order_items.map((item, idx) => (
                  <div key={idx} className="p-3 bg-slate-50/80 rounded-xl flex justify-between items-center text-xs font-semibold border border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 bg-white rounded-lg border border-slate-200 flex items-center justify-center">
                        <Package className="w-4 h-4 text-slate-400" />
                      </div>
                      <div>
                        <span className="block text-slate-900 font-bold">{item.product?.title || item.title || 'Produit'}</span>
                        <span className="text-slate-400 text-[11px]">
                          Qté: {item.quantity} × {parseFloat(item.unit_price || item.price_sell || 0).toFixed(2)} DH
                        </span>
                      </div>
                    </div>
                    <span className="font-black text-slate-900">
                      {parseFloat(item.total || (item.quantity * (item.unit_price || item.price_sell || 0))).toFixed(2)} DH
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-400 text-center py-3">Aucun article dans cette commande.</p>
              )}
            </div>

            {/* Shipping & Total Summary */}
            <div className="pt-3 border-t border-slate-100 space-y-1 text-xs">
              {selectedOrder.shipping_fee !== undefined && selectedOrder.shipping_fee !== null && (
                <div className="flex justify-between text-slate-500 font-semibold">
                  <span>Frais de livraison:</span>
                  <span>{parseFloat(selectedOrder.shipping_fee) === 0 ? 'Gratuit' : `${parseFloat(selectedOrder.shipping_fee).toFixed(2)} DH`}</span>
                </div>
              )}
              <div className="flex justify-between items-center text-base pt-1">
                <span className="font-bold text-slate-700">Total Net:</span>
                <span className="text-lg font-black text-emerald-800">
                  {parseFloat(selectedOrder.total_amount || 0).toFixed(2)} DH
                </span>
              </div>
            </div>

            {/* Action Buttons in Modal */}
            <div className="pt-2 flex justify-end gap-3">
              {selectedOrder.status === 'PENDING' && (
                <>
                  <button
                    type="button"
                    disabled={actionLoadingId === selectedOrder.id}
                    onClick={() => {
                      handleUpdateStatus(selectedOrder.id, 'CANCELLED');
                      setSelectedOrder(null);
                    }}
                    className="px-4 py-2.5 bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold rounded-xl text-xs transition cursor-pointer"
                  >
                    Annuler la Commande
                  </button>
                  <button
                    type="button"
                    disabled={actionLoadingId === selectedOrder.id}
                    onClick={() => {
                      handleValidateAndPrint(selectedOrder);
                      setSelectedOrder(null);
                    }}
                    className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-50 text-white font-bold rounded-xl text-xs shadow-md transition flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    {actionLoadingId === selectedOrder.id ? 'Validation...' : 'Valider & Imprimer Ticket'}
                  </button>
                </>
              )}

              {selectedOrder.status === 'COMPLETED' && (
                <button
                  type="button"
                  onClick={() => printOrderReceipt(selectedOrder)}
                  className="px-4 py-2 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-bold rounded-xl text-xs transition flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> Imprimer Ticket
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
