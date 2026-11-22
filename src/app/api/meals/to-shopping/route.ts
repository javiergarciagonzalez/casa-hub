import { NextResponse } from "next/server";
import { sendMealsToShopping } from "@/lib/repos/meals";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body?.start || !body?.end) {
      return NextResponse.json(
        { error: "start y end son obligatorios" },
        { status: 400 }
      );
    }

    const result = sendMealsToShopping(body.start, body.end);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Error al enviar ingredientes a la compra",
      },
      { status: 500 }
    );
  }
}
