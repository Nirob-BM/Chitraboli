import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { useCart } from "@/contexts/CartContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Link } from "react-router-dom";
import { PackageSearch, Sparkles, CheckCircle, Loader2, MessageCircle, Banknote, Copy, ChevronLeft, ChevronRight, User, CreditCard, ClipboardCheck } from "lucide-react";
import { formatOrderForWhatsApp } from "@/utils/orderNotification";
import { z } from "zod";
import bkashLogo from "@/assets/bkash-logo.png";
import nagadLogo from "@/assets/nagad-logo.svg";

import { safeStorage } from "@/lib/safeStorage";
import { isValidPhone } from "@/lib/commerce";
import { readCheckoutIssue } from "@/lib/checkoutResponse";

const CHECKOUT_STORAGE_KEY = "chitraboli-checkout-progress";

// Order item validation schema (for reference - actual validation done server-side)
const OrderItemSchema = z.object({
  product_id: z.string().min(1),
  quantity: z.number().int().positive(),
});

const CustomerDetailsSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100, "Name is too long"),
  email: z.string().trim().email("Please enter a valid email address").max(254),
  phone: z.string().refine(isValidPhone, "Enter a valid phone number with 10–15 digits"),
  address: z.string().trim().min(10, "Please enter a complete address").max(500, "Address is too long"),
});

type PaymentFlow = "gateway" | "manual";

interface CheckoutProgress {
  formData: { name: string; email: string; phone: string; address: string };
  paymentMethod: "cod" | "bkash" | "nagad";
  transactionId: string;
  currentStep: number;
  savedAt: number;
}

interface CheckoutModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type Step = 0 | 1 | 2;

const STEPS = [
  { label: "Details", icon: User },
  { label: "Payment", icon: CreditCard },
  { label: "Confirm", icon: ClipboardCheck },
];

const PROGRESS_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

