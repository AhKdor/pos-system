import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import {
  formatDateTime,
  formatMoney,
  resolveImageUrl,
} from '../../utils/format.js';

export default function SaleDetail() {
  const { id } = useParams();
  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadSale = async () => {
      setLoading(true);
      setError('');

      try {
        const res = await api.get(`/sales/${id}`);
        if (active) setSale(res.data.data.sale);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load the sale.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadSale();
    return () => {
      active = false;
    };
  }, [id]);

  const statusClass = (status) => {
    if (status === 'paid') return 'badge-success';
    if (status === 'partial') return 'badge-warning';
    return 'badge-error';
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  if (!sale) {
    return (
      <div>
        <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />
        <Link to="/sales" className="btn btn-ghost btn-sm">
          Back to sales
        </Link>
      </div>
    );
  }

  const itemCount = (sale.items || []).reduce(
    (sum, item) => sum + (item.quantity || 0),
    0
  );

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-base-content/60">Sale invoice</p>
          <h1 className="text-2xl font-bold">{sale.invoiceNumber}</h1>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => window.print()}
          >
            Print
          </button>
          <Link to="/sales" className="btn btn-ghost btn-sm">
            Back to sales
          </Link>
        </div>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card border border-base-300 bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title text-lg">Sale information</h2>
            <dl className="mt-2 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-base-content/60">Date</dt>
                <dd className="text-right font-medium">{formatDateTime(sale.createdAt)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-base-content/60">Cashier</dt>
                <dd className="text-right font-medium">{sale.user?.username || '-'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-base-content/60">Items</dt>
                <dd className="font-medium">{itemCount}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-base-content/60">Status</dt>
                <dd>
                  <span className={`badge badge-sm ${statusClass(sale.paymentStatus)}`}>
                    {sale.paymentStatus}
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="card border border-base-300 bg-base-100 shadow-sm">
          <div className="card-body">
            <h2 className="card-title text-lg">Customer</h2>
            {sale.customer ? (
              <dl className="mt-2 space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-base-content/60">Name</dt>
                  <dd className="text-right font-medium">{sale.customer.name}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-base-content/60">Phone</dt>
                  <dd className="text-right">{sale.customer.phone || '-'}</dd>
                </div>
                {sale.customer.address && (
                  <div className="flex justify-between gap-4">
                    <dt className="text-base-content/60">Address</dt>
                    <dd className="text-right">{sale.customer.address}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="mt-2 text-sm text-base-content/60">Walk-in customer</p>
            )}
          </div>
        </div>

        <div className="card border border-primary/20 bg-primary/5 shadow-sm">
          <div className="card-body">
            <h2 className="card-title text-lg">Payment summary</h2>
            <dl className="mt-2 space-y-3 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-base-content/60">Total</dt>
                <dd className="text-lg font-bold">{formatMoney(sale.totalCost)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-base-content/60">Paid</dt>
                <dd className="font-medium">{formatMoney(sale.paidAmount)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-base-content/60">Due</dt>
                <dd className="font-medium text-error">{formatMoney(sale.dueAmount)}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-base-content/60">Change</dt>
                <dd className="font-medium">{formatMoney(sale.changeAmount)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto rounded-lg border border-base-300 bg-base-100">
        <table className="table">
          <thead>
            <tr>
              <th>Product</th>
              <th className="text-right">Unit price</th>
              <th className="text-right">Quantity</th>
              <th className="text-right">Line total</th>
            </tr>
          </thead>
          <tbody>
            {(sale.items || []).map((item, index) => (
              <tr key={`${item.product?._id || index}-${index}`}>
                <td>
                  <div className="flex items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-base-200">
                      <ProductImage
                        src={resolveImageUrl(item.product?.imageUrl)}
                        alt={item.product?.name || 'Product'}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div>
                      <p className="font-medium">{item.product?.name || 'Deleted product'}</p>
                      <p className="text-xs text-base-content/60">
                        {item.product?.code || '-'}
                      </p>
                    </div>
                  </div>
                </td>
                <td className="text-right">{formatMoney(item.unitPrice)}</td>
                <td className="text-right">{item.quantity}</td>
                <td className="text-right font-medium">
                  {formatMoney(item.totalPrice)}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th colSpan="3" className="text-right">Grand total</th>
              <th className="text-right text-lg">{formatMoney(sale.totalCost)}</th>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
