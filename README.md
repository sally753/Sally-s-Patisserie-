# Sally's Pâtisserie

## Deploy
1. Push this folder's contents to your GitHub repository (include the hidden .gitignore and .env.example).
2. In Vercel: Add New > Project > import the repository. Leave settings as detected.
3. In the project, add an Upstash Redis database (Storage / Marketplace).
4. Add the variables from `.env.example` under Settings > Environment Variables, then redeploy.
5. In Paystack, set the webhook URL to `https://YOUR-SITE/api/webhook`.

## Credentials you need
- Paystack account (Ghana, GHS). Live keys require business activation.
- Arkesel account with SMS credit and an approved sender ID.
- Upstash Redis.

## Before going live
- Set prices in `lib/catalog.js` (null = WhatsApp enquiry only), commit and push.
- Make a test-key payment, open `/admin.html`, mark it Ready and check the SMS arrives (SMS is real even with a Paystack test key).
- Check each payment in your Paystack dashboard; a screenshot alone is not proof.

## Admin
`/admin.html` lists the latest 200 paid orders. "Ready" and "Out for delivery" send an SMS. Delivery fees are not charged online.

## Bulk & Special Orders
Enquiries appear in `/admin.html` and send an SMS alert to 0243049866. No payment is taken.

## Commands
`npm run build`, `npm test`, `npm run dev` (needs a .env file).
