import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import ProductImage from '../../components/ProductImage.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatMoney, resolveImageUrl } from '../../utils/format.js';

export default function PurchaseCreate() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [cart, setCart] = useState({});
  const [supplier, setSupplier] = useState('');
  const [paidAmount, setPaidAmount] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      setLoading(true);
      setError('');

      try {
        const [productRes, categoryRes, supplierRes] = await Promise.all([
          api.get('/products'),
          api.get('/categories'),
          api.get('/suppliers'),
        ]);
        if (!active) return;

        setProducts(productRes.data.data.products || []);
        setCategories(categoryRes.data.data.categories || []);
        setSuppliers(supplierRes.data.data.suppliers || []);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load purchase options.'));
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
      if (!term) return true;

      return [product.name, product.code, product.category?.name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(term);
    });
  }, [products, search, categoryFilter]);

  const cartItems = useMemo(
    () =>
      Object.entries(cart)
        .map(([productId, quantity]) => ({
          product: products.find((entry) => entry._id === productId),
          quantity,
        }))
        .filter((item) => item.product),
    [cart, products]
  );

  const cartTotal = useMemo(
    () =>
      cartItems.reduce(
        (sum, item) => sum + Number(item.product.costPrice) * Number(item.quantity),
        0
      ),
    [cartItems]
  );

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
      [product._id]: nextQuantity,
    }));
  };

  const addToCart = (product) => {
    setCart((current) => ({
      ...current,
      [product._id]: (current[product._id] || 0) + 1,
    }));
  };

  const removeFromCart = (productId) => {
    setCart((current) => {
      const updated = { ...current };
      delete updated[productId];
      return updated;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!supplier) {
      setError('Select a supplier.');
      return;
    }
    if (cartItems.length === 0) {
      setError('Add at least one product to the purchase.');
      return;
    }

    const paid = Number(paidAmount);
    if (paidAmount === '' || !Number.isFinite(paid) || paid < 0) {
      setError('Enter a valid paid amount.');
      return;
    }

    setSaving(true);
    try {
      await api.post('/purchases', {
        supplier,
        paidAmount: paid,
        purchaseDate,
        items: cartItems.map((item) => ({
          product: item.product._id,
          quantity: item.quantity,
        })),
      });
      navigate('/purchases');
    } catch (err) {
      setError(getErrorMessage(err, 'Could not create the purchase.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold">Create new purchase</h1>
          <p className="text-sm text-base-content/60">Select a supplier and add stock items.</p>
        </div>
        <Link to="/purchases" className="btn btn-ghost btn-sm">
          Back to purchases
        </Link>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <div className="mb-4 grid gap-3 rounded-lg border border-base-300 bg-base-100 p-4 md:grid-cols-[minmax(220px,1fr)_180px_auto]">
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
            <div className="flex items-end">
              <button
                type="button"
                className="btn btn-ghost btn-sm w-full"
                onClick={() => {
                  setSearch('');
                  setCategoryFilter('');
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
          ) : filteredProducts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-base-300 bg-base-100 p-8 text-center text-base-content/60">
              No products match the current filters.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {filteredProducts.map((product) => {
                const quantity = cart[product._id] || 0;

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
                      <h2 className="card-title text-base">{product.name}</h2>
                      <p className="text-xs text-base-content/60">
                        {product.code || 'No code'} · {product.category?.name || 'Uncategorized'}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="font-bold text-primary">{formatMoney(product.costPrice)}</span>
                        <span className="text-xs text-base-content/60">{product.currentStock} in stock</span>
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
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm w-full"
                            onClick={() => addToCart(product)}
                          >
                            Add to purchase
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
          <h2 className="text-lg font-bold">Purchase details</h2>
          <form className="mt-4 space-y-4" onSubmit={handleSubmit}>
            <label className="form-control">
              <span className="label-text mb-1">Supplier</span>
              <select
                className="select select-bordered select-sm w-full"
                value={supplier}
                onChange={(event) => setSupplier(event.target.value)}
              >
                <option value="">Select supplier</option>
                {suppliers.map((entry) => (
                  <option key={entry._id} value={entry._id}>
                    {entry.businessName}
                  </option>
                ))}
              </select>
            </label>

            <label className="form-control">
              <span className="label-text mb-1">Purchase date</span>
              <input
                type="date"
                className="input input-bordered input-sm w-full"
                value={purchaseDate}
                onChange={(event) => setPurchaseDate(event.target.value)}
              />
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
              <h3 className="mb-2 text-sm font-semibold">Items ({cartItems.length})</h3>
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
                          {quantity} × {formatMoney(product.costPrice)}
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
                <span>{formatMoney(Math.abs(cartTotal - Number(paidAmount || 0)))}</span>
              </div>
            </div>

            <button type="submit" className="btn btn-primary w-full" disabled={saving}>
              {saving && <span className="loading loading-spinner loading-sm"></span>}
              Create purchase
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
