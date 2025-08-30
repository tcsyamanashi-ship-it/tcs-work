-- サンプルデータ挿入スクリプト
-- ケアサービス業務管理システム

-- 職員の追加
INSERT INTO users (username, email, password_hash, full_name, role, phone) VALUES
('yamada.t', 'yamada@careservice.local', '$2b$10$EhJ.X8fXvxE7mGgEbPTW7e6QFmX8dFhvG.kH3nL4wE2tS9yU5vF6K', '山田太郎', 'manager', '090-1111-2222'),
('sato.h', 'sato@careservice.local', '$2b$10$EhJ.X8fXvxE7mGgEbPTW7e6QFmX8dFhvG.kH3nL4wE2tS9yU5vF6K', '佐藤花子', 'care_worker', '090-3333-4444'),
('tanaka.j', 'tanaka@careservice.local', '$2b$10$EhJ.X8fXvxE7mGgEbPTW7e6QFmX8dFhvG.kH3nL4wE2tS9yU5vF6K', '田中次郎', 'care_worker', '090-5555-6666'),
('suzuki.m', 'suzuki@careservice.local', '$2b$10$EhJ.X8fXvxE7mGgEbPTW7e6QFmX8dFhvG.kH3nL4wE2tS9yU5vF6K', '鈴木美咲', 'staff', '090-7777-8888');

-- 利用者の追加
INSERT INTO clients (client_number, full_name, full_name_kana, gender, date_of_birth, address, phone, care_level, insurance_number, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, care_manager_name, care_manager_phone, medical_history, allergies, medications, special_notes, adl_score, cognitive_level) VALUES
('C001', '高橋一郎', 'タカハシイチロウ', 'male', '1935-03-15', '東京都品川区南品川1-2-3', '03-1111-2222', '要介護2', '1234567890123456', '高橋二郎', '090-1234-0001', '長男', '介護太郎', '03-5555-1111', '高血圧、糖尿病', 'なし', 'アムロジピン、メトホルミン', '移乗時は両脇から支持が必要', 45, '軽度認知症'),
('C002', '佐々木花子', 'ササキハナコ', 'female', '1940-07-22', '東京都品川区西品川2-3-4', '03-2222-3333', '要介護1', '2345678901234567', '佐々木太郎', '090-2345-0002', '夫', '介護花子', '03-5555-2222', '関節炎', '卵アレルギー', 'ロキソニン', '階段昇降時は手すり必須', 60, '正常'),
('C003', '山本三郎', 'ヤマモトサブロウ', 'male', '1938-11-10', '東京都品川区東品川3-4-5', '03-3333-4444', '要介護3', '3456789012345678', '山本四郎', '090-3456-0003', '次男', '介護次郎', '03-5555-3333', '脳梗塞後遺症、嚥下障害', 'なし', 'ワーファリン、PPI', '嚥下時は十分な観察が必要、車椅子使用', 25, '中度認知症'),
('C004', '田村良子', 'タムラヨシコ', 'female', '1945-01-08', '東京都品川区北品川4-5-6', '03-4444-5555', '要支援2', '4567890123456789', '田村健一', '090-4567-0004', '息子', '介護良子', '03-5555-4444', 'パーキンソン病初期', '薬物アレルギー', 'レボドパ', '歩行不安定、転倒リスクあり', 70, '正常');

-- スケジュールの追加（今週分）
INSERT INTO schedules (client_id, service_type_id, assigned_user_id, backup_user_id, scheduled_date, start_time, end_time, notes, created_by) VALUES
-- 高橋一郎さんのスケジュール
(1, 1, 2, 3, DATE('now'), '09:00', '10:00', '身体介護（入浴介助）', 1),
(1, 2, 3, 2, DATE('now', '+1 day'), '14:00', '15:00', '生活援助（掃除、買い物）', 1),
(1, 1, 2, 3, DATE('now', '+2 days'), '09:00', '10:00', '身体介護（入浴介助）', 1),

