-- Test bảo mật cho migration 012 (chạy trên DB test sau supabase_stubs.sql + schema + 012).
-- Mỗi khối mô phỏng một người dùng qua SET ROLE + request.jwt.claim.sub.
-- Kết quả mong đợi: các dòng 'ERROR' là thao tác bị chặn đúng; các dòng 'OK'/'expect' là thao tác hợp lệ.
-- KHÔNG chạy file này trên Supabase thật.
\set ON_ERROR_STOP 0
\set VERBOSITY terse
-- fixtures (as postgres)
INSERT INTO tenants(id,name) VALUES ('aaaaaaaa-0000-0000-0000-000000000000','A'),('bbbbbbbb-0000-0000-0000-000000000000','B');
INSERT INTO auth.users(id,email) VALUES
 ('11111111-0000-0000-0000-000000000001','mgrA@x'),('11111111-0000-0000-0000-000000000002','staffA@x'),
 ('11111111-0000-0000-0000-000000000003','mgrB@x'),('11111111-0000-0000-0000-000000000004','guest@x'),
 ('11111111-0000-0000-0000-000000000005','noprofile@x');
DELETE FROM profiles WHERE id='11111111-0000-0000-0000-000000000005';
UPDATE profiles SET role='manager', tenant_id='aaaaaaaa-0000-0000-0000-000000000000' WHERE id='11111111-0000-0000-0000-000000000001';
UPDATE profiles SET role='staff',   tenant_id='aaaaaaaa-0000-0000-0000-000000000000' WHERE id='11111111-0000-0000-0000-000000000002';
UPDATE profiles SET role='manager', tenant_id='bbbbbbbb-0000-0000-0000-000000000000' WHERE id='11111111-0000-0000-0000-000000000003';
INSERT INTO customers(id,tenant_id,name,phone) VALUES ('cccccccc-0000-0000-0000-00000000000a','aaaaaaaa-0000-0000-0000-000000000000','Cust A','0901234567'),
 ('cccccccc-0000-0000-0000-00000000000b','bbbbbbbb-0000-0000-0000-000000000000','Cust B','0907654321');
INSERT INTO products(id,tenant_id,sku,name,price,stock_quantity,weight_kg) VALUES
 ('dddddddd-0000-0000-0000-00000000000a','aaaaaaaa-0000-0000-0000-000000000000','P1','Than A',100000,50,25),
 ('dddddddd-0000-0000-0000-00000000000b','bbbbbbbb-0000-0000-0000-000000000000','P1','Than B',1,50,1);

\echo '### 1-3 staffA profile escalation'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
UPDATE profiles SET role='admin' WHERE id=auth.uid();
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
UPDATE profiles SET tenant_id='bbbbbbbb-0000-0000-0000-000000000000' WHERE id=auth.uid();
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
UPDATE profiles SET full_name='New Name' WHERE id=auth.uid() RETURNING 'OK full_name update' AS r;
COMMIT;
\echo '### 4 insert own profile as admin'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000005';
INSERT INTO profiles(id,role) VALUES (auth.uid(),'admin');
ROLLBACK;

\echo '### 5 tenant lock'
UPDATE tenants SET is_locked=true WHERE id='aaaaaaaa-0000-0000-0000-000000000000';
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000001';
UPDATE tenants SET is_locked=false WHERE id=public.tenant_id();
ROLLBACK;
UPDATE tenants SET is_locked=false WHERE id='aaaaaaaa-0000-0000-0000-000000000000';
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
WITH u AS (UPDATE tenants SET name='hacked' WHERE id=public.tenant_id() RETURNING 1) SELECT 'staff tenant update rows='||count(*) FROM u;
ROLLBACK;

\echo '### 6 einvoice config'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
SELECT public.save_einvoice_config('{"tax_code":"1","username":"u"}', 'pw');
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
SELECT public.get_einvoice_credentials('aaaaaaaa-0000-0000-0000-000000000000');
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000001';
SELECT 'mgr save no pw: ' || (public.save_einvoice_config('{"tax_code":"0101","username":"u"}')).id IS NOT NULL;
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000001';
SELECT 'mgr save: ' || ((public.save_einvoice_config('{"tax_code":"0101","username":"u","is_sandbox":true}','pw1')).password_secret_id IS NOT NULL);
SELECT 'mgr save keep pw: ' || ((public.save_einvoice_config('{"tax_code":"0102","username":"u2"}', NULL)).tax_code);
COMMIT;
BEGIN; SET LOCAL ROLE service_role;
SELECT 'service creds: ' || (public.get_einvoice_credentials('aaaaaaaa-0000-0000-0000-000000000000')->>'password') || ' ' || (public.get_einvoice_credentials('aaaaaaaa-0000-0000-0000-000000000000')->>'tax_code');
COMMIT;

\echo '### 7 create_order_with_items'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
SELECT order_number, total_amount, total_weight_kg, status FROM public.create_order_with_items(
 '{"customer_id":"cccccccc-0000-0000-0000-00000000000a","total_amount":1}',
 '[{"product_id":"dddddddd-0000-0000-0000-00000000000a","quantity":2},{"product_id":"dddddddd-0000-0000-0000-00000000000a","quantity":1,"unit_price":90000,"weight_kg":30}]');
SELECT order_number, total_amount, status FROM public.create_order_with_items(
 '{"customer_id":"cccccccc-0000-0000-0000-00000000000a","status":"confirmed"}',
 '[{"product_id":"dddddddd-0000-0000-0000-00000000000a","quantity":5}]');
