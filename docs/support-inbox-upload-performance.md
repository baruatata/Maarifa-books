# MaarifaBooks: customer support and upload performance

- Customers can submit support requests, comments, complaints, and follow-up messages from their account page.
- Administrators can read, reply to, and close customer conversations in the Jihudumie tab.
- Support conversations are stored in `support_threads` and `support_messages` with customer/admin ownership enforced by the API.
- Seller uploads now show real transfer progress and timeout/network errors; cover images are resized and converted to WebP when the result is smaller.
- Bucket CORS is checked before changing it rather than reset on every upload request.
- Book catalogue responses return signed cover URLs directly and are edge-cacheable for a short interval.
- Mobile viewport and touch behavior prevent accidental browser zoom.

Database migration: `database/migrations/004_customer_support_inbox.sql`.
