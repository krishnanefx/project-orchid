// The longest text Orchid takes in each field. The database refuses anything longer (0015), so
// one person can't fill it up; the forms use the same numbers as maxLength, so nobody normally
// gets near them. Keep the two in step.
export const LIMITS = {
  name: 100,
  course: 150,
  threadTitle: 200,
  postBody: 10_000,
  claimPurpose: 500,
  reviewerNotes: 2_000,
  societyName: 100,
  societyAbout: 5_000,
  tags: 300,
  link: 300,
  committeeName: 100,
  committeeRole: 100,
  eventTitle: 200,
  eventLocation: 300,
  eventAbout: 5_000,
} as const;