COMMIT;
SELECT 'stock after confirmed order (expect 45): '||stock_quantity FROM products WHERE id='dddddddd-0000-0000-0000-00000000000a';
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
SELECT public.create_order_with_items('{"customer_id":"cccccccc-0000-0000-0000-00000000000b"}','[{"product_id":"dddddddd-0000-0000-0000-00000000000a","quantity":1}]');
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
SELECT public.create_order_with_items('{"customer_id":"cccccccc-0000-0000-0000-00000000000a"}','[{"product_id":"dddddddd-0000-0000-0000-00000000000b","quantity":1}]');
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
SELECT public.create_order_with_items('{"customer_id":"cccccccc-0000-0000-0000-00000000000a"}','[{"product_id":"dddddddd-0000-0000-0000-00000000000a","quantity":-3}]');
ROLLBACK;

\echo '### 8 direct order writes'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
INSERT INTO orders(tenant_id,customer_id,total_amount) VALUES (public.tenant_id(),'cccccccc-0000-0000-0000-00000000000a',1);
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
UPDATE orders SET total_amount=1 WHERE status='draft';
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
UPDATE orders SET status='confirmed' WHERE status='draft' RETURNING 'OK status confirmed' AS r;
COMMIT;
SELECT 'stock (expect 42): '||stock_quantity FROM products WHERE id='dddddddd-0000-0000-0000-00000000000a';

\echo '### 9 delete orders'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
WITH d AS (DELETE FROM orders RETURNING 1) SELECT 'staff deleted rows='||count(*) FROM d;
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000001';
WITH d AS (DELETE FROM orders WHERE total_amount=500000 RETURNING 1) SELECT 'manager deleted rows='||count(*) FROM d;
COMMIT;
SELECT 'stock (expect 47): '||stock_quantity FROM products WHERE id='dddddddd-0000-0000-0000-00000000000a';

\echo '### 10 invoices'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
INSERT INTO invoices(id,tenant_id,invoice_number,status,total_amount,einvoice_status,einvoice_number)
 VALUES ('eeeeeeee-0000-0000-0000-000000000001',public.tenant_id(),'HD1','issued',1000,'issued','999') RETURNING 'insert einvoice_status='||einvoice_status||' number='||coalesce(einvoice_number,'NULL');
UPDATE invoices SET notes='ok' WHERE id='eeeeeeee-0000-0000-0000-000000000001' RETURNING 'OK notes update';
COMMIT;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
UPDATE invoices SET einvoice_number='123' WHERE id='eeeeeeee-0000-0000-0000-000000000001';
ROLLBACK;
BEGIN; SET LOCAL ROLE service_role;
UPDATE invoices SET einvoice_status='issued', einvoice_number='0000001' WHERE id='eeeeeeee-0000-0000-0000-000000000001' RETURNING 'service issued OK';
COMMIT;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
UPDATE invoices SET total_amount=1 WHERE id='eeeeeeee-0000-0000-0000-000000000001';
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
UPDATE invoices SET status='void' WHERE id='eeeeeeee-0000-0000-0000-000000000001';
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
UPDATE invoices SET status='paid' WHERE id='eeeeeeee-0000-0000-0000-000000000001' RETURNING 'OK mark paid';
ROLLBACK;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000001';
WITH d AS (DELETE FROM invoices RETURNING 1) SELECT 'manager deleted issued invoices='||count(*) FROM d;
ROLLBACK;

\echo '### 11 shipments & public tracking'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
INSERT INTO shipments(id,tenant_id,order_id,public_tracking_token,notes,driver_name)
 SELECT 'ffffffff-0000-0000-0000-000000000001',public.tenant_id(),id,'abc','internal note','Tai xe' FROM orders LIMIT 1
 RETURNING 'token len='||length(public_tracking_token)||' replaced='||(public_tracking_token<>'abc');
COMMIT;
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
UPDATE shipments SET public_tracking_token='abc' WHERE id='ffffffff-0000-0000-0000-000000000001';
ROLLBACK;
BEGIN; SET LOCAL ROLE anon;
SELECT public.get_public_tracking_shipment((SELECT public_tracking_token FROM shipments LIMIT 1)) IS NULL AS anon_cant_read_table_so_null_expected;
ROLLBACK;
SELECT public_tracking_token AS tok FROM shipments LIMIT 1 \gset
BEGIN; SET LOCAL ROLE anon;
SELECT jsonb_pretty(public.get_public_tracking_shipment(:'tok'));
SELECT 'short token -> '||coalesce(public.get_public_tracking_shipment('abc')::text,'NULL');
ROLLBACK;
UPDATE shipments SET status='delivered', actual_delivery=now()-interval '8 days';
BEGIN; SET LOCAL ROLE anon;
SELECT 'expired -> '||coalesce(public.get_public_tracking_shipment(:'tok')::text,'NULL');
ROLLBACK;

\echo '### 12 notifications spoof'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000002';
INSERT INTO notifications(user_id,type,title,message) VALUES ('11111111-0000-0000-0000-000000000003','system','phish','x');
ROLLBACK;

\echo '### 13 cross-tenant read'
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000003';
SELECT 'mgrB sees orders of A: '||count(*) FROM orders WHERE tenant_id='aaaaaaaa-0000-0000-0000-000000000000';
ROLLBACK;

\echo '### 14 accept_approved_request -> manager'
INSERT INTO tenant_requests(id,user_id,company_name,status) VALUES ('99999999-0000-0000-0000-000000000001','11111111-0000-0000-0000-000000000004','NewCo','approved');
BEGIN; SET LOCAL ROLE authenticated; SET LOCAL request.jwt.claim.sub='11111111-0000-0000-0000-000000000004';
SELECT public.accept_approved_request('99999999-0000-0000-0000-000000000001')->>'success';
COMMIT;
SELECT 'founder role: '||role FROM profiles WHERE id='11111111-0000-0000-0000-000000000004';
