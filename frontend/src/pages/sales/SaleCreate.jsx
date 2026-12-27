import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatMoney, resolveImageUrl } from '../../utils/format.js';

export default function SaleCreate() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [cart, setCart] = useState({});
  const [customer, setCustomer] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      setLoading(true);
      setError('');

      try {
        const [productRes, categoryRes, customerRes] = await Promise.all([
          api.get('/products'),
          api.get('/categories'),
          api.get('/customers'),
        ]);
        if (!active) return;

        setProducts(productRes.data.data.products || []);
        setCategories(categoryRes.data.data.categories || []);
        setCustomers(
          Array.isArray(customerRes.data.data)
            ? customerRes.data.data
            : customerRes.data.data.customers || []
        );
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load sale options.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return products.filter((product) => {
      if (categoryFilter) {
        const categoryId = product.category?._id || product.category;
        if (categoryId !== categoryFilter) return false;
      }
      if (stockFilter === 'in-stock' && product.currentStock <= 0) return false;
      if (stockFilter === 'out-of-stock' && product.currentStock > 0) return false;

      if (!term) return true;
      return [product.name, product.code, product.category?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [products, search, categoryFilter, stockFilter]);

  const cartItems = useMemo(
    () =>
      Object.entries(cart).map(([productId, quantity]) => {
        const product = products.find((entry) => entry._id === productId);
        return { product, quantity };
      }).filter((item) => item.product),
    [cart, products]
  );

  const cartTotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, item) => sum + Number(item.product.salePrice) * Number(item.quantity),
        0
      ),
    [cartItems]
  );

  const addToCart = (product) => {
    if (product.currentStock <= 0) return;

    setCart((current) => ({
      ...current,
      [product._id]: Math.min((current[product._id] || 0) + 1, product.currentStock),
    }));
  };

  const setQuantity = (product, quantity) => {
    const nextQuantity = Number(quantity);
    if (!Number.isInteger(nextQuantity) || nextQuantity < 1) {
      setCart((current) => {
        const updated = { ...current };
        delete updated[product._id];
        return updated;
      });
      return;
    }

    setCart((current) => ({
      ...current,
      [product._id]: Math.min(nextQuantity, product.currentStock),
    }));
  };

  const removeFromCart = (productId) => {
    setCart((current) => {
      const updated = { ...current };
      delete updated[productId];
      return updated;
    });
  };

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('');
    setStockFilter('all');
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Create new sale</h1>
          <p className="text-sm text-base-content/60">Search products and build the invoice.</p>
        </div>
        <Link to="/sales" className="btn btn-ghost btn-sm">
          Back to sales
        </Link>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <div className="mb-4 grid gap-3 rounded-lg border border-base-300 bg-base-100 p-4 md:grid-cols-[minmax(220px,1fr)_180px_160px_auto]">
            <label className="form-control">
              <span className="label-text mb-1 text-xs">Search</span>
              <input
                type="search"
                className="input input-bordered input-sm w-full"
                placeholder="Name or product code..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>

            <label className="form-control">
              <span className="label-text mb-1 text-xs">Category</span>
              <select
                className="select select-bordered select-sm w-full"
                value={categoryFilter}
                onChange={(event) => setCategoryFilter(event.target.value)}
              >
                <option value="">All categories</option>
                {categories.map((category) => (
                  <option key={category._id} value={category._id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-control">
              <span className="label-text mb-1 text-xs">Stock</span>
              <select
                className="select select-bordered select-sm w-full"
                value={stockFilter}
                onChange={(event) => setStockFilter(event.target.value)}
              >
                <option value="all">All stock</option>
                <option value="in-stock">In stock</option>
                <option value="out-of-stock">Out of stock</option>
              </select>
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
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-base-300 bg-base-100 p-8 text-center text-base-content/60">
              No products match the current filters.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {filteredProducts.map((product) => {
                const quantity = cart[product._id] || 0;
                const outOfStock = product.currentStock <= 0;

                return (
                  <div key={product._id} className="card border border-base-300 bg-base-100 shadow-sm">
                    <figure className="h-36 bg-base-200">
                      <ProductImage
                        src={resolveImageUrl(product.imageUrl)}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    </figure>
                    <div className="card-body p-4">
                      <div>
                        <h2 className="card-title text-base">{product.name}</h2>
                        <p className="text-xs text-base-content/60">
                          {product.code || 'No code'} · {product.category?.name || 'Uncategorized'}
                        </p>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="font-bold text-primary">{formatMoney(product.salePrice)}</span>
                        <span className={`text-xs ${outOfStock ? 'text-error' : 'text-base-content/60'}`}>
                          {outOfStock ? 'Out of stock' : `${product.currentStock} in stock`}
                        </span>
                      </div>
                      <div className="card-actions mt-3">
                        {quantity > 0 ? (
                          <div className="join w-full">
                            <button
                              type="button"
                              className="btn btn-sm join-item"
                              onClick={() => setQuantity(product, quantity - 1)}
                            >
                              -
                            </button>
                            <span className="btn btn-sm join-item no-animation flex-1">{quantity}</span>
                            <button
                              type="button"
                              className="btn btn-sm join-item"
                              onClick={() => setQuantity(product, quantity + 1)}
                              disabled={quantity >= product.currentStock}
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm w-full"
                            onClick={() => addToCart(product)}
                            disabled={outOfStock}
                          >
                            Add to sale
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <aside className="h-fit rounded-lg border border-base-300 bg-base-100 p-4 xl:sticky xl:top-20">
          <h2 className="text-lg font-bold">Sale details</h2>

          <form
            className="mt-4 space-y-4"
            onSubmit={async (event) => {
              event.preventDefault();
              setError('');

              if (cartItems.length === 0) {
                setError('Add at least one product to the sale.');
                return;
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
                  items: cartItems.map((item) => ({
                    product: item.product._id,
                    quantity: item.quantity,
                  })),
                });
                navigate('/sales');
              } catch (err) {
                setError(getErrorMessage(err, 'Could not create the sale.'));
              } finally {
                setSaving(false);
              }
            }}
          >
            <label className="form-control">
              <span className="label-text mb-1">Customer</span>
              <select
                className="select select-bordered select-sm w-full"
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
                className="input input-bordered input-sm w-full"
                value={paidAmount}
                onChange={(event) => setPaidAmount(event.target.value)}
                placeholder="0.00"
              />
            </label>

            <div>
              <h3 className="mb-2 text-sm font-semibold">Cart ({cartItems.length})</h3>
              {cartItems.length === 0 ? (
                <p className="rounded-lg border border-dashed border-base-300 p-4 text-center text-sm text-base-content/60">
                  No products selected.
                </p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {cartItems.map(({ product, quantity }) => (
                    <div key={product._id} className="flex items-center gap-2 rounded-lg border border-base-300 p-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{product.name}</p>
                        <p className="text-xs text-base-content/60">
                          {quantity} × {formatMoney(product.salePrice)}
                        </p>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs text-error"
                        onClick={() => removeFromCart(product._id)}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-1 rounded-lg bg-base-200 p-3 text-sm">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-bold">{formatMoney(cartTotal)}</span>
              </div>
              <div className="flex justify-between">
                <span>{Number(paidAmount || 0) >= cartTotal ? 'Change' : 'Due'}</span>
                <span>
                  {formatMoney(
                    Math.abs(cartTotal - Number(paidAmount || 0))
                  )}
                </span>
              </div>
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={saving}>
              {saving && <span className="loading loading-spinner loading-sm"></span>}
              Create sale
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
