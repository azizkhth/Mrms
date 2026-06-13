# 🏥 MRMS Backend API v2.0 — Governance-Ready

**Medical Reports Management System**
King Faisal Medical Complex — Taif Health Cluster

---

## Governance Compliance

| Code | Feature | Status |
|------|---------|--------|
| GA-01 | Users/Staff Separation | ✅ |
| GA-02 | UUID Primary Keys | ✅ |
| GA-03 | Standard Audit Columns | ✅ |
| GA-04 | entered_by / authored_by / signed_by / approved_by / issued_by | ✅ |
| GA-09 | Immutable Final/Issued/Cancelled Reports | ✅ |
| GA-10 | Multi-Level Signature Trail (report_signatures) | ✅ |
| GA-11 | Immutable Audit Logs (append-only) | ✅ |
| GA-20 | Central Governance Engine (utils/governance.js) | ✅ |
| GA-21 | Soft Delete Only (no hard deletes) | ✅ |

## Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js
- **Database**: PostgreSQL 15+
- **Auth**: JWT (bcryptjs + jsonwebtoken)
- **Security**: Helmet, CORS, Rate Limiting

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure database
cp .env.example .env
# Edit .env with your PostgreSQL credentials

# 3. Run migration
npm run migrate

# 4. Seed sample data
npm run seed

# 5. Start server
npm start        # Production
npm run dev       # Development (auto-reload)
```

## API Endpoints

### Auth
| Method | Path | Description |
|--------|------|-------------|
| POST | /api/auth/login | Login (returns JWT) |
| GET | /api/auth/me | Current user profile |
| POST | /api/auth/logout | Logout (audit only) |
| PUT | /api/auth/password | Change password |

### Reports (Governance Lifecycle)
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/reports | List reports (paginated, filterable) |
| GET | /api/reports/stats | Report statistics by status |
| GET | /api/reports/:id | Get report with signatures |
| POST | /api/reports | Create report |
| PUT | /api/reports/:id | Update report (Draft only — GA-09) |
| DELETE | /api/reports/:id | Soft delete (GA-21) |
| POST | /api/reports/:id/submit | Draft → UnderReview |
| POST | /api/reports/:id/sign | UnderReview → Signed (authored_by only) |
| POST | /api/reports/:id/approve | Signed → Approved (DeptHead/Director) |
| POST | /api/reports/:id/reject | → Draft (with reason) |
| POST | /api/reports/:id/finalize | Approved → Final |
| POST | /api/reports/:id/issue | Final → Issued |

### Patients
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/patients | List patients |
| GET | /api/patients/:id | Get patient |
| GET | /api/patients/mrn/:mrn | Search by MRN |
| POST | /api/patients | Create patient |
| PUT | /api/patients/:id | Update patient |

### Staff (GA-01)
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/staff | List staff |
| GET | /api/staff/:id | Get staff member |
| POST | /api/staff | Create (Admin only) |
| PUT | /api/staff/:id | Update (Admin only) |

### Reference Data
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/data/lookups | Lookup values |
| GET | /api/data/departments | Departments |
| GET | /api/data/facilities | Facilities |
| GET | /api/data/roles | Roles & permissions |

### Audit Logs (GA-11)
| Method | Path | Description |
|--------|------|-------------|
| GET | /api/audit | List logs (filtered) |
| GET | /api/audit/stats | Action statistics |
| GET | /api/audit/:table/:id | Record history |

## Report Workflow

```
Draft → UnderReview → Signed → Approved → Final → Issued
  ↑         ↓            ↓
  └── (reject) ──────────┘
