import { NextResponse, type NextRequest } from 'next/server';
import { requireCustomerSession } from '@/lib/customer/getSession';
import { addToWishlist, getWishlistForEmail } from '@/lib/customer/wishlist';

export async function GET() {
  const { session, response } = await requireCustomerSession();
  if (!session) return response;

  const items = await getWishlistForEmail(session.sub);
  return NextResponse.json(items);
}

export async function POST(request: NextRequest) {
  const { session, response } = await requireCustomerSession();
  if (!session) return response;

  const body = (await request.json()) as { productId?: string };
  if (!body.productId) {
    return NextResponse.json({ error: 'productId is required.' }, { status: 400 });
  }

  // Email always comes from the verified session, never the request body —
  // a customer can only ever modify their own wishlist.
  await addToWishlist(session.sub, body.productId);
  return NextResponse.json({ ok: true }, { status: 201 });
}
