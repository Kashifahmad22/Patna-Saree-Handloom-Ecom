---
name: india-online-shop-rules
description: Checklist and build guide for the rules an online shop selling to consumers in India has to follow - seller and grievance officer details, product declarations (MRP, maker, country of origin, HSN, GST), honest discounts, countdowns and popularity numbers, cash on delivery advances, cancellation, returns and refunds, consent and dark patterns. Use whenever someone builds, audits or launches an Indian e-commerce site, sells clothes or other packed goods online in India, asks about the Consumer Protection E-Commerce Rules, Legal Metrology, COD, refund or return policy, GST on a shop, or wants urgency badges, sales and coupons on an Indian shop.
---

# Rules for an online shop in India

This is a practical checklist from a real shop, written in January 2027. It is not legal advice, and rules change. Look up
the current text before relying on a point (Consumer Protection (E-Commerce) Rules 2020 and amendments, Dark Patterns
Guidelines 2023, Legal Metrology (Packaged Commodities) Rules 2011, DPDP Act and Rules). Tell the owner to have a lawyer
read the policies and a CA confirm GST rates, HSN codes and invoices.

Never invent a business fact. Legal name, address, GSTIN, officer, maker and HSN come from the owner or the label; leave
a field empty and list it as missing. Keep such details in settings that the owner can edit, not in code.

First ask: is it a shop selling its own stock, or a marketplace with many sellers? Is there foreign investment? Marketplaces
have further duties that are not covered here.

## On every page or one click away
- Legal name, address, phone, email, and GSTIN if registered.
- Grievance officer: name, title, phone, email. Acknowledge a complaint within 48 hours and settle it within one month.
  Build a complaint form that gives a ticket number, a page to follow it, and a due date in the admin panel.
- Policies: privacy, terms, shipping, returns and refunds.

## On every product before it can be published
MRP including taxes; selling price; name and address of the maker, packer or marketer (and importer); net quantity; size;
country of origin; what is in the parcel. HSN code and GST rate for the invoice. Let the admin save a draft without these,
but refuse to publish, and say which are missing.

## Prices
- The price shown is the full price. Show delivery and other charges before the last step; add nothing at checkout.
- A crossed-out price must have been real. Record every price and its date; cross out only the lowest price of the 30 days
  before the cut. Do not let anyone type in an "old price". Do not present the MRP as a discount.
- A countdown must end when it says, and the price must go back. Do not restart the same sale again and again.

## Numbers and badges
"12 bought today" and "5 viewing now" must be counted, never typed in or random; leave out cancelled, unpaid and test
orders. "Only 2 left" comes from the stock. Reviews only from real buyers, and do not hide the bad ones. If the owner wants
fake numbers, explain that this is an unfair trade practice and offer real counts.

## Dark patterns
No boxes ticked in advance, nothing put into the cart, no "No, I hate saving money". Cancelling is as easy as ordering.
Marketing messages need a separate, free choice and an unsubscribe link.

## Cash on delivery with an advance
Parcels refused at the door are the biggest loss of small Indian shops; a part paid online first reduces it.
- Show the advance and the cash still to pay before the customer chooses. Confirm the order only when the advance is paid;
  hold the stock for about 15 minutes, then release it.
- The packing slip and the courier's amount show only the rest.
- Say in the terms, shipping and returns policies how much it is and when it comes back. Full return is the safest rule.
- Store the percentage with each order; a later change must not alter old orders.
- A refund has two parts: the advance goes back online, the cash by UPI or bank with a reference number.

## Cancelling and refunds
- Let customers cancel until dispatch. For a paid order, refund first and cancel when the refund has gone through.
- Never refund more than was paid, allow only one refund for a double click, and show its state to the customer as well.
- Payments made with test keys cannot be refunded with live keys. Store the mode with each payment.
- Collect ("capture") authorised payments, or Razorpay sends the money back by itself after some days.
- State a return window, who pays for the return, and the days until the money arrives; then keep to it in the code too.

## Before opening
One real order of each kind (online and cash), then cancel and refund it. Emails arrive. Backups can be restored. Sample
products are gone. Payment account verified, live keys and webhook set.
