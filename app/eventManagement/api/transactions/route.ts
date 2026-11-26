import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const API_URL = 'http://196.191.244.136:7012/api/VwEcommerceOrderView/dynamic?voucherDefinition=444&TrxTypeId=1990';

type RawTransaction = Record<string, unknown>;

type NormalizedTransaction = {
  id: string;
  customerName: string;
  customerContact: string;
  voucherCode: string;
  bookingDateTime: string;
  eventName: string;
  eventDateTime: string;
  eventOrganizer: string;
  organizerId: string;
  originConsigneeUnitId: string;
  originConsigneeUnitName: string;
  paymentPhone: string;
  paymentMethod: string;
  paymentReference: string;
  quantity: number;
  totalPrice: number;
  invitedToName: string;
  invitedContact: string;
  status: string;
  ticketType: string;
};

function buildSummary(transactions: NormalizedTransaction[]) {
  const totalRevenue = transactions.reduce((sum: number, transaction: NormalizedTransaction) => sum + (Number(transaction.totalPrice) || 0), 0);
  const totalBookings = transactions.reduce((sum: number, transaction: NormalizedTransaction) => sum + (Number(transaction.quantity) || 0), 0);
  const totalRedeemed = transactions
    .filter((transaction: NormalizedTransaction) => transaction.status === 'Redeemed')
    .reduce((sum: number, transaction: NormalizedTransaction) => sum + (Number(transaction.quantity) || 0), 0);
  const notRedeemed = totalBookings - totalRedeemed;

  return {
    totalRevenue,
    totalBookings,
    totalRedeemed,
    redeemedPercent: totalBookings > 0 ? Number(((totalRedeemed / totalBookings) * 100).toFixed(1)) : 0,
    notRedeemed,
    notRedeemedPercent: totalBookings > 0 ? Number((((totalBookings - totalRedeemed) / totalBookings) * 100).toFixed(1)) : 0,
  };
}

function extractArray(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];

  const record = payload as Record<string, unknown>;
  for (const key of ['data', 'result', 'items', 'value', 'transactions', 'records']) {
    const result = extractArray(record[key]);
    if (result.length) return result;
  }
  return [];
}

function normalizeTransactions(transactions: RawTransaction[]): NormalizedTransaction[] {
  return transactions.map((transaction: RawTransaction, index): NormalizedTransaction => ({
    id: String(transaction.voucherId ?? transaction.id ?? transaction.txn_id ?? `event-transaction-${index}`),
    customerName: String(transaction.consigneeName ?? transaction.ticketHolder ?? transaction.customerName ?? transaction.customer_name ?? transaction.name ?? ''),
    customerContact: String(transaction.consigneeCode ?? transaction.ticketHolderPhone ?? transaction.customerContact ?? transaction.customer_contact ?? transaction.contact ?? ''),
    voucherCode: String(transaction.voucherCode ?? transaction.voucher_code ?? transaction.code ?? ''),
    bookingDateTime: String(transaction.issuedDate ?? transaction.bookingDateTime ?? transaction.booking_date ?? transaction.booking_datetime ?? transaction.createdDate ?? new Date().toISOString()),
    eventName: String(transaction.eventName ?? transaction.event_name ?? transaction.event ?? transaction.parentConsigneeName ?? transaction.trxTypeDescription ?? ''),
    eventDateTime: String(transaction.eventStartDate ?? transaction.eventDateTime ?? transaction.event_date ?? transaction.event_datetime ?? transaction.issuedDate ?? new Date().toISOString()),
    eventOrganizer: String(transaction.eventOrganizerName ?? transaction.eventOrganizer ?? transaction.organizer_name ?? transaction.organizer ?? transaction.parentConsigneeName ?? transaction.originConsigneeUnitName ?? ''),
    organizerId: String(transaction.parentConsigneeId ?? transaction.eventOrganizerId ?? transaction.companyId ?? transaction.company_id ?? ''),
    originConsigneeUnitId: String(transaction.originConsigneeUnitId ?? ''),
    originConsigneeUnitName: String(transaction.originConsigneeUnitName ?? ''),
    paymentPhone: String(transaction.paymentPhone ?? transaction.payment_phone ?? transaction.phone ?? transaction.consigneeCode ?? ''),
    paymentMethod: String(transaction.paymentMethodDesc ?? transaction.paymentProcessorName ?? transaction.paymentMethod ?? transaction.payment_method ?? 'Unknown'),
    paymentReference: String(transaction.paymentRefNumber ?? transaction.paymentReference ?? transaction.payment_ref ?? transaction.reference ?? ''),
    quantity: Number(transaction.quantity ?? transaction.qty ?? 1),
    totalPrice: Number(transaction.grandTotal ?? transaction.totalAmount ?? transaction.totalPrice ?? transaction.total ?? transaction.price ?? 0),
    invitedToName: String(transaction.invitedToName ?? transaction.invited_name ?? ''),
    invitedContact: String(transaction.invitedContact ?? transaction.invited_contact ?? ''),
    status: String(transaction.lastStateDesc ?? transaction.status ?? 'Booked') === 'Redeemed' ? 'Redeemed' : 'Booked',
    ticketType: String(transaction.ticketType ?? transaction.ticket_type ?? 'Regular'),
  }));
}

export async function GET() {
  try {
    const response = await fetch(API_URL, { method: 'GET', cache: 'no-store' });
    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Event transactions API error: ${response.status} ${response.statusText}`, errorText);
      return NextResponse.json(
        { success: false, error: `Event transactions API request failed: ${response.status} ${response.statusText}` },
        { status: response.status || 502 },
      );
    }

    const payload: unknown = await response.json();
    const rawTransactions = extractArray(payload).filter((item): item is RawTransaction => !!item && typeof item === 'object');
    if (!Array.isArray(payload) && rawTransactions.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Unexpected response format from the event transactions API.' },
        { status: 502 },
      );
    }

    const normalizedTransactions = normalizeTransactions(rawTransactions);

    return NextResponse.json({
      success: true,
      data: normalizedTransactions,
      summary: buildSummary(normalizedTransactions),
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unable to retrieve transactions from the event API.';
    console.error('Failed to fetch transactions from the event API:', errorMessage);
    return NextResponse.json(
      { success: false, error: errorMessage },
      { status: 502 }
    );
  }
}
