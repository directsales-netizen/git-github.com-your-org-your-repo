import { NextResponse } from 'next/server';
import { requireCustomerSession } from '@/lib/customer/getSession';
import { removeFromWishlist } from '@/lib/customer/wishlist';

export async function DELETE(_request: Request, { params }: { params: Promise<{ productId: string }> }) {
  const { session, response } = await requireCustomerSession();
  if (!session) return response;

  const { productId } = await params;
  const deleted = await removeFromWishlist(session.sub, productId);
  if (!deleted) return NextResponse.json({ error: 'Product not found in wishlist.' }, { status: 404 });

  return NextResponse.json({ ok: true });
}
