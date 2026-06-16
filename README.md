# Barber_Reserv

A full-stack barber shop reservation web application. Members can browse services, book appointments, and manage their reservations, while admins manage barbers, members, and bookings through a dedicated dashboard.

## Tech Stack

**Frontend**
- React 19 + Vite
- React Router
- Tailwind CSS

**Backend**
- Node.js + Express
- MySQL (via `mysql2`)
- JWT authentication (`jsonwebtoken`) + `bcryptjs`
- Google Sign-In (`google-auth-library`)
- PDF receipts (`pdfkit`)

## Features
- Member registration & login (email/password and Google Sign-In)
- Service browsing and appointment reservation flow
- Reservation history & membership pages
- Admin dashboard: manage barbers, members, and reservations
- PDF receipt generation for payments

## Project Structure
```
.
├── src/            # React frontend (pages, components, context, config)
├── backend/        # Express API (routes, models, middleware, utils)
│   ├── models/     # MySQL data models
│   ├── routes/     # API endpoints
│   └── barber_booking_db.sql   # Database schema (structure only)
├── server/         # Legacy/auxiliary Node server
└── public/         # Static assets
```

## Getting Started

### Prerequisites
- Node.js 18+
- MySQL (e.g. via XAMPP)

### 1. Clone & install
```bash
git clone https://github.com/albaihaqi17/Barber_Reserv.git
cd Barber_Reserv

# Frontend dependencies
npm install

# Backend dependencies
cd backend && npm install && cd ..
```

### 2. Set up the database
1. Start MySQL and create a database named `barber_booking_db`.
2. Import the schema:
   ```bash
   mysql -u root barber_booking_db < backend/barber_booking_db.sql
   ```

### 3. Configure environment variables
Copy the example file and fill in your values:
```bash
cp backend/.env.example backend/.env
```
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=barber_booking_db
PORT=5000
JWT_SECRET=replace_with_a_strong_random_secret
GOOGLE_CLIENT_ID=your_google_client_id
```

### 4. Seed an admin account
```bash
node backend/seedAdmin.js
```

### 5. Run the app
```bash
# Terminal 1 — backend API (http://localhost:5000)
cd backend && npm run dev

# Terminal 2 — frontend (http://localhost:5173)
npm run dev
```

## Notes
- `backend/.env` and `server/data/admins.json` are intentionally **not** committed (they contain secrets/credentials). Use `.env.example` and `seedAdmin.js` to recreate them locally.
- `barber_booking_db.sql` contains the **table structure only** (no data).
