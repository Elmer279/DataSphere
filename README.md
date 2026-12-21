# TCSD ALS DataSphere 2026

[![GitHub repository](https://img.shields.io/badge/GitHub-Elmer279%2FTCSDALSDataSphere2026-181717?style=flat&logo=github)](https://github.com/Elmer279/TCSDALSDataSphere2026)
[![DepEd Philippines](https://img.shields.io/badge/DepEd-Region%20III%20--%20Tarlac%20City-002B6D?style=flat)](https://www.deped.gov.ph/)
[![Alternative Learning System](https://img.shields.io/badge/ALS-Lifelong%20Learning-008037?style=flat)](https://www.deped.gov.ph/k-to-12/inclusive-education/about-alternative-learning-system/)

> **Republic of the Philippines — Department of Education — Region III – Central Luzon**  
> **TARLAC CITY SCHOOLS DIVISION — Alternative Learning System (ALS)**  
> *Official Integrated Educational Information Management System & Analytics Platform*

---

## 🌟 Executive Overview

**TCSD ALS DataSphere 2026** is the comprehensive enterprise operations hub for the Alternative Learning System of the Tarlac City Schools Division. Built for educators, coordinators, District ALS Coordinators (DALSC), and division focal persons, it coordinates curriculum programs, literacy mapping, teacher timetables, compliance files, and real-time synchronization between local workstations, Google Sheets, Google Drive, and cloud Firestore databases.

---

## 🚀 Key Modules & Capabilities

### 1. Class Program Schedule Timetable Matrix
- **DepEd Order No. 005, s. 2024 & Magna Carta for Public School Teachers Compliance**: Enforces standard workloads of 6 hours (360 mins) classroom teaching + 2 hours (120 mins) ancillary tasks per day (8 hours / 480 mins daily service).
- **Official Signatory Workflow**: Supports both 4-signatory and 5-signatory layouts (Prepared by Teacher, Checked by EPS II, Reviewed by School Head/Principal, Approved by PSDS/Division ALS Focal Person **Rene B. Miclat, PhD**, and Endorsed by Chief Education Supervisor, CID **Robert E. Osongco, EdD**).
- **Print & High-Fidelity PDF Export**: Standardized A4 Landscape format with official DepEd and ALS lifelong learning insignia, Old English MT division header, and pixel-perfect tabular matrix.

### 2. Teacher 201 File Registry & Profile System
- **Master Educator Records**: Comprehensive 27-column DepEd personnel directory with employee IDs, appointment dates, civil status, GSIS, PhilHealth, Pag-IBIG, and PRC credentials.
- **Direct 2x2 Photo Upload**: Upload formal 2x2 portrait photos directly from desktop/mobile with automated canvas square-cropping and lightweight image optimization, or link via cloud URLs.
- **201 File Compliance Matrix**: Verification checklist across 23 essential Civil Service / DepEd documentary requirements.

### 3. Data on Tarlac City ALS Literacy Mapping
- **77 Community Learning Centers (CLCs)** across 10 official school districts (North A/B, South A/B, Central A/B, East, West A/B/C).
- Barangay-level demographic, educational attainment, and out-of-school youth/adult (OSYA) profiling with real-time statistics and geographic mapping.

### 4. Continuous Automated Ecosystem Synchronization
- Event-driven background synchronization engine unifying:
  - **Client State**: In-browser indexed caches and offline resilience.
  - **Backend Server**: Express.js REST API with automated file-based change detection.
  - **Firebase Firestore**: Cloud document storage with role-based security rules.
  - **Google Workspace Ecosystem**: Bidirectional Google Sheets & Google Drive integration via Service Account and Apps Script endpoints.

---

## 🛠️ Technology Stack

- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS, Lucide React, Framer Motion
- **Backend & Proxy**: Express.js, Node.js, `tsx`
- **Cloud & Database**: Google Cloud Platform, Firebase Firestore, Google Cloud Identity
- **Integrations**: Google Sheets API v4, Google Drive API v3, Google Apps Script
- **Print / Document Engine**: html2pdf.js, Browser Print Iframe Pipeline

---

## 📦 Setup & Local Development

### Prerequisites
- Node.js (v18 or higher)
- npm or bun

### Installation
```bash
# Clone the repository
git clone https://github.com/Elmer279/TCSDALSDataSphere2026.git
cd TCSDALSDataSphere2026

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env

# Start the full-stack development server
npm run dev
```

The application will start on `http://localhost:3000`.

---

## 🔐 Git & GitHub Integration

This repository is configured to sync with:
- **Repository**: [`https://github.com/Elmer279/TCSDALSDataSphere2026`](https://github.com/Elmer279/TCSDALSDataSphere2026)
- **Primary Branch**: `main`

### Pushing Updates
```bash
git add .
git commit -m "feat: integrate latest ALS DataSphere features"
git push -u origin main
```

---

## ⚖️ License & Intellectual Property
Developed for the **Department of Education — Schools Division of Tarlac City**.  
Copyright © 2026 Alternative Learning System (ALS) Tarlac City. All rights reserved.
