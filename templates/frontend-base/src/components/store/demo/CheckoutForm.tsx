"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { AlertTriangle, CheckCircle2, Loader2, Lock, MapPin, Tag } from "lucide-react";
import { apiPost } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { SafeImage } from "../SafeImage";
import type { DemoCoupon, DemoZone } from "@/admin/demo/dataset";
import { evaluateCoupon, type CartLine } from "@/lib/coupons";
import { todayIso } from "@/lib/dates";
import { useShoppingHref, useDemoCart, useStoreBasePath } from "../StoreProviders";
import { shippingFor } from "./CartView";
import { PAYMENT_OPTIONS, PAYMENT_OPTION_VALUES, PaymentLogo, SSLCOMMERZ_LOGOS } from "../PaymentLogos";
import { fetchPaymentMethods, startSslcommerzCheckout, placeCodOrder } from "@/lib/checkout-api";
import { COUNTRY_CODES, countryName, isValidBdArea } from "@/lib/bd-address";
import { STORE_HOME_DISTRICT } from "@/config/storefront";
import { coverageIndex, storeKeyFromPath, useShippingCoverage } from "@/lib/shipping-coverage";
import { SelectField } from "@/components/ui/Select";
import { EMAIL_MAX_LENGTH, isValidEmail, suggestEmail } from "@/lib/email";
import { DIAL_OPTIONS, getCountryDialCode, formatInternational, toE164, isSupportedPhoneCountry, isValidPhoneFor } from "@/lib/phone";

/** Countries where the leading 0 is part of the international number (e.g. Italy +39 06...). */
const KEEPS_LEADING_ZERO = new Set(["IT", "SM", "VA", "CI"]);

const FIELD =
  "h-11 w-full rounded-lg border border-input bg-background px-3 text-sm transition-colors placeholder:text-muted-foreground/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[invalid=true]:border-destructive aria-[invalid=true]:bg-destructive/[0.03] aria-[invalid=true]:focus-visible:ring-destructive/30";

