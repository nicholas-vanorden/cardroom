import { describe, expect, it } from 'vitest';
import { copyStartSuggestion } from './time.ts';

describe('copyStartSuggestion', () => {
	it('suggests the same Mountain time 28 days later', () => {
		// Thu, Jan 7, 2027, 7:00 PM MST
		expect(copyStartSuggestion('2027-01-08T02:00:00.000Z')).toBe('2027-02-04T19:00');
	});

	it('keeps the Mountain time across a daylight-saving change', () => {
		// Thu, Feb 25, 2027, 7:00 PM MST; DST starts Mar 14, so the copy is 7:00 PM MDT.
		expect(copyStartSuggestion('2027-02-26T02:00:00.000Z')).toBe('2027-03-25T19:00');
		// Thu, Oct 21, 2027, 7:00 PM MDT; DST ends Nov 7, so the copy is 7:00 PM MST.
		expect(copyStartSuggestion(new Date('2027-10-22T01:00:00.000Z'))).toBe('2027-11-18T19:00');
	});

	it('uses the Mountain date when the start is the next day in UTC', () => {
		// Fri, Dec 31, 2027, 11:30 PM MST
		expect(copyStartSuggestion('2028-01-01T06:30:00.000Z')).toBe('2028-01-28T23:30');
	});
});
