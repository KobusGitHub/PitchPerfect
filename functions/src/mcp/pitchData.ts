import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

/**
 * Data layer: Firestore reads for ONE user's camp sites and stands.
 *
 * SECURITY RULE: firebase-admin ignores Firestore security rules, so this file is the only
 * thing standing between one user and another user's data. Every read starts from a camp site
 * whose ownerUid == ctx.uid, and ctx.uid only ever comes from the verified login (never from
 * tool arguments Claude sends). Stands and layouts are only read below a site that passed that check.
 */

if (getApps().length === 0) initializeApp();
const db = () => getFirestore();

export interface UserContext {
  uid: string;
  email?: string;
}

export class NotFoundError extends Error {}

interface SiteDoc {
  id: string;
  name: string;
  province: string;
  phone: string;
  email: string;
  bookingEmail: string;
  website: string;
  address: string;
  latitude?: number;
  longitude?: number;
  hasLogo: boolean;
  hasLayout: boolean;
}

interface StandDoc {
  id: string;
  standNumber: string;
  rating: number;
  shadePercent?: number;
  costPerNight?: number;
  width?: number;
  length?: number;
  notes?: string;
  photoCount: number;
}

const optionalNumber = (v: unknown): number | undefined => (typeof v === 'number' ? v : undefined);
const text = (v: unknown): string => (typeof v === 'string' ? v : '');
const round1 = (n: number) => Math.round(n * 10) / 10;

const toSite = (id: string, d: FirebaseFirestore.DocumentData): SiteDoc => ({
  id,
  name: text(d.name),
  province: text(d.province),
  phone: text(d.phone),
  email: text(d.email),
  bookingEmail: text(d.bookingEmail),
  website: text(d.website),
  address: text(d.address),
  latitude: optionalNumber(d.latitude),
  longitude: optionalNumber(d.longitude),
  hasLogo: typeof d.logo === 'string' && d.logo.length > 0,
  hasLayout: d.hasLayout === true,
});

const toStand = (id: string, d: FirebaseFirestore.DocumentData): StandDoc => ({
  id,
  standNumber: text(d.standNumber),
  rating: Number(d.rating ?? 0),
  shadePercent: optionalNumber(d.shadePercent),
  costPerNight: optionalNumber(d.costPerNight),
  width: optionalNumber(d.width),
  length: optionalNumber(d.length),
  notes: typeof d.notes === 'string' && d.notes ? d.notes : undefined,
  photoCount: Array.isArray(d.images) ? d.images.filter((i: unknown) => typeof i === 'string').length : 0,
});

/** All of the user's camp sites. The ownerUid filter is the security boundary. */
async function ownSites(ctx: UserContext): Promise<SiteDoc[]> {
  const snap = await db().collection('campSites').where('ownerUid', '==', ctx.uid).get();
  return snap.docs.map((s) => toSite(s.id, s.data())).sort((a, b) => a.name.localeCompare(b.name));
}

/** One camp site, only if the user owns it. Someone else's site looks exactly like a missing one. */
async function ownSiteDoc(ctx: UserContext, siteId: string) {
  const snap = await db().collection('campSites').doc(siteId).get();
  if (!snap.exists || snap.data()?.ownerUid !== ctx.uid) {
    throw new NotFoundError(`No camp site with id '${siteId}'. Use list_camp_sites to find the id.`);
  }
  return snap;
}

async function standsOf(siteId: string): Promise<StandDoc[]> {
  const snap = await db().collection('campSites').doc(siteId).collection('stands').get();
  return snap.docs.map((s) => toStand(s.id, s.data())).sort((a, b) => b.rating - a.rating);
}

function standStats(stands: StandDoc[]) {
  const costs = stands.map((s) => s.costPerNight).filter((c): c is number => c !== undefined);
  return {
    standCount: stands.length,
    bestRating: stands.length ? Math.max(...stands.map((s) => s.rating)) : null,
    averageRating: stands.length ? round1(stands.reduce((t, s) => t + s.rating, 0) / stands.length) : null,
    cheapestPerNight: costs.length ? Math.min(...costs) : null,
    dearestPerNight: costs.length ? Math.max(...costs) : null,
  };
}

/** Leaves out empty fields so the JSON Claude reads stays short. */
function compact<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  ) as Partial<T>;
}

