import {
  collection,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  query,
  type Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';

import { db } from '../lib/firebase';

export interface CampSite {
  id: string;
  name: string;
  province: string;
  phone: string;
  email: string;
  /** Where booking requests go, when it differs from the general email. */
  bookingEmail: string;
  website: string;
  address: string;
  latitude?: number;
  longitude?: number;
  logo?: string;
  /** The layout image itself is stored separately; see getCampSiteLayout. */
  hasLayout: boolean;
}

export interface CampSiteInput {
  name: string;
  province: string;
  phone: string;
  email: string;
  /** Where booking requests go, when it differs from the general email. */
  bookingEmail: string;
  website: string;
  address: string;
  latitude?: number;
  longitude?: number;
  logo?: string;
  /** A new layout image, null to remove the layout, or undefined to leave it as it is. */
  layout?: string | null;
}

const campSitesCollection = collection(db, 'campSites');

// The layout image lives in its own document so the list never downloads it, and so a
// large layout plus a logo can't push the camp site past Firestore's 1 MB document limit.
const layoutDoc = (siteId: string) => doc(db, 'campSites', siteId, 'layout', 'image');

export const subscribeToCampSites = (
  ownerUid: string,
  onChange: (sites: CampSite[]) => void,
  onError: (error: Error) => void,
): Unsubscribe =>
  onSnapshot(
    query(campSitesCollection, where('ownerUid', '==', ownerUid)),
    (snapshot) =>
      onChange(
        snapshot.docs
          .map((snap) => {
            const data = snap.data();
            return {
              id: snap.id,
              name: String(data.name ?? ''),
              province: String(data.province ?? ''),
              phone: String(data.phone ?? ''),
              email: String(data.email ?? ''),
              bookingEmail: String(data.bookingEmail ?? ''),
              website: String(data.website ?? ''),
              address: String(data.address ?? ''),
              latitude: typeof data.latitude === 'number' ? data.latitude : undefined,
              longitude: typeof data.longitude === 'number' ? data.longitude : undefined,
              logo: typeof data.logo === 'string' ? data.logo : undefined,
              hasLayout: data.hasLayout === true,
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name)),
      ),
    onError,
  );

export const getCampSiteLayout = async (siteId: string): Promise<string | null> => {
  const snap = await getDoc(layoutDoc(siteId));
  const image = snap.data()?.image;
  return typeof image === 'string' ? image : null;
};

export const addCampSite = async (ownerUid: string, input: CampSiteInput): Promise<void> => {
  const { layout, ...fields } = input;
  // Firestore rejects undefined values, so optional fields that are not set are left out.
  const data = Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
  const siteRef = doc(campSitesCollection);
  const batch = writeBatch(db);
  batch.set(siteRef, { ...data, hasLayout: Boolean(layout), ownerUid });
  if (layout) batch.set(layoutDoc(siteRef.id), { image: layout });
  await batch.commit();
};

export const updateCampSite = async (id: string, input: CampSiteInput): Promise<void> => {
  const { layout, ...fields } = input;
  const batch = writeBatch(db);
  // Clearing an optional field must remove it, not store undefined.
  batch.update(doc(db, 'campSites', id), {
    ...fields,
    logo: fields.logo ?? deleteField(),
    latitude: fields.latitude ?? deleteField(),
    longitude: fields.longitude ?? deleteField(),
    ...(layout === undefined ? {} : { hasLayout: layout !== null }),
  });
  if (typeof layout === 'string') batch.set(layoutDoc(id), { image: layout });
  if (layout === null) batch.delete(layoutDoc(id));
  await batch.commit();
};

export const deleteCampSite = async (id: string): Promise<void> => {
  const batch = writeBatch(db);
  batch.delete(layoutDoc(id));
  batch.delete(doc(db, 'campSites', id));
  await batch.commit();
};
