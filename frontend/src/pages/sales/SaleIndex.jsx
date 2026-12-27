import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';

export default function SaleIndex() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  useEffect(() => {
    let active = true;

    const loadSales = async () => {
      setLoading(true);
      setError('');

      try {
        const res = await api.get('/sales');
        if (active) setSales(res.data.data.sales || []);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load sales.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSales();
    return () => {
      active = false;
    };
  }, []);

  const filteredSales = useMemo(() => {
    const term = search.trim().toLowerCase();
    const from = fromDate ? new Date(`${fromDate}T00:00:00`) : null;
    const to = toDate ? new Date(`${toDate}T23:59:59.999`) : null;

    return sales.filter((sale) => {
      if (statusFilter && sale.paymentStatus !== statusFilter) return false;

      const saleDate = new Date(sale.createdAt);
      if (from && saleDate < from) return false;
      if (to && saleDate > to) return false;

      if (!term) return true;

      const productText = (sale.items || [])
        .map((item) => `${item.product?.name || ''} ${item.product?.code || ''}`)
        .join(' ');

      const searchable = [
        sale.invoiceNumber,
        sale.customer?.name,
        sale.customer?.phone,
        sale.user?.username,
        sale.paymentStatus,
        productText,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return searchable.includes(term);
    });
  }, [sales, search, statusFilter, fromDate, toDate]);

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setFromDate('');
    setToDate('');
  };

  const statusClass = (status) => {
    if (status === 'paid') return 'badge-success';
    if (status === 'partial') return 'badge-warning';
    return 'badge-error';
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Sales</h1>
          <p className="text-sm text-base-content/60">Review invoices and payment status.</p>
        </div>
        <Link to="/sales/new" className="btn btn-primary btn-sm">
          New sale
        </Link>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />

      <div className="mb-4 grid gap-3 rounded-lg border border-base-300 bg-base-100 p-4 md:grid-cols-2 lg:grid-cols-[minmax(220px,1fr)_180px_170px_170px_auto]">
        <label className="form-control">
          <span className="label-text mb-1 text-xs">Search</span>
          <input
            type="search"
            className="input input-bordered input-sm w-full"
            placeholder="Invoice, customer, cashier, product..."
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

        <label className="form-control">
          <span className="label-text mb-1 text-xs">From</span>
          <input
            type="date"
            className="input input-bordered input-sm w-full"
            value={fromDate}
            onChange={(event) => setFromDate(event.target.value)}
          />
        </label>

        <label className="form-control">
          <span className="label-text mb-1 text-xs">To</span>
          <input
            type="date"
            className="input input-bordered input-sm w-full"
            value={toDate}
            onChange={(event) => setToDate(event.target.value)}
          />
        </label>

        <div className="flex items-end">
          <button type="button" className="btn btn-ghost btn-sm w-full" onClick={clearFilters}>
            Clear
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg"></span>
        </div>
      ) : filteredSales.length === 0 ? (
        <div className="rounded-lg border border-dashed border-base-300 bg-base-100 p-8 text-center text-base-content/60">
          No sales match the current filters.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-base-300 bg-base-100">
          <table className="table table-zebra">
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Date</th>
                <th>Customer</th>
                <th>Cashier</th>
                <th className="text-right">Items</th>
                <th className="text-right">Total</th>
                <th className="text-right">Paid</th>
                <th className="text-right">Due</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.map((sale) => (
                <tr key={sale._id}>
                  <td>
                    <Link
                      to={`/sales/${sale._id}`}
                      className="font-semibold text-primary hover:underline"
                    >
                      {sale.invoiceNumber}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap">{formatDateTime(sale.createdAt)}</td>
                  <td>{sale.customer?.name || 'Walk-in customer'}</td>
                  <td>{sale.user?.username || '-'}</td>
                  <td className="text-right">
                    {(sale.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0)}
                  </td>
                  <td className="text-right font-medium">{formatMoney(sale.totalCost)}</td>
                  <td className="text-right">{formatMoney(sale.paidAmount)}</td>
                  <td className="text-right">{formatMoney(sale.dueAmount)}</td>
                  <td>
                    <span className={`badge badge-sm ${statusClass(sale.paymentStatus)}`}>
                      {sale.paymentStatus}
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
