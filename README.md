================================================================================
VELORA — CRAFT & RESERVE BEVERAGES PHILIPPINES
================================================================================

Velora is a front-end e-commerce web application for browsing and ordering
Filipino-made and international alcoholic and non-alcoholic beverages. All
prices are displayed in Philippine Pesos (PHP / ₱) and are 12% VAT inclusive.

This project runs entirely in the browser using HTML, CSS, and Vanilla
JavaScript with localStorage acting as a simulated backend (no server, database,
or build step required).

Created by Jerry John, Maureen, Jovanne, and Axl


--------------------------------------------------------------------------------
1. PROJECT FILES
--------------------------------------------------------------------------------
  index.html         Page layout, header promo ribbon, hero banner, footer,
                     toast notification container, and theme preloader.
  styles.css         Responsive grid/layout styles, Dark & Light theme tokens,
                     accessibility focus styles, and component styling.
  app.js             Core application split into three modules:
                       1. Rules – Pricing, shipping, promo codes, stock states,
                                  and form validation.
                       2. Api   – Mock server using localStorage for catalog,
                                  accounts, sessions, and orders.
                       3. UI    – Hash router, page views, filters, theme
                                  switching, and image cutout/fallback handling.
  Velora Logo.jpeg   Site favicon.
  Velora TP.png      Header brand logo.


--------------------------------------------------------------------------------
2. HOW TO RUN
--------------------------------------------------------------------------------
Option A (Quickest):
  Double-click index.html to open it in any modern browser.

Option B (Recommended):
  Serve the folder using a local static server (such as VS Code "Live Server"
  or `python -m http.server`) and open the local URL in your browser.




--------------------------------------------------------------------------------
3. FEATURES INCLUDED
--------------------------------------------------------------------------------

