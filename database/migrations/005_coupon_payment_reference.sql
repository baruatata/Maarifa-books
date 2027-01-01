-- Customer submits the mobile-money transaction reference with each coupon request.
-- Existing requests remain valid; new requests are validated by the API.
alter table coupon_requests
  add column if not exists payment_reference text;

create index if not exists coupon_requests_payment_reference_idx
  on coupon_requests(payment_reference)
  where payment_reference is not null;
