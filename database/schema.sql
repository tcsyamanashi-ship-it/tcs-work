-- ケアサービス業務管理システム データベーススキーマ
-- 作成日: 2024-08-30

-- ユーザー（職員）テーブル
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role ENUM('admin', 'manager', 'care_worker', 'staff') NOT NULL DEFAULT 'care_worker',
    phone VARCHAR(20),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 利用者テーブル
CREATE TABLE clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_number VARCHAR(20) UNIQUE NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    full_name_kana VARCHAR(100),
    gender ENUM('male', 'female', 'other') NOT NULL,
    date_of_birth DATE NOT NULL,
    address TEXT,
    phone VARCHAR(20),
    care_level VARCHAR(10), -- 要介護度
    insurance_number VARCHAR(20),
    emergency_contact_name VARCHAR(100),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relationship VARCHAR(50),
    care_manager_name VARCHAR(100),
    care_manager_phone VARCHAR(20),
    medical_history TEXT,
    allergies TEXT,
    medications TEXT,
    special_notes TEXT,
    adl_score INTEGER, -- ADL評価点数
    cognitive_level VARCHAR(20), -- 認知機能レベル
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- サービス種別テーブル
CREATE TABLE service_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    duration_minutes INTEGER DEFAULT 60,
    color_code VARCHAR(7) DEFAULT '#3b82f6',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- スケジュールテーブル
CREATE TABLE schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL,
    service_type_id INTEGER NOT NULL,
    assigned_user_id INTEGER NOT NULL,
    backup_user_id INTEGER,
    scheduled_date DATE NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    status ENUM('scheduled', 'in_progress', 'completed', 'cancelled') DEFAULT 'scheduled',
    notes TEXT,
    created_by INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(id),
    FOREIGN KEY (service_type_id) REFERENCES service_types(id),
    FOREIGN KEY (assigned_user_id) REFERENCES users(id),
    FOREIGN KEY (backup_user_id) REFERENCES users(id),
    FOREIGN KEY (created_by) REFERENCES users(id)
);

-- サービス提供記録テーブル
CREATE TABLE service_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    schedule_id INTEGER NOT NULL,
    client_id INTEGER NOT NULL,
    provider_id INTEGER NOT NULL,
    actual_start_time TIMESTAMP,
    actual_end_time TIMESTAMP,
    service_content TEXT,
    vital_temperature DECIMAL(4,1),
    vital_blood_pressure_systolic INTEGER,
    vital_blood_pressure_diastolic INTEGER,
    vital_pulse INTEGER,
    medication_given BOOLEAN DEFAULT FALSE,
    medication_notes TEXT,
    meal_intake VARCHAR(50),
    toilet_assistance BOOLEAN DEFAULT FALSE,
    bath_assistance BOOLEAN DEFAULT FALSE,
    mobility_assistance BOOLEAN DEFAULT FALSE,
    client_condition TEXT,
    special_observations TEXT,
    family_communication TEXT,
    signature_data TEXT, -- Base64エンコードされた署名データ
    photos JSON, -- 写真のファイルパスをJSON配列で保存
    completed_by INTEGER NOT NULL,
    completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (schedule_id) REFERENCES schedules(id),
    FOREIGN KEY (client_id) REFERENCES clients(id),
    FOREIGN KEY (provider_id) REFERENCES users(id),
    FOREIGN KEY (completed_by) REFERENCES users(id)
);

-- バイタルサイン履歴テーブル
CREATE TABLE vital_signs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER NOT NULL,
    recorded_by INTEGER NOT NULL,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    temperature DECIMAL(4,1),
    blood_pressure_systolic INTEGER,
    blood_pressure_diastolic INTEGER,
    pulse INTEGER,
    respiratory_rate INTEGER,
    oxygen_saturation INTEGER,
    weight DECIMAL(5,2),
    notes TEXT,
    FOREIGN KEY (client_id) REFERENCES clients(id),
    FOREIGN KEY (recorded_by) REFERENCES users(id)
);

-- インシデント・事故報告テーブル
CREATE TABLE incidents (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER,
    reported_by INTEGER NOT NULL,
    incident_date TIMESTAMP NOT NULL,
    incident_type ENUM('accident', 'near_miss', 'emergency', 'complaint', 'other') NOT NULL,
    severity ENUM('low', 'medium', 'high', 'critical') NOT NULL,
    location VARCHAR(100),
    description TEXT NOT NULL,
    immediate_action TEXT,
    follow_up_action TEXT,
    family_notified BOOLEAN DEFAULT FALSE,
    manager_notified BOOLEAN DEFAULT FALSE,
    external_agencies_notified BOOLEAN DEFAULT FALSE,
    status ENUM('open', 'investigating', 'resolved', 'closed') DEFAULT 'open',
    resolution_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(id),
    FOREIGN KEY (reported_by) REFERENCES users(id)
);

