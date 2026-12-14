import {
  IonActionSheet,
  IonAlert,
  IonButtons,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonMenuButton,
  IonModal,
  IonPage,
  IonSearchbar,
  IonSpinner,
  IonTitle,
  IonToast,
  IonToolbar,
  useIonRouter,
} from '@ionic/react';
import {
  add,
  calendarOutline,
  callOutline,
  checkmarkCircle,
  closeCircle,
  globeOutline,
  locationOutline,
  mailOutline,
  mapOutline,
  navigateOutline,
} from 'ionicons/icons';
import { useState } from 'react';

import { useAuth } from '../auth/useAuth';
import {
  addCampSite,
  type CampSite,
  type CampSiteInput,
  deleteCampSite,
  getCampSiteLayout,
  updateCampSite,
} from '../campsites/campSiteService';
import { coordinatesQuery, mailHref, mapsHref, telHref, websiteHref } from '../campsites/links';
import { filterCampSites } from '../campsites/search';
import { useCampSites } from '../campsites/useCampSites';
import CampSiteForm from '../components/CampSiteForm';
import ImageViewer from '../components/ImageViewer';

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : 'Something went wrong. Please try again.';

// Links inside a row must not also open the Edit/Delete action sheet.
const stopRowClick = (event: React.MouseEvent) => event.stopPropagation();

type SiteLinkProps = { icon: string; text: string } & (
  { href: string; external?: boolean; onOpen?: never } | { onOpen: () => void; href?: never; external?: never }
);

