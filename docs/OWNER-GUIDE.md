# Running the store

For the person who runs PSH Sarees day to day. Everything here is done in the admin panel unless it says otherwise.

## Every day

1. **Dashboard → Needs attention.** Each line links to the orders, payments or reviews it counts.
2. **New orders.** Open **Orders** and click **Packing slip** to print. For cash on delivery it shows the amount the courier collects.
3. **Ship.** Set the status to *Packed*, enter the courier and tracking number, press *Save shipping details*, then set *Shipped*. The customer is emailed.
4. **Deliver.** Set *Out for delivery*, then *Delivered*. For cash orders, press *Mark COD cash as collected* once you have the money.

## Online discount and cash advance

Both are in **Storefront settings → Online discount and cash advance**. They start at 5% and 30%; enter 0 to turn one off. A change applies to new orders only.

**Paying online:** the customer gets 5% off the items at once. Shipping is not discounted. Refunds are limited to what they actually paid.

**Cash on delivery:** there is no discount, and 30% of the order total is paid first.

- At checkout a cash customer pays the advance online, and the courier collects the rest. The order is confirmed only after the advance is paid.
- *Awaiting advance* means it is not paid yet. Do not pack it; it closes by itself if the customer does not pay within about 15 minutes.
- *COD, advance paid* means go ahead. The packing slip shows only the cash still to collect.
- The policy drafts in `docs/policy-content` say 30%, and say when the advance is given back. If you change the percentage, change it in the shipping, returns and terms policies too.

## When something goes wrong

| Situation | What to do |
|---|---|
| Customer cancels a cash order before it ships | Nothing. It cancels itself and the stock goes back. |
| Customer asks to cancel a **paid** order, or one with a paid advance | The order shows a yellow note. Refund it, wait until the refund is processed, then set *Cancelled*. Or press *Decline request*. It cannot be shipped until you choose. |
| Customer asks for a return (within 48 hours of delivery) | Ask for photos. Set *Return Approved*, or back to *Delivered* to refuse. When the parcel arrives set *Returned* and say if it can be sold again. |
| Refund for an **online** payment | Use *Refund* on the order. Razorpay sends the money. |
| Refund for a **cash** order | Send the money yourself by UPI or bank, then record it on the order with the reference number. |
| Parcel refused or not delivered | Set *Delivery Failed*, then try again or set *Returned*. |
| Cash customer with an advance refuses the parcel | Set *Delivery Failed*, then *Returned* when it is back. Then use *Refund of the advance* on the order for the advance less the actual courier charges, as your policy says, and tell the customer the amount. |
| Full refund after a cash order with an advance | Two parts: *Refund of the advance* goes back online; send the cash part yourself and record it. |
| "Payment needs your review" | Do not ship. Open the review details on the order, then refund or resolve. |

## Marketing emails

Download the list from **Subscribers → Export CSV**. Every row has a personal `unsubscribe_url`; put it in every email you send.

## Before opening the store

- [ ] Remove the demo products and publish real ones, with real photos, prices and stock.
- [ ] **Storefront settings:** support phone, WhatsApp and email; registered address and GSTIN; grievance contact; all four policies (drafts are in `docs/policy-content`; have them checked first); banners; announcement text.
- [ ] Razorpay: finish KYC, then set the live keys and webhook secret on the server and `RAZORPAY_MODE=live`. In Razorpay, point the webhook at `https://<api address>/api/order/razorpay/webhook`.
- [ ] Email: set the SMTP values and `EMAIL_FROM`. Without them customers get no order emails and cannot reset a password. Render's free plan blocks outgoing email.
- [ ] Use a server plan that does not sleep. While it sleeps the first visitor waits, and automatic payment checks stop.
- [ ] Database: turn on automatic backups, and try restoring one.
- [ ] Domain: connect it, then update `SITE_URL` and `CORS_ORIGINS` on the server.
- [ ] Place one real order of each kind (online and cash), then refund and cancel them.

Server settings are explained in `backend/README.md` and listed in `backend/.env.example`. Never put passwords or keys in this repository.

## Handing over to a new owner

Transfer, or invite the new owner to, each account: GitHub, Vercel (store and admin), Render (server), MongoDB Atlas, Cloudinary, Razorpay, the email provider and the domain. Then change the admin password (`backend/README.md` shows how), `JWT_SECRET` and every key the previous person knew. Changing `JWT_SECRET` signs everyone out, and unsubscribe links already sent stop working.

The admin panel has one shared sign-in, so the history cannot show which staff member made a change.

The printed invoice is an order invoice. If you are GST-registered, ask your accountant what a tax invoice needs before relying on it.
