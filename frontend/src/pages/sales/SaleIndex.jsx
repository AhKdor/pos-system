import { useEffect, useMemo, useState } from 'react';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import SuccessModal from '../../components/SuccessModal.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatDateTime, formatMoney } from '../../utils/format.js';

const emptyCart = [];

export default function SaleIndex() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [customer, setCustomer] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [cart, setCart] = useState(emptyCart);
  const [saving, setSaving] = useState(false);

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

  const loadOptions = async () => {
    try {
      const [customerRes, productRes] = await Promise.all([
        api.get('/customers'),
        api.get('/products'),
      ]);
      setCustomers(
        Array.isArray(customerRes.data.data)
          ? customerRes.data.data
          : customerRes.data.data.customers || []
      );
      setProducts(productRes.data.data.products || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load sale options.'));
    }
  };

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

  const openCreate = () => {
    setCustomer('');
    setPaidAmount('');
    setCart([]);
    setError('');
    setFormOpen(true);
    loadOptions();
  };

  const closeCreate = () => {
    if (!saving) setFormOpen(false);
  };

  const addCartItem = () => {
    const availableProduct = products.find(
      (product) => product.currentStock > 0 && !cart.some((item) => item.product === product._id)
    );
    if (!availableProduct) return;

    setCart((current) => [
      ...current,
      { product: availableProduct._id, quantity: 1 },
    ]);
  };

  const updateCartItem = (index, field, value) => {
    setCart((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item
      )
    );
  };

  const removeCartItem = (index) => {
    setCart((current) => current.filter((_, itemIndex) => itemIndex !== index));
  };

  const cartTotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const product = products.find((entry) => entry._id === item.product);
        return sum + (product ? Number(product.salePrice) * Number(item.quantity || 0) : 0);
      }, 0),
    [cart, products]
  );

  const reloadSales = async () => {
    const res = await api.get('/sales');
    setSales(res.data.data.sales || []);
  };

  const handleCreateSale = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (cart.length === 0) {
      setError('Add at least one product to the sale.');
      return;
    }

    const items = [];
    const quantityByProduct = {};
    for (const item of cart) {
      const product = products.find((entry) => entry._id === item.product);
      const quantity = Number(item.quantity);

      if (!product) {
        setError('One of the selected products is no longer available.');
        return;
      }
      if (!Number.isInteger(quantity) || quantity < 1) {
        setError(`Quantity for ${product.name} must be at least 1.`);
        return;
      }
      if (quantity > product.currentStock) {
        setError(`Only ${product.currentStock} units of ${product.name} are in stock.`);
        return;
      }
      quantityByProduct[product._id] = (quantityByProduct[product._id] || 0) + quantity;
      items.push({ product: product._id, quantity });
    }

    for (const [productId, quantity] of Object.entries(quantityByProduct)) {
      const product = products.find((entry) => entry._id === productId);
      if (quantity > product.currentStock) {
        setError(`Only ${product.currentStock} units of ${product.name} are in stock.`);
        return;
      }
    }

    const paid = Number(paidAmount);
    if (paidAmount === '' || !Number.isFinite(paid) || paid < 0) {
      setError('Enter a valid paid amount.');
      return;
    }
    if (paid < cartTotal && !customer) {
      setError('Select a customer when the payment is less than the total.');
      return;
    }

    setSaving(true);
    try {
      await api.post('/sales', {
        customer: customer || null,
        paidAmount: paid,
        items,
      });
      setSuccess('Sale created successfully.');
      setFormOpen(false);
      await reloadSales();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create the sale.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Sales</h1>
          <p className="text-sm text-base-content/60">Review invoices and payment status.</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
          New sale
        </button>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />
      <SuccessModal open={Boolean(success)} message={success} onClose={() => setSuccess('')} />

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
                  <td className="font-semibold">{sale.invoiceNumber}</td>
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

      {formOpen && (
        <div className="modal modal-open">
          <div className="modal-box max-w-4xl">
            <h3 className="text-lg font-bold">Create new sale</h3>

            <form onSubmit={handleCreateSale} className="mt-4 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="form-control">
                  <span className="label-text mb-1">Customer</span>
                  <select
                    className="select select-bordered w-full"
                    value={customer}
                    onChange={(event) => setCustomer(event.target.value)}
                  >
                    <option value="">Walk-in customer</option>
                    {customers.map((entry) => (
                      <option key={entry._id} value={entry._id}>
                        {entry.name} {entry.phone ? `- ${entry.phone}` : ''}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-control">
                  <span className="label-text mb-1">Paid amount</span>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="input input-bordered w-full"
                    value={paidAmount}
                    onChange={(event) => setPaidAmount(event.target.value)}
                    placeholder="0.00"
                  />
                </label>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <h4 className="font-semibold">Sale items</h4>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={addCartItem}
                    disabled={
                      products.filter(
                        (product) =>
                          product.currentStock > 0 &&
                          !cart.some((item) => item.product === product._id)
                      ).length === 0
                    }
                  >
                    Add product
                  </button>
                </div>

                {cart.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-base-300 p-6 text-center text-sm text-base-content/60">
                    No products added.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {cart.map((item, index) => {
                      const selectedProduct = products.find(
                        (product) => product._id === item.product
                      );
                      const lineTotal =
                        Number(selectedProduct?.salePrice || 0) *
                        Number(item.quantity || 0);

                      return (
                        <div
                          key={`${item.product}-${index}`}
                          className="grid gap-2 rounded-lg border border-base-300 p-3 sm:grid-cols-[minmax(180px,1fr)_110px_120px_auto]"
                        >
                          <select
                            className="select select-bordered select-sm w-full"
                            value={item.product}
                            onChange={(event) =>
                              updateCartItem(index, 'product', event.target.value)
                            }
                          >
                            {products
                              .filter(
                                (product) =>
                                  product.currentStock > 0 &&
                                  (product._id === item.product ||
                                    !cart.some(
                                      (cartItem, cartIndex) =>
                                        cartIndex !== index &&
                                        cartItem.product === product._id
                                    ))
                              )
                              .map((product) => (
                                <option key={product._id} value={product._id}>
                                  {product.name} - {formatMoney(product.salePrice)} ({product.currentStock} in stock)
                                </option>
                              ))}
                          </select>

                          <input
                            type="number"
                            min="1"
                            max={selectedProduct?.currentStock || 1}
                            className="input input-bordered input-sm w-full"
                            value={item.quantity}
                            onChange={(event) =>
                              updateCartItem(index, 'quantity', event.target.value)
                            }
                            aria-label="Quantity"
                          />

                          <div className="flex items-center justify-end font-semibold">
                            {formatMoney(lineTotal)}
                          </div>

                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-error"
                            onClick={() => removeCartItem(index)}
                            aria-label="Remove product"
                          >
                            Remove
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2 rounded-lg bg-base-200 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="text-sm text-base-content/70">
                  <p>Total: <span className="font-bold text-base-content">{formatMoney(cartTotal)}</span></p>
                  <p>
                    {Number(paidAmount || 0) >= cartTotal
                      ? `Change: ${formatMoney(Math.max(Number(paidAmount || 0) - cartTotal, 0))}`
                      : `Due: ${formatMoney(Math.max(cartTotal - Number(paidAmount || 0), 0))}`}
                  </p>
                </div>
              </div>

              <div className="modal-action">
                <button
                  type="button"
                  className="btn"
                  onClick={closeCreate}
                  disabled={saving}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving && <span className="loading loading-spinner loading-sm"></span>}
                  Create sale
                </button>
              </div>
            </form>
          </div>
          <button type="button" className="modal-backdrop" onClick={closeCreate}>
            close
          </button>
        </div>
      )}
    </div>
  );
}
