import { NextResponse } from "next/server";

const API_URL = process.env.HULUBEJE_API_BASE_URL ?? "https://v7-hulubeje.cnetcommerce.com";
const BEARER_TOKEN = process.env.HULUBEJE_BEARER_TOKEN;

export async function GET() {
  if (!BEARER_TOKEN) {
    return NextResponse.json(
      { message: "HULUBEJE_BEARER_TOKEN is not configured on the server." },
      { status: 500 },
    );
  }

  try {
    const response = await fetch(`${API_URL}/api/events/management/company`, {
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

export async function POST(request: Request) {
  if (!BEARER_TOKEN) {
    return NextResponse.json(
      { message: "HULUBEJE_BEARER_TOKEN is not configured on the server." },
      { status: 500 },
    );
  }

  try {
    const response = await fetch(`${API_URL}/api/events/management/company`, {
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