/** A link in a camp site card: either a real URL, or an action that opens something in the app. */
const SiteLink: React.FC<SiteLinkProps> = ({ icon, text, href, external, onOpen }) => {
  const content = (
    <>
      <IonIcon icon={icon} aria-hidden="true" className="site-link-icon" />
      <span>{text}</span>
    </>
  );
  return (
    <p>
      {onOpen ? (
        <button
          type="button"
          className="site-link"
          onClick={(event) => {
            stopRowClick(event);
            onOpen();
          }}
        >
          {content}
        </button>
      ) : (
        <a
          className="site-link"
          href={href}
          onClick={stopRowClick}
          {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        >
          {content}
        </a>
      )}
    </p>
  );
};

const Home: React.FC = () => {
  const { user } = useAuth();
  const router = useIonRouter();
  const ownerUid = user?.uid;
  const { sites, loading, error: loadError } = useCampSites(ownerUid);
  const [query, setQuery] = useState('');
  const visibleSites = filterCampSites(sites, query);
  const [selected, setSelected] = useState<CampSite | null>(null);
  const [actionOpen, setActionOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [formSite, setFormSite] = useState<CampSite | undefined>(undefined);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // image is null while the layout is still downloading.
  const [layoutView, setLayoutView] = useState<{ siteName: string; image: string | null } | null>(null);

  const openAdd = () => {
    setFormSite(undefined);
    setFormOpen(true);
  };

  const save = async (input: CampSiteInput) => {
    if (formSite) {
      await updateCampSite(formSite.id, input);
      setToast('Camp site updated.');
    } else {
      if (!ownerUid) throw new Error('You need to be signed in to add a camp site.');
      await addCampSite(ownerUid, input);
      setToast('Camp site added.');
    }
    setFormOpen(false);
  };

  // The layout is only downloaded when someone asks to see it.
  const openLayout = async (site: CampSite) => {
    setLayoutView({ siteName: site.name, image: null });
    try {
      const image = await getCampSiteLayout(site.id);
      if (!image) throw new Error('This camp layout could not be found.');
      setLayoutView((current) => (current ? { ...current, image } : current));
    } catch (err) {
      setLayoutView(null);
      setToast(messageOf(err));
    }
  };

  const remove = async () => {
    if (!selected) return;
    try {
      await deleteCampSite(selected.id);
      setToast('Camp site deleted.');
    } catch (err) {
      setToast(messageOf(err));
    }
  };

  return (
    <IonPage>
      <IonHeader>
        <IonToolbar>
          <IonButtons slot="start">
            <IonMenuButton />
          </IonButtons>
          <IonTitle>Camp Sites</IonTitle>
          <IonButtons slot="end">
            <IonIcon
              icon={loadError ? closeCircle : checkmarkCircle}
              title={loadError ? 'Your campsite log could not be loaded' : 'Your campsite log is up to date'}
              aria-label={loadError ? 'Your campsite log could not be loaded' : 'Your campsite log is up to date'}
              style={{
                fontSize: 24,
                marginInlineEnd: 12,
                background: '#ffffff',
                borderRadius: '50%',
                color: loadError ? '#c62828' : '#2e7d32',
              }}
            />
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <IonHeader collapse="condense">
          <IonToolbar>
            <IonTitle size="large">Camp Sites</IonTitle>
          </IonToolbar>
        </IonHeader>
        <IonSearchbar
          placeholder="Search by name or province"
          value={query}
          onIonInput={(e) => setQuery(e.detail.value ?? '')}
          debounce={150}
        />
        {loading && (
          <div className="ion-text-center ion-padding">
            <IonSpinner />
          </div>
        )}
        {loadError && <IonItem color="danger">{loadError}</IonItem>}
        {!loading && !loadError && sites.length === 0 && (
          <div className="ion-padding ion-text-center">No camp sites yet. Tap + to add one.</div>
        )}
        {!loading && !loadError && sites.length > 0 && visibleSites.length === 0 && (
          <div className="ion-padding ion-text-center">No camp sites match your search.</div>
        )}
        <IonList className="crew-list" lines="none">
          {visibleSites.map((site) => (
            <IonItem
              key={site.id}
              className="crew-card"
              detail={false}
              role="button"
              tabIndex={0}
              onClick={() => {
                setSelected(site);
                setActionOpen(true);
              }}
            >
              <IonLabel>
                <div className="site-summary">
                  <div className="card-header">
                    <h2>{site.name}</h2>
                    {site.province && <p>{site.province}</p>}
                  </div>
                  {site.logo && <img className="card-image" src={site.logo} alt="" />}
                </div>
                <div className="site-links">
                  {site.phone && <SiteLink icon={callOutline} href={telHref(site.phone)} text={site.phone} />}
                  {site.email && <SiteLink icon={mailOutline} href={mailHref(site.email)} text={site.email} />}
                  {site.bookingEmail && (
                    <SiteLink
                      icon={calendarOutline}
                      href={mailHref(site.bookingEmail)}
                      text={`Bookings: ${site.bookingEmail}`}
                    />
                  )}
                  {site.website && (
                    <SiteLink icon={globeOutline} href={websiteHref(site.website)} text={site.website} external />
                  )}
                  {site.address && (
                    <SiteLink icon={locationOutline} href={mapsHref(site.address)} text={site.address} external />
                  )}
                  {site.latitude !== undefined && site.longitude !== undefined && (
                    <SiteLink
                      icon={navigateOutline}
                      href={mapsHref(coordinatesQuery(site.latitude, site.longitude))}
                      text={`${site.latitude}, ${site.longitude}`}
                      external
                    />
                  )}
                  {site.hasLayout && (
                    <SiteLink icon={mapOutline} text="Camp layout" onOpen={() => void openLayout(site)} />
                  )}
                </div>
              </IonLabel>
            </IonItem>
          ))}
        </IonList>

        <IonFab slot="fixed" vertical="bottom" horizontal="end">
          <IonFabButton aria-label="Add camp site" color="secondary" onClick={openAdd}>
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>

        <IonActionSheet
          isOpen={actionOpen}
          header={selected?.name}
          cssClass="camp-action-sheet"
          onDidDismiss={(e) => {
            setActionOpen(false);
            const action = (e.detail.data as { action?: string } | undefined)?.action;
            if (action === 'stands' && selected) router.push(`/campsites/${selected.id}/stands`);
            if (action === 'edit') {
              setFormSite(selected ?? undefined);
              setFormOpen(true);
            }
            if (action === 'delete') setDeleteOpen(true);
          }}
          buttons={[
            { text: 'Edit', data: { action: 'edit' } },
            { text: 'Delete', role: 'destructive', data: { action: 'delete' } },
            { text: 'Stands', data: { action: 'stands' } },
            { text: 'Cancel', role: 'cancel' },
          ]}
        />

        <IonAlert
          isOpen={deleteOpen}
          header="Delete camp site?"
          message={`${selected?.name ?? ''} will be removed.`}
          buttons={[
            { text: 'Cancel', role: 'cancel' },
            { text: 'Delete', role: 'destructive', handler: () => void remove() },
          ]}
          onDidDismiss={() => setDeleteOpen(false)}
        />

        <IonModal isOpen={formOpen} onDidDismiss={() => setFormOpen(false)}>
          <CampSiteForm key={formSite?.id ?? 'new'} site={formSite} onSave={save} onCancel={() => setFormOpen(false)} />
        </IonModal>

        <IonModal className="image-viewer-modal" isOpen={layoutView !== null} onDidDismiss={() => setLayoutView(null)}>
          {layoutView?.image ? (
            <ImageViewer
              images={[layoutView.image]}
              startIndex={0}
              describe={() => `${layoutView.siteName} camp layout`}
              onClose={() => setLayoutView(null)}
            />
          ) : (
            <div className="image-viewer image-viewer-loading">
              <IonSpinner name="crescent" aria-label="Loading camp layout" />
            </div>
          )}
        </IonModal>

        <IonToast isOpen={toast !== null} message={toast ?? ''} duration={3000} onDidDismiss={() => setToast(null)} />
      </IonContent>
    </IonPage>
  );
};

export default Home;