```

## Sample Login Credentials

All passwords: `P@ssw0rd`

| Username | Role | Arabic |
|----------|------|--------|
| dr.emad | Doctor | د. عماد عمار الاتيبي |
| dr.amal | Doctor | د. أمل عبدالله باكر |
| depthead | DeptHead | د. أحمد محمد العتيبي |
| director | HospitalDirector | د. خالد بن وصل الله الثمالي |
| reports.officer | ReportOfficer | سارة أحمد الحربي |
| admin | Admin | مدير النظام |

## Project Structure

```
mrms-backend/
├── .env
├── package.json
├── README.md
└── src/
    ├── server.js                    # Express entry point
    ├── config/
    │   └── db.js                    # PostgreSQL connection
    ├── middleware/
    │   ├── auth.js                  # JWT authentication
    │   ├── rbac.js                  # Role-based access control
    │   ├── audit.js                 # GA-11: Audit logging
    │   └── errorHandler.js          # Global error handler
    ├── controllers/
    │   ├── authController.js        # Login, profile, password
    │   ├── reportsController.js     # Full governance lifecycle
    │   ├── patientsController.js    # Patient CRUD
    │   ├── staffController.js       # GA-01: Staff management
    │   ├── dataController.js        # Lookups, departments, etc.
    │   └── auditController.js       # GA-11: Audit log queries
    ├── routes/
    │   ├── auth.js
    │   ├── reports.js               # 12 governance endpoints
    │   ├── patients.js
    │   ├── staff.js
    │   ├── data.js
    │   └── audit.js
    ├── utils/
    │   ├── governance.js            # GA-20: Central business rules
    │   └── helpers.js               # Hijri dates, responses
    └── seeds/
        ├── migrate.js               # Full schema + indexes
        └── seed.js                  # Sample data
```

## Departments and Doctors

### Departments (sample list)

- `ADMIN` — مكتب مدير مجمع الملك فيصل
- `MED_ADMIN` — الإدارة الطبية
- `ER` — قسم الطوارئ
- `SURGERY` — قسم الجراحة
- `INT_MED` — اقسام الباطنة
- `OB_GYN` — النساء والولادة
- `PEDIATRICS` — قسم الأطفال
- `ORTHO` — العظام
- `ICU_ADULT` — العناية المركزة كبار
- `ICU_PED` — العناية المركزة أطفال
- `OPTICS` — البصريات
- `OPHTH` — العيون
- `CLINICS` — قسم العيادات
- `MED_REPORTS` — التقارير الطبية
- `MED_RECORDS` — السجلات الطبية
- `LAB` — قسم المختبر
- `RADIOLOGY` — أقسام الأشعة
- `PHARMACY` — قسم الصيدلية
- `HR` — الموارد البشرية
- `IT` — تقنية المعلومات

### Doctors by department (sample doctors)

- `النساء والولادة` — د. أمل عبدالله باكر (Dr. Amal Baker)
- `التقارير الطبية` — د. عماد عمار الأتيهبي (Dr. Emad Al-Atihibi)
- `الجراحة` — د. سعد المحمدي (Dr. Saad Al-Mohammadi)
- `الإدارة الطبية` — د. فهد العتيبي (Dr. Fahd Al-Otaibi)
- `الإدارة` — د. خالد بن وصل الله الثمالي (Dr. Khalid Al-Thamali)
- `الأطفال` — د. حسن عبدالرحمن الغامدي (Dr. Hassan Al-Ghamdi)
- `الطوارئ` — د. منى سعيد الحارثي (Dr. Mona Al-Harthi)

### API Endpoint

- `GET /api/data/departments/doctors` — returns all active departments with assigned active staff members in each department.

> The above lists are based on the sample data currently defined in `MRMS_App.jsx`.

## Database Tables (15)

| # | Table | Purpose |
|---|-------|---------|
| 1 | lookups | Reference data (nationality, ID type, etc.) |
| 2 | facilities | Hospital/clinic info |
| 3 | departments | Clinical & admin departments |
| 4 | roles | System roles |
| 5 | permissions | Granular permissions |
| 6 | role_permissions | Role ↔ Permission mapping |
| 7 | users | Authentication identity (GA-01) |
| 8 | user_roles | User ↔ Role mapping |
| 9 | staff | Hospital employee identity (GA-01) |
| 10 | patients | Patient records |
| 11 | report_templates | 5 report types |
| 12 | reports | Main reports with governance columns (GA-04) |
| 13 | report_signatures | Multi-level signature trail (GA-10) |
| 14 | report_attachments | File uploads |
| 15 | audit_logs | Immutable audit trail (GA-11) |

---

**تجمع الطائف الصحي — Taif Health Cluster**
