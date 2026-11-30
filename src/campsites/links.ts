export const telHref = (phone: string): string => `tel:${phone.replace(/[\s()-]/g, '')}`;

export const mailHref = (email: string): string => `mailto:${email.trim()}`;

// People usually type "www.site.co.za"; without a scheme the browser would treat it as a relative path.
export const websiteHref = (website: string): string => {
  const trimmed = website.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
};

export const mapsHref = (query: string): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;

export const coordinatesQuery = (latitude: number, longitude: number): string => `${latitude},${longitude}`;
