# Mart POS Project Guide

## 1. Project Summary

Mart POS is a full-stack mini-mart point-of-sale system. It manages products, categories, customers, suppliers, purchases, sales, inventory, users, authentication, reports, and product images.

The repository contains two applications:

- `frontend/`: React single-page application
- `backend/`: Express REST API with MongoDB/Mongoose

## 2. Technology Stack

### Frontend

- React 19
- Vite 8
- React Router 7
- Axios
- Tailwind CSS 4
- DaisyUI 5
- ESLint

### Backend

- Node.js
- Express 5
- MongoDB
- Mongoose 9
- JSON Web Tokens
- bcryptjs
- Multer
- dotenv
- CORS

## 3. Repository Structure

```text
teach-project/
├── backend/
│   ├── controller/       # Request handlers and business logic
│   ├── middleware/       # Authentication and upload middleware
│   ├── model/            # Mongoose schemas
│   ├── public/uploads/   # Uploaded product images
│   ├── routes/           # Express route definitions
│   ├── index.js          # Backend server entry point
│   ├── seed.js           # Example user seed implementation
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/          # Shared Axios client
│   │   ├── components/   # Shared layout and modal components
│   │   ├── context/      # Authentication React context
│   │   ├── pages/        # Application screens
│   │   └── utils/        # Formatting and error helpers
│   ├── vite.config.js
│   └── package.json
└── project.md
```

## 4. Running the Project

### Backend

```powershell
cd backend
npm install
npm run dev
```

The backend loads `PORT`, `MONGODB_URI`, `JWT_SECRET`, and `JWT_EXPIRES_IN` from `backend/.env`.

MongoDB must be available before the server starts. The default API port in code is `3000`.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

The frontend loads the API base URL from `VITE_API_URL` in `frontend/.env`.

### Useful frontend commands

```powershell
npm run build
npm run lint
npm run preview
```

## 5. Backend Architecture

`backend/index.js` creates the Express application and registers routes at:

- `/api/auth`
- `/api/users`
- `/api/categories`
- `/api/customers`
- `/api/suppliers`
- `/api/products`
- `/api/counters`
- `/api/sales`
- `/api/purchases`
- `/api/upload`
- `/api/reports`

The API uses JSON request bodies and serves static uploaded files from `/public`.

### Standard response shape

Successful responses generally use:

```json
{
  "status": "success",
  "data": {}
}
```

Client and validation errors generally use:

```json
{
  "status": "fail",
  "message": "Description"
}
```

Server exceptions generally use:

```json
{
  "status": "error",
  "message": "Description"
}
```

## 6. Authentication and Authorization

Authentication uses JWT Bearer tokens.

1. A user signs up or signs in.
2. The backend signs a JWT containing the user ID.
3. The frontend saves the token in `localStorage`.
4. Axios adds `Authorization: Bearer <token>` to every request.
5. The `protect` middleware validates the token and loads the user.
6. The `requireAdmin` middleware rejects non-admin users.

The frontend authentication state is stored in `AuthContext.jsx`.

### Roles

#### Admin

The admin role has access to:

- Administrative dashboard reports
- Product and category management
- User management, where implemented
- Supplier and purchase management, where implemented
- Sales reporting and stock reporting
- Product image uploads

#### Cashier

The cashier role can:

- View products and categories
- View customers
- Create sales
- View sales
- View only their own sales
- Use the cashier dashboard summary

Sign-up always creates a `cashier` account. The backend does not accept a client-provided role during sign-up.

## 7. Data Models

### User

Stores:

- Username
- Unique email
- Hashed password
- Role: `admin` or `cashier`
- Creation and update timestamps

Password hashing occurs before save through a Mongoose `pre('save')` hook.

### Category

Stores category names and timestamps.

### Product

Stores:

- Name
- Category reference
- Optional unique product code
- Optional image URL
- Cost price
- Sale price
- Current stock
- Optional note

### Customer

Stores customer name, phone, address, and note.

A customer is optional on a sale. Sales to walk-in customers can be created only with full payment.

### Supplier

Stores supplier information used by purchase records.

### Sale

Stores:

- Cashier user reference
- Optional customer reference
- Unique invoice number
- Embedded sale items
- Total cost
- Paid amount
- Due amount
- Change amount
- Payment status: `paid`, `partial`, or `unpaid`

Each embedded sale item copies the product ID, quantity, unit sale price, and line total.

### Purchase

Stores:

- Recording user reference
- Supplier reference
- Unique purchase invoice number
- Purchase date
- Embedded purchase items
- Total cost
- Paid, due, and change amounts
- Payment status

Purchase items use the product's current cost price from the database.

### Counter