/** Same rules the API will enforce. Keep them in step with shared/ schemas. */
const checkoutSchema = z.object({
  // Required: an empty field gets "... is required"; a filled one is then checked for format.
  fullName: z
    .string()
    .trim()
    .min(1, "Full name is required.")
    .min(2, "Enter your full name.")
    .max(80, "Full name is too long."),
  // Country for the dial code (ISO code, e.g. "BD"). Checked together with the number below.
  phoneCountry: z.string().min(1, "Choose a country code."),
  phone: z
    .string()
    .trim()
    .min(1, "Phone number is required.")
    .max(20, "Phone number is too long."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Email is required.")
    .max(EMAIL_MAX_LENGTH, "Email is too long.")
    .refine((value) => !/\s/.test(value), "Email cannot contain spaces.")
    .refine(isValidEmail, "Enter a valid email address, e.g. name@gmail.com."),
  country: z.string().min(1, "Country is required."),
  // Bangladesh: chosen from lists. Checked together below.
  division: z.string(),
  district: z.string(),
  upazila: z.string(),
  // Other countries: typed in.
  region: z.string().trim().max(80),
  city: z.string().trim().max(80),
  // Street-level line for the courier: house, road, village or area.
  area: z
    .string()
    .trim()
    .min(1, "Village / area is required.")
    .min(3, "Enter your house, road, village or area.")
    .max(200, "Village / area is too long."),
  // Names only: no Latin or Bangla digits (the postcode has its own field).
  postOffice: z
    .string()
    .trim()
    .max(80, "Post office name is too long.")
    .regex(/^[^0-9\u09E6-\u09EF]*$/, "Post office name cannot contain numbers."),
  // Optional. Format depends on the country; checked below.
  postalCode: z.string().trim().max(10, "Postal code is too long."),
  payment: z.enum(PAYMENT_OPTION_VALUES, { errorMap: () => ({ message: "Choose a payment method." }) })
}).superRefine((v, ctx) => {
  const need = (path: keyof typeof v, message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  if (v.postalCode) {
    if (v.country === "BD" && !/^[1-9][0-9]{3}$/.test(v.postalCode)) {
      need("postalCode", "Bangladesh postal codes are 4 digits, e.g. 1207.");
    } else if (v.country !== "BD" && !/^[A-Za-z0-9][A-Za-z0-9 -]{1,8}[A-Za-z0-9]$/.test(v.postalCode)) {
      need("postalCode", "Enter a valid postal code.");
    }
  }
  if (v.phone && !isValidPhoneFor(v.phone, v.phoneCountry)) {
    need(
      "phone",
      v.phoneCountry === "BD"
        ? "Enter a valid Bangladeshi number, e.g. 1712-345678."
        : `Enter a valid phone number for ${countryName(v.phoneCountry)}.`
    );
  }
  if (v.country === "BD") {
    if (!v.division) need("division", "Division is required.");
    if (!v.district) need("district", "District is required.");
    if (!v.upazila) need("upazila", "Upazila / thana is required.");
    else if (v.division && v.district && !isValidBdArea(v.division, v.district, v.upazila)) {
      need("upazila", "Choose an upazila / thana from the list.");
    }
  } else {
    if (!v.region) need("region", "State / region is required.");
    if (!v.city) need("city", "City is required.");
  }
});

type CheckoutValues = z.infer<typeof checkoutSchema>;

type Placed = { orderNumber: string; total: number; payment: string };

/**
 * Checkout for a theme site. Demo only: no order is created on a server and no
 * payment is taken. Totals here are display values; the API recalculates them.
 */
export function CheckoutForm({ zones, coupons, currency }: { zones: DemoZone[]; coupons: DemoCoupon[]; currency: string }) {
  const basePath = useStoreBasePath();
  const shoppingHref = useShoppingHref();
  const cart = useDemoCart();
  const [placed, setPlaced] = useState<Placed | null>(null);
  const [couponInput, setCouponInput] = useState("");
  const [applied, setApplied] = useState<DemoCoupon | null>(null);
  // The day the code was applied. Read in an event handler, never during render.
  const [appliedOn, setAppliedOn] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    setValue,
    getValues,
    control,
    setError,
    formState: { errors, isSubmitting }
  } = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    // Check each field when the shopper leaves it, then live as they fix it.
    mode: "onTouched",
    defaultValues: {
      fullName: "",
      phoneCountry: "BD",
      phone: "",
      email: "",
      country: "BD",
      division: "",
      district: "",
      upazila: "",
      region: "",
      city: "",
      area: "",
      postOffice: "",
      postalCode: "",
      payment: "cod"
    }
  });
  const country = watch("country");
  const phoneCountry = watch("phoneCountry");
  const emailValue = watch("email");
  // Offered only once the address is otherwise well-formed, so it never competes with an error.
  const emailSuggestion = emailValue && !errors.email ? suggestEmail(emailValue) : null;
  // Live values for the shipping address preview.
  const [shipName, shipPhone, shipArea, shipPostOffice, shipUpazila, shipPostal, shipRegion, shipCity] = watch([
    "fullName",
    "phone",
    "area",
    "postOffice",
    "upazila",
    "postalCode",
    "region",
    "city"
  ]);
  // "P.O. Daulatkhan Bazar (8300)": the postcode sits in brackets beside the post office.
  const poName = shipPostOffice?.trim() ?? "";
  const poCode = shipPostal?.trim() ?? "";
  const postOfficeLine = [poName ? `P.O. ${poName}` : "", poCode ? `(${poCode})` : ""].filter(Boolean).join(" ");
  const division = watch("division");
  const district = watch("district");
  const isBd = country === "BD";
  // Lists for the cascading selects. Each one depends on the choice above it.
  // Only the areas the admin chose under Shipping -> Shipping areas.
  const { coverage, ready: coverageReady } = useShippingCoverage(storeKeyFromPath(usePathname()));
  const covered = coverageIndex(coverage);
  const countryCodes: string[] = COUNTRY_CODES.filter((code) => coverage.countries.includes(code) && (code !== "BD" || covered.shipsToBangladesh));
  const divisions = covered.divisions();
  const districts = division ? covered.districts(division) : [];
  const upazilas = division && district ? covered.upazilas(division, district) : [];
  const upazila = watch("upazila");

  // If the admin narrows the areas (even from another tab), drop choices that are no longer offered.
  useEffect(() => {
    if (!coverageReady) return;
    if (countryCodes.length > 0 && !countryCodes.includes(country)) {
      setValue("country", countryCodes[0]!);
      resetBelow("division", "district", "upazila");
      return;
    }
    if (division && !divisions.includes(division)) resetBelow("division", "district", "upazila");
    else if (district && !districts.includes(district)) resetBelow("district", "upazila");
    else if (upazila && !upazilas.includes(upazila)) resetBelow("upazila");
    // The lists are derived from coverage and the current choices above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coverageReady, coverage, country, division, district, upazila]);
  // Changing a level clears the levels below it.
  const resetBelow = (...fields: Array<"division" | "district" | "upazila">) =>
    fields.forEach((field) => setValue(field, "", { shouldValidate: false }));
  // Delivery zone follows the address: the store's home district is "Inside city".
  const zone =
    isBd && district === STORE_HOME_DISTRICT ? zones[0] : zones[1] ?? zones[0];
  const selectedPayment = watch("payment");
  // Online payment state: errors from the API, and whether the gateway runs in sandbox.
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);
  const [sslcTestMode, setSslcTestMode] = useState(false);
  useEffect(() => {
    let active = true;
    void fetchPaymentMethods().then((result) => {
      if (active && result.ok) setSslcTestMode(result.data.some((m) => m.id === "sslcommerz" && m.testMode === true));
    });
    return () => {
      active = false;
    };
  }, []);

  if (!cart.ready) {
    return <div className="h-96 animate-pulse rounded-2xl bg-muted" aria-busy="true" />;
  }

  if (placed) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-border bg-card p-8 text-center sm:p-12">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" aria-hidden="true" />
        <h1 className="mt-5 text-2xl font-bold tracking-tight sm:text-3xl">Thank you, your order is placed</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Order <span className="font-mono font-semibold text-foreground">{placed.orderNumber}</span> for{" "}
          <span className="font-semibold tabular-nums text-foreground">{formatPrice(placed.total, currency)}</span>.
          {" Please keep the cash ready and pay the courier on delivery."}
        </p>
        {basePath && <p className="mt-2 text-xs text-muted-foreground">Demo mode: this order is not saved anywhere.</p>}
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link href={shoppingHref} className="btn-brand">Continue shopping</Link>
          <Link href={basePath ? `${basePath}/admin/orders` : `/track?order=${encodeURIComponent(placed.orderNumber)}`} className="btn-ghost">{basePath ? "View in admin" : "Track order"}</Link>
        </div>
      </div>
    );
  }

  if (cart.lines.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-3xl border border-dashed border-border px-6 py-16 text-center">
        <p className="text-lg font-semibold">Your cart is empty</p>
        <p className="mt-1 text-sm text-muted-foreground">Add products before checking out.</p>
        <Link href={shoppingHref} className="btn-brand mt-6">Browse products</Link>
      </div>
    );
  }

  const baseShipping = shippingFor(zone, cart.subtotalMinor);
  const cartLines: CartLine[] = cart.lines.map((line) => ({
    productId: line.product.id,
    name: line.product.name,
    categoryName: line.product.category ?? "",
    unitMinor: line.product.priceMinor,
    quantity: line.quantity
  }));
  // The same engine the admin preview uses. The API must repeat this check when it saves the order.
  const evaluation = applied ? evaluateCoupon(applied, cartLines, baseShipping, appliedOn, currency) : null;
  const freeShipping = evaluation?.valid === true && evaluation.freeShipping;
  const discount = evaluation?.valid && !evaluation.freeShipping ? evaluation.discountMinor : 0;
  const shipping = freeShipping ? 0 : baseShipping;
  const total = cart.subtotalMinor - discount + shipping;

  async function applyCoupon() {
    const code = couponInput.trim().toUpperCase();
    if (!code) return setCouponError("Enter a coupon code.");
    if (!basePath) {
      const result = await apiPost<{ coupon: { id: string }; discountMinor: number }>("/api/coupons/apply", { code, subtotalMinor: cart.subtotalMinor });
      if (!result.ok) { setCouponError(result.message); return; }
      setApplied({ id: result.data.coupon.id, code, description: "", kind: "fixed", value: result.data.discountMinor, minOrderMinor: 0, buyQty: 0, getQty: 0, scope: { type: "all" }, usageLimit: null, usedCount: 0, expiresAt: null, active: true });
      setAppliedOn(todayIso()); setCouponError(null); return;
    }
    const match = coupons.find((c) => c.code === code);
    if (!match) return setCouponError("This coupon is not valid.");
    const today = todayIso();
    const result = evaluateCoupon(match, cartLines, baseShipping, today, currency);
    if (!result.valid) return setCouponError(result.reason);
    setApplied(match);
    setAppliedOn(today);
    setCouponError(null);
  }

  async function onSubmit(values: CheckoutValues) {
    setPaymentError(null);
    // The lists only offer covered areas; this also catches a change made while the form was open.
    if (!countryCodes.includes(values.country)) {
      setError("country", { message: "We do not deliver to this country." });
      return;
    }
    if (values.country === "BD" && !covered.covers(values.division, values.district, values.upazila)) {
      setError("upazila", { message: "Sorry, we do not deliver to this area yet." });
      return;
    }

    if (values.payment === "sslcommerz") {
      // The API creates the order, prices it from the catalogue and opens an SSLCommerz session.
      const isBdAddress = values.country === "BD";
      const result = await startSslcommerzCheckout({
        couponCode: evaluation?.valid ? applied?.code : undefined,
        items: cart.lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
        customer: {
          name: values.fullName,
          email: values.email,
          phone: toE164(values.phone, values.phoneCountry) ?? values.phone
        },
        shippingAddress: {
          street: [values.area, values.postOffice ? `P.O. ${values.postOffice}` : "", isBdAddress ? values.upazila : ""].filter(Boolean).join(", "),
          city: isBdAddress ? values.district : values.city,
          postalCode: values.postalCode || undefined,
          country: countryName(values.country)
        }
      });
      if (!result.ok) {
        setPaymentError(result.message);
        return;
      }
      // Keep the cart until the payment is confirmed; the shopper may come back and retry.
      setRedirecting(true);
      window.location.assign(result.url);
      return;
    }

    if (!basePath) {
      const result = await placeCodOrder({
        items: cart.lines.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
        couponCode: evaluation?.valid ? applied?.code : undefined,
        customer: { name: values.fullName, email: values.email, phone: toE164(values.phone, values.phoneCountry) ?? values.phone },
        shippingAddress: {
          street: [values.area, values.postOffice ? `P.O. ${values.postOffice}` : "", isBd ? values.upazila : ""].filter(Boolean).join(", "),
          city: isBd ? values.district : values.city, postalCode: values.postalCode || undefined, country: countryName(values.country)
        }
      });
      if (!result.ok) { setPaymentError(result.message); return; }
      setPlaced({ orderNumber: result.data.orderNumber, total: result.data.totalMinor, payment: values.payment });
      cart.clear(); return;
    }
    const orderNumber = `DEMO-${Date.now().toString(36).toUpperCase().slice(-6)}`;
    setPlaced({ orderNumber, total, payment: values.payment });
    cart.clear();
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem]">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
        <section aria-labelledby="contact" className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="contact" className="font-semibold">Contact and delivery</h2>
            <p className="text-xs text-muted-foreground">
              <span className="text-destructive" aria-hidden="true">*</span> Required
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" required error={errors.fullName?.message} className="sm:col-span-2">
              <input {...register("fullName")} autoComplete="name" placeholder="e.g. Nusrat Jahan" required aria-required="true" className={FIELD} aria-invalid={!!errors.fullName} />
            </Field>
            <Field label="Email" required error={errors.email?.message}>
              <input
                {...register("email")}
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={EMAIL_MAX_LENGTH}
                placeholder="you@example.com"
                required
                aria-required="true"
                aria-describedby={emailSuggestion ? "email-suggestion" : undefined}
                className={FIELD}
                aria-invalid={!!errors.email}
              />
              {emailSuggestion && (
                <span id="email-suggestion" role="status" className="block text-xs text-amber-700">
                  Did you mean{" "}
                  <button
                    type="button"
                    onClick={() => setValue("email", emailSuggestion, { shouldValidate: true, shouldDirty: true })}
                    className="font-semibold underline underline-offset-2 hover:text-amber-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {emailSuggestion}
                  </button>
                  ?
                </span>
              )}
            </Field>
            <Field label="Phone number" required error={errors.phone?.message ?? errors.phoneCountry?.message} htmlFor="checkout-phone">
              <div className="flex gap-2">
                <Controller
                  control={control}
                  name="phoneCountry"
                  render={({ field }) => (
                    <SelectField
                      name={field.name}
                      value={field.value}
                      onChange={(next) => {
                        field.onChange(next);
                        // Re-check the number against the new country's rules.
                        if (getValues("phone")) void trigger("phone");
                      }}
                      onBlur={field.onBlur}
                      placeholder="Code"
                      ariaLabel="Country code"
                      options={DIAL_OPTIONS}
                      displayValue={DIAL_OPTIONS.find((option) => option.value === field.value)?.short}
                      invalid={!!errors.phoneCountry}
                      className="w-[6.75rem] shrink-0 tabular-nums"
                      menuClassName="w-72"
                    />
                  )}
                />
                <input
                  id="checkout-phone"
                  {...register("phone", {
                    // Bangla digits become 0-9 (the validator only reads those); other characters are dropped.
                    // The country code is shown beside the box, so the leading trunk "0" (017... -> 17...)
                    // and a typed or pasted country code (+880 / 880) are removed.
                    onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                      const dial = getCountryDialCode(getValues("phoneCountry"));
                      let cleaned = event.target.value
                        .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6))
                        .replace(/[^0-9+ ()-]/g, "")
                        .trimStart();
                      if (dial) cleaned = cleaned.replace(new RegExp(`^\\+?${dial}[\\s-]*`), "");
                      cleaned = cleaned.replace(/^\+/, "");
                      if (!KEEPS_LEADING_ZERO.has(getValues("phoneCountry"))) cleaned = cleaned.replace(/^0+/, "");
                      if (cleaned !== event.target.value) setValue("phone", cleaned, { shouldDirty: true });
                    }
                  })}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel-national"
                  placeholder={phoneCountry === "BD" ? "1712-345678" : "Phone number"}
                  required
                  aria-required="true"
                  className={`${FIELD} min-w-0 flex-1`}
                  aria-invalid={!!errors.phone}
                />
              </div>
            </Field>
            {/* Separates contact details from the shipping address. */}
            <div className="mt-2 flex items-center gap-3 sm:col-span-2" role="presentation">
              <span className="h-px flex-1 bg-border" aria-hidden="true" />
              <span className="flex shrink-0 items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Shipping address
              </span>
              <span className="h-px flex-1 bg-border" aria-hidden="true" />
            </div>
            {coverageReady && countryCodes.length === 0 && (
              <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 sm:col-span-2" role="alert">
                We are not taking delivery orders right now. Please check back soon.
              </p>
            )}
            {coverageReady && countryCodes.includes("BD") && !covered.allOfBangladesh && (
              <p className="-mt-1 text-xs text-muted-foreground sm:col-span-2">
                We deliver to selected areas only. If you cannot find your area, we do not deliver there yet.
              </p>
            )}
            {/* Two columns from tablet up: Country | Division, then District | Upazila. One column on phones. */}
            <Field label="Country" required error={errors.country?.message}>
              <Controller
                control={control}
                name="country"
                render={({ field }) => (
                  <SelectField
                    name={field.name}
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next);
                      resetBelow("division", "district", "upazila");
                      // Follow the shipping country for the dial code until a number is typed.
                      if (!getValues("phone") && isSupportedPhoneCountry(next)) setValue("phoneCountry", next);
                    }}
                    onBlur={field.onBlur}
                    placeholder="Select country"
                    options={countryCodes.map((code) => ({ value: code, label: countryName(code) }))}
                    invalid={!!errors.country}
                    required
                  />
                )}
              />
            </Field>

            {isBd ? (
              <>
                <Field label="Division" required error={errors.division?.message}>
                  <Controller
                    control={control}
                    name="division"
                    render={({ field }) => (
                      <SelectField
                        name={field.name}
                        value={field.value}
                        onChange={(next) => {
                          field.onChange(next);
                          resetBelow("district", "upazila");
                        }}
                        onBlur={field.onBlur}
                        placeholder={"Select division"}
                        options={divisions.map((option) => ({ value: option, label: option }))}
                        disabled={false}
                        invalid={!!errors.division}
                        required
                      />
                    )}
                  />
                </Field>
                <Field label="District" required error={errors.district?.message}>
                  <Controller
                    control={control}
                    name="district"
                    render={({ field }) => (
                      <SelectField
                        name={field.name}
                        value={field.value}
                        onChange={(next) => {
                          field.onChange(next);
                          resetBelow("upazila");
                        }}
                        onBlur={field.onBlur}
                        placeholder={division ? "Select district" : "Choose a division first"}
                        options={districts.map((option) => ({ value: option, label: option }))}
                        disabled={!division}
                        invalid={!!errors.district}
                        required
                      />
                    )}
                  />
                </Field>
                <Field label="Upazila / thana" required error={errors.upazila?.message}>
                  <Controller
                    control={control}
                    name="upazila"
                    render={({ field }) => (
                      <SelectField
                        name={field.name}
                        value={field.value}
                        onChange={(next) => {
                          field.onChange(next);
                        }}
                        onBlur={field.onBlur}
                        placeholder={district ? "Select upazila / thana" : "Choose a district first"}
                        options={upazilas.map((option) => ({ value: option, label: option }))}
                        disabled={!district}
                        invalid={!!errors.upazila}
                        required
                      />
                    )}
                  />
                </Field>
              </>
            ) : (
              <>
                <Field label="State / region" required error={errors.region?.message}>
                  <input {...register("region")} autoComplete="address-level1" className={FIELD} aria-invalid={!!errors.region} />
                </Field>
                <Field label="City" required error={errors.city?.message}>
                  <input {...register("city")} autoComplete="address-level2" className={FIELD} aria-invalid={!!errors.city} />
                </Field>
              </>
            )}

            <Field label="Village / area" required error={errors.area?.message} className="sm:col-span-2">
              <input
                {...register("area")}
                autoComplete="street-address"
                placeholder="House, road, village or area"
                className={FIELD}
                aria-invalid={!!errors.area}
              />
            </Field>
            <Field label="Post office" error={errors.postOffice?.message}>
              <input
                {...register("postOffice", {
                  // Drop digits as they are typed or pasted, so only the name remains.
                  onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                    const cleaned = event.target.value.replace(/[0-9\u09E6-\u09EF]/g, "");
                    if (cleaned !== event.target.value) {
                      setValue("postOffice", cleaned, { shouldValidate: true, shouldDirty: true });
                    }
                  }
                })}
                type="text"
                inputMode="text"
                autoComplete="off"
                placeholder={isBd ? "e.g. Daulatkhan Bazar" : "Optional"}
                className={FIELD}
                aria-invalid={!!errors.postOffice}
              />
            </Field>
            <Field label="Postal code" error={errors.postalCode?.message}>
              <input
                {...register("postalCode", {
                  // Bangladesh: digits only (Bangla digits converted). Elsewhere: letters, digits, space, dash.
                  onChange: (event: React.ChangeEvent<HTMLInputElement>) => {
                    const raw = event.target.value.replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - 0x09e6));
                    const cleaned = isBd ? raw.replace(/[^0-9]/g, "").slice(0, 4) : raw.replace(/[^A-Za-z0-9 -]/g, "").toUpperCase();
                    if (cleaned !== event.target.value) setValue("postalCode", cleaned, { shouldDirty: true });
                  }
                })}
                inputMode={isBd ? "numeric" : "text"}
                maxLength={isBd ? 4 : 10}
                autoComplete="postal-code"
                placeholder={isBd ? "e.g. 1207" : "Optional"}
                className={FIELD}
                aria-invalid={!!errors.postalCode}
              />
            </Field>

            <ShippingAddressPreview
              lines={
                isBd
                  ? [
                      shipArea,
                      postOfficeLine,
                      [shipUpazila, district].filter(Boolean).join(", "),
                      [division, countryName(country)].filter(Boolean).join(", ")
                    ]
                  : [
                      shipArea,
                      postOfficeLine,
                      shipCity,
                      [shipRegion, countryName(country)].filter(Boolean).join(", ")
                    ]
              }
              name={shipName}
              phone={formatInternational(shipPhone ?? "", phoneCountry)}
              zoneLabel={zone ? `${isBd ? zone.name : "International"} · ${formatPrice(zone.flatRateMinor, currency)}, free over ${formatPrice(zone.freeOverMinor, currency)}` : null}
              international={!isBd}
            />
          </div>
        </section>

        <section aria-labelledby="payment" className="space-y-4 rounded-2xl border border-border bg-card p-5 sm:p-6">
          <h2 id="payment" className="font-semibold">Payment method</h2>

          <div className="grid gap-3" role="radiogroup" aria-labelledby="payment">
            {PAYMENT_OPTIONS.map((option) => {
              const isOnline = option.value === "sslcommerz";
              const selected = selectedPayment === option.value;
              return (
                <div
                  key={option.value}
                  className={`rounded-xl border transition-colors ${selected ? "border-primary bg-primary/5" : "border-border hover:border-primary/40"}`}
                >
                  <label className="flex cursor-pointer items-start gap-3 p-4 has-[:focus-visible]:rounded-xl has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                    <input
                      type="radio"
                      value={option.value}
                      {...register("payment", { onChange: () => setPaymentError(null) })}
                      className="mt-1 accent-[hsl(var(--primary))]"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        {option.label}
                        {isOnline && sslcTestMode && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                            Sandbox · test mode
                          </span>
                        )}
                      </span>
                      <span className="block text-xs text-muted-foreground">{option.description}</span>
                      {isOnline && (
                        // Every method SSLCommerz offers; the shopper picks one on its page.
                        <span className="mt-2.5 flex flex-wrap gap-1" aria-label="Accepted: bKash, Nagad, Rocket, Upay, Visa, Mastercard">
                          {SSLCOMMERZ_LOGOS.map((logo) => (
                            <PaymentLogo key={logo.value} method={logo.value} className="h-7 w-12" />
                          ))}
                        </span>
                      )}
                    </span>
                    {!isOnline && <PaymentLogo method="cod" />}
                  </label>

                  {isOnline && selected && (
                    <div className="space-y-2 border-t border-primary/20 px-4 pb-4 pt-3 text-xs leading-relaxed text-muted-foreground">
                      <p className="flex items-start gap-2">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                        <span>
                          After you place the order you will go to SSLCommerz&apos;s secure page to pay with bKash, Nagad, Rocket,
                          Upay, a card or internet banking. Never share your PIN or OTP with anyone, including our staff.
                        </span>
                      </p>
                      {sslcTestMode && (
                        <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
                          Test mode: payments go to the SSLCommerz sandbox and no real money is taken.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {errors.payment?.message && <p role="alert" className="text-xs text-destructive">{errors.payment.message}</p>}
        </section>

        {paymentError && (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/[0.04] px-4 py-3 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {paymentError} You can try again or choose cash on delivery.
            </span>
          </p>
        )}
        <button
          type="submit"
          disabled={isSubmitting || redirecting || (coverageReady && countryCodes.length === 0)}
          className="btn-brand w-full justify-center sm:w-auto disabled:opacity-60"
        >
          {isSubmitting || redirecting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
              {selectedPayment === "sslcommerz" ? "Opening SSLCommerz…" : "Placing order…"}
            </>
          ) : selectedPayment === "sslcommerz" ? (
            <>
              <Lock className="h-4 w-4" aria-hidden="true" />
              Pay {formatPrice(total, currency)} with SSLCommerz
            </>
          ) : (
            "Place order"
          )}
        </button>
      </form>

      <aside aria-label="Order summary" className="h-fit space-y-5 rounded-2xl border border-border bg-card p-6 lg:sticky lg:top-24">
        <h2 className="font-semibold">Order summary</h2>
        <ul className="space-y-3 text-sm">
          {cart.lines.map(({ product, quantity }) => (
            <li key={product.id} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-3">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                  <SafeImage src={product.imageUrl} alt="" className="h-full w-full" />
                </span>
                <span className="min-w-0 truncate text-muted-foreground">
                  {product.name} <span className="text-foreground">× {quantity}</span>
                </span>
              </span>
              <span className="shrink-0 tabular-nums">{formatPrice(product.priceMinor * quantity, product.currency)}</span>
            </li>
          ))}
        </ul>

        <div className="space-y-2">
          <label htmlFor="coupon" className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Tag className="h-3.5 w-3.5" aria-hidden="true" />
            Coupon code
          </label>
          <div className="flex gap-2">
            <input
              id="coupon"
              value={couponInput}
              onChange={(e) => setCouponInput(e.target.value)}
              className={`${FIELD} h-10 font-mono uppercase`}
              placeholder="Try WELCOME50"
            />
            <button type="button" onClick={applyCoupon} className="btn-ghost h-10 shrink-0 px-4">Apply</button>
          </div>
          {couponError && <p role="alert" className="text-xs text-destructive">{couponError}</p>}
          {applied && evaluation?.valid && (
            <p role="status" className="text-xs text-emerald-500">
              {applied.code} applied: {evaluation.summary}.
            </p>
          )}
          {applied && evaluation && !evaluation.valid && (
            <p role="alert" className="text-xs text-amber-600">{applied.code}: {evaluation.reason}</p>
          )}
        </div>

        <dl className="space-y-2 border-t border-border pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular-nums">{formatPrice(cart.subtotalMinor, currency)}</dd>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-emerald-500">
              <dt>Discount</dt>
              <dd className="tabular-nums">-{formatPrice(discount, currency)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Shipping</dt>
            <dd className="tabular-nums">{shipping === 0 ? "Free" : formatPrice(shipping, currency)}</dd>
          </div>
          <div className="flex justify-between border-t border-border pt-3 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{formatPrice(total, currency)}</dd>
          </div>
        </dl>
      </aside>
    </div>
  );
}

function Field({
  label,
  error,
  required = false,
  className = "",
  htmlFor,
  children
}: {
  label: string;
  error?: string;
  /** Shows a red asterisk. The field's own validation still decides what is accepted. */
  required?: boolean;
  className?: string;
  /** For fields with several controls: the label points at this id instead of wrapping them. */
  htmlFor?: string;
  children: React.ReactNode;
}) {
  const Wrapper = htmlFor ? "div" : "label";
  const LabelText = htmlFor ? "label" : "span";
  return (
    <Wrapper className={`block space-y-1.5 ${className}`}>
      <LabelText {...(htmlFor ? { htmlFor } : {})} className="block text-xs font-medium text-muted-foreground">
        {label}
        {required && (
          <>
            <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </LabelText>
      {children}
      {error && <span role="alert" className="block text-xs text-destructive">{error}</span>}
    </Wrapper>
  );
}

/**
 * Live preview of the shipping address, built from what the shopper selected and typed.
 * Shows only the parts filled in so far, so it grows as the form is completed.
 */
function ShippingAddressPreview({
  name,
  phone,
  lines,
  zoneLabel,
  international
}: {
  name?: string;
  phone?: string;
  lines: (string | undefined)[];
  zoneLabel: string | null;
  international: boolean;
}) {
  const addressLines = lines.map((line) => line?.trim()).filter((line): line is string => Boolean(line));
  const contact = [name?.trim(), phone?.trim()].filter(Boolean).join(" · ");
  // The last line is always at least the country, so it alone does not count as an address.
  const hasAddress = lines.slice(0, -1).some((line) => Boolean(line?.trim()));

  return (
    <div className="rounded-xl border border-dashed border-primary/30 bg-accent/40 p-4 sm:col-span-2" aria-live="polite">
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
        Shipping address
      </p>
      {hasAddress || contact ? (
        <address className="mt-2.5 min-w-0 space-y-1 text-sm not-italic leading-relaxed">
          {contact && <span className="block break-words font-semibold">{contact}</span>}
          {/* One flowing line that wraps on any screen; long words break instead of overflowing. */}
          <span className="block text-foreground/85 [overflow-wrap:anywhere]">
            {addressLines.map((line) => line.replace(/[\s,.]+$/, "")).join(", ")}
          </span>
        </address>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">Fill in the fields above to see where we will deliver.</p>
      )}
      {zoneLabel && (
        <p className="mt-3 border-t border-primary/15 pt-3 text-xs text-muted-foreground">
          Delivery zone: <span className="font-semibold text-foreground">{zoneLabel}</span>
          {international && <span className="block mt-1">We will confirm the international shipping charge by phone before dispatch.</span>}
        </p>
      )}
    </div>
  );
}
