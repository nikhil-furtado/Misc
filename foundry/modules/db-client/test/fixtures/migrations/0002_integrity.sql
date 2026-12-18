-- Fixture: hand-written SQL the ORM cannot express, applied after the generated file (filename order).
ALTER TABLE "dbc_fx_orders" ADD CONSTRAINT "dbc_fx_orders_total_nonneg" CHECK ("total_paise" >= 0);
CREATE UNIQUE INDEX "dbc_fx_customers_live_name" ON "dbc_fx_customers" ("name") WHERE "deleted_at" IS NULL;
CREATE OR REPLACE TRIGGER dbc_fx_orders_set_updated_at BEFORE UPDATE ON public.dbc_fx_orders FOR EACH ROW EXECUTE FUNCTION dbc_set_updated_at();
