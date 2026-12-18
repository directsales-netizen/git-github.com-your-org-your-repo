import { globalSingleton } from '@/lib/globalStore';

interface WishlistEntry {
  email: string;
  productId: string;
  createdAt: string;
}

const WISHLIST = globalSingleton('customerWishlist', (): WishlistEntry[] => []);

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function getWishlistForEmail(email: string): Promise<{ productId: string }[]> {
  const normalized = normalizeEmail(email);
  return WISHLIST.filter((entry) => entry.email === normalized).map((entry) => ({ productId: entry.productId }));
}

export async function addToWishlist(email: string, productId: string): Promise<void> {
  const normalized = normalizeEmail(email);
  const exists = WISHLIST.some((entry) => entry.email === normalized && entry.productId === productId);
  if (exists) return;
  WISHLIST.push({ email: normalized, productId, createdAt: new Date().toISOString() });
}

export async function removeFromWishlist(email: string, productId: string): Promise<boolean> {
  const normalized = normalizeEmail(email);
  const index = WISHLIST.findIndex((entry) => entry.email === normalized && entry.productId === productId);
  if (index === -1) return false;
  WISHLIST.splice(index, 1);
  return true;
}
