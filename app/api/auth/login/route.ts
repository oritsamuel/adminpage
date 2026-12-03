import { NextResponse } from "next/server";
import { proxyApiRequest } from "@/app/api/_utils/ugcProxy";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const code = typeof body.code === "string" ? body.code.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!code || !password) {
      return NextResponse.json(
        { isSuccessful: false, errorMessages: ["Code and password are required."] },
        { status: 400 },
      );
    }

    return proxyApiRequest({
      path: "/api/auth/login",
      method: "POST",
      body: { Code: code, Password: password },
      affiliateApiPrefix: false,
    });
  } catch {
    return NextResponse.json(
      { isSuccessful: false, errorMessages: ["Login failed. Please try again."] },
      { status: 400 },
    );
  }
}