Stores named sequence values. The system uses counters to generate invoice numbers such as:

- Sales: `INV-00001`
- Purchases: `PUR-00001`

## 8. Frontend Architecture

### Routing

`frontend/src/App.jsx` defines:

- `/signin`
- `/signup`
- `/` — dashboard
- `/categories`
- `/products`
- `/sales`
- `/sales/new`
- `/sales/:id`

Routes inside `ProtectedRoute` require authentication. Nested role guards can require the `admin` role.

### Authentication flow

`AuthContext.jsx`:

- Restores the user with `GET /api/auth/me` at startup
- Stores signed-in state globally
- Saves the token after sign-in or sign-up
- Removes the token and user state on sign-out

### API client

`frontend/src/api/axios.js` creates one shared Axios instance using `VITE_API_URL`.

Its request interceptor reads `localStorage.token` and adds the Authorization header.

### Layout

`AdminLayout.jsx` combines:

- `Sidebar.jsx`
- `NavBar.jsx`
- React Router `<Outlet />`

The drawer layout is responsive and switches to a mobile sidebar.

## 9. Main Workflows

### Sign-in

1. User submits email and password.
2. Backend normalizes the email.
3. Backend compares the password with the bcrypt hash.
4. Backend returns a JWT and safe user object.
5. Frontend saves the token and updates auth state.

### Create a sale

1. Open `/sales/new`.
2. Load products, categories, and customers.
3. Search and filter products.
4. Add products and quantities to the cart.
5. Select a customer or leave it as a walk-in customer.
6. Enter the paid amount.
7. Submit to `POST /api/sales`.
8. Backend validates products and stock.
9. Backend computes sale total, due, and change.
10. Backend requires a customer for partial or unpaid walk-in sales.
11. Backend generates the invoice number and decreases product stock.
12. Backend creates and returns the sale.

### Create a purchase

1. Submit supplier, items, paid amount, and optional purchase date.
2. Backend verifies the supplier and products.
3. Backend calculates total cost using product cost prices.
4. Backend computes payment status and due/change amounts.
5. Backend generates a purchase invoice number.
6. Backend increases product stock.
7. Backend creates the purchase record.

## 10. Admin Reports

The report API supports:

- Sales totals
- Paid totals
- Due totals
- Sales count
- Items sold
- Daily revenue breakdown
- Stock value
- Low-stock products
- Today's sales and revenue
- Overall dashboard totals

Report routes require both authentication and the admin role.

## 11. File Uploads

Product images are uploaded through `/api/upload`.

The route is protected and requires admin access. Uploaded files are stored in `backend/public/uploads/`, and the static API path `/public` exposes them to the frontend.

## 12. Current Implementation Notes

The project is an educational POS implementation and contains some incomplete or inconsistent areas:

- The sidebar links to suppliers, purchases, reports, and users.
- Supplier management is implemented at `/suppliers`.
- Purchase management is implemented at `/purchases`, with purchase creation and invoice detail pages.
- Report management is implemented at `/reports`, with sales and stock reporting filters.
- User management is implemented at `/users`, including creating accounts and editing profile, role, and password.
- `userRoute.js` currently does not apply authentication or admin middleware.
- The purchase controller calls `getNextSequence('purchase')`, but this helper is not currently imported in that file.
- `seed.js` contains a user seed helper, but no seed script is registered in `package.json`.
- The frontend package is a React template with a mostly instructional README.
- JWT sign-out is client-side because JWTs cannot be cancelled remotely.
- Sale stock updates are not wrapped in a database transaction, so partial failures could leave inconsistent state.
- Purchase stock updates have the same transaction limitation.
- Invoice counters and sale/purchase stock updates should be transactionally protected for stronger concurrent correctness.
- There are no backend or frontend test suites configured by default.

## 13. Development Guidelines

When changing the project:

- Keep backend route protection consistent with role requirements.
- Keep frontend Axios calls under `src/api/axios.js`.
- Use `AuthContext` for user and role state.
- Keep product and sale prices sourced from backend product records.
- Never accept stock, cost price, sale price, or role data as trusted client input.
- Apply `protect` to every private route and `requireAdmin` to administrative mutations.
- Add loading and error states for frontend API operations.
- Keep API response handling consistent with the `status` and `data` shape.
- Use Mongoose transactions for operations that update stock and create purchases or sales together.
- Add route tests for authorization and negative stock/payment scenarios.

## 14. Environment Variables

### Backend

```text
PORT=
MONGODB_URI=
JWT_SECRET=
JWT_EXPIRES_IN=
```

### Frontend

```text
VITE_API_URL=
```

Do not commit real credentials or secrets. Keep environment-specific values in local `.env` files.
