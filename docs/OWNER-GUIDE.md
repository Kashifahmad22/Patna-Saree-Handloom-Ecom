# Running the store

For the person who runs PSH Sarees day to day. Everything here is done in the admin panel unless it says otherwise.

## Every day

1. **Dashboard → Needs attention.** Each line links to the orders, payments or reviews it counts.
2. **New orders.** Open **Orders** and click **Packing slip** to print. For cash on delivery it shows the amount the courier collects.
3. **Ship.** Set the status to *Packed*, enter the courier and tracking number, press *Save shipping details*, then set *Shipped*. The customer is emailed.
4. **Deliver.** Set *Out for delivery*, then *Delivered*. For cash orders, press *Mark COD cash as collected* once you have the money.

5. **Answer complaints.** Open **Complaints**. By law, reply within 48 hours and solve each one within one month. Overdue ones are marked. Your reply is emailed to the customer.

## The admin app on your phone

The admin panel can be installed like an app. Open the admin address on the phone first.

- **Android:** open it in Chrome and tap **Install this app**. If nothing happens, tap the three dots, then **Add to Home screen**.
- **iPhone:** open it in Safari, tap the Share button, then **Add to Home Screen**.

Open **PSH Admin** from the home screen and sign in with **Keep me signed in for 7 days** ticked. Without the tick you are signed out after one hour, or when the app is closed. Use the tick only on your own phone, and keep a screen lock on it. **If a phone is lost, change the admin password**: that signs out every phone and computer. The app needs the internet and updates by itself.

## Adding a product

On a phone the form has five short steps: photos, details, price and stock, legal details, finish. **Take a photo** opens the camera, and large photos are made smaller for you. Leave the product code (SKU) blank to have one created. To put it on sale, choose **Published** on the last step.

**AI text.** Type the fabric first, then add the photos. The name, description and details are written for you. The AI never guesses a fabric: it uses only what you typed or what is printed on a label photo. Press **Write again** for a new version, also on a product that is already in the shop.

**AI shop photos.** Add 5 to 8 clear photos of the real piece (full saree, border, pallu, blouse piece, one close-up) and press **Make shop photos**. You get a full-length main photo, a seated photo with the pallu spread, a plain studio photo and a border close-up (about ₹28 together); the view from behind is optional. A background is suggested that suits the saree's colour: haveli courtyard, gold silk curtains, maroon royal room or green with jasmine strings. Change it if you like. If something is wrong, write it in the correction box (for example *the border is silver, not gold*) and press **Make again**; each picture is charged again.

- **Compare every picture with the real saree before you publish**: colour, border and pallu. A customer who receives something different can return it, and misleading pictures are against the law. Keep one real photo as the last picture.
- Google charges about ₹7 a picture (January 2027, 2K size). Billing is set up at aistudio.google.com, in the project that `GEMINI_API_KEY` belongs to. Set a monthly spend cap there too. The website stops at 150 pictures a day.

A product can be saved as a draft at any time. To publish it, the law also needs, under **Legal details**: MRP; the name and address of the maker, packer or marketer; net quantity; size in cm or metres; country of origin (and the importer, if it is not India); HSN code and GST rate. The supplier's label or bill has most of these; your CA knows the HSN code and rate.

**Price cuts:** to show "% off", publish the product at its normal price first and lower the price later. The website then crosses out the lowest price of the 30 days before the cut, for 30 days. The MRP is shown on the product page but is never used for "% off". You cannot type in an old price.

## Running a sale

Open **Run a sale**. Give it a name (for example *Christmas Sale*), choose a percentage or a flat rupee amount, and set when it ends. Start it now or schedule it for later.

- The discount comes off the normal selling price of **every** product. You do not change any product. When the time is up, all prices go back by themselves.
- The website shows the sale name in a red bar on every page (it replaces the scrolling message) and on the home page, and a countdown on each product.
- The 5% online discount and the 30% cash advance still apply, worked out on the sale price.
- A live sale cannot be edited, because customers were shown its price and end time. You can **End now**. A scheduled sale can be edited or deleted. **Use again** copies an old sale.
- Only one sale can run at a time, for up to 30 days.
- **Publish products before the sale starts.** By law, the crossed-out price must be the lowest price of the 30 days before the sale. A product first published during a sale shows only its sale price. If you run two sales within 30 days, the second one compares with the first one's price, so it crosses out less or nothing.
- Do not restart the same sale again and again so that it never really ends. That is false urgency, which the law forbids.

## Coupons

Open **Coupons**. Type a code (or press *Make a code*), choose a percentage or a flat rupee amount off the order, and save. Customers type it in the cart or at checkout.

- **Private or shown to everyone.** A private code works only for people you give it to. Tick *Show this coupon to everyone* to list it in every cart.
- **Limits.** You can set a minimum order, a maximum discount, the total number of uses, uses for each customer, first order only, an end date, and whether it works during a sale.
- A customer can use one coupon per order. It comes off the items first. The online discount and the cash advance are then worked out on what is left.
- A cancelled or unpaid order gives the use back. Limits count customer accounts, so someone with two accounts can use a code twice.
- The list shows how often each coupon was used and the sales it brought. Use a separate code and note for each campaign to compare them.
- Editing or turning off a coupon never changes orders already placed. A coupon that was used cannot be deleted.

