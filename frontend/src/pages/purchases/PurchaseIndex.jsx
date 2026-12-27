import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';

export default function PurchaseIndex() {
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  useEffect(() => {
    let active = true;

    const loadPurchases = async () => {
      setLoading(true);
      setError('');

      try {
        const res = await api.get('/purchases');
        if (active) setPurchases(res.data.data.purchases || []);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load purchases.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPurchases();
    return () => {
      active = false;
    };
  }, []);

  const filteredPurchases = useMemo(() => {
    const term = search.trim().toLowerCase();

    return purchases.filter((purchase) => {
      if (statusFilter && purchase.paymentStatus !== statusFilter) return false;
      if (!term) return true;

      const productText = (purchase.items || [])
        .map((item) => `${item.product?.name || ''} ${item.product?.code || ''}`)
        .join(' ');

      return [
        purchase.invoiceNumber,
        purchase.supplier?.businessName,
        purchase.supplier?.name,
        purchase.supplier?.phone,
        purchase.user?.username,
        purchase.paymentStatus,
        productText,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [purchases, search, statusFilter]);

  const statusClass = (status) => {
    if (status === 'paid') return 'badge-success';
    if (status === 'partial') return 'badge-warning';
    return 'badge-error';
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Purchases</h1>
          <p className="text-sm text-base-content/60">Review supplier purchases and restock invoices.</p>
        </div>
        <Link to="/purchases/new" className="btn btn-primary btn-sm">
          New purchase
        </Link>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />

      <div className="mb-4 grid gap-3 rounded-lg border border-base-300 bg-base-100 p-4 md:grid-cols-[minmax(220px,1fr)_180px_auto]">
        <label className="form-control">
          <span className="label-text mb-1 text-xs">Search</span>
          <input
            type="search"
            className="input input-bordered input-sm w-full"
            placeholder="Invoice, supplier, recorder, product..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="form-control">
          <span className="label-text mb-1 text-xs">Payment status</span>
          <select
            className="select select-bordered select-sm w-full"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="">All statuses</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="unpaid">Unpaid</option>
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="button"
            className="btn btn-ghost btn-sm w-full"
            onClick={() => {
              setSearch('');
              setStatusFilter('');
            }}
          >
            Clear
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg"></span>
        </div>
      ) : filteredPurchases.length === 0 ? (
        <div className="rounded-lg border border-dashed border-base-300 bg-base-100 p-8 text-center text-base-content/60">
          No purchases match the current filters.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
          <table className="table table-zebra">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Date</th>
                <th>Supplier</th>
                <th>Recorded by</th>
                <th className="text-right">Items</th>
                <th className="text-right">Total</th>
                <th className="text-right">Paid</th>
                <th className="text-right">Due</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredPurchases.map((purchase) => (
                <tr key={purchase._id}>
                  <td>
                    <Link
                      to={`/purchases/${purchase._id}`}
                      className="font-semibold text-primary hover:underline"
                    >
                      {purchase.invoiceNumber}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap">{formatDateTime(purchase.purchaseDate || purchase.createdAt)}</td>
                  <td>{purchase.supplier?.businessName || '-'}</td>
                  <td>{purchase.user?.username || '-'}</td>
                  <td className="text-right">
                    {(purchase.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0)}
                  </td>
                  <td className="text-right font-medium">{formatMoney(purchase.totalCost)}</td>
                  <td className="text-right">{formatMoney(purchase.paidAmount)}</td>
                  <td className="text-right">{formatMoney(purchase.dueAmount)}</td>
                  <td>
                    <span className={`badge badge-sm ${statusClass(purchase.paymentStatus)}`}>
                      {purchase.paymentStatus}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
