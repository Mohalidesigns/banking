-- Dev-profile-only repeatable seed for the 17 fictional Spec §19 personas.
-- Enabled exclusively when 'classpath:db/seed-dev' is included in spring.flyway.locations (dev profile).

INSERT INTO app_users (id, staff_id, full_name, email, initials, job_title, role_key, password_hash, portal_institution_id, portal_institution_code, portal_institution_name)
SELECT v.id, v.staff_id, v.full_name, v.email, v.initials, v.job_title, v.role_key, v.password_hash, v.portal_institution_id, v.portal_institution_code, v.portal_institution_name
FROM (VALUES
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221a0' AS UUID), 'REG-001', 'Samuel Tunde',   'samuel.tunde@meridia-central.gov',   'ST', 'System Administrator',         'system-administrator',      '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221a1' AS UUID), 'REG-002', 'Amara Osei',     'amara.osei@meridia-central.gov',     'AO', 'Director of Supervision',      'director-of-supervision',   '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221a2' AS UUID), 'REG-003', 'Daniel Adeyemi', 'daniel.adeyemi@meridia-central.gov', 'DA', 'Deputy Director',              'deputy-director',           '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221a3' AS UUID), 'REG-004', 'Zainab Lawal',   'zainab.lawal@meridia-central.gov',   'ZL', 'Assistant Director',           'assistant-director',        '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221a4' AS UUID), 'REG-005', 'Chuka Eze',      'chuka.eze@meridia-central.gov',      'CE', 'Supervisory Team Lead',        'supervisory-team-lead',     '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221a5' AS UUID), 'REG-006', 'Fatima Bello',   'fatima.bello@meridia-central.gov',   'FB', 'Principal Examiner',           'principal-examiner',        '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221a6' AS UUID), 'REG-007', 'Nkechi Balogun', 'nkechi.balogun@meridia-central.gov', 'NB', 'Examiner',                     'examiner',                  '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221a7' AS UUID), 'REG-008', 'Peter Okonjo',   'peter.okonjo@meridia-central.gov',   'PO', 'Prudential Analyst',           'prudential-analyst',        '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221a8' AS UUID), 'REG-009', 'Aisha Yusuf',    'aisha.yusuf@meridia-central.gov',    'AY', 'Risk Analyst',                 'risk-analyst',              '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221a9' AS UUID), 'REG-010', 'Kwame Mensah',   'kwame.mensah@meridia-central.gov',   'KM', 'Cybersecurity Specialist',     'cybersecurity-specialist',  '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221aa' AS UUID), 'REG-011', 'Hauwa Sadiq',    'hauwa.sadiq@meridia-central.gov',    'HS', 'AML Specialist',               'aml-specialist',            '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221ab' AS UUID), 'REG-012', 'Tunde Bakare',   'tunde.bakare@meridia-central.gov',   'TB', 'Legal/Enforcement Officer',    'legal-enforcement-officer', '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221ac' AS UUID), 'REG-013', 'Bimpe Adeola',   'bimpe.adeola@meridia-central.gov',   'BA', 'Report Reviewer',              'report-reviewer',           '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221ad' AS UUID), 'REG-014', 'Femi Olatunji',  'femi.olatunji@meridia-central.gov',  'FO', 'Read-Only Supervisor',         'read-only-supervisor',      '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST(NULL AS UUID), NULL, NULL),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221b1' AS UUID), 'PRT-001', 'Grace Mbeki',    'grace.mbeki@meridianbank.demo',      'GM', 'Head of Regulatory Reporting', 'institution-administrator', '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST('00000001-0001-4001-a001-000000000001' AS UUID), 'MCB-001', 'Meridian Commercial Bank'),
    (CAST('5a4b3c2d-1e0f-4a98-8776-6554433221b2' AS UUID), 'PRT-002', 'Ibrahim Sani',   'ibrahim.sani@northstarbank.demo',    'IS', 'Compliance Officer',           'institution-submitter',     '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST('00000001-0002-4002-a001-000000000002' AS UUID), 'NMB-002', 'Northstar Merchant Bank'),
    (CAST('0000000d-0011-4011-a00d-000000000011' AS UUID), 'PRT-003', 'Zara Nwosu',     'zara.nwosu@crestlinepay.demo',       'ZN', 'Finance Manager',              'institution-viewer',        '$2a$10$OZ30ak2y7/8mKY0sZ5UtpuquBj9qkMKvkJEn4nTQ3Iiavsit.yzN6', CAST('00000001-0004-4004-a001-000000000004' AS UUID), 'CPB-004', 'Crestline Payment Bank')
) AS v(id, staff_id, full_name, email, initials, job_title, role_key, password_hash, portal_institution_id, portal_institution_code, portal_institution_name)
WHERE NOT EXISTS (SELECT 1 FROM app_users u WHERE u.id = v.id);

INSERT INTO user_jurisdictions (user_id, jurisdiction_id)
SELECT u.id, j.id
FROM app_users u
CROSS JOIN jurisdictions j
WHERE u.portal_institution_id IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM user_jurisdictions uj
      WHERE uj.user_id = u.id AND uj.jurisdiction_id = j.id
  );
