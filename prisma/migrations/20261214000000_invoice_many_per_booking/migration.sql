-- A booking can have several invoices (a later repair gets its own).
DROP INDEX "Invoice_bookingId_key";

CREATE INDEX "Invoice_bookingId_idx" ON "Invoice"("bookingId");
