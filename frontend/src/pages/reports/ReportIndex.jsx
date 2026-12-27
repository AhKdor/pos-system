import { useEffect, useMemo, useState } from 'react';
import api from '../../api/axios.js';
import ErrorModal from '../../components/ErrorModal.jsx';
import { getErrorMessage } from '../../utils/errors.js';
import { formatMoney } from '../../utils/format.js';

const today = new Date();
const defaultTo = today.toISOString().slice(0, 10);
const defaultFromDate = new Date(today);
defaultFromDate.setDate(defaultFromDate.getDate() - 29);
const defaultFrom = defaultFromDate.toISOString().slice(0, 10);

export default function ReportIndex() {
  const [fromDate, setFromDate] = useState(defaultFrom);
  const [toDate, setToDate] = useState(defaultTo);
  const [threshold, setThreshold] = useState('10');
  const [lowOnly, setLowOnly] = useState(false);
  const [salesReport, setSalesReport] = useState(null);
  const [stockReport, setStockReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const loadReports = async () => {
      try {
        const [salesRes, stockRes] = await Promise.all([
          api.get('/reports/sales', {
            params: { from: defaultFrom, to: defaultTo },
          }),
          api.get('/reports/stock', {
            params: { threshold: 10, lowOnly: false },
          }),
        ]);
        if (!active) return;
        setSalesReport(salesRes.data.data);
        setStockReport(stockRes.data.data);
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Could not load reports.'));
      } finally {
        if (active) setLoading(false);
      }
    };

    loadReports();
    return () => {
      active = false;
    };
  }, []);

  const applyFilters = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    if (fromDate && toDate && fromDate > toDate) {
      setError('The start date cannot be after the end date.');
      setLoading(false);
      return;
    }

    const numericThreshold = Number(threshold);
    if (!Number.isInteger(numericThreshold) || numericThreshold < 0) {
      setError('Stock threshold must be a whole number of zero or more.');
      setLoading(false);
      return;
    }

    try {
      const [salesRes, stockRes] = await Promise.all([
        api.get('/reports/sales', {
          params: {
            from: fromDate || undefined,
            to: toDate || undefined,
          },
        }),
        api.get('/reports/stock', {
          params: {
            threshold: numericThreshold,
            lowOnly,
          },
        }),
      ]);
      setSalesReport(salesRes.data.data);
      setStockReport(stockRes.data.data);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load reports.'));
    } finally {
      setLoading(false);
    }
  };

  const chart = useMemo(() => {
    const salesByDate = new Map(
      (salesReport?.dailyBreakdown || []).map((row) => [row.date, row])
    );
    let rows = salesReport?.dailyBreakdown || [];

    if (fromDate && toDate) {
      rows = [];
      const cursor = new Date(`${fromDate}T00:00:00.000Z`);
      const end = new Date(`${toDate}T00:00:00.000Z`);

      while (cursor <= end) {
        const date = cursor.toISOString().slice(0, 10);
        rows.push(salesByDate.get(date) || { date, salesCount: 0, revenue: 0 });
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    }

    const maxRevenue = Math.max(...rows.map((row) => row.revenue), 1);
    const width = 520;
    const height = 150;
    const left = 44;
    const top = 12;
    const points = rows.map((row, index) => {
      const x =
        rows.length === 1
          ? left + width / 2
          : left + (index / (rows.length - 1)) * width;
      const y = top + height - (row.revenue / maxRevenue) * height;
      return { x, y, row };
    });

    return { rows, maxRevenue, points, width: left + width + 20, height: top + height + 36 };
  }, [salesReport, fromDate, toDate]);

  const salesPeriodLabel =
    fromDate && toDate
      ? `From ${fromDate} to ${toDate}`
      : 'Selected date range';

  const statusClass = (isLowStock) =>
    isLowStock ? 'badge-warning' : 'badge-success';

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Reports</h1>
        <p className="text-sm text-base-content/60">
          Review sales performance and inventory value.
        </p>
      </div>

      <ErrorModal open={Boolean(error)} message={error} onClose={() => setError('')} />

      <form
        className="mb-4 grid gap-3 rounded-lg border border-base-300 bg-base-100 p-4 md:grid-cols-2 lg:grid-cols-[170px_170px_170px_auto_auto]"
        onSubmit={applyFilters}
      >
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
        <label className="form-control">
          <span className="label-text mb-1 text-xs">Low stock at</span>
          <input
            type="number"
            min="0"
            step="1"
            className="input input-bordered input-sm w-full"
            value={threshold}
            onChange={(event) => setThreshold(event.target.value)}
          />
        </label>
        <label className="flex items-end gap-2 pb-1">
          <input
            type="checkbox"
            className="checkbox checkbox-sm"
            checked={lowOnly}
            onChange={(event) => setLowOnly(event.target.checked)}
          />
          <span className="text-sm">Low stock only</span>
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" className="btn btn-primary btn-sm w-full" disabled={loading}>
            {loading && <span className="loading loading-spinner loading-sm"></span>}
            Apply
          </button>
        </div>
      </form>

      {loading ? (
        <div className="flex justify-center py-12">
          <span className="loading loading-spinner loading-lg"></span>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="card border border-base-300 bg-base-100 shadow-sm">
              <div className="card-body">
                <p className="text-sm text-base-content/60">Sales revenue</p>
                <p className="text-2xl font-bold text-primary">
                  {formatMoney(salesReport?.totalRevenue)}
                </p>
                <p className="text-xs text-base-content/50">{salesPeriodLabel}</p>
              </div>
            </div>
            <div className="card border border-base-300 bg-base-100 shadow-sm">
              <div className="card-body">
                <p className="text-sm text-base-content/60">Sales</p>
                <p className="text-2xl font-bold">{salesReport?.salesCount || 0}</p>
              </div>
            </div>
            <div className="card border border-base-300 bg-base-100 shadow-sm">
              <div className="card-body">
                <p className="text-sm text-base-content/60">Items sold</p>
                <p className="text-2xl font-bold">{salesReport?.totalItemsSold || 0}</p>
              </div>
            </div>
            <div className="card border border-base-300 bg-base-100 shadow-sm">
              <div className="card-body">
                <p className="text-sm text-base-content/60">Customer dues</p>
                <p className="text-2xl font-bold text-error">
                  {formatMoney(salesReport?.totalDue)}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-4">
            <div className="card border border-base-300 bg-base-100 shadow-sm">
              <div className="card-body">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <h2 className="card-title text-lg">Daily revenue</h2>
                  <span className="badge border-white bg-white px-3 py-3 text-xs text-base-900">
                    {salesPeriodLabel}
                  </span>
                </div>
                {chart.rows.length === 0 ? (
                  <p className="py-12 text-center text-sm text-base-content/60">
                    No sales for this date range.
                  </p>
                ) : (
                  <div className="mt-2 overflow-x-auto">
                    <svg
                      viewBox={`0 0 ${chart.width} ${chart.height}`}
                      className="h-52 w-full min-w-[520px]"
                      role="img"
                      aria-label="Sales revenue line chart"
                    >
                      {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                        const y = 12 + 150 - ratio * 150;
                        const value = chart.maxRevenue * ratio;
                        return (
                          <g key={ratio}>
                            <line
                              x1="44"
                              x2="564"
                              y1={y}
                              y2={y}
                              stroke="currentColor"
                              strokeOpacity="0.12"
                            />
                            <text
                              x="38"
                              y={y + 3}
                              textAnchor="end"
                              fill="#ffffff"
                              opacity="0.85"
                              fontSize="9"
                            >
                              {formatMoney(value)}
                            </text>
                          </g>
                        );
                      })}
                      {chart.points.length > 1 && (
                        <polyline
                          points={chart.points.map((point) => `${point.x},${point.y}`).join(' ')}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          className="text-primary"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                      {chart.points.map((point, index) => (
                        <g key={point.row.date}>
                          <circle
                            cx={point.x}
                            cy={point.y}
                            r="4"
                            fill="currentColor"
                            className="text-primary"
                          >
                            <title>{`${point.row.date}: ${formatMoney(point.row.revenue)} (${point.row.salesCount} sales)`}</title>
                          </circle>
                          {(chart.points.length <= 10 ||
                            index === 0 ||
                            index === chart.points.length - 1 ||
                            index % Math.ceil(chart.points.length / 6) === 0) && (
                            <text
                              x={point.x}
                              y="192"
                              textAnchor="middle"
                              fill="#ffffff"
                              opacity="0.85"
                              fontSize="9"
                            >
                              {point.row.date.slice(5)}
                            </text>
                          )}
                        </g>
                      ))}
                    </svg>
                  </div>
                )}
              </div>
            </div>

            <div className="card border border-primary/20 bg-base-100 shadow-md">
              <div className="card-body">
                <h2 className="card-title text-lg">Inventory summary</h2>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <div className="stat rounded-lg bg-base-200">
                    <div className="stat-title">Products</div>
                    <div className="stat-value text-2xl">{stockReport?.totalProducts || 0}</div>
                  </div>
                  <div className="stat rounded-lg bg-base-200">
                    <div className="stat-title">Units in stock</div>
                    <div className="stat-value text-2xl">{stockReport?.totalStockCount || 0}</div>
                  </div>
                  <div className="stat rounded-lg bg-base-200">
                    <div className="stat-title">Stock cost value</div>
                    <div className="stat-value text-2xl">
                      {formatMoney(stockReport?.totalStockValue)}
                    </div>
                  </div>
                  <div className="stat rounded-lg bg-base-200">
                    <div className="stat-title">Low-stock products</div>
                    <div className="stat-value text-2xl text-warning">
                      {stockReport?.lowStockCount || 0}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-lg border border-base-300 bg-base-100">
            <table className="table table-zebra">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Code</th>
                  <th>Category</th>
                  <th className="text-right">Stock</th>
                  <th className="text-right">Cost</th>
                  <th className="text-right">Sale price</th>
                  <th className="text-right">Stock value</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {(stockReport?.products || []).map((product) => (
                  <tr key={product._id}>
                    <td className="font-medium">{product.name}</td>
                    <td>{product.code || '-'}</td>
                    <td>{product.category?.name || '-'}</td>
                    <td className="text-right">{product.currentStock}</td>
                    <td className="text-right">{formatMoney(product.costPrice)}</td>
                    <td className="text-right">{formatMoney(product.salePrice)}</td>
                    <td className="text-right font-medium">{formatMoney(product.stockValue)}</td>
                    <td>
                      <span className={`badge badge-sm ${statusClass(product.lowStock)}`}>
                        {product.lowStock ? 'Low stock' : 'Healthy'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {(stockReport?.products || []).length === 0 && (
              <p className="p-8 text-center text-sm text-base-content/60">
                No products match the stock filters.
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