-- 佐々木花子さんのスケジュール
(2, 2, 3, 4, DATE('now'), '10:30', '11:15', '生活援助（調理、掃除）', 1),
(2, 1, 2, 3, DATE('now', '+1 day'), '15:30', '16:30', '身体介護（清拭、更衣）', 1),
(2, 3, 4, 2, DATE('now', '+3 days'), '13:00', '13:30', '通院等乗降介助', 1),

-- 山本三郎さんのスケジュール
(3, 1, 2, 3, DATE('now'), '11:00', '12:00', '身体介護（食事介助、排泄介助）', 1),
(3, 4, 2, 3, DATE('now', '+1 day'), '10:00', '11:00', '訪問看護（バイタル測定、服薬管理）', 1),
(3, 1, 3, 2, DATE('now', '+2 days'), '11:00', '12:00', '身体介護（食事介助、排泄介助）', 1),

-- 田村良子さんのスケジュール
(4, 5, 3, 2, DATE('now'), '14:00', '14:40', 'リハビリテーション（歩行訓練）', 1),
(4, 2, 4, 3, DATE('now', '+1 day'), '16:00', '16:45', '生活援助（掃除）', 1),
(4, 5, 2, 3, DATE('now', '+3 days'), '14:00', '14:40', 'リハビリテーション（歩行訓練）', 1);

-- サンプルのサービス提供記録
INSERT INTO service_records (schedule_id, client_id, provider_id, actual_start_time, actual_end_time, service_content, vital_temperature, vital_blood_pressure_systolic, vital_blood_pressure_diastolic, vital_pulse, medication_given, medication_notes, meal_intake, toilet_assistance, bath_assistance, mobility_assistance, client_condition, special_observations, completed_by) VALUES
(1, 1, 2, DATETIME('now', '-2 hours'), DATETIME('now', '-1 hours'), '入浴介助を実施。湯温38度、入浴時間15分。移乗時の支持を行い、安全に実施できた。', 36.8, 135, 80, 72, TRUE, 'アムロジピン 5mg、メトホルミン 250mg を確認して服用', '8割摂取', TRUE, TRUE, TRUE, '機嫌良好、特に変わりなし', '血圧がやや高め。主治医への報告を検討。', 2);

-- サンプルのバイタルサイン記録
INSERT INTO vital_signs (client_id, recorded_by, temperature, blood_pressure_systolic, blood_pressure_diastolic, pulse, respiratory_rate, oxygen_saturation, weight, notes) VALUES
(1, 2, 36.8, 135, 80, 72, 18, 98, 65.5, '血圧がやや高め'),
(2, 3, 36.5, 120, 75, 68, 16, 99, 52.3, '特記事項なし'),
(3, 2, 37.1, 140, 85, 80, 20, 96, 58.8, '微熱あり、水分摂取を促した'),
(4, 3, 36.4, 125, 78, 65, 17, 98, 48.2, 'パーキンソン症状安定');

-- サンプルのインシデント報告
INSERT INTO incidents (client_id, reported_by, incident_date, incident_type, severity, location, description, immediate_action, follow_up_action, family_notified, manager_notified, status) VALUES
(3, 2, DATETIME('now', '-1 day'), 'near_miss', 'medium', '居室', '車椅子からベッドへの移乗時にバランスを崩しそうになった。転倒は回避できたが、ヒヤリハットとして報告。', '安全確認後、移乗方法を再検討', '移乗時は必ず2名体制で実施するよう変更', TRUE, TRUE, 'resolved');

-- 車両チェック記録のサンプル
INSERT INTO vehicle_checks (vehicle_id, checked_by, check_date, pre_departure_check, fuel_level, tire_condition, brake_function, lights_working, wheelchair_equipment_secured, emergency_kit_present, cleanliness_check, mileage_start, notes) VALUES
(1, 4, DATE('now'), TRUE, '3/4', TRUE, TRUE, TRUE, TRUE, TRUE, TRUE, 45230, '車内清掃済み、特に問題なし'),
(2, 3, DATE('now'), TRUE, '1/2', TRUE, TRUE, TRUE, FALSE, TRUE, TRUE, 28750, '車椅子固定装置の点検が必要');