# TaskFlow - Team Task Manager

TaskFlow is a full-stack team task management app where users can create projects, assign tasks, manage teammates, and track work progress with role-based access control.

## Features

- JWT authentication with signup and login
- First registered user becomes admin automatically
- Role-based access control for `admin` and `member`
- Project creation, updates, deletion, and team membership management
- Task creation, assignment, status tracking, priorities, and overdue detection
- Dashboard with task stats, recent activity, and overdue tasks
- React frontend with protected routes and project/task views

## Tech Stack

- Frontend: React, React Router, Axios
- Backend: Node.js, Express, Sequelize
- Database: SQLite for local development, PostgreSQL-ready for Railway
- Auth: JSON Web Tokens

## Local Setup

Run these commands from the project root:

```powershell
npm.cmd install --prefix backend
npm.cmd install --prefix frontend
```

Create environment files:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Start the backend:

```powershell
npm.cmd run dev:backend
```

Start the frontend in a second terminal:

```powershell
npm.cmd run dev:frontend
```

The app will be available at:

- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:5000/api`

## Default Usage

1. Open the signup page.
2. Create the first account.
3. The first user is assigned the `admin` role automatically.
4. Create projects, add members, and start assigning tasks.

## API Overview

### Auth

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/auth/me`

### Projects

- `GET /api/projects`
- `POST /api/projects`
- `GET /api/projects/:id`
- `PUT /api/projects/:id`
- `DELETE /api/projects/:id`
- `POST /api/projects/:id/members`
- `DELETE /api/projects/:id/members/:userId`

### Tasks

- `GET /api/tasks`
- `GET /api/tasks/dashboard`
- `POST /api/tasks`
- `PUT /api/tasks/:id`
- `DELETE /api/tasks/:id`

### Users

- `GET /api/users`
- `PUT /api/users/:id/role`

## Role Rules

### Admin

- Can view and manage all projects and tasks
- Can manage project membership
- Can change user roles

### Member

- Can view projects they own or belong to
- Can create tasks in accessible projects
- Can fully edit tasks they created
- Can update the status of tasks assigned to them

## Railway Deployment

TaskFlow is ready for Railway deployment with either SQLite or PostgreSQL, but PostgreSQL is recommended for a persistent production database.

### Recommended Railway setup

1. Push this project to GitHub.
2. Create a new Railway project from the repository.
3. Add a PostgreSQL service in Railway.
4. Set these environment variables for the web service:

```env
NODE_ENV=production
JWT_SECRET=replace_with_a_secure_secret
FRONTEND_URL=https://your-public-railway-domain
DATABASE_URL=${{Postgres.DATABASE_URL}}
```

### Build and start

Railway uses the included [railway.toml](/abs/path/c:/Users/Hp/Desktop/taskflow/taskflow/railway.toml) file:

- Build: installs backend and frontend dependencies and builds the React app
- Start: runs `backend/server.js` in production mode

## Notes

- Local development defaults to SQLite in `backend/models/database.sqlite`
- Production uses PostgreSQL automatically when `DATABASE_URL` is set
- In production, Sequelize avoids schema-altering sync behavior
