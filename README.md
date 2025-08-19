# 🌐 Webcrawler & Sitemap Visualizer

This project is a **webcrawler** that crawls all internal links of a specific website, compares them with its sitemap, and visualizes the structure using **React Flow**.
It consists of a **backend (Express + Puppeteer)** for crawling & parsing, and a **frontend (React + React Flow)** for visualization.

## 🚀 Tech Stack
- **Backend:** Node.js, Express, Puppeteer
- **Frontend:** React, React Flow
- **Language:** JavaScript

## 📂 Project Structure
```
├── backend/    # Express + Puppeteer crawler
├── frontend/   # React + React Flow visualization
```

## ⚙️ Installation & Setup

Clone the backend and frontend repository and install dependencies for both of them:

```bash
# Clone repos
git clone https://github.com/Metal-2000-Interns/seo-audit-backend.git
git clone https://github.com/Metal-2000-Interns/seo-audit-frontend.git

# Install backend dependencies
cd backend
npm install

# Install frontend dependencies
cd ../frontend
npm install
```

## ▶️ Running the Project

```bash
# Start backend
cd backend
npm start
```

```bash
# Start frontend (in a new terminal)
cd ../frontend
npm start
```
