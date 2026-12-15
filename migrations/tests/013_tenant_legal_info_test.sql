-- Test cho migration 013 (thông tin pháp lý người bán). Chạy sau 012_p0_security_test.sql.
-- Kết quả mong đợi: dòng 'ERROR' là thao tác bị chặn đúng; dòng 'expect' phải khớp giá trị in ra.
-- KHÔNG chạy file này trên Supabase thật.
\set ON_ERROR_STOP 0
\set VERBOSITY terse

\echo '### 13.1 staff cannot set seller info (expect ERROR)'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
SELECT public.save_einvoice_config('{"tax_code":"0102","username":"u2","legal_name":"Hacked"}');
ROLLBACK;

\echo '### 13.2 manager A sets seller info'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000001';
SELECT 'expect "Cty A|1 Đường A": ' || r.legal_name || '|' || r.legal_address
FROM public.save_einvoice_config('{"tax_code":"0102","username":"u2","legal_name":"  Cty A ","legal_address":"1 Đường A"}') r;
COMMIT;

\echo '### 13.3 old client omits keys -> values kept'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000001';
SELECT 'expect "Cty A|1 Đường A": ' || r.legal_name || '|' || r.legal_address
FROM public.save_einvoice_config('{"tax_code":"0102","username":"u2"}') r;
ROLLBACK;

\echo '### 13.4 blank value clears'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000001';
SELECT 'expect "null|1 Đường A": ' || COALESCE(r.legal_name, 'null') || '|' || r.legal_address
FROM public.save_einvoice_config('{"tax_code":"0102","username":"u2","legal_name":" "}') r;
ROLLBACK;

\echo '### 13.5 too long (expect ERROR)'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000001';
SELECT public.save_einvoice_config(jsonb_build_object('tax_code','0102','username','u2','legal_name',repeat('x',401)));
ROLLBACK;

\echo '### 13.6 tenant isolation: manager B sees no seller info of A (expect 0)'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000003';
SELECT 'expect 0: ' || count(*) FROM public.tenant_einvoice_configs WHERE legal_name = 'Cty A';
ROLLBACK;

\echo '### 13.7 staff A can read seller info (preview), service_role gets it in credentials'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
SELECT 'expect "Cty A": ' || legal_name FROM public.tenant_einvoice_configs;
ROLLBACK;
BEGIN; SET LOCAL ROLE service_role;
SELECT 'expect "Cty A|1 Đường A": ' || (c->>'legal_name') || '|' || (c->>'legal_address')
FROM public.get_einvoice_credentials('aaaaaaaa-0000-0000-0000-000000000000') c;
COMMIT;

\echo '### 13.8 migration is idempotent (re-run)'
\i migrations/013_tenant_legal_info.sql
SELECT 'expect "Cty A" after re-run: ' || legal_name FROM public.tenant_einvoice_configs WHERE tenant_id='aaaaaaaa-0000-0000-0000-000000000000';