export const CheckoutModal = ({ open, onOpenChange }: CheckoutModalProps) => {
  const { items, totalPrice, clearCart, setIsOpen } = useCart();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState<Step>(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<{ number: string; total: number; phone: string } | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    address: "",
  });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "bkash" | "nagad">("cod");
  const [transactionId, setTransactionId] = useState("");
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);
  const [hasRestoredProgress, setHasRestoredProgress] = useState(false);
  const [paymentFlow, setPaymentFlow] = useState<PaymentFlow>("gateway");
  const [gatewayAvailable, setGatewayAvailable] = useState<boolean | null>(null);
  const [checkingGateway, setCheckingGateway] = useState(false);
  const [gatewayError, setGatewayError] = useState(false);
  const [gatewayRetry, setGatewayRetry] = useState(0);
  const [quoteTotal, setQuoteTotal] = useState<number | null>(null);
  const [quoteError, setQuoteError] = useState("");
  const [quoteRetry, setQuoteRetry] = useState(0);
  const [quoting, setQuoting] = useState(false);
  const checkoutKey = useRef(crypto.randomUUID());
  const checkoutToken = useRef(crypto.randomUUID() + crypto.randomUUID());
  const submitLock = useRef(false);
  const pendingOrder = useRef<{ id: string; number: string } | null>(null);
  const payableTotal = quoteTotal ?? totalPrice;
  useEffect(() => {
    if (!open || orderPlaced || !items.length) return;
    let cancelled = false;
    setQuoting(true); setQuoteError(""); setQuoteTotal(null);
    supabase.functions.invoke("create-order", {body:{quote:true,items:items.map(i=>({product_id:i.product_id,quantity:i.quantity}))}}).then(async ({data,error})=>{
      if(cancelled)return;
      if(error || !data?.success) {const issue=await readCheckoutIssue(data,error);if(!cancelled)setQuoteError(issue.error || "Could not check current prices and stock. Please try again.");return;}
      setQuoteTotal(Number(data.total_amount));
    }).catch(()=>{if(!cancelled)setQuoteError("Could not check current prices and stock.");}).finally(()=>{if(!cancelled)setQuoting(false);});
    return ()=>{cancelled=true;};
  },[open,items,orderPlaced,quoteRetry]);

  const isMobileBanking = paymentMethod === "bkash" || paymentMethod === "nagad";

  // Ask the backend whether the selected wallet's automatic checkout is connected.
  // If it isn't, the manual "send money + paste transaction ID" flow is used.
  useEffect(() => {
    if (!open || !isMobileBanking) return;
    let cancelled = false;
    setCheckingGateway(true);
    setGatewayError(false);
    setGatewayAvailable(null);
    supabase.functions
      .invoke("payment-initiate", { body: { check: true, provider: paymentMethod } })
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || typeof data?.configured !== "boolean") {setGatewayError(true);return;}
        const available = data.configured === true;
        setGatewayAvailable(available);
        setPaymentFlow(available ? "gateway" : "manual");
      })
      .catch(() => {
        if (cancelled) return;
        setGatewayError(true);
      })
      .finally(() => {
        if (!cancelled) setCheckingGateway(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, isMobileBanking, paymentMethod, gatewayRetry]);

  const PAYMENT_NUMBER = "01308697630";

  useEffect(() => { safeStorage.remove(CHECKOUT_STORAGE_KEY); }, []);

  // Tab-only progress expires after 30 minutes.
  useEffect(() => {
    if (open && !hasRestoredProgress) {
      try {
        const saved = safeStorage.get(CHECKOUT_STORAGE_KEY, true);
        if (saved) {
          const progress: CheckoutProgress = JSON.parse(saved);
          const isExpired = Date.now() - progress.savedAt > PROGRESS_EXPIRY_MS;

          if (!isExpired) {
            setFormData(progress.formData);
            setPaymentMethod(progress.paymentMethod);
            setTransactionId(progress.transactionId);
            setCurrentStep(0);
            toast({
              title: "Progress restored",
              description: "Your checkout progress has been restored.",
            });
          } else {
            safeStorage.remove(CHECKOUT_STORAGE_KEY, true);
          }
        }
      } catch (e) {

        safeStorage.remove(CHECKOUT_STORAGE_KEY, true);
      }
      setHasRestoredProgress(true);
    }
  }, [open, hasRestoredProgress, toast]);

  // Save progress whenever form data changes
  const saveProgress = useCallback(() => {
    const progress: CheckoutProgress = {
      formData,
      paymentMethod,
      transactionId,
      currentStep,
      savedAt: Date.now(),
    };
    try {
      safeStorage.set(CHECKOUT_STORAGE_KEY, JSON.stringify(progress), true);
    } catch (e) {

    }
  }, [formData, paymentMethod, transactionId, currentStep]);

  useEffect(() => {
    if (open && hasRestoredProgress && !orderPlaced) {
      saveProgress();
    }
  }, [open, formData, paymentMethod, transactionId, currentStep, hasRestoredProgress, orderPlaced, saveProgress]);

  const clearProgress = useCallback(() => {
    safeStorage.remove(CHECKOUT_STORAGE_KEY, true);
  }, []);

  // Validate current step
  const validateStep = (step: Step): boolean => {
    if (step === 0) {
      const result = CustomerDetailsSchema.safeParse(formData);
      if (!result.success) {
        const errors: Record<string, string> = {};
        result.error.issues.forEach((err) => {
          if (err.path[0]) {
            errors[err.path[0] as string] = err.message;
          }
        });
        setFieldErrors(errors);
        return false;
      }
      setFieldErrors({});
      return true;
    }
    if (step === 1) {
      if (isMobileBanking && (checkingGateway || gatewayError || gatewayAvailable === null)) return false;
      if (quoting || quoteTotal === null || quoteError) return false;
      if (isMobileBanking && paymentFlow === "manual" && !transactionId.trim()) {
        setFieldErrors({ transactionId: "Transaction ID is required for mobile banking" });
        return false;
      }
      setFieldErrors({});
      return true;
    }
    return true;
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, 2) as Step);
    }
  };

  const handleBack = () => {
    setCurrentStep((prev) => Math.max(prev - 1, 0) as Step);
    setFieldErrors({});
  };

  const handleSubmit = async () => {
    if (submitLock.current || !validateStep(0) || !validateStep(1) || !items.length) return;
    submitLock.current = true;

    setIsSubmitting(true);

    try {
      const sessionId = safeStorage.get("chitraboli-session") || "";

      // Send only product IDs and quantities - prices will be validated server-side
      const orderItems = items.map(item => ({
        product_id: item.product_id,
        quantity: item.quantity,
      }));

      // Use edge function for secure order creation with server-side price validation
      const { data: response, error } = await supabase.functions.invoke("create-order", {
        body: {
          items: orderItems,
          checkout_key: checkoutKey.current,
          checkout_token: checkoutToken.current,
          expected_total: payableTotal,
          customer_details: {
            name: formData.name,
            email: formData.email,
            phone: formData.phone,
            address: formData.address,
          },
          payment_method: paymentMethod,
          transaction_id:
            paymentMethod !== "cod" && paymentFlow === "manual" ? transactionId.trim() : undefined,
          payment_flow: isMobileBanking ? paymentFlow : "manual",
          session_id: sessionId,
        },
      });

      if (error || !response?.success || !response?.order) {
        const detail = await readCheckoutIssue(response, error);
        if(typeof detail.total_amount === "number") {setQuoteTotal(detail.total_amount);setCurrentStep(1);}
        if(detail.code === "INSUFFICIENT_STOCK" || /stock|sold out/i.test(detail.error || "")) {
          setQuoteTotal(null);
          setQuoteError(detail.error || "Please review your cart stock.");
          setCurrentStep(0);
          return;
        }
        throw new Error(detail.error || "Failed to create order");
      }

      const orderData = response.order;
      const displayOrderId: string = orderData.order_number || orderData.id;
      pendingOrder.current = {id:orderData.id,number:displayOrderId};
      safeStorage.set("chitraboli-payment-order",JSON.stringify({id:orderData.id,number:displayOrderId,token:checkoutToken.current,provider:paymentMethod}),true);

      // Automatic wallet payment: hand the customer over to the bKash/Nagad
      // checkout. The gateway redirects back to /payment/return once done.
      if (isMobileBanking && paymentFlow === "gateway") {
        const { data: payment, error: paymentError } = await supabase.functions.invoke(
          "payment-initiate",
          {
            body: {
              order_id: orderData.id,
              provider: paymentMethod,
              checkout_token: checkoutToken.current,
              return_origin: window.location.origin,
            },
          }
        );

        if (paymentError || !payment?.redirect_url) {
          throw new Error(payment?.error || "Could not open the payment page. Please try again.");
        }

        clearProgress();
        window.location.href = payment.redirect_url as string;
        return;
      }

      // Use server-validated total amount for WhatsApp message
      const serverTotalAmount = orderData.total_amount;
      const serverItems = orderData.items || items.map(item => ({
        name: item.product_name,
        price: item.product_price,
        quantity: item.quantity
      }));

      const message = formatOrderForWhatsApp({
        orderId: displayOrderId,
        customerName: formData.name,
        customerEmail: formData.email,
        customerPhone: formData.phone,
        customerAddress: formData.address,
        items: serverItems.map((item: { product_name?: string; name?: string; product_price?: number; price?: number; quantity: number }) => ({
          name: item.product_name || item.name || '',
          price: item.product_price || item.price || 0,
          quantity: item.quantity
        })),
        totalAmount: serverTotalAmount
      });
      const encodedMessage = encodeURIComponent(message);
      setWhatsappUrl(`https://wa.me/8801308697630?text=${encodedMessage}`);

      setPlacedOrder({ number: displayOrderId, total: Number(orderData.total_amount) || 0, phone: formData.phone });
      setOrderPlaced(true);
      await clearCart();
      clearProgress();

      toast({
        title: "অর্ডার সফল হয়েছে! ✨",
        description: "আমরা শীঘ্রই আপনার সাথে যোগাযোগ করব।",
      });
    } catch (error) {

      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to place order. Please try again.",
        variant: "destructive",
      });
    } finally {
      submitLock.current = false;
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    onOpenChange(false);
    setOrderPlaced(false);
    setPlacedOrder(null);
    setWhatsappUrl(null);
    setTransactionId("");
    setPaymentMethod("cod");
    setFormData({ name: "", email: "", phone: "", address: "" });
    setCurrentStep(0);
    setFieldErrors({});
    setHasRestoredProgress(false);
    clearProgress();
    checkoutKey.current = crypto.randomUUID();
    checkoutToken.current = crypto.randomUUID() + crypto.randomUUID();
    pendingOrder.current = null;
  };

  const copyToClipboard = async (text: string) => {
    try { await navigator.clipboard.writeText(text); } catch { toast({title:"Could not copy",description:"Please select and copy the number.",variant:"destructive"}); return; }
    toast({
      title: "Copied!",
      description: "Number copied to clipboard",
    });
  };

  const paymentMethodLabel = useMemo(() => {
    switch (paymentMethod) {
      case "bkash": return "bKash";
      case "nagad": return "Nagad";
      default: return "Cash on Delivery";
    }
  }, [paymentMethod]);

  // Order success view
  if (orderPlaced) {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="bg-card border-gold/20 max-w-md">
          <DialogHeader>
            <DialogTitle className="sr-only">Order Confirmed</DialogTitle>
            <DialogDescription className="sr-only">Your order has been placed successfully</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <div className="relative mb-5">
              <span className="absolute inset-0 rounded-full bg-gold/30 animate-ping motion-reduce:animate-none" aria-hidden="true" />
              <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-gold to-gold/60 flex items-center justify-center shadow-lg animate-scale-in">
                <CheckCircle className="w-11 h-11 text-background" strokeWidth={2.5} />
              </div>
              <Sparkles className="absolute -top-2 -right-3 w-5 h-5 text-gold animate-pulse" aria-hidden="true" />
              <Sparkles className="absolute -bottom-1 -left-4 w-4 h-4 text-gold/70 animate-pulse" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl text-foreground mb-1 animate-fade-in">Order Confirmed!</h2>
            <p className="text-muted-foreground mb-5 animate-fade-in">
              Thank you for your order. We'll reach out to you soon.
            </p>
            {placedOrder && (
              <div className="w-full rounded-xl border border-gold/30 bg-gold/5 p-4 mb-5 animate-fade-up">
                <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Your Order ID</p>
                <div className="flex items-center justify-center gap-2">
                  <span className="font-mono text-xl sm:text-2xl font-bold text-gold tracking-wider" data-testid="order-number">
                    {placedOrder.number}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Copy order ID"
                    onClick={() => copyToClipboard(placedOrder.number)}
                  >
                    <Copy className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Total ৳{placedOrder.total.toLocaleString()} · Save this ID to track your order with your phone number.
                </p>
              </div>
            )}
            {placedOrder && (
              <Button asChild className="w-full mb-3 bg-gold text-background hover:bg-gold/90">
                <Link
                  to={`/track-order?id=${encodeURIComponent(placedOrder.number)}&phone=${encodeURIComponent(placedOrder.phone)}`}
                  onClick={handleClose}
                >
                  <PackageSearch className="w-4 h-4 mr-2" />
                  Track My Order
                </Link>
              </Button>
            )}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground px-6 py-3 rounded-lg transition-colors"
              >
                <MessageCircle className="w-5 h-5" />
                Send Order via WhatsApp
              </a>
            )}
            <Button variant="ghost" className="mt-4" onClick={handleClose}>
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next && !isSubmitting) handleClose(); }}>
      <DialogContent className="bg-card border-gold/20 max-w-lg max-h-[calc(100dvh-2rem)] overflow-y-auto p-0">
        <DialogHeader className="p-4 pb-0 sm:p-6 sm:pb-0">
          <DialogTitle className="font-display text-xl sm:text-2xl text-foreground">Checkout</DialogTitle>
          <DialogDescription className="text-sm">Delivery details, payment and order confirmation</DialogDescription>
        </DialogHeader>

        {/* Stepper */}
        <div className="px-4 sm:px-6 pt-4">
          <div className="flex items-center justify-between mb-6">
            {STEPS.map((step, index) => {
              const StepIcon = step.icon;
              const isActive = index === currentStep;
              const isCompleted = index < currentStep;

              return (
                <div key={step.label} className="flex items-center flex-1">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center transition-all duration-300 ${
                        isCompleted
                          ? "bg-primary text-primary-foreground"
                          : isActive
                          ? "bg-gold text-background"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle className="w-5 h-5 sm:w-6 sm:h-6" />
                      ) : (
                        <StepIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                      )}
                    </div>
                    <span
                      className={`text-xs sm:text-sm mt-1.5 font-medium transition-colors ${
                        isActive ? "text-gold" : isCompleted ? "text-primary" : "text-muted-foreground"
                      }`}
                    >
                      {step.label}
                    </span>
                  </div>
                  {index < STEPS.length - 1 && (
                    <div
                      className={`flex-1 h-0.5 mx-2 sm:mx-3 transition-colors ${
                        index < currentStep ? "bg-primary" : "bg-muted"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="px-4 pb-4 sm:px-6 sm:pb-6">
          {quoting && <p role="status" className="text-sm text-muted-foreground mb-4">Checking prices and stock…</p>}
          {quoteError && <div className="mb-4 space-y-3">
            <p role="alert" className="text-sm text-destructive">{quoteError}</p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => { onOpenChange(false); setIsOpen(true); }}>Review Cart</Button>
              <Button type="button" variant="ghost" disabled={quoting} onClick={() => setQuoteRetry(value => value + 1)}>Check Again</Button>
            </div>
          </div>}
          <p className="text-sm text-muted-foreground mb-4">Delivery charge: not included in the product total; confirmed before dispatch.</p>
          {pendingOrder.current && <p className="text-sm text-muted-foreground mb-4">Order {pendingOrder.current.number} is saved. Retry payment for this same order.</p>}
          {/* Step 1: Customer Details */}
          {currentStep === 0 && (
            <div className="space-y-4 animate-fade-in">
              <div className="space-y-1.5">
                <Label htmlFor="checkout-name" className="text-sm font-medium text-foreground">Full Name *</Label>
                <Input
                  id="checkout-name"
                  autoComplete="name"
                  aria-invalid={!!fieldErrors.name}
                  value={formData.name}
                  onChange={(e) => {
                    setFormData({ ...formData, name: e.target.value });
                    if (fieldErrors.name) setFieldErrors({ ...fieldErrors, name: "" });
                  }}
                  className={`bg-background border-gold/20 focus:border-gold ${fieldErrors.name ? "border-destructive" : ""}`}
                  placeholder="Enter your full name"
                />
                {fieldErrors.name && <p className="text-xs text-destructive">{fieldErrors.name}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="checkout-email" className="text-sm font-medium text-foreground">Email *</Label>
                <Input
                  type="email"
                  id="checkout-email"
                  autoComplete="email"
                  aria-invalid={!!fieldErrors.email}
                  value={formData.email}
                  onChange={(e) => {
                    setFormData({ ...formData, email: e.target.value });
                    if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: "" });
                  }}
                  className={`bg-background border-gold/20 focus:border-gold ${fieldErrors.email ? "border-destructive" : ""}`}
                  placeholder="Enter your email"
                />
                {fieldErrors.email && <p className="text-xs text-destructive">{fieldErrors.email}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="checkout-phone" className="text-sm font-medium text-foreground">Phone Number *</Label>
                <Input
                  id="checkout-phone"
                  autoComplete="tel"
                  aria-invalid={!!fieldErrors.phone}
                  type="tel" inputMode="tel"
                  value={formData.phone}
                  onChange={(e) => {
                    setFormData({ ...formData, phone: e.target.value });
                    if (fieldErrors.phone) setFieldErrors({ ...fieldErrors, phone: "" });
                  }}
                  className={`bg-background border-gold/20 focus:border-gold ${fieldErrors.phone ? "border-destructive" : ""}`}
                  placeholder="01XXXXXXXXX"
                />
                {fieldErrors.phone && <p className="text-xs text-destructive">{fieldErrors.phone}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="checkout-address" className="text-sm font-medium text-foreground">Delivery Address *</Label>
                <Textarea
                  id="checkout-address"
                  autoComplete="street-address"
                  aria-invalid={!!fieldErrors.address}
                  value={formData.address}
                  onChange={(e) => {
                    setFormData({ ...formData, address: e.target.value });
                    if (fieldErrors.address) setFieldErrors({ ...fieldErrors, address: "" });
                  }}
                  className={`bg-background border-gold/20 focus:border-gold min-h-[80px] ${fieldErrors.address ? "border-destructive" : ""}`}
                  placeholder="House, Street, Area, City"
                />
                {fieldErrors.address && <p className="text-xs text-destructive">{fieldErrors.address}</p>}
              </div>
            </div>
          )}

          {/* Step 2: Payment Method */}
          {currentStep === 1 && (
            <div className="space-y-4 animate-fade-in">
              <RadioGroup
                value={paymentMethod}
                onValueChange={(value) => {
                  setPaymentMethod(value as "cod" | "bkash" | "nagad");
                  setFieldErrors({});
                }}
                disabled={!!pendingOrder.current}
                className="space-y-3"
              >
                {/* Cash on Delivery */}
                <div className={`flex items-center space-x-3 p-3 rounded-lg border transition-all ${
                  paymentMethod === "cod" ? "border-gold bg-gold/5" : "border-gold/20 hover:border-gold/40"
                }`}>
                  <RadioGroupItem value="cod" id="cod" />
                  <Label htmlFor="cod" className="flex items-center gap-3 cursor-pointer flex-1">
                    <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                      <Banknote className="w-6 h-6 text-primary" />
                    </div>
                    <span className="font-medium">Cash on Delivery</span>
                  </Label>
                </div>

                {/* bKash */}
                <div className={`flex items-center space-x-3 p-3 rounded-lg border transition-all ${
                  paymentMethod === "bkash" ? "border-payment-bkash bg-payment-bkash/5" : "border-gold/20 hover:border-gold/40"
                }`}>
                  <RadioGroupItem value="bkash" id="bkash" />
                  <Label htmlFor="bkash" className="flex items-center gap-3 cursor-pointer flex-1">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-payment-bkash flex items-center justify-center p-1">
                      <img src={bkashLogo} alt="bKash" className="w-full h-full object-contain" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-medium text-payment-bkash">bKash</span>
                      <span className="text-xs text-muted-foreground">Mobile Banking</span>
                    </div>
                  </Label>
                </div>

                {/* Nagad */}
                <div className={`flex items-center space-x-3 p-3 rounded-lg border transition-all ${
                  paymentMethod === "nagad" ? "border-payment-nagad bg-payment-nagad/5" : "border-gold/20 hover:border-gold/40"
                }`}>
                  <RadioGroupItem value="nagad" id="nagad" />
                  <Label htmlFor="nagad" className="flex items-center gap-3 cursor-pointer flex-1">
                    <div className="w-10 h-10 rounded-lg overflow-hidden bg-payment-surface flex items-center justify-center p-1">
                      <img src={nagadLogo} alt="Nagad" className="w-full h-full object-contain" />
                    </div>
                    <div className="flex flex-col">
                      <span className="font-medium text-payment-nagad">Nagad</span>
                      <span className="text-xs text-muted-foreground">Digital Banking</span>
                    </div>
                  </Label>
                </div>
              </RadioGroup>

              {/* Mobile Banking Instructions */}
              {(paymentMethod === "bkash" || paymentMethod === "nagad") && (
                <div className={`p-4 rounded-lg border ${
                  paymentMethod === "bkash"
                    ? "bg-payment-bkash/5 border-payment-bkash/20"
                    : "bg-payment-nagad/5 border-payment-nagad/20"
                }`}>
                  <div className="flex items-center gap-2 mb-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden p-1 ${
                      paymentMethod === "bkash" ? "bg-payment-bkash" : "bg-payment-surface"
                    }`}>
                      <img
                        src={paymentMethod === "bkash" ? bkashLogo : nagadLogo}
                        alt={paymentMethod === "bkash" ? "bKash" : "Nagad"}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <span className={`font-semibold ${
                      paymentMethod === "bkash" ? "text-payment-bkash" : "text-payment-nagad"
                    }`}>
                      {paymentMethod === "bkash" ? "bKash" : "Nagad"} Payment
                    </span>
                  </div>

                  {checkingGateway && (
                    <p className="text-sm text-muted-foreground flex items-center gap-2 mb-3">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Checking payment options...
                    </p>
                  )}

                  {gatewayError && <div role="alert" className="mb-3 text-sm text-destructive">Could not check payment availability. <Button type="button" variant="outline" onClick={()=>setGatewayRetry(v=>v+1)}>Retry</Button></div>}
                  {gatewayAvailable && (
                    <div className="flex flex-col sm:flex-row gap-2 mb-4">
                      <Button
                        type="button"
                        variant={paymentFlow === "gateway" ? "default" : "outline"}
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setPaymentFlow("gateway");
                          setFieldErrors({});
                        }}
                      >
                        Pay now in app
                      </Button>
                      <Button
                        type="button"
                        variant={paymentFlow === "manual" ? "default" : "outline"}
                        size="sm"
                        className="flex-1"
                        onClick={() => setPaymentFlow("manual")}
                      >
                        I'll send money myself
                      </Button>
                    </div>
                  )}

                  {!checkingGateway && !gatewayError && gatewayAvailable !== null && (paymentFlow === "gateway" ? (
                    <p className="text-sm text-muted-foreground">
                      After you confirm the order, you'll be taken to the secure{" "}
                      {paymentMethod === "bkash" ? "bKash" : "Nagad"} page to pay{" "}
                      <strong className={paymentMethod === "bkash" ? "text-payment-bkash" : "text-payment-nagad"}>
                        ৳{payableTotal.toLocaleString()}
                      </strong>
                      . Your payment is confirmed automatically — no transaction ID needed.
                    </p>
                  ) : (
                    <>
                      <ol className="text-sm text-muted-foreground space-y-1.5 list-decimal list-inside mb-4">
                        <li>Open your {paymentMethod === "bkash" ? "bKash" : "Nagad"} app</li>
                        <li>Select <strong>"Send Money"</strong></li>
                        <li>Send <strong className={paymentMethod === "bkash" ? "text-payment-bkash" : "text-payment-nagad"}>৳{payableTotal.toLocaleString()}</strong> to:</li>
                      </ol>

                      <div className={`flex items-center gap-2 p-3 rounded-lg border ${
                        paymentMethod === "bkash"
                          ? "bg-payment-bkash/10 border-payment-bkash/30"
                          : "bg-payment-nagad/10 border-payment-nagad/30"
                      }`}>
                        <span className={`font-mono font-bold text-lg flex-1 ${
                          paymentMethod === "bkash" ? "text-payment-bkash" : "text-payment-nagad"
                        }`}>
                          {PAYMENT_NUMBER}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => copyToClipboard(PAYMENT_NUMBER)}
                          className="h-11 px-3 hover:bg-background/50"
                        >
                          <Copy className="w-4 h-4 mr-1" />
                          Copy
                        </Button>
                      </div>

                      <div className="mt-4 space-y-1.5">
                        <Label htmlFor="checkout-transaction" className="text-sm font-medium text-foreground">Transaction ID *</Label>
                        <Input
                          id="checkout-transaction"
                          value={transactionId}
                          onChange={(e) => {
                            setTransactionId(e.target.value);
                            if (fieldErrors.transactionId) setFieldErrors({});
                          }}
                          className={`bg-background ${
                            paymentMethod === "bkash"
                              ? "border-payment-bkash/30 focus:border-payment-bkash"
                              : "border-payment-nagad/30 focus:border-payment-nagad"
                          } ${fieldErrors.transactionId ? "border-destructive" : ""}`}
                          placeholder="e.g., TXN123456789"
                        />
                        {fieldErrors.transactionId && <p className="text-xs text-destructive">{fieldErrors.transactionId}</p>}
                      </div>
                    </>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Step 3: Order Summary / Confirm */}
          {currentStep === 2 && (
            <div className="space-y-4 animate-fade-in">
              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <h3 className="font-semibold text-foreground">Customer Details</h3>
                <div className="text-sm space-y-1">
                  <p><span className="text-muted-foreground">Name:</span> {formData.name}</p>
                  <p><span className="text-muted-foreground">Email:</span> {formData.email}</p>
                  <p><span className="text-muted-foreground">Phone:</span> {formData.phone}</p>
                  <p><span className="text-muted-foreground">Address:</span> {formData.address}</p>
                </div>
              </div>

              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <h3 className="font-semibold text-foreground">Payment Method</h3>
                <div className="flex items-center gap-2">
                  {paymentMethod === "cod" ? (
                    <Banknote className="w-5 h-5 text-primary" />
                  ) : (
                    <img
                      src={paymentMethod === "bkash" ? bkashLogo : nagadLogo}
                      alt={paymentMethodLabel}
                      className="w-6 h-6 object-contain"
                    />
                  )}
                  <span className={`font-medium ${
                    paymentMethod === "bkash" ? "text-payment-bkash" :
                    paymentMethod === "nagad" ? "text-payment-nagad" : "text-primary"
                  }`}>
                    {paymentMethodLabel}
                  </span>
                </div>
                {isMobileBanking && paymentFlow === "gateway" ? (
                  <p className="text-sm text-muted-foreground">
                    You'll be taken to {paymentMethod === "bkash" ? "bKash" : "Nagad"} to pay after confirming.
                  </p>
                ) : transactionId ? (
                  <p className="text-sm"><span className="text-muted-foreground">Transaction ID:</span> {transactionId}</p>
                ) : null}
              </div>

              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <h3 className="font-semibold text-foreground">Order Items</h3>
                <div className="space-y-2 max-h-32 overflow-y-auto">
                  {items.map((item) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span>{item.product_name} × {item.quantity}</span>
                      <span className="text-gold">৳{(item.product_price * item.quantity).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
                <div className="border-t border-border pt-2 flex justify-between font-semibold">
                  <span>Total</span>
                  <span className="text-gold text-lg">৳{payableTotal.toLocaleString()}</span>
                </div>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="sticky bottom-0 flex gap-3 mt-6 py-4 bg-card border-t border-gold/20">
            {currentStep > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                className="flex-1 border-gold/30 hover:bg-gold/10"
              >
                <ChevronLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
            )}

            {currentStep < 2 ? (
              <Button
                type="button"
                onClick={handleNext}
                disabled={quoting || !!quoteError || (currentStep === 1 && isMobileBanking && (checkingGateway || gatewayError || gatewayAvailable === null))}
                className="flex-1 bg-gradient-to-r from-gold to-gold-light text-background hover:opacity-90"
              >
                Next
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting || quoting || !!quoteError || (isMobileBanking && (checkingGateway || gatewayError || gatewayAvailable === null))}
                className="flex-1 bg-gradient-to-r from-gold to-gold-light text-background hover:opacity-90"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {isMobileBanking && paymentFlow === "gateway" ? "Opening payment..." : "Placing Order..."}
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-4 h-4 mr-2" />
                    {isMobileBanking && paymentFlow === "gateway" ? "Confirm & Pay" : "Place Order"}
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