-- 緊急連絡履歴テーブル
CREATE TABLE emergency_contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER,
    initiated_by INTEGER NOT NULL,
    contact_type ENUM('emergency_button', 'phone_call', 'manual') NOT NULL,
    emergency_type ENUM('medical', 'fall', 'behavior', 'other') NOT NULL,
    contact_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    contacts_made JSON, -- 連絡先と結果をJSON形式で保存
    emergency_services_called BOOLEAN DEFAULT FALSE,
    outcome TEXT,
    resolved_at TIMESTAMP,
    FOREIGN KEY (client_id) REFERENCES clients(id),
    FOREIGN KEY (initiated_by) REFERENCES users(id)
);

-- 車両管理テーブル
CREATE TABLE vehicles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_name VARCHAR(50) NOT NULL,
    license_plate VARCHAR(20) UNIQUE NOT NULL,
    model VARCHAR(50),
    year INTEGER,
    capacity INTEGER DEFAULT 1,
    wheelchair_accessible BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 車両チェックリスト記録テーブル
CREATE TABLE vehicle_checks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    vehicle_id INTEGER NOT NULL,
    checked_by INTEGER NOT NULL,
    check_date DATE NOT NULL,
    pre_departure_check BOOLEAN DEFAULT FALSE,
    fuel_level VARCHAR(20),
    tire_condition BOOLEAN DEFAULT TRUE,
    brake_function BOOLEAN DEFAULT TRUE,
    lights_working BOOLEAN DEFAULT TRUE,
    wheelchair_equipment_secured BOOLEAN DEFAULT TRUE,
    emergency_kit_present BOOLEAN DEFAULT TRUE,
    cleanliness_check BOOLEAN DEFAULT TRUE,
    mileage_start INTEGER,
    mileage_end INTEGER,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
    FOREIGN KEY (checked_by) REFERENCES users(id)
);

-- 監査ログテーブル
CREATE TABLE audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    action VARCHAR(50) NOT NULL,
    table_name VARCHAR(50) NOT NULL,
    record_id INTEGER,
    old_values JSON,
    new_values JSON,
    ip_address VARCHAR(45),
    user_agent TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
);

-- 初期データ挿入

-- サービス種別の初期データ
INSERT INTO service_types (name, description, duration_minutes, color_code) VALUES
('身体介護', '入浴、排泄、食事等の介護', 60, '#ef4444'),
('生活援助', '調理、掃除、買い物等の援助', 45, '#3b82f6'),
('通院等乗降介助', '通院時の付添い・移動支援', 30, '#10b981'),
('訪問看護', '医療的ケアの提供', 60, '#8b5cf6'),
('リハビリテーション', '機能訓練・リハビリ支援', 40, '#f59e0b');

-- 管理者ユーザーの初期データ（パスワード: admin123）
INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES
('admin', 'admin@careservice.local', '$2b$10$EhJ.X8fXvxE7mGgEbPTW7e6QFmX8dFhvG.kH3nL4wE2tS9yU5vF6K', '管理者', 'admin', '090-1234-5678');

-- 車両の初期データ
INSERT INTO vehicles (vehicle_name, license_plate, model, year, wheelchair_accessible) VALUES
('車両1号', '品川500あ1234', 'トヨタ ハイエース', 2022, TRUE),
('車両2号', '品川500あ5678', 'ホンダ ステップワゴン', 2021, FALSE);

-- インデックスの作成
CREATE INDEX idx_clients_active ON clients(is_active);
CREATE INDEX idx_schedules_date ON schedules(scheduled_date);
CREATE INDEX idx_schedules_client ON schedules(client_id);
CREATE INDEX idx_schedules_user ON schedules(assigned_user_id);
CREATE INDEX idx_service_records_client ON service_records(client_id);
CREATE INDEX idx_service_records_date ON service_records(completed_at);
CREATE INDEX idx_vital_signs_client ON vital_signs(client_id);
CREATE INDEX idx_vital_signs_date ON vital_signs(recorded_at);
CREATE INDEX idx_incidents_client ON incidents(client_id);
CREATE INDEX idx_incidents_date ON incidents(incident_date);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_timestamp ON audit_logs(timestamp);