import { NextResponse } from "next/server";

const API_URL = process.env.HULUBEJE_API_BASE_URL ?? "https://v7-hulubeje.cnetcommerce.com";
const BEARER_TOKEN = process.env.HULUBEJE_BEARER_TOKEN;

type RouteContext = {
  params: Promise<{ companyId: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  const { companyId } = await params;
  if (!/^\d+$/.test(companyId) || Number(companyId) <= 0) {
    return NextResponse.json({ message: "A valid company ID is required." }, { status: 400 });
  }

  if (!BEARER_TOKEN) {
    return NextResponse.json(
      { message: "HULUBEJE_BEARER_TOKEN is not configured on the server." },
      { status: 500 },
    );
  }

  try {
    const response = await fetch(`${API_URL}/api/events/management/companies/${companyId}/admins`, {
      method: "GET",
      headers: { Authorization: `Bearer ${BEARER_TOKEN}` },
      cache: "no-store",
    });
    const responseText = await response.text();
    if (!responseText) return NextResponse.json([], { status: response.status });

    try {
      return NextResponse.json(JSON.parse(responseText), { status: response.status });
    } catch {
      return NextResponse.json(
        { message: "The Events Management API returned an invalid response." },
        { status: response.ok ? 502 : response.status },
      );
    }
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unable to reach the Events Management API." },
      { status: 502 },
    );
  }
}

export async function POST(request: Request, { params }: RouteContext) {
  const { companyId } = await params;
  if (!/^\d+$/.test(companyId) || Number(companyId) <= 0) {
    return NextResponse.json({ message: "A valid company ID is required." }, { status: 400 });
  }

  if (!BEARER_TOKEN) {
    return NextResponse.json(
      { message: "HULUBEJE_BEARER_TOKEN is not configured on the server." },
      { status: 500 },
    );
  }

  try {
    const response = await fetch(`${API_URL}/api/events/management/companies/${companyId}/admins`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${BEARER_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: await request.text(),
      cache: "no-store",
    });
    const responseText = await response.text();
    if (response.status === 204) return new NextResponse(null, { status: 204 });

    let payload: unknown = null;
    if (responseText) {
      try {
        payload = JSON.parse(responseText);
      } catch {
        payload = { message: responseText };
      }
    }

    return NextResponse.json(payload, { status: response.status });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : "Unable to reach the Events Management API." },
      { status: 502 },
    );
  }
}