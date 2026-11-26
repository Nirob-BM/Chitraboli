import { Link } from "react-router-dom";
import { ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/contexts/CartContext";
import { materialFor, isBuyable, type ChatProduct } from "@/lib/chatAssistant";
import { Button } from "@/components/ui/button";

export const ChatProductCards = ({ products }: { products: ChatProduct[] }) => {
  const { addItem } = useCart();
  if (!products.length) return null;
  const add = async (p: ChatProduct) => {
    if (!isBuyable(p)) return;
    try {
      await addItem({ product_id: p.id, product_name: p.name, product_price: p.price, product_image: p.images?.[0] || p.image_url || "" });
    } catch {
      toast.error("Couldn't add to cart. Please try again.");
    }
  };
  return (
    <ul className="flex gap-2 overflow-x-auto snap-x snap-mandatory pb-2 -mx-1 px-1" aria-label="Suggested products">
      {products.map((p) => {
        const img = p.images?.[0] || p.image_url || "/placeholder.svg";
        const buyable = isBuyable(p);
        return (
          <li key={p.id} className="snap-start shrink-0 w-36 rounded-xl border border-gold/25 bg-background/60 overflow-hidden flex flex-col">
            <Link to={`/product/${p.slug || p.id}`} className="block aspect-square bg-muted">
              <img src={img} alt={p.name} loading="lazy" className="w-full h-full object-cover" />
            </Link>
            <div className="p-2 flex flex-col gap-0.5 flex-1">
              <Link to={`/product/${p.slug || p.id}`} className="text-xs font-display text-foreground line-clamp-2 hover:text-gold">{p.name}</Link>
              <span className="text-[10px] text-muted-foreground">{materialFor(p)}</span>
              <span className="text-sm text-gold font-semibold">৳{p.price.toLocaleString("en-BD")}</span>
              <Button
                type="button"
                onClick={() => add(p)}
                disabled={!buyable}
                className="mt-auto flex items-center justify-center gap-1 rounded-full bg-gradient-to-r from-purple-accent to-gold px-2 py-1.5 text-[11px] font-medium text-primary-foreground disabled:opacity-50"
              >
                <ShoppingBag className="w-3 h-3" aria-hidden="true" />
                {buyable ? "Add to Cart" : "Out of stock"}
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
};