export async function listCampSites(ctx: UserContext, filter: { province?: string; nameContains?: string }) {
  let sites = await ownSites(ctx);
  if (filter.province) {
    const p = filter.province.toLowerCase();
    sites = sites.filter((s) => s.province.toLowerCase().includes(p));
  }
  if (filter.nameContains) {
    const n = filter.nameContains.toLowerCase();
    sites = sites.filter((s) => s.name.toLowerCase().includes(n));
  }
  const withStats = await Promise.all(
    sites.map(async (s) => compact({ ...s, ...standStats(await standsOf(s.id)) })),
  );
  return { campSiteCount: withStats.length, campSites: withStats };
}

export async function getCampSite(ctx: UserContext, siteId: string) {
  const snap = await ownSiteDoc(ctx, siteId);
  const site = toSite(snap.id, snap.data()!);
  const stands = await standsOf(site.id);
  return {
    ...compact(site),
    ...compact(standStats(stands)),
    stands: stands.map(compact),
  };
}

export interface StandFilter {
  siteId?: string;
  province?: string;
  minRating?: number;
  minShadePercent?: number;
  maxCostPerNight?: number;
  minWidth?: number;
  minLength?: number;
  notesContain?: string;
  sortBy?: 'rating' | 'cost' | 'shade';
  limit?: number;
}

/** Stands across all (or some) of the user's camp sites, each with its camp site's name. */
export async function searchStands(ctx: UserContext, f: StandFilter) {
  let sites = f.siteId ? [toSite(f.siteId, (await ownSiteDoc(ctx, f.siteId)).data()!)] : await ownSites(ctx);
  if (f.province) {
    const p = f.province.toLowerCase();
    sites = sites.filter((s) => s.province.toLowerCase().includes(p));
  }

  const all = (
    await Promise.all(
      sites.map(async (site) =>
        (await standsOf(site.id)).map((stand) => ({
          siteId: site.id,
          campSite: site.name,
          province: site.province,
          ...stand,
        })),
      ),
    )
  ).flat();

  const notes = f.notesContain?.toLowerCase();
  const matches = all.filter(
    (s) =>
      (f.minRating === undefined || s.rating >= f.minRating) &&
      (f.minShadePercent === undefined || (s.shadePercent ?? -1) >= f.minShadePercent) &&
      (f.maxCostPerNight === undefined || (s.costPerNight !== undefined && s.costPerNight <= f.maxCostPerNight)) &&
      (f.minWidth === undefined || (s.width ?? -1) >= f.minWidth) &&
      (f.minLength === undefined || (s.length ?? -1) >= f.minLength) &&
      (!notes || (s.notes ?? '').toLowerCase().includes(notes) || s.standNumber.toLowerCase().includes(notes)),
  );

  const sortBy = f.sortBy ?? 'rating';
  matches.sort((a, b) => {
    if (sortBy === 'cost') return (a.costPerNight ?? Infinity) - (b.costPerNight ?? Infinity);
    if (sortBy === 'shade') return (b.shadePercent ?? -1) - (a.shadePercent ?? -1);
    return b.rating - a.rating;
  });

  const limit = f.limit ?? 100;
  return {
    matchCount: matches.length,
    returned: Math.min(limit, matches.length),
    stands: matches.slice(0, limit).map(compact),
  };
}

/** A data URL ("data:image/jpeg;base64,...") split into what an MCP image block needs. */
export interface Picture {
  mimeType: string;
  data: string;
}

function parseDataUrl(url: unknown): Picture | null {
  if (typeof url !== 'string') return null;
  const m = /^data:([^;,]+);base64,(.+)$/s.exec(url);
  return m ? { mimeType: m[1], data: m[2] } : null;
}

export async function getStandPhotos(ctx: UserContext, siteId: string, standId: string) {
  const site = await ownSiteDoc(ctx, siteId);
  const snap = await site.ref.collection('stands').doc(standId).get();
  if (!snap.exists) throw new NotFoundError(`No stand with id '${standId}' at this camp site.`);
  const d = snap.data()!;
  const photos = (Array.isArray(d.images) ? d.images : []).map(parseDataUrl).filter((p): p is Picture => p !== null);
  return { campSite: text(site.data()!.name), standNumber: text(d.standNumber), photos };
}

export async function getCampSitePictures(ctx: UserContext, siteId: string) {
  const site = await ownSiteDoc(ctx, siteId);
  const layoutSnap = await site.ref.collection('layout').doc('image').get();
  return {
    campSite: text(site.data()!.name),
    logo: parseDataUrl(site.data()!.logo),
    layout: parseDataUrl(layoutSnap.data()?.image),
  };
}
