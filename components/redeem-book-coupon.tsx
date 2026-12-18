"use client";

import { useActionState, useState, type FormEvent } from "react";
import Link from "next/link";
import { redeemBookCoupon, type RedeemCouponState } from "@/app/kitabu/actions";
import { useLanguage } from "@/components/language-provider";
import { betterAuthClient } from "@/lib/better-auth/client";

const initialState: RedeemCouponState = {};

export function RedeemBookCoupon({ bookId }: { bookId: string }) {
  const { en } = useLanguage();
  const [state, action, pending] = useActionState(redeemBookCoupon, initialState);
  const [authPending, setAuthPending] = useState(false);
  const [authError, setAuthError] = useState("");
  async function submitWithGuestSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setAuthError("");
    setAuthPending(true);
    try {
      const current = await betterAuthClient.getSession();
      if (!current.data?.user?.id) {
        const guest = await betterAuthClient.signIn.anonymous();
        if (guest.error || !guest.data?.user?.id) {
          throw new Error(guest.error?.message || (en ? "Unable to start a guest reading session." : "Imeshindikana kuanzisha kikao cha kusoma."));
        }
      }
      action(new FormData(form));
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : (en ? "Unable to start a guest session." : "Imeshindikana kuanzisha kikao cha muda."));
    } finally {
      setAuthPending(false);
    }
  }
  return <div className="coupon-redeem">
    <h3>{en ? "Do you have a coupon for this book?" : "Una coupon ya kitabu hiki?"}</h3>
    <p className="muted">{en ? "Enter the code sent by the seller after your payment was confirmed." : "Ingiza msimbo uliotumwa na muuzaji baada ya kuthibitisha malipo yako."}</p>
    <form onSubmit={submitWithGuestSession} className="coupon-redeem-form">
      <input type="hidden" name="book_id" value={bookId}/>
      <label htmlFor={"coupon-" + bookId}>{en ? "6-digit coupon" : "Coupon ya tarakimu 6"}</label>
      <input id={"coupon-" + bookId} name="coupon_code" placeholder="Ingiza tarakimu 6" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} minLength={6} autoComplete="one-time-code" aria-describedby={"coupon-hint-" + bookId} required/>
      <small id={"coupon-hint-" + bookId} className="coupon-code-hint">{en ? "Enter exactly 6 digits." : "Weka tarakimu 6 pekee."}</small>
      <button className="btn" disabled={pending || authPending}>{authPending ? (en ? "Preparing..." : "Inaandaa...") : pending ? (en ? "Verifying..." : "Inathibitisha...") : (en ? "Open book" : "Fungua kitabu")}</button>
    </form>
    {authError && <p className="message" role="alert">{authError}</p>}
    {state.error && <p className="message" role="status">{state.error} <Link href={"/ingia?next=" + encodeURIComponent("/kitabu/" + bookId)}>{en ? "Sign in here" : "Ingia hapa"}</Link>.</p>}
  </div>;
}
