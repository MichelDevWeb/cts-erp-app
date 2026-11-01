# CTS ERP - Setup Guide

## Quick Start

### 1. Prerequisites

- Node.js 18+
- npm
- A Supabase project

### 2. Install Dependencies

```bash
cd frontend
npm install
```

### 3. Configure Environment

```bash
cp .env.example .env.local
```

Edit `.env.local` with your Supabase credentials (found in **Project Settings** → **API**):

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<your-anon-key>
```

### 4. Run Database Migrations

In your Supabase **SQL Editor**, run the SQL files **in exact order**:

1. **`database-schema.sql`** - Base schema: enums, core tables (`tenants`, `profiles`, `orders`, `invoices`, `shipments`, etc.), and RLS policies.
2. **`migrations/001_tenant_onboarding_flow.sql`** - Tenant onboarding flow, registration requests, and notifications.
3. **`migrations/002_fix_tenant_requests_fk.sql`** - Foreign key reference fixes for tenant requests.
4. **`migrations/003_tenant_lock_unlock.sql`** - Tenant locking/unlocking status and access enforcement.
5. **`migrations/004_session_timeout_and_reset.sql`** - Inactivity session timeouts and session validation fields.
6. **`migrations/005_admin_delete_user.sql`** - Secure RPC function allowing admins to delete users.
7. **`migrations/006_coal_erp_domain_enhancements.sql`** - Coal ERP domain: Product categories, extended products, customer maps, e-invoicing & live shipment tracking.

### 5. Create Super Admin User

1. In Supabase Dashboard → **Authentication** → **Users**
2. Click **Add user** → **Create new user**:
   - **Email**: `micheldevweb2020@gmail.com` *(or your preferred admin email)*
   - **Password**: `@Ctserp!@@7` *(or your secure password)*
   - **Auto Confirm User**: ✅ Check this
   - Click **Create user**
3. In SQL Editor, run **`create-super-admin.sql`** (verify the email matches the user created above). This creates the root tenant (`00000000-0000-0000-0000-000000000001`) and assigns the `admin` role to the profile.

### 6. Configure Supabase Auth Settings

In your Supabase Dashboard:
1. **URL Configuration** (**Authentication** → **URL Configuration**):
   - **Site URL**: `http://localhost:5173`
   - **Redirect URLs**: Add `http://localhost:5173/**`
2. **Email Provider Settings** (**Authentication** → **Providers** → **Email**):
   - *For local development/testing:* You can uncheck **"Confirm email"** to allow new tenant users to log in immediately upon registration without email verification.

### 7. Start Development Server

```bash
npm run dev
```

Open [http://localhost:5173](http://localhost:5173) in your browser.

---

## Project Structure

```
cts-erp-app/
├── database-schema.sql              # Base database schema
├── create-super-admin.sql           # Super admin setup script
├── migrations/
│   └── 001_tenant_onboarding_flow.sql  # Onboarding features
├── docs/
│   ├── FLOWS.md                     # User flow documentation
│   └── SETUP.md                     # This file
└── frontend/
    ├── .env.example                 # Environment template
    ├── src/
    │   ├── api/                     # Supabase API functions
    │   ├── components/              # React components
    │   ├── hooks/                   # Custom hooks
    │   ├── pages/                   # Route pages
    │   ├── routes/                  # Routing configuration
    │   ├── stores/                  # Zustand stores
    │   └── types/                   # TypeScript types
    └── ...config files
```

---

## Available Scripts

```bash
# Development
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview

# Lint code
npm run lint
```

---

## Features

### Implemented (Phase 0.5)

- ✅ User authentication (login/register)
- ✅ Role-based access (admin, guest, staff, customer)
- ✅ Tenant onboarding flow
- ✅ Admin approval system
- ✅ In-app notifications
- ✅ Protected routing
- ✅ Responsive layout (sidebar, topbar)

### Coming Soon (Phase 1+)

- [ ] Customer CRUD
- [ ] Product CRUD
- [ ] Order management
- [ ] Invoice generation
- [ ] Shipment tracking
- [ ] Dashboard analytics

---

## Troubleshooting

### "Missing Supabase environment variables"

- Ensure `.env.local` exists with correct values
- Restart the dev server after editing `.env.local`

### "relation does not exist" errors

- Run `database-schema.sql` first
- Then run `migrations/001_tenant_onboarding_flow.sql`

### Can't login / stuck on loading

- Check browser console for errors
- Verify Supabase credentials are correct
- Ensure user exists and is confirmed

### Stuck on onboarding page

- Check if profile has `role = 'guest'` and `tenant_id = NULL`
- To fix manually:
  ```sql
  UPDATE profiles SET role = 'staff', tenant_id = 'your-tenant-id' WHERE id = 'user-id';
  ```

---

## Support

For issues or questions, check:
- `docs/FLOWS.md` for flow documentation
- Console logs for error details
- Supabase logs for backend errors

