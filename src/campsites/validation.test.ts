import { describe, expect, it } from 'vitest';

import { canSaveCampSite, isValidEmail, isValidPhone, isValidWebsite } from '../campsites/validation';

const valid = {
  name: 'Riverside',
  province: 'Western Cape',
  phone: '+27 21 555 0100',
  email: 'site@example.com',
  bookingEmail: 'bookings@example.com',
  website: 'www.riverside.co.za',
  latitude: '',
  longitude: '',
};

describe('camp site validation', () => {
  it('accepts a complete camp site', () => {
    expect(canSaveCampSite(valid)).toBe(true);
  });

  it('accepts a camp site with only a name and province', () => {
    expect(canSaveCampSite({ ...valid, phone: '', email: '', bookingEmail: '', website: '' })).toBe(true);
  });

  it('rejects a province outside the list', () => {
    expect(canSaveCampSite({ ...valid, province: 'Atlantis' })).toBe(false);
  });

  it('rejects a phone number that is too short', () => {
    expect(isValidPhone('12345')).toBe(false);
    expect(canSaveCampSite({ ...valid, phone: '12345' })).toBe(false);
  });

  it('rejects an email without a domain', () => {
    expect(isValidEmail('site@example')).toBe(false);
    expect(canSaveCampSite({ ...valid, email: 'site@example' })).toBe(false);
    expect(canSaveCampSite({ ...valid, bookingEmail: 'bookings@example' })).toBe(false);
  });

  it('accepts optional coordinates within range and rejects out-of-range values', () => {
    expect(canSaveCampSite({ ...valid, latitude: '-33.9249', longitude: '18.4241' })).toBe(true);
    expect(canSaveCampSite({ ...valid, latitude: '91', longitude: '18' })).toBe(false);
    expect(canSaveCampSite({ ...valid, latitude: '-33', longitude: '181' })).toBe(false);
    expect(canSaveCampSite({ ...valid, latitude: 'abc', longitude: '' })).toBe(false);
  });

  it('accepts a website with or without a scheme and rejects one without a domain', () => {
    expect(isValidWebsite('riverside.co.za')).toBe(true);
    expect(isValidWebsite('https://www.riverside.co.za/camp')).toBe(true);
    expect(isValidWebsite('riverside')).toBe(false);
    expect(isValidWebsite('ftp://riverside.co.za')).toBe(false);
    expect(isValidWebsite('not a site.com')).toBe(false);
    expect(canSaveCampSite({ ...valid, website: 'riverside' })).toBe(false);
  });
});