A. Catalog & Product Browsing (#/)
  - 17 curated beverages across Non-Alcoholic and Alcoholic categories:
      * Non-Alcoholic: Coffee & Tea, Juices, Water & Soda
      * Alcoholic:     Rum, Beer, Spirits, Brandy, Whiskey, Wine & Champagne
  - Origin labels distinguishing Filipino-made and International drinks.
  - Live stock badges on every product:
      * In Stock       (more than 5 units remaining)
      * Low Stock      (1 to 5 units remaining, showing exact count)
      * Out of Stock   (0 units; add-to-cart disabled)
  - Direct "Add to cart" button for single-size items, or "Choose size" for
    multi-variant products.

B. Search, Filtering & Sorting
  - Real-time search by beverage name, category, description/tasting notes,
    origin, or SKU (e.g., VEL-009-1).
  - Price tier filter:
      * Budget picks    (under ₱500)
      * Craft selection (₱500 – ₱2,999)
      * Luxury reserve  (₱3,000+)
  - ABV profile filter (All beverages, Zero-proof, or 18+ Wine, beer & spirits).
  - Origin filter (All origins, Filipino-made, or International).
  - Category quick-filter pills (Coffee & Tea, Juices, Rum, Beer, etc.).
  - "In stock only" filter checkbox.
  - Sorting options: Featured, Price (low to high), Price (high to low),
    and Newest releases.
  - Live result counter ("Showing X of Y beverages") and "Reset filters" button.

C. Hero Showcase & Promo Announcement Ribbon
  - Dismissible top announcement bar (stays hidden for the current browser
    session once closed).
  - Hero banner displaying the live catalog price range and quick-filter
    buttons for Budget Picks and Luxury Reserves.

D. Product Detail Page (#/product/:id)
  - Displays full description, origin, category, net contents, SKU, and live
    remaining stock (plus how many units are already in your cart).
  - Size/variant selector that dynamically updates price and stock.
  - Quantity input capped to available stock.
  - Responsible drinking notice (18+ only) shown on alcoholic beverages.

E. Shopping Cart (#/cart)
  - Saved automatically in localStorage so items remain across page reloads.
  - Header cart badge updates live with total item count.
  - Automatic stock reconciliation: adjusts or removes cart items if live
    stock drops or runs out.
  - Quantity increment/decrement buttons, direct quantity input, item removal,
    and "Clear cart" option.
  - Promo code support:
      * Code: VELORA10  ->  10% discount on the order subtotal.
  - Automatic Free Standard Shipping on orders of ₱3,000.00+ (after discount).
  - Full price summary showing Items, Subtotal, Promo Discount, Shipping,
    Grand Total, and included 12% VAT.

F. User Accounts & Authentication (#/login, #/register)
  - Account registration (Full Name, Email, Password min. 8 chars, Confirm
    Password) and sign-in/sign-out.
  - Client-side SHA-256 password hashing with random per-user salt (using the
    browser Web Crypto API) and session token tracking.
  - Protected routes (Checkout and Orders) redirect guests to Sign In and
    return them to their destination once signed in.

G. Checkout & Validation (#/checkout)
  - Requires a signed-in user.
  - Option to save shipping details to the user profile and auto-fill them on
    future orders.
  - Philippine-specific form validation:
      * Valid email format
      * PH mobile number format (09XXXXXXXXX or +639XXXXXXXXX)
      * 4-digit postal code
      * Mandatory 18+ age confirmation checkbox if the cart contains alcohol
  - Delivery methods:
      * Standard (3–5 days)   — ₱150.00 (Free at ₱3,000.00+ after discount)
      * Express (1–2 days)    — ₱300.00
      * Store pickup (Makati) — Free
  - Simulated payment methods:
      * GCash, Maya, Credit / Debit card  -> Order starts as "Paid/Processing"
      * Cash on delivery (COD)            -> Order starts as "Pending"
  - Verifies prices and stock before deducting inventory and creating the order.

H. Order Confirmation, History & Lifecycle (#/confirmation/:id, #/orders)
  - Confirmation page with unique order ID (format: VEL-YYMMDD-XXXXX),
    itemized table, shipping summary, and totals breakdown.
  - "My Orders" page listing all orders placed by the signed-in account.
  - Simulated order status progression over time:
      * Paid/Processing -> Shipped (after 5 minutes) -> Delivered (15 minutes)
      * Pending (COD)   -> Delivered (after 15 minutes)
  - Order cancellation: Orders in "Pending" or "Paid/Processing" status can be
    cancelled, automatically returning the ordered quantities back to stock.

I. Theme, Visuals & Accessibility
  - Dark Mode (default) and Light Mode toggle saved in localStorage.
  - Automatic edge-background removal on compatible product photos, with
    custom generated SVG bottle artwork as a fallback if an image fails to load.
  - Toast notifications for cart updates, stock limits, and errors.
  - Skip-to-content link, keyboard focus indicators, ARIA live regions, and
    reduced-motion support.


--------------------------------------------------------------------------------
4. QUICK TEST GUIDE
--------------------------------------------------------------------------------
  1. Promo Code:        Apply VELORA10 in the cart for 10% off.
  2. Free Shipping:     Keep standard delivery and reach ₱3,000+ after discount.
  3. Alcohol Check:     Add any alcoholic beverage and go to Checkout to see
                        the required 18+ confirmation checkbox.
  4. Order Lifecycle:   Place an order with GCash/Maya/Card, then revisit
                        "My Orders" after 5–15 minutes to watch it change from
                        Paid/Processing -> Shipped -> Delivered.


--------------------------------------------------------------------------------
5. DEVELOPER NOTES & LIMITATIONS
--------------------------------------------------------------------------------
  - Demo Storage: All accounts, sessions, stock changes, and orders are stored
    locally in your browser's localStorage (key: "velora_db_v1"). Clearing
    browser site data resets the store to its default state.

  - Simulated Payments: No real payment processing or email delivery occurs.

  - Refreshing Catalog Edits: If you change products inside seed() in app.js,
    increment the CAT_VER constant (currently 9) so existing browsers reload
    the updated catalog while keeping saved users and orders.

