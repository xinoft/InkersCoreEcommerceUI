import { offerCountdown } from './offer-countdown';

describe('Scheduled offer countdown', () => {
  it('counts down an absolute UTC deadline regardless of local date formatting', () => {
    const now = Date.parse('2026-11-18T00:00:00Z');
    expect(offerCountdown('2026-11-19T02:03:04Z',now)).toEqual({days:'01',hours:'02',minutes:'03',seconds:'04'});
  });
  it('hides missing, invalid and expired deadlines', () => {
    const now = Date.parse('2026-11-18T00:00:00Z');
    expect(offerCountdown(null,now)).toBeNull(); expect(offerCountdown('invalid',now)).toBeNull();
    expect(offerCountdown('2026-11-18T00:00:00Z',now)).toBeNull();
  });
});
