import { API, City, Place } from "@/lib/api";
import { dropCache } from "@/lib/api/cache";
import { dropApiCache } from "@/lib/api";
import { getCities } from "@/lib/api/cities";
import { deviceId, registerDevice, setAlertCity } from "@/lib/alerts/device";

/**
 * Guests (no account) keep their city on the device: the choice is stored in this browser and sent to the server under the
 * anonymous device id, so the admin can alert that city. When the guest signs in later, the server moves everything to the account.
 */
const fail = async (r: Response) => { let m = r.statusText; try { const j = await r.json(); m = typeof j.detail === "string" ? j.detail : m; } catch {} throw new Error(m); };
const refresh = () => { dropCache("/api/cities"); dropCache("rank:"); dropApiCache(); };

export async function guestPlaces(): Promise<City[]> {
  const r = await fetch(`${API}/api/guest/cities?device_id=${deviceId()}`);
  return r.ok ? r.json() : [];
}
export async function removeGuestPlace(id: string) {
  const r = await fetch(`${API}/api/guest/cities/${encodeURIComponent(id)}?device_id=${deviceId()}`, { method: "DELETE" });
  if (!r.ok) await fail(r);
  refresh();
}
/** Pick a city for this device: a built-in city is used as it is, any other place is saved as the guest's own place. */
export async function chooseCityForGuest(p: Place): Promise<City> {
  const list = await getCities();
  const hit = list.find((c) => c.name.toLowerCase() === p.name.trim().toLowerCase());
  let city: City;
  if (hit) city = hit;
  else {
    const r = await fetch(`${API}/api/guest/cities`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ device_id: deviceId(), name: p.name, province: p.province, lat: p.lat, lon: p.lon }) });
    if (!r.ok) await fail(r);
    city = (await r.json()).city; refresh();
  }
  setAlertCity(city.id);
  registerDevice();
  return city;
}
export function chooseCityById(id: string) { setAlertCity(id); registerDevice(); }
