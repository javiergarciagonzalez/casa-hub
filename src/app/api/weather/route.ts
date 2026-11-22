import { NextResponse } from "next/server";
import { getAllSettings } from "@/lib/repos/settings";
import { getWeatherForecast } from "@/lib/weather";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const force = url.searchParams.get("refresh") === "1";

    const settings = await getAllSettings();
    const lat = Number(settings.location_lat ?? "40.4168");
    const lon = Number(settings.location_lon ?? "-3.7038");
    const locationName = settings.location_name || "Madrid";

    const forecast = await getWeatherForecast(
      Number.isFinite(lat) ? lat : 40.4168,
      Number.isFinite(lon) ? lon : -3.7038,
      locationName,
      force
    );

    return NextResponse.json(forecast);
  } catch {
    return NextResponse.json({
      unavailable: true,
      locationName: "Madrid",
      updatedAt: new Date().toISOString(),
    });
  }
}