## Live badges on a product

In the product form, use the section **Bought and viewing numbers**. Both are on for a new product. For each product you can show how many people are viewing it now, and how many pieces were bought in 24 hours, 7 days or 30 days.

The website counts both itself. You cannot type in a number, because made-up popularity is an unfair trade practice. The viewing number includes the customer who is looking. The bought number appears after the first order. Cancelled, returned, unpaid and test orders are not counted. For a new product, start with *30 days*. Both numbers appear together in one block under the product name.

**What fills the product page:** the boxes under the buttons are made from what you enter. Product details come from the product form, delivery days and the return window from your shipping and returns policies, and the seller and help details from Store settings. Anything you leave blank is left out. The image between them is yours: **Product poster** in the admin menu. Upload one for a season or sale (best 1200 × 400 pixels, with any words inside the image) and remove it afterwards. With no poster, nothing is shown there. Photos you mark for one colour appear on that colour's button.

## Online discount and cash advance

Both are in **Storefront settings → Online discount and cash advance**. They start at 5% and 30%; enter 0 to turn one off. A change applies to new orders only.

**Paying online:** the customer gets 5% off the items at once. Shipping is not discounted. Refunds are limited to what they actually paid.

**Cash on delivery:** there is no discount, and 30% of the order total is paid first.

- At checkout a cash customer pays the advance online, and the courier collects the rest. The order is confirmed only after the advance is paid.
- *Awaiting advance* means it is not paid yet. Do not pack it; it closes by itself if the customer does not pay within about 15 minutes.
- *COD, advance paid* means go ahead. The packing slip shows only the cash still to collect.
- The published policies say 30%, and say that the advance is always given back in full. If you change the percentage, change it in the shipping, returns and terms policies too.

## When something goes wrong

| Situation | What to do |
|---|---|
| Customer cancels a cash order before it ships | Nothing. It cancels itself and the stock goes back. |
| Customer asks to cancel a **paid** order, or one with a paid advance | The order shows a yellow note. Refund it, wait until the refund is processed, then set *Cancelled*. Or press *Decline request*. It cannot be shipped until you choose. |
| Customer asks for a return (within 7 days of delivery) | Reply within 48 hours. Ask for photos if it is damaged or wrong. A parcel that came late can also be returned. You pay the return courier. Set *Return Approved*, or back to *Delivered* to refuse. When the parcel arrives set *Returned* and say if it can be sold again. |
| Refund for an **online** payment | Use *Refund* on the order. Razorpay sends the money. |
| A refund fails and says **test mode** | The order was paid with Razorpay test keys, so no real money was taken. Press *It was a test payment: close this order*. |
| Refund for a **cash** order | Send the money yourself by UPI or bank, then record it on the order with the reference number. |
| Before you ship a cash order | Call or message the customer to confirm the order and address. This avoids most refused parcels. |
| Parcel refused or not delivered | Set *Delivery Failed*, then try again or set *Returned*. |
| Cash customer with an advance refuses the parcel | Set *Delivery Failed*, then *Returned* when it is back. Then use *Refund of the advance* on the order for the **full** advance; your policy says nothing is deducted. Keep a note of the name, and offer only online payment to someone who refuses again and again. |
| Full refund after a cash order with an advance | Two parts: *Refund of the advance* goes back online; send the cash part yourself and record it. |
| "Payment needs your review" | Do not ship. Open the review details on the order, then refund or resolve. |

## The weekly check

Every Monday GitHub opens every page of the live shop, looks for broken links, pictures and pages, and checks the software for known security problems. It changes nothing and is not counted as a visitor. If something is wrong, GitHub emails the owner of the repository; pass that email to whoever looks after the website. To run it now: GitHub, **Actions**, **Site health**, **Run workflow**.

## Marketing emails

Download the list from **Subscribers → Export CSV**. Every row has a personal `unsubscribe_url`; put it in every email you send.

## Before opening the store

- [ ] Unpublish the eight demo sarees (they are sample items customers could order) and publish real ones, with real photos, prices and stock.
- [ ] **Storefront settings:** support phone, WhatsApp and email; registered address and GSTIN; grievance officer; all four policies (the texts are in `backend/policy-content`; have them checked first); banners; announcement text.
- [ ] **Self-audit:** read `backend/policy-content/self-audit.md`, check each point yourself, fill in the name, role and date at the end, and paste it into *Storefront settings → Dark Pattern Self-Audit*. Repeat every year.
- [ ] National Consumer Helpline: register the business as a convergence partner at consumerhelpline.gov.in.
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

The printed invoice shows the GST split once the GSTIN is saved and the products have a GST rate. It has the order number, not a consecutive invoice number, so ask your CA whether to issue GST tax invoices from your accounting software instead.
