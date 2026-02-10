// ═══════════════════════════════════════════════
// Database Migration — Full Governance Schema
// GA-01: Users/Staff separation
// GA-02: UUID primary keys
// GA-03: Standard audit columns
// GA-04: Triple separation (entered/authored/signed/approved/issued)
// GA-10: report_signatures table
// GA-11: audit_logs table
// ═══════════════════════════════════════════════
const { pool } = require('../config/db');

const SCHEMA = `
-- ═══════════ EXTENSIONS ═══════════
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ═══════════ ENUMS ═══════════
DO $$ BEGIN
  CREATE TYPE report_status AS ENUM ('Draft','UnderReview','Signed','Approved','Final','Issued','Cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE signature_type AS ENUM ('SIGN','APPROVE','FINALIZE','ISSUE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE audit_action AS ENUM ('CREATE','UPDATE','DELETE','SUBMIT','SIGN','APPROVE','REJECT','FINALIZE','ISSUE','LOGIN','LOGOUT','VIEW','EXPORT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ═══════════ LOOKUP TABLES ═══════════
CREATE TABLE IF NOT EXISTS lookups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category VARCHAR(50) NOT NULL,
  code VARCHAR(50) NOT NULL,
  name_ar VARCHAR(200) NOT NULL,
  name_en VARCHAR(200) NOT NULL,
  sort_order INT DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(category, code)
);

-- ═══════════ FACILITIES ═══════════
CREATE TABLE IF NOT EXISTS facilities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(30) UNIQUE NOT NULL,
  name_ar VARCHAR(200) NOT NULL,
  name_en VARCHAR(200) NOT NULL,
  facility_type VARCHAR(50) DEFAULT 'Hospital',
  city VARCHAR(100),
  region VARCHAR(100),
  country_name_ar VARCHAR(100) DEFAULT 'المملكة العربية السعودية',
  country_name_en VARCHAR(100) DEFAULT 'Kingdom of Saudi Arabia',
  system_name_ar VARCHAR(100) DEFAULT 'وزارة الصحة',
  system_name_en VARCHAR(100) DEFAULT 'Ministry of Health',
  sub_system_ar VARCHAR(200),
  sub_system_en VARCHAR(200),
  department_ar VARCHAR(100) DEFAULT 'التقارير الطبية',
  department_en VARCHAR(100) DEFAULT 'Medical Reports',
  director_name VARCHAR(200),
  director_title VARCHAR(200),
  logo_url TEXT,
  stamp_url TEXT,
  confidentiality_text TEXT,
  bed_capacity INT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ═══════════ DEPARTMENTS ═══════════
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  facility_id UUID REFERENCES facilities(id),
  code VARCHAR(50) UNIQUE NOT NULL,
  name_ar VARCHAR(200) NOT NULL,
  name_en VARCHAR(200) NOT NULL,
  is_clinical BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ═══════════ ROLES ═══════════
CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(50) UNIQUE NOT NULL,
  name_ar VARCHAR(100) NOT NULL,
  description TEXT,
  is_system BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ═══════════ PERMISSIONS ═══════════
CREATE TABLE IF NOT EXISTS permissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(80) UNIQUE NOT NULL,
  name_ar VARCHAR(200) NOT NULL,
  name_en VARCHAR(200) NOT NULL,
  module VARCHAR(50),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id UUID REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- ═══════════ GA-01: USERS (Authentication Identity) ═══════════
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE,
  phone VARCHAR(20),
  password_hash VARCHAR(255) NOT NULL,
  is_active BOOLEAN DEFAULT true,
  is_locked BOOLEAN DEFAULT false,
  failed_login_attempts INT DEFAULT 0,
  last_login_at TIMESTAMPTZ,
  last_login_ip INET,
  password_changed_at TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID,
  updated_by UUID
);

CREATE TABLE IF NOT EXISTS user_roles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  assigned_at TIMESTAMPTZ DEFAULT NOW(),
  assigned_by UUID REFERENCES users(id),
  UNIQUE(user_id, role_id)
);

-- ═══════════ GA-01: STAFF (Hospital Employee Identity) ═══════════
CREATE TABLE IF NOT EXISTS staff (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID UNIQUE REFERENCES users(id),
  employee_number VARCHAR(30),
  full_name_ar VARCHAR(200) NOT NULL,
  full_name_en VARCHAR(200),
  id_number VARCHAR(20),
  id_type VARCHAR(30) DEFAULT 'national_id',
  gender VARCHAR(10),
  nationality VARCHAR(50),
  department_id UUID REFERENCES departments(id),
  facility_id UUID REFERENCES facilities(id),
  specialty_ar VARCHAR(200),
  specialty_en VARCHAR(200),
  specialty_code VARCHAR(50),
  category VARCHAR(50),
  scfhs_number VARCHAR(30),
  scfhs_expiry DATE,
  actual_position_ar VARCHAR(200),
  actual_position_en VARCHAR(200),
  phone VARCHAR(20),
  email VARCHAR(100),
  status VARCHAR(20) DEFAULT 'Active',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  updated_by UUID REFERENCES users(id)
);

-- ═══════════ PATIENTS ═══════════
CREATE TABLE IF NOT EXISTS patients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mrn VARCHAR(20) UNIQUE NOT NULL,
  full_name_ar VARCHAR(200) NOT NULL,
  full_name_en VARCHAR(200),
  id_number VARCHAR(20),
  id_type VARCHAR(30) DEFAULT 'national_id',
  gender VARCHAR(10),
  date_of_birth DATE,
  age INT,
  nationality VARCHAR(50),
  phone VARCHAR(20),
  email VARCHAR(100),
  blood_type VARCHAR(5),
  marital_status VARCHAR(20),
  address TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  updated_by UUID REFERENCES users(id)
);

-- ═══════════ REPORT TEMPLATES ═══════════
CREATE TABLE IF NOT EXISTS report_templates (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code VARCHAR(30) UNIQUE NOT NULL,
  name_ar VARCHAR(200) NOT NULL,
  name_en VARCHAR(200) NOT NULL,
  icon VARCHAR(10),
  color VARCHAR(10),
  field_count INT DEFAULT 0,
  approval_levels INT DEFAULT 3,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ═══════════ GA-04: REPORTS (Full Governance Separation) ═══════════
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_number VARCHAR(50) UNIQUE NOT NULL,
  template_id UUID NOT NULL REFERENCES report_templates(id),
  patient_id UUID NOT NULL REFERENCES patients(id),
  facility_id UUID REFERENCES facilities(id),
  department_id UUID REFERENCES departments(id),
  status report_status NOT NULL DEFAULT 'Draft',

  -- GA-04: Triple+ separation
  entered_by_user_id UUID NOT NULL REFERENCES users(id),     -- who typed it
  authored_by_staff_id UUID NOT NULL REFERENCES staff(id),   -- treating physician (legal responsibility)
  signed_by_staff_id UUID REFERENCES staff(id),              -- who signed
  signed_at TIMESTAMPTZ,
  approved_by_staff_id UUID REFERENCES staff(id),            -- who approved
  approved_at TIMESTAMPTZ,
  issued_by_staff_id UUID REFERENCES staff(id),              -- who issued
  issued_at TIMESTAMPTZ,

  -- Report dates
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  report_date_hijri VARCHAR(20),

  -- Clinical content
  diagnosis TEXT,
  treatment TEXT,
  chief_complaint TEXT,
  medical_history TEXT,
  physical_examination TEXT,
  lab_tests TEXT,
  radiology TEXT,
  recommendations TEXT,
  discharge_medications TEXT,
  follow_up TEXT,
  admission_date DATE,
  discharge_date DATE,
  examination_date DATE,

  -- Recipient
  recipient TEXT,
  purpose TEXT,

  -- Trauma-specific
  incident_date TIMESTAMPTZ,
  incident_declared BOOLEAN,
  cut_wounds_count INT,
  cut_wounds_details TEXT,
  cut_wounds_cause TEXT,
  traumatic_wounds_count INT,
  traumatic_wounds_details TEXT,
  traumatic_wounds_cause TEXT,
  fractures_count INT,
  fractures_details TEXT,
  fractures_cause TEXT,
  other_trauma TEXT,
  cure_time VARCHAR(50),
  expected_cure_days INT,
  general_health TEXT,
  disabled_function TEXT,
  police_station TEXT,
  police_ref VARCHAR(50),
  letter_no VARCHAR(50),

  -- Metadata
  rejection_reason TEXT,
  rejected_by_user_id UUID REFERENCES users(id),
  rejected_at TIMESTAMPTZ,
  cancelled_reason TEXT,
  cancelled_by_user_id UUID REFERENCES users(id),
  cancelled_at TIMESTAMPTZ,

  -- GA-03: Standard audit columns
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  updated_by UUID REFERENCES users(id)
);

-- ═══════════ GA-10: REPORT SIGNATURES ═══════════
CREATE TABLE IF NOT EXISTS report_signatures (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id UUID NOT NULL REFERENCES reports(id),
  staff_id UUID NOT NULL REFERENCES staff(id),
  user_id UUID NOT NULL REFERENCES users(id),
  level INT NOT NULL,
  type signature_type NOT NULL,
  staff_name_ar VARCHAR(200),
  staff_name_en VARCHAR(200),
  staff_role VARCHAR(50),
  staff_specialty VARCHAR(200),
  staff_scfhs VARCHAR(30),
  comment TEXT,
  ip_address INET,
  user_agent TEXT,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(report_id, level, type)
);

-- ═══════════ REPORT ATTACHMENTS ═══════════
CREATE TABLE IF NOT EXISTS report_attachments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  report_id UUID NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  file_name VARCHAR(255) NOT NULL,
  file_path TEXT NOT NULL,
  file_type VARCHAR(50),
  file_size INT,
  uploaded_by UUID REFERENCES users(id),
  uploaded_at TIMESTAMPTZ DEFAULT NOW()
);

-- ═══════════ GA-11: AUDIT LOGS (Immutable) ═══════════
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id),
  username VARCHAR(50),
  user_name_ar VARCHAR(200),
  action audit_action NOT NULL,
  table_name VARCHAR(50),
  record_id UUID,
  details TEXT,
  old_values JSONB,
  new_values JSONB,
  ip_address INET,
  user_agent TEXT,
  session_id VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- GA-11: Make audit_logs append-only (no UPDATE/DELETE)
CREATE OR REPLACE RULE audit_no_update AS ON UPDATE TO audit_logs DO INSTEAD NOTHING;
CREATE OR REPLACE RULE audit_no_delete AS ON DELETE TO audit_logs DO INSTEAD NOTHING;

-- ═══════════ INDEXES ═══════════
CREATE INDEX IF NOT EXISTS idx_staff_user_id ON staff(user_id);
CREATE INDEX IF NOT EXISTS idx_staff_department ON staff(department_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports(status);
CREATE INDEX IF NOT EXISTS idx_reports_patient ON reports(patient_id);
CREATE INDEX IF NOT EXISTS idx_reports_authored ON reports(authored_by_staff_id);
CREATE INDEX IF NOT EXISTS idx_reports_entered ON reports(entered_by_user_id);
CREATE INDEX IF NOT EXISTS idx_reports_template ON reports(template_id);
CREATE INDEX IF NOT EXISTS idx_reports_date ON reports(report_date);
CREATE INDEX IF NOT EXISTS idx_report_sigs_report ON report_signatures(report_id);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_record ON audit_logs(table_name, record_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at);
`;

async function migrate() {
  console.log('🔄 Running MRMS Database Migration (Governance-Ready)...\n');
  try {
    await pool.query(SCHEMA);
    console.log('✅ Schema created successfully');
    console.log('  ├─ lookups, facilities, departments');
    console.log('  ├─ roles, permissions, role_permissions');
    console.log('  ├─ users, user_roles (GA-01: Auth Identity)');
    console.log('  ├─ staff (GA-01: Hospital Employee)');
    console.log('  ├─ patients');
    console.log('  ├─ report_templates');
    console.log('  ├─ reports (GA-04: Full Governance Columns)');
    console.log('  ├─ report_signatures (GA-10: Multi-Level)');
    console.log('  ├─ report_attachments');
    console.log('  └─ audit_logs (GA-11: Immutable)');
    console.log('\n✅ Migration complete!');
  } catch (err) {
    console.error('❌ Migration failed:', err.message);
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
  migrate();
}

module.exports = { migrate, SCHEMA };
